import assert from "node:assert/strict";
import { and, eq, sql } from "drizzle-orm";
import {db,pool} from "../../db.js";
import {users,supportTickets,annonces,transportCompanies} from "../../schema.js";
import {notifDispatchLog,notifUserPreferences} from "../index.js";
import {languageUserPreferences} from "../../language-os/index.js";
import {upsertCountry} from "../../country-os/index.js";
import {supportRouter} from "../../routers/support.js";
import {partnerEngineRouter} from "../../partner-engine/index.js";
import {insuranceEngineRouter} from "../../insurance-engine/index.js";
import {marketingRouter} from "../../routers/marketing.js";
import {devisRouter} from "../../routers/devis.js";
import {depannageRouter} from "../../routers/depannage.js";
import {proAccountRouter,seedProAccountRules} from "../../pro-account/index.js";
import {seedProPortal} from "../../pro-portal/index.js";
import {depotVenteRouter} from "../../routers/depotvente.js";
import {carteGriseRouter} from "../../routers/cartegrise.js";
import {historiqueRouter} from "../../routers/historique.js";
import {transportRouter} from "../../routers/transport.js";
import {reservationsRouter} from "../../routers/reservations.js";
import {rentalApplicationsRouter} from "../../routers/rentalApplications.js";
import {installmentsRouter} from "../../routers/installments.js";
import {queueRequestReceipt,sendQueuedRequestReceipt,tickRequestReceipts} from "../request-receipts.js";
import {REQUEST_RECEIPT_KEY} from "../request-receipt-content.js";
import type {Context} from "../../trpc.js";
const u=new URL(process.env.DATABASE_URL||"http://invalid");
assert.ok(["localhost","127.0.0.1"].includes(u.hostname)&&(u.port==="55432"||(u.port==="5432"&&u.username==="univers_test"&&u.password==="disposable_ci_fixture"&&u.pathname==="/request_receipts_fixture")),"Test requires isolated fixture");
// No configured production transport may run here. Use the actual HTTP path
// with a hermetic mock at the fetch boundary, including every asynchronous tick.
Object.assign(process.env,{TRANSACTIONAL_EMAIL_TRANSPORT:"resend",TRANSACTIONAL_EMAIL_ENABLED:"true",TRANSACTIONAL_RESEND_API_KEY:"re_receipt_test_fixture",TRANSACTIONAL_RESEND_FROM:"receipt@auth.mkapms.fr",TRANSACTIONAL_RESEND_DOMAIN_VERIFIED:"true",TRANSACTIONAL_RESEND_TRACKING_DISABLED:"true",SMTP_USER:"",SMTP_PASS:""});
const sent: {to:string[];subject:string;html:string;headers:Record<string,string>}[]=[];
const originalFetch=globalThis.fetch;
globalThis.fetch=async(url,init)=>{
 assert.equal(url,"https://api.resend.com/emails");
 const body=JSON.parse(String(init?.body));assert.equal(body.to.length,1);assert.match(body.to[0],/@example\.invalid$/);
 assert.deepEqual(body.headers,{"Auto-Submitted":"auto-generated","X-Auto-Response-Suppress":"All"});
 sent.push(body);
 if(body.to[0]==="failed@example.invalid")return new Response(null,{status:500});
 return Response.json({id:"12345678-1234-1234-1234-123456789abc"});
};
const makeCtx=(uid:number|null,language?:string)=>({req:{headers:{},cookies:language?{mkapms_lang:language}:{},ip:"127.0.0.1"} as never,res:{} as never,user:uid?{uid,role:"user",email:uid===900911?"account@example.invalid":uid===900912?"other@example.invalid":`fixture-${uid}@example.invalid`}:null}) as Context;
const guest=supportRouter.createCaller(makeCtx(null,"en"));const owner=supportRouter.createCaller(makeCtx(900911));
const base={contactNom:"PRIVATE-NAME",contactEmail:"guest@example.invalid",sujet:"PRIVATE-SUBJECT",message:"PRIVATE-BODY"};
const wait=async(fn:()=>Promise<boolean>,message:string)=>{for(let i=0;i<100;i++){if(await fn())return;await new Promise(r=>setTimeout(r,25));}assert.fail(message);};
const log=async(reference:string)=> (await db.select().from(notifDispatchLog).where(and(eq(notifDispatchLog.templateKey,REQUEST_RECEIPT_KEY),sql`payload->>'reference'=${reference}`)).limit(1))[0];
const settled=async(reference:string)=>{await wait(async()=>{const l=await log(reference);return !!l&&["accepted","failed","skipped"].includes(l.status);},`Missing settled receipt ${reference}`);return (await log(reference))!;};
try{
 await db.insert(users).values([{id:900911,email:"account@example.invalid",name:"Fixture account"},{id:900912,email:"other@example.invalid",name:"Fixture other"},...Array.from({length:10},(_,i)=>({id:900913+i,email:`fixture-${900913+i}@example.invalid`,name:`Fixture ${i}`}))]);
 await db.insert(languageUserPreferences).values({userId:900911,preferredLanguage:"en"});
 // Fully persisted public entry, concurrency/retry one dossier + one mail.
 const [first,replay]=await Promise.all([guest.submit(base),guest.submit(base)]);
 assert.equal(first.id,replay.id);const r=await settled(`SUP-${first.id}`);assert.equal(r.status,"accepted");
 assert.equal(sent.filter(s=>s.subject.includes(`[SUP-${first.id}]`)).length,1);
 const guestMail=sent.find(s=>s.subject.includes(`[SUP-${first.id}]`))!;assert.match(guestMail.subject,/Your request/);assert.doesNotMatch(guestMail.html,/dossier\//);assert.match(guestMail.html,/https:\/\/www.mkapms.fr\/aide"/);
 assert.doesNotMatch(JSON.stringify(r.payload),/guest@example.invalid|PRIVATE-NAME|PRIVATE-SUBJECT|PRIVATE-BODY|127\.0\.0\.1/);assert.doesNotMatch(guestMail.html,/PRIVATE-/);
 assert.equal(r.userId,null);assert(r.sentAt);
 const beforeInvalid=sent.length;await assert.rejects(guest.submit({...base,contactEmail:"not email"}));assert.equal(sent.length,beforeInvalid);
 // Authenticated request goes to existing account address, never alternate form contact.
 const auth=await owner.submit({...base,contactEmail:"spoof@example.invalid"});const al=await settled(`SUP-${auth.id}`);assert.equal(al.status,"accepted");
 const authMail=sent.find(s=>s.subject.includes(`[SUP-${auth.id}]`))!;assert.deepEqual(authMail.to,["account@example.invalid"]);assert.match(authMail.html,new RegExp(`/aide/dossier/${auth.id}`));assert.match(authMail.subject,/Your request/);
 await assert.rejects(supportRouter.createCaller(makeCtx(900912)).myDetail({id:auth.id}));
 // Other actual public forms use their own persisted business reference.
 const investor=await partnerEngineRouter.createCaller(makeCtx(null,"fr")).candidater({companyName:"Fixture investor",profession:"investisseur",countryCode:"GN",services:[],contactEmail:"investor@example.invalid",message:"PRIVATE-INVESTMENT"});
 assert.equal((await settled(investor.reference)).status,"accepted");assert.match(sent.find(x=>x.subject.includes(investor.reference))!.html,/Candidature investisseur/);assert.doesNotMatch(JSON.stringify(sent),/PRIVATE-INVESTMENT/);
 await upsertCountry({code:"FR",nameFr:"France (fixture)",defaultCurrency:"EUR",active:true});
 const partner=await partnerEngineRouter.createCaller(makeCtx(null,"fr")).candidater({companyName:"Fixture partner",profession:"garage",countryCode:"FR",services:[],contactEmail:"partner@example.invalid",message:"PRIVATE-PARTNER"});
 assert.equal((await settled(partner.reference)).status,"accepted");assert.match(sent.find(x=>x.subject.includes(partner.reference))!.html,/Candidature partenaire/);assert.doesNotMatch(JSON.stringify(sent),/PRIVATE-PARTNER/);
 const insurance=await insuranceEngineRouter.createCaller(makeCtx(null,"fr")).demanderDevis({countryCode:"GN",formula:"tiers",usage:"personnel",contactEmail:"insurance@example.invalid",message:"PRIVATE-INSURANCE"});
 assert.equal((await settled(insurance.reference)).status,"accepted");assert.doesNotMatch(sent.find(x=>x.subject.includes(insurance.reference))!.html,/PRIVATE-INSURANCE|couverture confirmée|transmise/);
 const ad=await marketingRouter.createCaller(makeCtx(null,"fr")).createPubRequest({entreprise:"Fixture annonce",type:"service",emplacement:"accueil",contactName:"PRIVATE-AD",contactEmail:"ad@example.invalid",contactPhone:"0000000000",contentType:"lien",linkUrl:"https://example.invalid"});
 assert.equal((await settled(`PUB-${ad.id}`)).status,"accepted");assert.doesNotMatch(sent.find(x=>x.subject.includes(`[PUB-${ad.id}]`))!.html,/PRIVATE-AD|example.invalid/);
 // Authenticated quote/breakdown route persistence, independent email path.
 const quote=await devisRouter.createCaller(makeCtx(900912)).create({contactNom:"Fixture",contactEmail:"not-account@example.invalid",typeIntervention:"PRIVATE-REPAIR",photos:[],devisType:"main_oeuvre"});
 assert.equal((await settled(`DEV-${quote.id}`)).status,"accepted");
 assert.deepEqual(sent.find(x=>x.subject.includes(`[DEV-${quote.id}]`))!.to,["other@example.invalid"]);
 const dep=await depannageRouter.createCaller(makeCtx(900912)).createRequest({countryCode:"GN",urgent:true,adresse:"PRIVATE-ADDRESS"});
 assert.equal((await settled(`DEP-${dep.id}`)).status,"accepted");assert.doesNotMatch(JSON.stringify(sent),/PRIVATE-REPAIR|PRIVATE-ADDRESS/);
 // Real remaining service entrypoints; drafts and rejected inputs do not mail.
 await seedProPortal();await seedProAccountRules();
 const pro=proAccountRouter.createCaller(makeCtx(900913,"fr"));
 const draft=await pro.save({professionCode:"garage",countryCode:"FR",contactEmail:"draft@example.invalid"});
 assert.equal((await pro.submit()).ok,false);assert.equal(await log(`PRO-${draft.id}`),undefined);
 const requirements=await pro.requirements({professionCode:"garage",countryCode:"FR"});
 const full=await pro.save({professionCode:"garage",countryCode:"FR",contactFirstName:"Fixture",contactLastName:"Fixture",contactEmail:"draft@example.invalid",contactPhone:"0000000",legalName:"Fixture",legalForm:"Fixture",registrationNumber:"Fixture",vatNumber:"Fixture",addressLine:"Fixture",city:"Fixture",postalCode:"Fixture",website:"https://example.invalid",termsAccepted:true,documents:requirements.requiredDocs.map((label,i)=>({key:`doc-${i}`,label,status:"fourni",url:"data:application/pdf;base64,JVBERg=="}))});
 assert.equal((await pro.submit()).ok,true);assert.equal((await pro.submit()).ok,true);assert.equal((await settled(`PRO-${full.id}`)).status,"accepted");assert.equal(sent.filter(s=>s.subject.includes(`[PRO-${full.id}]`)).length,1);
 const consignment=await depotVenteRouter.createCaller(makeCtx(900914)).create({marque:"Fixture",modele:"Fixture",photos:[]});assert.equal((await settled(`DV-${consignment.id}`)).status,"accepted");
 const cg=carteGriseRouter.createCaller(makeCtx(900914));const administrative=await cg.createDossier({type:"carte_grise",notes:"PRIVATE-ADMINISTRATIVE"});assert.equal((await settled(administrative.reference)).status,"accepted");
 const cat=await cg.catalogue({countryCode:"GN"});const firstDemarche=cat.demarches.find(x=>!x.proUniquement&&x.code!=="importation-vehicule")!;
 const submitted=await cg.deposerDemarche({code:firstDemarche.code,countryCode:"GN",marque:"Fixture",option:firstDemarche.options?.valeurs[0],notes:"Demande fictive de plus de dix caractères",pieces:[]});assert.equal((await settled(submitted.reference)).status,"accepted");
 const report=await historiqueRouter.createCaller(makeCtx(900915)).requestReport({searchType:"plate",searchValue:"PRIVATE-PLATE",countryCode:"FR"});assert.equal((await settled(`HIST-${report.id}`)).status,"accepted");
 const [company]=await db.insert(transportCompanies).values({ownerId:900916,nom:"Fixture VTC",active:true}).returning();const transport=await transportRouter.createCaller(makeCtx(900915)).book({companyId:company.id,depart:"PRIVATE-LOCATION",arrivee:"PRIVATE-DESTINATION"});assert.equal((await settled(`TR-${transport.id}`)).status,"accepted");
 const [car]=await db.insert(annonces).values({ownerId:900916,titre:"Fixture car",marque:"Fixture",modele:"Fixture",type:"location",status:"publiee"}).returning();
 const booking=reservationsRouter.createCaller(makeCtx(900917));const loc=await booking.requestLocation({univers:"location",vehiculeRef:String(car.id),vehiculeTitre:"Fixture"});assert.equal((await settled(loc.reference)).status,"accepted");
 const visit=await booking.demanderVisite({annonceId:car.id,mode:"visio",date:"2027-01-03",creneau:"11:00"});assert.equal((await settled(`VIS-${visit.id}`)).status,"accepted");
 const rental=rentalApplicationsRouter.createCaller(makeCtx(900918));const rentDraft=await rental.create({vehicleId:car.id});assert.equal(await log(`LOC-D-${rentDraft.id}`),undefined);
 await assert.rejects(rentalApplicationsRouter.createCaller(makeCtx(900919)).submit({id:rentDraft.id}));
 await Promise.all([rental.submit({id:rentDraft.id}),rental.submit({id:rentDraft.id})]);assert.equal((await settled(`LOC-D-${rentDraft.id}`)).status,"accepted");assert.equal(sent.filter(s=>s.subject.includes(`[LOC-D-${rentDraft.id}]`)).length,1);
 const installment=await installmentsRouter.createCaller(makeCtx(900919)).request({montantTotal:376.5,nbEcheances:3,apport:0,isPro:false});assert.equal((await settled(`PF-${installment.id}`)).status,"accepted");
 assert.doesNotMatch(JSON.stringify(sent),/PRIVATE-PLATE|PRIVATE-ADMINISTRATIVE|PRIVATE-LOCATION|PRIVATE-DESTINATION|376.5/);
 // Existing per-account opt-out remains authoritative, no mail sent even though
 // the new business request is real and visible in the account.
 await db.insert(notifUserPreferences).values({userId:900920,emailEnabled:false});
 const disabled=await supportRouter.createCaller(makeCtx(900920)).submit({...base,contactEmail:"unused@example.invalid"});assert.equal((await settled(`SUP-${disabled.id}`)).error,"email_preference_disabled");assert.equal(sent.filter(x=>x.to[0]==="fixture-900920@example.invalid").length,0);
 // Explicit interface cookie and persisted account preference select the actual language,
 // never country. Invalid cookie falls back to the stored explicit preference.
 const spanish=await supportRouter.createCaller(makeCtx(null,"es")).submit({...base,contactEmail:"spanish@example.invalid"});assert.equal((await settled(`SUP-${spanish.id}`)).language,"es");assert.match(sent.find(x=>x.subject.includes(`[SUP-${spanish.id}]`))!.subject,/Hemos recibido su solicitud/);
 await db.insert(languageUserPreferences).values({userId:900921,preferredLanguage:"zh"});
 const chinese=await supportRouter.createCaller(makeCtx(900921,"invalid")).submit({...base,contactEmail:"unused@example.invalid"});assert.equal((await settled(`SUP-${chinese.id}`)).language,"zh");assert.match(sent.find(x=>x.subject.includes(`[SUP-${chinese.id}]`))!.subject,/我们已收到您的申请/);
 // Provider failure is never reported as accepted and no automatic repeat.
 const failure=await guest.submit({...base,contactEmail:"failed@example.invalid"});const failed=await settled(`SUP-${failure.id}`);
 assert.equal(failed.status,"failed");assert.equal(failed.error,"provider_not_confirmed");assert.equal(failed.sentAt,null);
 assert.equal(await sendQueuedRequestReceipt(failed.id),false);await tickRequestReceipts();assert.equal(sent.filter(x=>x.to[0]==="failed@example.invalid").length,1);
 // Direct queue duplicate and provider claim race; scope exact immutable source.
 const receiptId=await db.transaction(async tx=>{const [source]=await tx.insert(supportTickets).values({contactNom:"Fixture",contactEmail:"race@example.invalid",sujet:"Fixture",message:"Fixture"}).returning();const i={kind:"support" as const,sourceId:source.id,reference:`SUP-${source.id}`,userId:null,guestEmail:source.contactEmail};const id=await queueRequestReceipt(tx,i);assert(id);assert.equal(await queueRequestReceipt(tx,i),null);return id;});
 const attempts=await Promise.all([sendQueuedRequestReceipt(receiptId),sendQueuedRequestReceipt(receiptId)]);assert.equal(attempts.filter(Boolean).length,1);assert.equal(sent.filter(x=>x.to[0]==="race@example.invalid").length,1);
 // Wrong owner cannot cause mail to another registered account.
 const wrong=await db.transaction(async tx=>{const [s]=await tx.insert(supportTickets).values({userId:900911,contactNom:"Fixture",contactEmail:"account@example.invalid",sujet:"Fixture",message:"Fixture"}).returning();return queueRequestReceipt(tx,{kind:"support",sourceId:s.id,reference:`SUP-${s.id}`,userId:900912});});assert(wrong);assert.equal(await sendQueuedRequestReceipt(wrong),false);
 const [wrongRow]=await db.select().from(notifDispatchLog).where(eq(notifDispatchLog.id,wrong));assert.equal(wrongRow.error,"recipient_changed_or_missing");
 // Limit across distinct legitimate persisted requests, not dropping the requests.
 const rateIds:number[]=[];for(let i=0;i<5;i++){const x=await guest.submit({...base,contactEmail:"limited@example.invalid",message:`Request ${i}`});rateIds.push(x.id);await settled(`SUP-${x.id}`);}
 assert.equal(new Set(rateIds).size,5);assert.equal(sent.filter(x=>x.to[0]==="limited@example.invalid").length,4);assert.equal((await log(`SUP-${rateIds[4]}`))?.error,"receipt_rate_limited");
 // Old unrelated queued Notification OS rows must never become unsolicited mail.
 const [old]=await db.insert(notifDispatchLog).values({userId:900911,templateKey:"old_unrelated",channel:"email",status:"queued",payload:{rendered:"PRIVATE-OLD",subject:"OLD"}}).returning();
 await tickRequestReceipts();assert.equal((await db.select().from(notifDispatchLog).where(eq(notifDispatchLog.id,old.id)))[0]?.status,"queued");assert.doesNotMatch(JSON.stringify(sent),/PRIVATE-OLD/);
 console.log("PASS: real PostgreSQL migrated form persistence; guests/accounts, public and authenticated entrypoints, valid submissions and drafts, truthful chosen languages, source ownership, privacy, dedupe/race, failure and anti-abuse, legacy queue untouched. No real email.");
}finally{globalThis.fetch=originalFetch;await pool.end();}
