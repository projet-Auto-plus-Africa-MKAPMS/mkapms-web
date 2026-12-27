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
  for(const call of [()=>c.paymentDetail({paymentId:1}),()=>c.paymentsList({limit:1}),()=>c.paymentsFilterCount({status:"pending",currency:"EUR",period:"mois"}),()=>c.paymentsStats(),()=>c.paymentProviderCheck({paymentId:1}),()=>c.recordPaymentReview({paymentId:1,expectedStatus:"pending",outcome:"verification_en_cours",note:"Fixture only",requestId:"39f697c9-22da-4a2d-b1ab-abf8ecef969a"}),()=>c.notifyPendingPayment({paymentId:1}),()=>a.rapprochements({limit:1}),()=>a.unreconciled({limit:1}),()=>a.health(),()=>a.reconcile({limit:1})])await assert.rejects(call,e=>(e as {code?:string}).code==="FORBIDDEN");
 }
});
const procedure=(s:string,start:string,end:string)=>{
 const from=s.search(new RegExp(`\\b${start}:\\s*directionProcedure\\b`));
 assert(from>=0,`Missing direction procedure: ${start}`);
 const boundary=s.slice(from+1).search(new RegExp(`\\b${end}:\\s*(?:direction|admin)Procedure\\b`));
 assert(boundary>=0,`Missing procedure boundary: ${start} → ${end}`);
 return s.slice(from,from+1+boundary);
};
const noWrites=(block:string)=>assert(!/\.(?:insert|update|delete|execute|mutation)\s*\(/.test(block));
test("filters and detail are exact, read-only, scoped; totals separated by currency",()=>{
 const s=read("../admin.ts");
 const list=procedure(s,"paymentsList","paymentsFilterCount");
 const count=procedure(s,"paymentsFilterCount","kpiRegister");
 const inputStart=s.indexOf("const paymentListInput="),whereStart=s.indexOf("function paymentListWhere(",inputStart),whereEnd=s.indexOf("// Back-office",whereStart);
 assert(inputStart>=0&&whereStart>inputStart&&whereEnd>whereStart,"Missing shared payment input/filter definitions");
 const input=s.slice(inputStart,whereStart),where=s.slice(whereStart,whereEnd);
 const detail=procedure(s,"paymentDetail","paymentProviderCheck");
 const provider=procedure(s,"paymentProviderCheck","recordPaymentReview");
 const stats=procedure(s,"paymentsStats","relancerPaiement");
 assert(detail.includes("paymentDetail: directionProcedure")&&detail.includes("eq(comptaRapprochements.paymentId,p.id)")&&detail.includes("reconciliationAvailable=false"));
 // The paginated list and unpaginated count must now share the same validated input and predicate.
 // A literal enum in the list body was obsolete after extraction; this checks its actual definition
 // and both call sites plus the filter semantics instead of deleting the original guard.
 assert(input.includes('["pending","paid","failed","refunded","cancelled"]')&&input.includes("limit:z.number().int().min(1).max(100)")&&input.includes("offset:z.number().int().min(0).max(1000000)"));
 assert(input.includes("period:z.enum(KPI_PERIODS).optional()")&&input.includes('paymentType:z.literal("pro_subscription").optional()')&&input.includes("transform(v=>v.toUpperCase())"));
 for(const block of [list,count]){
  assert(block.includes(".input(paymentListInput)")&&block.includes(".where(paymentListWhere(input))"));
  assert(block.includes(".leftJoin(users,eq(users.id,payments.userId))"));
 }
 assert(list.includes(".orderBy(desc(payments.createdAt),desc(payments.id)).limit(input.limit).offset(input.offset)"));
 assert(count.includes("count(*)::int")&&!/\.(?:limit|offset)\s*\(/.test(count));
 assert(where.includes("eq(payments.status,input.status)")&&where.includes("eq(payments.currency,input.currency)")&&where.includes("upper(\${payments.currency})=\${input.currency}"));
 assert(where.includes("kpiPeriodStart(input.period)")&&where.includes("eq(payments.type,input.paymentType)")&&where.includes("eq(payments.id,Number(numeric))"));
 for(const field of ["users.name","users.email","payments.stripePaymentIntentId","payments.stripeSessionId"])assert(where.includes(field));
 noWrites(input);noWrites(where);
 assert(stats.includes("upper(${payments.currency})")&&stats.includes('dateBasis:"createdAt (UTC)"'));
 for(const block of [list,count,detail,provider,stats]){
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
