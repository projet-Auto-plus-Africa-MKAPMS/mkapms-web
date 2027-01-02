/** PostgreSQL disposable fixture only. Stripe HMAC generated locally, no API or money. */
import assert from "node:assert/strict";
import { test } from "node:test";
import Stripe from "stripe";
import { and,eq } from "drizzle-orm";
const url=new URL(process.env.DATABASE_URL||"postgresql://invalid/invalid");
assert.equal(process.env.BUSINESS_ENGINE_TEST_DB,"disposable");
assert(["localhost","127.0.0.1","[::1]"].includes(url.hostname));
assert.equal(url.pathname,"/test_business_order_proof");
process.env.STRIPE_SECRET_KEY="sk_test_local_order_fixture";
process.env.STRIPE_WEBHOOK_SECRET="whsec_local_order_fixture_no_provider";
const {db,pool}=await import("../../db.js");
const {payments,users}=await import("../../schema.js");
const {orderItems,orderEngineAuditLog,orderStripePaymentReceipts}=await import("../schema.js");
const {handleStripeWebhook}=await import("../../stripeWebhook.js");
const {settleSignedVehicleOrderPayment}=await import("../stripe-settlement.js");
const stripe=new Stripe(process.env.STRIPE_SECRET_KEY);
let seq=0;
const make=async(review=false)=>{
 const n=++seq;const [owner]=await db.insert(users).values({email:`order-proof-${n}@fixture.invalid`,name:"Fixture only",...(review?{reviewScope:"intelligence"}:{})}).returning();
 const [order]=await db.insert(orderItems).values({reference:`PROOF-TEST-${n}`,annonceId:999001,supplierProfileId:999002,customerId:owner.id,totalAmount:"1000.00",depositAmount:"250.00",balanceAmount:"750.00",currency:"EUR"}).returning();
 const create=async(kind:"vehicule_sur_commande_acompte"|"vehicule_sur_commande_solde",amount:string)=>{const [p]=await db.insert(payments).values({userId:owner.id,type:kind.endsWith("acompte")?"society_acompte":"vehicle_purchase",amount,currency:"EUR",stripeSessionId:`cs_test_proof_${n}_${kind}`,metadata:{payment_kind:kind,orderItemId:order.id}}).returning();return p;};
 return {owner,order,deposit:await create("vehicule_sur_commande_acompte","250.00"),balance:await create("vehicule_sur_commande_solde","750.00")};
};
const eventFor=(f:Awaited<ReturnType<typeof make>>,which:"deposit"|"balance"="deposit",over:Record<string,unknown>={},type="checkout.session.completed")=>{
 const p=f[which],kind=which==="deposit"?"vehicule_sur_commande_acompte":"vehicule_sur_commande_solde";
 const session={id:p.stripeSessionId,object:"checkout.session",mode:"payment",status:"complete",payment_status:"paid",amount_total:Math.round(Number(p.amount)*100),currency:"eur",livemode:false,client_reference_id:String(f.owner.id),payment_intent:`pi_test_proof_${p.id}`,customer:null,metadata:{payment_id:String(p.id),user_id:String(f.owner.id),payment_kind:kind,orderItemId:String(f.order.id)},...over};
 return {id:`evt_test_proof_${p.id}_${type.replaceAll('.','_')}`,type,object:"event",created:Math.floor(Date.now()/1000),livemode:false,data:{object:session}} as unknown as Stripe.Event;
};
const dispatch=async(event:Stripe.Event,invalidSignature=false)=>{const payload=JSON.stringify(event);const sig=invalidSignature?"t=1,v1=bad":stripe.webhooks.generateTestHeaderString({payload,secret:process.env.STRIPE_WEBHOOK_SECRET!});let status=200;const res={status(code:number){status=code;return res;},send(){return res;},json(){return res;}};await handleStripeWebhook({headers:{"stripe-signature":sig},body:Buffer.from(payload)} as any,res as any);return status;};
const snapshot=async(f:Awaited<ReturnType<typeof make>>)=>({order:(await db.select().from(orderItems).where(eq(orderItems.id,f.order.id)))[0],payment:(await db.select().from(payments).where(eq(payments.id,f.deposit.id)))[0],receipts:await db.select().from(orderStripePaymentReceipts).where(eq(orderStripePaymentReceipts.orderItemId,f.order.id)),audits:await db.select().from(orderEngineAuditLog).where(and(eq(orderEngineAuditLog.orderItemId,f.order.id),eq(orderEngineAuditLog.action,"commande.acompte_recu")))});
const expectPending=async(f:Awaited<ReturnType<typeof make>>)=>{const s=await snapshot(f);assert.equal(s.payment.status,"pending");assert.equal(s.order.depositPaymentRef,null);assert.equal(s.receipts.length,0);assert.equal(s.audits.length,0);};
await test("unpaid, bad signature, mismatched order/owner/session/amount/currency and intent do not create paid records",async()=>{
 const f=await make();const valid=eventFor(f);assert.equal(await dispatch(valid,true),400);await expectPending(f);
 assert.equal(await dispatch(eventFor(f,"deposit",{payment_status:"unpaid"})),200);await expectPending(f);
 const meta=(valid.data.object as Stripe.Checkout.Session).metadata!;
 for(const over of [{metadata:{...meta,payment_kind:"pieces_order"}},{metadata:{...meta,payment_kind:""}},{metadata:{...meta,user_id:"9999"}},{metadata:{...meta,orderItemId:"9999"}},{id:"cs_test_other"},{amount_total:1},{currency:"usd"},{payment_intent:null},{client_reference_id:"9999"}]){assert.equal(await dispatch(eventFor(f,"deposit",over)),400,JSON.stringify(over));await expectPending(f);}
 assert.equal(await dispatch(eventFor(f,"deposit",{metadata:{...meta,payment_kind:""}},"checkout.session.async_payment_succeeded")),400);await expectPending(f);
});
await test("signed async success + concurrent replay settle exactly once, actual order status remains manual",async()=>{
 const f=await make();assert.equal(await dispatch(eventFor(f,"deposit",{payment_status:"unpaid"})),200);await expectPending(f);
 const event=eventFor(f,"deposit",{},"checkout.session.async_payment_succeeded");assert.deepEqual(await Promise.all([dispatch(event),dispatch(event)]),[200,200]);
 const s=await snapshot(f);assert.equal(s.payment.status,"paid");assert.equal(s.order.depositPaymentRef,f.deposit.id);assert.equal(s.order.status,"vehicule_selectionne");assert.equal(s.receipts.length,1);assert.equal(s.receipts[0].liveMode,false);const {matchedOrderReceipt}=await import("../activation-proof.js");assert.equal(matchedOrderReceipt(s.order,s.receipts[0],s.payment,"vehicule_sur_commande_acompte"),false,"Sandbox receipt is not a production proof");assert.equal(s.receipts[0].stripeEventId,event.id);assert.equal(s.receipts[0].stripeSessionId,f.deposit.stripeSessionId);assert.equal(s.receipts[0].userId,f.owner.id);assert.equal(s.receipts[0].amountMinor,25000);assert.equal(s.audits.length,1);
 assert.equal(await dispatch(eventFor(f,"balance")),200);const after=await snapshot(f);assert.equal(after.order.balancePaymentRef,f.balance.id);assert.equal(after.receipts.length,2);assert.equal(after.order.status,"vehicule_selectionne");
});
await test("deposit prerequisite, review flags, production rejects sandbox events, and legacy paid is not backfilled",async()=>{
 const f=await make(true);assert.equal(await dispatch(eventFor(f,"balance")),400);await expectPending(f);
 const e=eventFor(f);const old=process.env.NODE_ENV;process.env.NODE_ENV="production";try{const result=await settleSignedVehicleOrderPayment(e,e.data.object as Stripe.Checkout.Session);assert.equal(result.state,"invalid");}finally{if(old===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=old;}
 assert.equal(await dispatch(e),200);assert.equal((await snapshot(f)).receipts[0].isReviewAccount,true);
 const legacy=await make();await db.update(payments).set({status:"paid"}).where(eq(payments.id,legacy.deposit.id));await db.update(orderItems).set({depositPaymentRef:legacy.deposit.id}).where(eq(orderItems.id,legacy.order.id));assert.equal(await dispatch(eventFor(legacy)),200);assert.equal((await snapshot(legacy)).receipts.length,0);
});
await test("a provider intent cannot settle two distinct customers or orders",async()=>{
 const first=await make(),second=await make();const e=eventFor(first);assert.equal(await dispatch(e),200);
 const intent=(e.data.object as Stripe.Checkout.Session).payment_intent;
 assert.equal(await dispatch(eventFor(second,"deposit",{payment_intent:intent})),400);
 await expectPending(second);
});
await test("document source binding: foreign orders, owners and mismatched types cannot become generated order documents",async()=>{
 const {createDocument}=await import("../../document-os/index.js");
 const {enregistrerDocument}=await import("../service.js");
 const {orderDocuments}=await import("../schema.js");
 const f=await make(),other=await make();
 const add=(ownerUserId:number,linkedEntityId:number,typeCode="facture")=>createDocument({ownerUserId,linkedEntityType:"order_item",linkedEntityId,typeCode});
 const good=await add(f.owner.id,f.order.id),wrongOwner=await add(other.owner.id,f.order.id),wrongOrder=await add(f.owner.id,other.order.id),wrongType=await add(f.owner.id,f.order.id,"devis");
 const attach=(docDocumentId:number)=>enregistrerDocument({orderItemId:f.order.id,documentType:"facture_finale",docDocumentId});
 for(const id of [wrongOwner.id,wrongOrder.id,wrongType.id])await assert.rejects(()=>attach(id),/hors du dossier/);
 await assert.rejects(()=>attach(2147483647),/inconnu/);
 assert.equal((await db.select().from(orderDocuments).where(eq(orderDocuments.orderItemId,f.order.id))).length,0);
 const linked=await attach(good.id);assert.equal(linked.docDocumentId,good.id);
 const audit=(await db.select().from(orderEngineAuditLog).where(and(eq(orderEngineAuditLog.orderItemId,f.order.id),eq(orderEngineAuditLog.action,"commande.document_genere"))))[0];
 assert.equal(audit.detail.sourceBinding,"order_scope_matched");assert.equal(audit.detail.docDocumentId,good.id);
});
await test("custody source reference must match the dossier and type; manual receipts remain unverified; concurrent handover is unique",async()=>{
 const {createDocument}=await import("../../document-os/index.js");
 const {receiveCustody,handOverCustody}=await import("../../document-engine/service.js");
 const {custodyRecords,documentEngineAuditLog}=await import("../../document-engine/schema.js");
 const f=await make();const entityId=f.order.id;
 const input={entityType:"vehicle_item" as const,entityId,docType:"coc",currentHolder:"fixture only",actorId:f.owner.id};
 const good=await createDocument({typeCode:"coc",ownerUserId:f.owner.id,linkedEntityType:"vehicle_item",linkedEntityId:entityId});
 const foreign=await createDocument({typeCode:"coc",ownerUserId:f.owner.id,linkedEntityType:"vehicle_item",linkedEntityId:entityId+100000});
 const wrongType=await createDocument({typeCode:"entretien",ownerUserId:f.owner.id,linkedEntityType:"vehicle_item",linkedEntityId:entityId});
 for(const id of [foreign.id,wrongType.id,2147483647])await assert.rejects(()=>receiveCustody({...input,docDocumentId:id}),/hors du dossier/);
 assert.equal((await db.select().from(custodyRecords).where(eq(custodyRecords.entityId,entityId))).length,0);
 const manual=await receiveCustody(input);assert.equal(manual.docDocumentId,null);
 const matched=await receiveCustody({...input,docDocumentId:good.id});assert.equal(matched.docDocumentId,good.id);
 const audits=await db.select().from(documentEngineAuditLog).where(and(eq(documentEngineAuditLog.entityId,entityId),eq(documentEngineAuditLog.action,"custody_received")));
 assert(audits.some(a=>(a.detail as any).sourceBinding==="manual_unverified"));assert(audits.some(a=>(a.detail as any).sourceBinding==="document_scope_matched"));
 const hand={custodyId:matched.id,recipient:"fixture",actorId:f.owner.id,proofOfHandover:"receipt fixture"};
 await assert.rejects(()=>handOverCustody({...hand,proofOfHandover:"   "}),/obligatoire/);
 const results=await Promise.allSettled([handOverCustody(hand),handOverCustody(hand)]);assert.equal(results.filter(r=>r.status==="fulfilled").length,1);
 assert.equal((await db.select().from(documentEngineAuditLog).where(and(eq(documentEngineAuditLog.entityId,entityId),eq(documentEngineAuditLog.action,"custody_handed_over")))).length,1);
});
await pool.end();
