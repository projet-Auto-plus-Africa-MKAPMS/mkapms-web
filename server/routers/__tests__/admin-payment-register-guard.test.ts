import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {adminRouter} from "../admin.js";
import {accountingInternalRouter} from "../../accounting-internal/index.js";
const read=(f:string)=>readFileSync(new URL(f,import.meta.url),"utf8");
test("direction-only registry and detail fail closed before any database read for non-direction",async()=>{
 for(const role of ["user","pro","garage","supplier","carrier","employee"] as const){
  const ctx={req:{} as never,res:{} as never,user:{uid:1,role,email:"fixture@example.invalid"}};
  const c=adminRouter.createCaller(ctx),a=accountingInternalRouter.createCaller(ctx);
  for(const call of [()=>c.paymentDetail({paymentId:1}),()=>c.paymentsList({limit:1}),()=>c.paymentsStats(),()=>c.paymentProviderCheck({paymentId:1}),()=>c.recordPaymentReview({paymentId:1,expectedStatus:"pending",outcome:"verification_en_cours",note:"Fixture only",requestId:"39f697c9-22da-4a2d-b1ab-abf8ecef969a"}),()=>c.notifyPendingPayment({paymentId:1}),()=>a.rapprochements({limit:1}),()=>a.unreconciled({limit:1}),()=>a.health(),()=>a.reconcile({limit:1})])await assert.rejects(call,e=>(e as {code?:string}).code==="FORBIDDEN");
 }
});
const procedure=(s:string,start:string,end:string)=>{
 const from=s.indexOf(start+": directionProcedure"),to=s.indexOf(end+": directionProcedure",from+1);
 assert(from>=0&&to>from,`Missing procedure boundary: ${start} → ${end}`);
 return s.slice(from,to);
};
const noWrites=(block:string)=>assert(!/\.(?:insert|update|delete|execute|mutation)\s*\(/.test(block));
test("filters and detail are exact, read-only, scoped; totals separated by currency",()=>{
 const s=read("../admin.ts");
 const list=procedure(s,"paymentsList","paymentDetail");
 const detail=procedure(s,"paymentDetail","paymentProviderCheck");
 const provider=procedure(s,"paymentProviderCheck","recordPaymentReview");
 const stats=procedure(s,"paymentsStats","relancerPaiement");
 assert(detail.includes("paymentDetail: directionProcedure")&&detail.includes("eq(comptaRapprochements.paymentId,p.id)")&&detail.includes("reconciliationAvailable=false"));
 assert(list.includes('["pending","paid","failed","refunded","cancelled"]')&&list.includes(".offset(input.offset)")&&list.includes("desc(payments.id)"));
 assert(stats.includes("upper(${payments.currency})")&&stats.includes('dateBasis:"createdAt (UTC)"'));
 for(const block of [list,detail,provider,stats]){
  assert(block.includes(".query("));
  noWrites(block);
 }
 assert(provider.includes("eq(payments.id,input.paymentId)")&&provider.includes("inspectStoredPayment")&&provider.includes("stripe.checkout.sessions.retrieve(id)")&&provider.includes("stripe.paymentIntents.retrieve(id)"));
 assert(detail.includes("paymentReviewContext(p)"));
 // The read procedures delegate to these helpers; forbid hidden writes there too.
 noWrites(read("../../modules/payment-review-context.ts"));
 noWrites(read("../../modules/payment-admin-review.ts"));
});
test("internal review and neutral notice can only write their own audit and notification records",()=>{
 const s=read("../admin.ts");
 const review=procedure(s,"recordPaymentReview","notifyPendingPayment");
 const notice=procedure(s,"notifyPendingPayment","paymentsStats");
 for(const block of [review,notice]){
  assert(block.includes(".mutation(")&&block.includes("db.transaction(")&&block.includes('for("update")'));
  assert(block.includes("eq(payments.id,input.paymentId)"));
  assert(!/\.(?:update|delete|execute|create|capture|refund|cancel)\s*\(/.test(block));
  assert(!/\b(?:getStripe|requireSignedCheckout|createPaymentCheckout|logAction)\s*\(/.test(block));
 }
 const insertTargets=(block:string)=>Array.from(block.matchAll(/\.insert\s*\(\s*([^)]*?)\s*\)/g),m=>m[1]);
 assert.deepEqual(insertTargets(review),["auditLogs"]);
 assert.deepEqual(insertTargets(notice),["notifications","auditLogs"]);
 assert(review.includes("p.status!==input.expectedStatus")&&review.includes("requestId")&&review.includes('action:"payment.review"'));
 assert(notice.includes('p.status!=="pending"')&&notice.includes("24*60*60*1000")&&notice.includes('action:"payment.pending.notice"')&&notice.includes("ne le renouvelez pas avant vérification"));
});
test("audit distinguishes configured routing from actual provider/payment evidence",()=>{
 const audit=read("../../payment-engine/chain-audit.ts");
 assert(audit.includes("orchestratorHealth()")&&audit.includes("Ni statut ni référence seuls ne prouvent"));
 assert(!audit.includes("confirmé(s) par le webhook"));
 assert(audit.includes("current_period_end IS NULL OR current_period_end <= now()"));
 const ui=read("../../../client/src/pages/superadmin/AdminPaiements.tsx");
 assert(ui.includes("useScopedRead(pdg&&tab===\"audit\"")&&ui.includes("useScopedRead(pdg&&tab===\"registry\""));
 assert(ui.includes("confirm!==action")&&ui.includes("reconciliationAvailable===false"));
});
