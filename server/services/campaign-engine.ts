import {and,count,eq,lt,sql} from "drizzle-orm";
import {TRPCError} from "@trpc/server";
import {db} from "../db.js";
import {emailCampaigns as campaigns,emailCampaignRecipients as recipients,newsletterSubscribers as subscribers} from "../schema.js";
import {logAction} from "../audit.js";
import {audienceFingerprint,consentedAudience,type Segment} from "./marketing-consent-policy.js";
import {campaignHtml,marketingAttemptKey,marketingMail,type MarketingMail} from "./marketing-mail.js";
export {unsubscribeByToken} from "./newsletter-consent.js";

const conflict=(message:string)=>new TRPCError({code:"CONFLICT",message});
const unavailable=()=>new TRPCError({code:"PRECONDITION_FAILED",message:"Transport marketing non configuré ou non activé. Les brouillons restent disponibles."});
type Rows={id:number;consentConfirmedAt:Date|null}[];
function selectAudience(segment:Segment){return db.select({id:subscribers.id,consentConfirmedAt:subscribers.consentConfirmedAt}).from(subscribers).where(consentedAudience(segment));}
function normalize(input:Segment|string|null|undefined):Segment{return typeof input==="string"?{pays:input}:input??{};}
export async function prepareCampaign(input?:Segment|string|null){
  const [row]=await db.select({n:count()}).from(subscribers).where(consentedAudience(normalize(input)));
  return {recipients:Number(row?.n??0),sendAvailable:marketingMail().available};
}
export async function createCampaign(input:Segment&{subject:string;message:string;createdBy?:number}){
  const rows=await selectAudience(input);
  const [campaign]=await db.insert(campaigns).values({subject:input.subject,message:input.message,pays:input.pays??null,
    langue:input.langue??null,audienceRole:input.audienceRole??null,createdBy:input.createdBy??null,totalRecipients:rows.length,audienceHash:audienceFingerprint(rows)}).returning();
  return campaign;
}
export async function listCampaigns(){
  return db.select().from(campaigns).orderBy(campaigns.createdAt);
}
export async function refreshAudience(campaignId:number){
  const [row]=await db.select().from(campaigns).where(eq(campaigns.id,campaignId)).limit(1);
  if(!row||row.status!=="draft")throw conflict("Seul un brouillon peut être recompté.");
  const rows=await selectAudience(row);
  const [updated]=await db.update(campaigns).set({totalRecipients:rows.length,audienceHash:audienceFingerprint(rows)}).where(and(eq(campaigns.id,campaignId),eq(campaigns.status,"draft"))).returning();
  if(!updated)throw conflict("Le brouillon a changé.");
  return updated;
}
async function aggregate(campaignId:number){
  await db.transaction(async tx=>{
    const [campaign]=await tx.select().from(campaigns).where(eq(campaigns.id,campaignId)).for("update");
    if(!campaign||campaign.status!=="sending"||!campaign.audienceHash)return;
    const groups=await tx.select({status:recipients.status,n:count()}).from(recipients).where(eq(recipients.campaignId,campaignId)).groupBy(recipients.status);
    const n=(status:string)=>Number(groups.find(g=>g.status===status)?.n??0);
    const complete=n("pending")+n("sending")===0;
    const totals={totalSent:n("accepted"),totalFailed:n("failed"),totalSkipped:n("skipped"),totalUncertain:n("uncertain")};
    const status=complete?(totals.totalSent===campaign.totalRecipients?"sent":"partial"):"sending";
    await tx.update(campaigns).set({...totals,status,...(complete?{sentAt:new Date()}:{})}).where(eq(campaigns.id,campaignId));
  });
}
/** Durable pending→sending claim per recipient. Aucun rejeu d'une tentative de transport incertaine. */
export async function sendCampaignBatch(campaignId:number,mail:MarketingMail=marketingMail()){
  if(!mail.available||!mail.base||!mail.legalName||!mail.postalAddress)return;
  const [campaign]=await db.select().from(campaigns).where(eq(campaigns.id,campaignId)).limit(1);
  if(!campaign||campaign.status!=="sending"||!campaign.audienceHash)return;
  for(;;){
    if(!mail.available||!mail.base||!mail.legalName||!mail.postalAddress)break;
    const [job]=await db.transaction(async tx=>{
      const [next]=await tx.select().from(recipients).where(and(eq(recipients.campaignId,campaignId),eq(recipients.status,"pending"))).orderBy(recipients.id).limit(1).for("update",{skipLocked:true});
      if(!next)return [];
      return tx.update(recipients).set({status:"sending",claimedAt:new Date()}).where(and(eq(recipients.id,next.id),eq(recipients.status,"pending"))).returning();
    });
    if(!job)break;
    let outcome:"accepted"|"failed"|"uncertain"|"skipped"="skipped";
    try{
      // Relecture juste avant soumission au transport, y compris révocation/version/segment.
      // Un courriel déjà remis au transport ne peut plus être rappelé.
      const [active]=job.subscriberId===null?[]:await db.select({email:subscribers.email,unsubscribeToken:subscribers.unsubscribeToken}).from(subscribers)
        .where(and(eq(subscribers.id,job.subscriberId),eq(subscribers.consentConfirmedAt,job.consentConfirmedAt),consentedAudience(campaign))).limit(1);
      if(active?.unsubscribeToken)outcome=await mail.send(active.email,campaign.subject,campaignHtml(campaign.message,mail.base,active.unsubscribeToken,mail.legalName,mail.postalAddress),mail.base+"/api/marketing/unsubscribe/"+encodeURIComponent(active.unsubscribeToken),marketingAttemptKey("campaign",campaignId+":"+job.id+":"+active.unsubscribeToken));
    }catch{outcome="uncertain";}
    await db.update(recipients).set({status:outcome,finishedAt:new Date()}).where(and(eq(recipients.id,job.id),eq(recipients.status,"sending")));
    await aggregate(campaignId);
  }
  await aggregate(campaignId);
}
export async function confirmSend(campaignId:number,expectedAudienceHash?:string,actorId:number|null=null,mail:MarketingMail=marketingMail(),startWorker=true){
  if(!mail.available||!mail.base||!mail.legalName||!mail.postalAddress)throw unavailable();
  const result=await db.transaction(async tx=>{
    const [campaign]=await tx.select().from(campaigns).where(eq(campaigns.id,campaignId)).for("update");
    if(!campaign||campaign.status!=="draft")return {started:false,recipients:0};
    if(!campaign.audienceHash||!expectedAudienceHash||expectedAudienceHash!==campaign.audienceHash)throw conflict("Actualisez le brouillon puis confirmez son audience.");
    const rows:Rows=await tx.select({id:subscribers.id,consentConfirmedAt:subscribers.consentConfirmedAt}).from(subscribers).where(consentedAudience(campaign));
    if(!rows.length)throw conflict("Aucun abonné au consentement confirmé.");
    if(rows.length!==campaign.totalRecipients||audienceFingerprint(rows)!==campaign.audienceHash)throw conflict("L’audience a changé depuis le brouillon. Recomptez et confirmez de nouveau.");
    // Le public validé est figé. Un nouveau consentement ne peut agrandir un envoi déjà confirmé.
    for(let i=0;i<rows.length;i+=1000)await tx.insert(recipients).values(rows.slice(i,i+1000).map(row=>({campaignId,subscriberId:row.id,consentConfirmedAt:row.consentConfirmedAt!})));
    await tx.update(campaigns).set({status:"sending"}).where(eq(campaigns.id,campaignId));
    return {started:true,recipients:rows.length};
  });
  if(result.started){
    await logAction(actorId,"newsletter.campaign_confirmed","email_campaign",campaignId,{recipients:result.recipients});
    if(startWorker)void sendCampaignBatch(campaignId,mail).catch(()=>console.error("[campaign-engine] tâche interrompue; reprise explicite nécessaire",campaignId));
  }
  return result;
}
export async function resumeCampaign(campaignId:number,actorId:number|null,mail:MarketingMail=marketingMail(),startWorker=true){
  if(!mail.available||!mail.base||!mail.legalName||!mail.postalAddress)throw unavailable();
  const [campaign]=await db.select().from(campaigns).where(eq(campaigns.id,campaignId)).limit(1);
  if(!campaign||campaign.status!=="sending"||!campaign.audienceHash)throw conflict("Campagne non reprise : aucun journal fiable ou état incompatible.");
  // Une ancienne tentative peut avoir remis le message au fournisseur avant le crash.
  // Marquer incertaine, jamais la réexpédier. Les pending seulement sont repris.
  await db.update(recipients).set({status:"uncertain",finishedAt:new Date()}).where(and(eq(recipients.campaignId,campaignId),eq(recipients.status,"sending"),lt(recipients.claimedAt,new Date(Date.now()-10*60000))));
  await logAction(actorId,"newsletter.campaign_resumed","email_campaign",campaignId);
  if(startWorker)void sendCampaignBatch(campaignId,mail).catch(()=>console.error("[campaign-engine] reprise interrompue",campaignId));
  return {resumed:true};
}
