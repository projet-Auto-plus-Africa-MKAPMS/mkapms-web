/** PostgreSQL disposable fixture only. No SMTP connection. */
import assert from "node:assert/strict";
import {eq,and} from "drizzle-orm";
import {db} from "../../db.js";
import {emailCampaigns as campaigns,emailCampaignRecipients as recipients,newsletterSubscribers as subscribers} from "../../schema.js";
import {prepareCampaign,createCampaign,confirmSend,sendCampaignBatch,refreshAudience,resumeCampaign} from "../campaign-engine.js";
import {requestNewsletter,confirmNewsletter,unsubscribeByToken} from "../newsletter-consent.js";
import {CONSENT_VERSION,CONSENT_PURPOSE} from "../marketing-consent-policy.js";
import {marketingMail,type MarketingMail} from "../marketing-mail.js";

async function main(){
  const url=new URL(process.env.DATABASE_URL??"");
  assert(["localhost","127.0.0.1","::1"].includes(url.hostname)&&url.pathname==="/test_marketing_consent","DB fixture isolée obligatoire");
  process.env.MARKETING_EMAIL_ENABLED="false";
  assert.equal(marketingMail().available,false);
  const config={MARKETING_EMAIL_ENABLED:"true",MARKETING_SMTP_HOST:"smtp.example.invalid",MARKETING_SMTP_USER:"fixture",MARKETING_SMTP_PASS:"fixture",MARKETING_SMTP_FROM:"fixture@example.invalid",MARKETING_SMTP_PORT:"587",MARKETING_PUBLIC_URL:"https://www.mkapms.fr",MARKETING_LEGAL_NAME:"Entreprise fictive",MARKETING_POSTAL_ADDRESS:"Adresse de test non réelle"};
  assert.equal(marketingMail(config).available,true);
  for(const key of ["MARKETING_PUBLIC_URL","MARKETING_LEGAL_NAME","MARKETING_POSTAL_ADDRESS"])assert.equal(marketingMail({...config,[key]:""}).available,false);
  assert.equal(marketingMail({...config,MARKETING_PUBLIC_URL:"http://www.mkapms.fr"}).available,false);
  const marker="qa-newsletter-"+Date.now(), emails=Array.from({length:6},(_,i)=>marker+"-"+i+"@example.invalid");
  const sends:{to:string;subject:string;html:string}[]=[];
  let outcome:"accepted"|"failed"|"uncertain"="accepted";
  const fake:MarketingMail={available:true,base:"https://www.mkapms.fr",legalName:"Entreprise fictive",postalAddress:"Adresse de test non réelle",async send(to,subject,html){assert(to.endsWith("@example.invalid"));sends.push({to,subject,html});return outcome;}};
  async function optIn(i:number){
    const response=await requestNewsletter({email:emails[i],source:"fixture",pays:"GN",langue:"fr",audienceRole:"pro"},"fixture-"+i,fake);
    assert.deepEqual(response,{ok:true,confirmationAvailable:true});
    const raw=sends.slice().reverse().find(v=>v.to===emails[i])?.html.match(/#confirmer=([A-Za-z0-9_-]{43})/)?.[1];
    assert(raw);return raw;
  }
  async function row(i:number){return (await db.select().from(subscribers).where(eq(subscribers.email,emails[i])))[0]!;}
  const segment={pays:"GN",langue:"fr",audienceRole:"pro"};
  const blocked=await requestNewsletter({email:emails[5],source:"fixture"},"fixture-disabled",marketingMail());
  assert.equal(blocked.confirmationAvailable,false);assert.equal(sends.length,0);
  const [unrecorded]=await db.select().from(subscribers).where(eq(subscribers.email,emails[5]));assert.equal(unrecorded,undefined);
  const firstRate=await optIn(5),secondRate=await optIn(5);const capped=sends.length;
  assert.deepEqual(await requestNewsletter({email:emails[5],source:"fixture"},"different-ip",fake),{ok:true,confirmationAvailable:true});assert.equal(sends.length,capped);
  assert.equal(await confirmNewsletter(firstRate),false);
  await db.update(subscribers).set({confirmationExpiresAt:new Date(Date.now()-1000)}).where(eq(subscribers.email,emails[5]));
  assert.equal(await confirmNewsletter(secondRate),false);assert.equal((await row(5)).active,false);
  // Legacy marked active, never grant after migration; pending not eligible.
  await db.insert(subscribers).values({email:emails[0],pays:"GN",langue:"fr",audienceRole:"pro",active:true,source:"legacy-fixture"});
  const link=await optIn(1);
  assert.equal((await row(1)).active,false);
  assert.notEqual((await row(1)).confirmationHash,link);
  assert.equal((await prepareCampaign(segment)).recipients,0);
  assert.equal(await confirmNewsletter(link),true);
  assert.equal(await confirmNewsletter(link),false);
  assert.equal((await row(1)).consentVersion,CONSENT_VERSION);
  assert.equal((await row(1)).consentPurpose,CONSENT_PURPOSE);
  assert.equal((await prepareCampaign({pays:"FR"})).recipients,0);
  assert.equal((await prepareCampaign({pays:"GN",audienceRole:"particulier"})).recipients,0);
  const previousSends=sends.length;
  await requestNewsletter({email:emails[1],source:"fixture",pays:"FR"},"fixture-repeat",fake);
  assert.equal(sends.length,previousSends);assert.equal((await row(1)).pays,"GN");
  const u1=(await row(1)).unsubscribeToken!;
  const c=await createCampaign({...segment,subject:"Fixture",message:"Aperçu"});
  assert.equal(c.totalRecipients,1);assert.equal(c.status,"draft");
  await assert.rejects(()=>confirmSend(c.id,c.audienceHash!,null,marketingMail(),false),e=>(e as any).code==="PRECONDITION_FAILED");
  // Same count but a different consent set invalidates the displayed draft.
  assert.equal(await unsubscribeByToken(u1),true);
  assert.equal(await unsubscribeByToken(u1),true);
  await requestNewsletter({email:emails[1],source:"fixture",pays:"GN",langue:"fr",audienceRole:"pro"},"fixture-repeat",fake);
  assert.equal((await row(1)).active,false);
  const l2=await optIn(2);assert.equal(await confirmNewsletter(l2),true);
  assert.equal((await prepareCampaign(segment)).recipients,1);
  await assert.rejects(()=>confirmSend(c.id,c.audienceHash!,null,fake,false),e=>(e as any).code==="CONFLICT");
  const fresh=await refreshAudience(c.id);
  const both=await Promise.all([confirmSend(c.id,fresh.audienceHash!,null,fake,false),confirmSend(c.id,fresh.audienceHash!,null,fake,false)]);
  assert.equal(both.filter(x=>x.started).length,1);
  const l3=await optIn(3);assert.equal(await confirmNewsletter(l3),true);
  // New opt-ins are not silently included; revoked snapshot rows are skipped.
  assert.equal(await unsubscribeByToken((await row(2)).unsubscribeToken!),true);
  const before=sends.length;
  await Promise.all([sendCampaignBatch(c.id,fake),sendCampaignBatch(c.id,fake)]);
  assert.equal(sends.length,before);
  const [done]=await db.select().from(campaigns).where(eq(campaigns.id,c.id));
  assert.equal(done.totalSkipped,1);assert.equal(done.status,"partial");
  // Transport response lost: uncertainty is recorded and never retried.
  const second=await createCampaign({...segment,subject:"Fixture2",message:"Test"});
  assert.equal(second.totalRecipients,1);
  await confirmSend(second.id,second.audienceHash!,null,fake,false);
  outcome="uncertain";
  const b=sends.length;
  await Promise.all([sendCampaignBatch(second.id,fake),sendCampaignBatch(second.id,fake)]);
  await sendCampaignBatch(second.id,fake);
  assert.equal(sends.length,b+1);
  assert(sends.at(-1)?.html.includes("Entreprise fictive"));assert(sends.at(-1)?.html.includes("Adresse de test non réelle"));assert(sends.at(-1)?.html.includes("#desabonner="));
  const [finished]=await db.select().from(campaigns).where(eq(campaigns.id,second.id));
  assert.equal(finished.totalUncertain,1);assert.equal(finished.totalSent,0);assert.equal(finished.status,"partial");
  await assert.rejects(()=>resumeCampaign(second.id,null,fake,false));
  // Stale claimed row is uncertain; resume only pending rows, never attempted one.
  const l4=await optIn(4);assert(await confirmNewsletter(l4));
  const third=await createCampaign({...segment,subject:"Fixture3",message:"Test"});
  assert.equal(third.totalRecipients,2);
  await confirmSend(third.id,third.audienceHash!,null,fake,false);
  await db.update(recipients).set({status:"sending",claimedAt:new Date(Date.now()-11*60000)}).where(and(eq(recipients.campaignId,third.id),eq(recipients.subscriberId,(await row(3)).id)));
  await resumeCampaign(third.id,null,fake,false);outcome="accepted";
  const prior=sends.length;await sendCampaignBatch(third.id,fake);assert.equal(sends.length,prior+1);assert.equal(sends.at(-1)?.to,emails[4]);
  const [final]=await db.select().from(campaigns).where(eq(campaigns.id,third.id));assert.equal(final.totalSent,1);assert.equal(final.totalUncertain,1);assert.equal(final.status,"partial");
  console.log("PASS confirmation unique, anciens actifs exclus, suppression, segmentation, empreinte audience, concurrence, reprise durable, transport fictif uniquement");
}
main().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)});
