import { createHmac } from "node:crypto";
import { and, eq, gt, lt, inArray, sql } from "drizzle-orm";
import { db } from "../db.js";
import { env } from "../env.js";
import { users, supportTickets, devisGarageRequests, breakdownRequests, depotVente, cgDossiers, pubRequests, vehicleReports, transportBookings, serviceTracking, bookings, rentalApplications, installmentRequests, partnerApplications, proAccountApplications, insuranceQuoteRequests } from "../schema.js";
import { notifDispatchLog,notifUserPreferences } from "./index.js";
import { languageUserPreferences } from "../language-os/index.js";
import { transactionalMail } from "../services/transactional-mail.js";
import { singleEmail } from "../../shared/email-transport-config.js";
import { REQUEST_RECEIPT_KEY, receiptKinds, receiptLanguage, selectedReceiptLanguage, receiptContent, isReceiptReference, type ReceiptKind } from "./request-receipt-content.js";

// A narrow outbox uses the existing Notification OS log, rather than turning
// its historical 'queued' events into a mass mail job. Only this fixed key is consumed.
export type ReceiptTx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Query = Pick<ReceiptTx,"select"|"insert"|"update"|"execute">;
type Mail = ReturnType<typeof transactionalMail>;
const MINUTE=60_000, HOUR=60*MINUTE;
const hash=(purpose:string,input:string)=>createHmac("sha256",env.JWT_SECRET).update(`request-receipt-v1:${purpose}:${input}`).digest("hex");
const emailAddress=(input:unknown)=>typeof input==="string"&&input.length<=255&&input===input.trim()&&!/[\x00-\x1f\x7f]/.test(input)&&singleEmail.test(input)?input:null;
const emailHash=(email:string)=>hash("recipient",email.toLowerCase());
const isActiveStatus=(status:string)=>status==="active";
function canonical(value:unknown):string{
  if(Array.isArray(value))return `[${value.map(canonical).join(",")}]`;
  if(value&&typeof value==="object"&&!(value instanceof Date))return `{${Object.entries(value).filter(([,v])=>v!==undefined).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>`${JSON.stringify(k)}:${canonical(v)}`).join(",")}}`;
  return JSON.stringify(value)??"null";
}
const payloadKey=(key:"requestKey"|"recipientHash"|"submissionHash"|"ipHash",value:string)=>sql`${notifDispatchLog.payload}->>${sql.raw(`'${key}'`)} = ${value}`;
const keyFilter=sql`${notifDispatchLog.templateKey}='transactional_request_receipt_v1'`;
const liveAttemptStatuses=["queued","processing","accepted","failed"];
async function lock(tx:Query,key:string){await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`receipt:${key}`}, 0))`);}
interface Input {kind:ReceiptKind;sourceId:number;reference:string;userId:number|null;guestEmail?:string|null;language?:unknown;ip?:string|null;submissionHash?:string;submissionVersion?:string}
interface StoredPayload {kind:ReceiptKind;sourceId:number;reference:string;requestKey:string;recipientHash?:string;submissionHash?:string;ipHash?:string;account:boolean}
function validPayload(p:unknown):p is StoredPayload{
  if(!p||typeof p!=="object")return false;
  const m=p as StoredPayload;
  return receiptKinds.includes(m.kind)&&Number.isSafeInteger(m.sourceId)&&m.sourceId>0&&isReceiptReference(m.reference)&&typeof m.account==="boolean"&&typeof m.requestKey==="string";
}
async function recipientFor(tx:Pick<Query,"select">,input:{userId:number|null;guestEmail?:string|null}){
  if(input.userId===null)return emailAddress(input.guestEmail);
  const [u]=await tx.select({email:users.email,status:users.status}).from(users).where(eq(users.id,input.userId)).limit(1);
  return u&&isActiveStatus(u.status)?emailAddress(u.email):null;
}
const receiptCategory:Record<ReceiptKind,string>={support:"support",partner:"compte",investor:"compte",pro:"compte",insurance:"compte",quote:"documents",breakdown:"reservations",consignment:"annonces",administrative:"documents",advertising:"marketing",history:"documents",transport:"reservations",rental_location:"reservations",vehicle_visit:"reservations",rental_application:"reservations",installments:"paiement"};
async function allowedByPreference(tx:Pick<Query,"select">,userId:number|null,kind:ReceiptKind){
  if(userId===null)return true;
  const [prefs]=await tx.select({enabled:notifUserPreferences.emailEnabled,muted:notifUserPreferences.mutedCategories}).from(notifUserPreferences).where(eq(notifUserPreferences.userId,userId)).limit(1);
  return !prefs||(prefs.enabled&&!prefs.muted.includes(receiptCategory[kind]));
}
async function languageFor(tx:Pick<Query,"select">,input:{userId:number|null;language?:unknown}){
  // The chosen interface language is stored by Language OS on authenticated accounts;
  // guest interface cookie is passed by the request router. All nine explicit
  // selector languages have fixed templates. Never derive language from country.
  const chosen=selectedReceiptLanguage(input.language);if(chosen)return chosen;
  if(input.userId){const [pref]=await tx.select({language:languageUserPreferences.preferredLanguage}).from(languageUserPreferences).where(eq(languageUserPreferences.userId,input.userId)).limit(1);return receiptLanguage(pref?.language);}
  return "fr" as const;
}
/** Durable reservation, atomic with the creation transaction where available.
 * One claim per business row, with optional submission version for a re-submission.
 * No address, free text, form contents or personal documents enter the notification log.
 */
export async function queueRequestReceipt(tx:ReceiptTx,input:Input):Promise<number|null>{
  if(!receiptKinds.includes(input.kind)||!isReceiptReference(input.reference)||!Number.isSafeInteger(input.sourceId)||input.sourceId<=0)return null;
  const requestKey=`${input.kind}:${input.sourceId}${input.submissionVersion?`:${input.submissionVersion}`:""}`;
  await lock(tx,requestKey);
  const [prior]=await tx.select({id:notifDispatchLog.id}).from(notifDispatchLog).where(and(keyFilter,payloadKey("requestKey",requestKey))).limit(1);
  if(prior)return null;
  const recipient=await recipientFor(tx,input);
  const recipientDigest=recipient?emailHash(recipient):undefined;
  const ipDigest=input.userId===null&&input.ip?hash("guest-ip",input.ip):undefined;
  const language=await languageFor(tx,input);
  const payload:StoredPayload={kind:input.kind,sourceId:input.sourceId,reference:input.reference,requestKey,account:input.userId!==null,...(recipientDigest?{recipientHash:recipientDigest}:{}),...(ipDigest?{ipHash:ipDigest}:{}),...(input.submissionHash?{submissionHash:input.submissionHash}:{})};
  let error=recipient?(await allowedByPreference(tx,input.userId,input.kind)?null:"email_preference_disabled"):"no_valid_address";
  if(recipientDigest&&!error){
    // Lock in fixed global→recipient→IP order across all workers. The public
    // form continues to create the requested dossier even when an email is limited.
    await lock(tx,"global");await lock(tx,`recipient:${recipientDigest}`);if(ipDigest)await lock(tx,`ip:${ipDigest}`);
    const recent=and(keyFilter,gt(notifDispatchLog.createdAt,new Date(Date.now()-HOUR)),inArray(notifDispatchLog.status,liveAttemptStatuses));
    const count=async(extra?:ReturnType<typeof payloadKey>)=>Number((await tx.select({n:sql<number>`count(*)::int`}).from(notifDispatchLog).where(and(recent,extra)))[0]?.n??0);
    if(await count()>=120||await count(payloadKey("recipientHash",recipientDigest))>=4||(ipDigest&&await count(payloadKey("ipHash",ipDigest))>=30))error="receipt_rate_limited";
  }
  const [entry]=await tx.insert(notifDispatchLog).values({userId:input.userId,templateKey:REQUEST_RECEIPT_KEY,channel:"email",language,status:error?"skipped":"queued",error,payload}).returning({id:notifDispatchLog.id});
  return error?null:entry.id;
}
export async function safeQueueRequestReceipt(tx:ReceiptTx,input:Input){
  // A mail/log failure must never invalidate a successful business persistence.
  try {return await tx.transaction(inner=>queueRequestReceipt(inner,input));}catch{return null;}
}

/** A bounded replay window for public submission retries. Identical submitted
 * payload + owner/guest contact within 120s returns the same saved dossier.
 * No reference or id is exposed by email-address-only lookup. */
export async function persistRequestWithReceipt<T extends {id:number}>(input:{kind:ReceiptKind;userId:number|null;guestEmail?:string|null;language?:unknown;ip?:string|null;fingerprint:unknown},create:(tx:ReceiptTx)=>Promise<T>,load:(tx:ReceiptTx,id:number)=>Promise<T|undefined>,describe:(row:T)=>{reference:string}){
  const fingerprint=hash("submission",canonical([input.kind,input.userId,input.userId===null?input.guestEmail?.toLowerCase():null,input.fingerprint]));
  const result=await db.transaction(async(tx)=>{
    // Keep this infrastructure read in a savepoint. If the receipt journal
    // is temporarily unavailable, the underlying request can still be recorded.
    const existing=await tx.transaction(async inner=>{
      await lock(inner,`submission:${fingerprint}`);
      return (await inner.select({payload:notifDispatchLog.payload,userId:notifDispatchLog.userId}).from(notifDispatchLog).where(and(keyFilter,payloadKey("submissionHash",fingerprint),gt(notifDispatchLog.createdAt,new Date(Date.now()-2*MINUTE)))).limit(1))[0];
    }).catch(()=>undefined);
    if(validPayload(existing?.payload)&&existing.payload.kind===input.kind&&existing.userId===input.userId&&existing.payload.account===(input.userId!==null)){
      const row=await load(tx,existing.payload.sourceId);
      if(row)return {row,created:false,receiptId:null};
    }
    const row=await create(tx);
    const receiptId=await safeQueueRequestReceipt(tx,{...input,sourceId:row.id,reference:describe(row).reference,submissionHash:fingerprint});
    return {row,created:true,receiptId};
  });
  kickRequestReceipt(result.receiptId);
  return {row:result.row,created:result.created};
}

/** No private admin URL is ever generated. The source must still exist and
 * belong to its original account; guests are matched against the stored address.
 * Only minimum fields are queried, not entire support/insurance dossiers. */
async function recoverRecipient(payload:StoredPayload,userId:number|null):Promise<string|null>{
  let owner:number|null|undefined;let guestEmail:string|null|undefined;let reference:string|undefined;
  const id=payload.sourceId;
  switch(payload.kind){
    case "support": {const [r]=await db.select({userId:supportTickets.userId,email:supportTickets.contactEmail}).from(supportTickets).where(eq(supportTickets.id,id)).limit(1);owner=r?.userId;guestEmail=r?.email;reference=`SUP-${id}`;break;}
    case "partner":case "investor": {const [r]=await db.select({userId:partnerApplications.userId,email:partnerApplications.contactEmail,reference:partnerApplications.reference,profession:partnerApplications.profession}).from(partnerApplications).where(eq(partnerApplications.id,id)).limit(1);if(r&&(r.profession==="investisseur")!==(payload.kind==="investor"))return null;owner=r?.userId;guestEmail=r?.email;reference=r?.reference;break;}
    case "insurance":{const [r]=await db.select({userId:insuranceQuoteRequests.userId,email:insuranceQuoteRequests.contactEmail,reference:insuranceQuoteRequests.reference}).from(insuranceQuoteRequests).where(eq(insuranceQuoteRequests.id,id)).limit(1);owner=r?.userId;guestEmail=r?.email;reference=r?.reference;break;}
    case "pro":{const [r]=await db.select({userId:proAccountApplications.userId,submittedAt:proAccountApplications.submittedAt}).from(proAccountApplications).where(eq(proAccountApplications.id,id)).limit(1);if(!r?.submittedAt)return null;owner=r.userId;reference=`PRO-${id}`;break;}
    case "quote":{const [r]=await db.select({userId:devisGarageRequests.userId}).from(devisGarageRequests).where(eq(devisGarageRequests.id,id)).limit(1);owner=r?.userId;reference=`DEV-${id}`;break;}
    case "breakdown":{const [r]=await db.select({userId:breakdownRequests.clientId}).from(breakdownRequests).where(eq(breakdownRequests.id,id)).limit(1);owner=r?.userId;reference=`DEP-${id}`;break;}
    case "consignment":{const [r]=await db.select({userId:depotVente.clientId}).from(depotVente).where(eq(depotVente.id,id)).limit(1);owner=r?.userId;reference=`DV-${id}`;break;}
    case "administrative":{const [r]=await db.select({userId:cgDossiers.clientId,reference:cgDossiers.reference}).from(cgDossiers).where(eq(cgDossiers.id,id)).limit(1);owner=r?.userId;reference=r?.reference;break;}
    case "advertising":{const [r]=await db.select({userId:pubRequests.userId,email:pubRequests.contactEmail}).from(pubRequests).where(eq(pubRequests.id,id)).limit(1);owner=r?.userId;guestEmail=r?.email;reference=`PUB-${id}`;break;}
    case "history":{const [r]=await db.select({userId:vehicleReports.userId}).from(vehicleReports).where(eq(vehicleReports.id,id)).limit(1);owner=r?.userId;reference=`HIST-${id}`;break;}
    case "transport":{const [r]=await db.select({userId:transportBookings.clientId}).from(transportBookings).where(eq(transportBookings.id,id)).limit(1);owner=r?.userId;reference=`TR-${id}`;break;}
    case "rental_location":{const [r]=await db.select({userId:serviceTracking.userId,reference:serviceTracking.reference}).from(serviceTracking).where(and(eq(serviceTracking.id,id),eq(serviceTracking.serviceType,"location"))).limit(1);owner=r?.userId;reference=r?.reference??undefined;break;}
    case "vehicle_visit":{const [r]=await db.select({userId:bookings.userId}).from(bookings).where(and(eq(bookings.id,id),eq(bookings.type,"test_drive"))).limit(1);owner=r?.userId;reference=`VIS-${id}`;break;}
    case "rental_application":{const [r]=await db.select({userId:rentalApplications.userId,status:rentalApplications.status}).from(rentalApplications).where(eq(rentalApplications.id,id)).limit(1);if(r?.status==="draft")return null;owner=r?.userId;reference=`LOC-D-${id}`;break;}
    case "installments":{const [r]=await db.select({userId:installmentRequests.clientId}).from(installmentRequests).where(eq(installmentRequests.id,id)).limit(1);owner=r?.userId;reference=`PF-${id}`;break;}
  }
  if(owner===undefined||owner!==userId||payload.account!==(userId!==null)||reference!==payload.reference)return null;
  const recipient=await recipientFor(db,{userId,guestEmail});
  return recipient&&emailHash(recipient)===payload.recipientHash?recipient:null;
}
/** A queued receipt is claimed once before I/O. Both concurrent requests and
 * later ticks lose the atomic UPDATE. Never retry a failed or uncertain send. */
export async function sendQueuedRequestReceipt(id:number,mail:Mail=transactionalMail()){
  const [entry]=await db.update(notifDispatchLog).set({status:"processing"}).where(and(eq(notifDispatchLog.id,id),keyFilter,eq(notifDispatchLog.status,"queued"),gt(notifDispatchLog.createdAt,new Date(Date.now()-HOUR)))).returning();
  if(!entry)return false;
  let status="failed",error="provider_not_confirmed";let sentAt:Date|null=null;
  try{
    if(!mail.available)error="transport_unavailable";
    else if(!validPayload(entry.payload))error="invalid_receipt";
    else if(!await allowedByPreference(db,entry.userId,entry.payload.kind))error="email_preference_disabled";
    else{
      const recipient=await recoverRecipient(entry.payload,entry.userId);
      if(!recipient)error="recipient_changed_or_missing";
      else{
        const {subject,html}=receiptContent(entry.payload.kind,entry.payload.reference,entry.payload.account,receiptLanguage(entry.language),entry.payload.sourceId);
        if(await mail.send(recipient,subject,html,{requestReceipt:true})){status="accepted";error="";sentAt=new Date();}
      }
    }
  }catch{error="provider_not_confirmed";}
  await db.update(notifDispatchLog).set({status,error:error||null,sentAt}).where(and(eq(notifDispatchLog.id,id),keyFilter,eq(notifDispatchLog.status,"processing")));
  return status==="accepted";
}
export function kickRequestReceipt(id:number|null){if(id!==null)void sendQueuedRequestReceipt(id).catch(()=>{});}
/** Recover only never-claimed rows after a restart. No stale or ambiguous
 * delivery resumes, no historical Notification OS or marketing queue consumed. */
let ticking=false;
export async function tickRequestReceipts(){
  if(ticking)return; ticking=true;
  try{
    const cutoff=new Date(Date.now()-HOUR);
    await db.update(notifDispatchLog).set({status:"failed",error:"receipt_expired"}).where(and(keyFilter,eq(notifDispatchLog.status,"queued"),lt(notifDispatchLog.createdAt,cutoff)));
    // Claims are made only during the first hour; never mark an active attempt
    // expired near that boundary, and never retry a process-crash ambiguity.
    await db.update(notifDispatchLog).set({status:"failed",error:"attempt_unconfirmed"}).where(and(keyFilter,eq(notifDispatchLog.status,"processing"),lt(notifDispatchLog.createdAt,new Date(Date.now()-2*HOUR))));
    const rows=await db.select({id:notifDispatchLog.id}).from(notifDispatchLog).where(and(keyFilter,eq(notifDispatchLog.status,"queued"),gt(notifDispatchLog.createdAt,cutoff))).orderBy(notifDispatchLog.id).limit(10);
    for(const row of rows)await sendQueuedRequestReceipt(row.id).catch(()=>{});
    // Expire only short-lived HMACs; operational status, reference, and source row remain.
    await db.execute(sql`update ${notifDispatchLog} set payload = payload - 'recipientHash' - 'submissionHash' - 'ipHash' where template_key=${REQUEST_RECEIPT_KEY} and created_at<${new Date(Date.now()-48*HOUR)} and (payload ? 'recipientHash' or payload ? 'submissionHash' or payload ? 'ipHash')`);
  }finally{ticking=false;}
}
