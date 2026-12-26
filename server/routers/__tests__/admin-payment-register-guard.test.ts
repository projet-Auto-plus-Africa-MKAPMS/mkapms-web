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
  for(const call of [()=>c.paymentDetail({paymentId:1}),()=>c.paymentsList({limit:1}),()=>c.paymentsStats(),()=>a.rapprochements({limit:1}),()=>a.unreconciled({limit:1}),()=>a.health(),()=>a.reconcile({limit:1})])await assert.rejects(call,e=>(e as {code?:string}).code==="FORBIDDEN");
 }
});
test("filters and detail are exact, read-only, scoped; totals separated by currency",()=>{
 const s=read("../admin.ts"),block=s.slice(s.indexOf("paymentsList: directionProcedure"),s.indexOf("relancerPaiement: directionProcedure"));
 assert(block.includes("paymentDetail: directionProcedure")&&block.includes("eq(comptaRapprochements.paymentId,p.id)")&&block.includes("reconciliationAvailable=false"));
 assert(block.includes('["pending","paid","failed","refunded","cancelled"]')&&block.includes(".offset(input.offset)")&&block.includes("desc(payments.id)"));
 assert(block.includes("upper(${payments.currency})")&&block.includes('dateBasis:"createdAt (UTC)"'));
 assert(!block.includes(".insert(")&&!block.includes(".update(")&&!block.includes(".delete("));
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
