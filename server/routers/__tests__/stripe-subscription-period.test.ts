import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {derivePaidSubscriptionState,invoiceSubscriptionId} from "../../lib/stripe-subscription-period.js";
const end=1798761600;
const paid={id:"sub_fixture",status:"active",current_period_end:end,latest_invoice:{id:"in_fixture",status:"paid",subscription:"sub_fixture",lines:{data:[{type:"subscription",subscription:"sub_fixture",period:{end}}]}}};
test("paid recurring Stripe line proves exact Acacia period",()=>{
 assert.deepEqual(derivePaidSubscriptionState(paid),{status:"active",currentPeriodEnd:new Date(end*1000)});
});
test("no paid access from trial, incomplete, unverified/missing/mismatched period or invoice",()=>{
 for(const s of [
   {...paid,status:"trialing"},{...paid,status:"incomplete"},{...paid,current_period_end:null},
   {...paid,latest_invoice:"in_fixture"},
   {...paid,latest_invoice:{...paid.latest_invoice,status:"open"}},
   {...paid,latest_invoice:{...paid.latest_invoice,subscription:"sub_other"}},
   {...paid,latest_invoice:{...paid.latest_invoice,lines:{data:[{type:"invoiceitem",period:{end}}]}}},
   {...paid,latest_invoice:{...paid.latest_invoice,lines:{data:[{type:"subscription",period:{end:end-60}}]}}},
   {...paid,latest_invoice:{...paid.latest_invoice,lines:{data:[{type:"subscription",subscription:"sub_other",period:{end}}]}}},
 ])assert.deepEqual(derivePaidSubscriptionState(s),{status:"pending"});
});
test("failed, expired, cancelled states cannot resurrect paid period",()=>{
 for(const [remote,local] of [["canceled","cancelled"],["past_due","past_due"],["unpaid","past_due"],["paused","past_due"],["incomplete_expired","expired"]]){
  assert.deepEqual(derivePaidSubscriptionState({...paid,status:remote}),{status:local});
 }
});
test("new API item period and nested invoice subscription field",()=>{
 const modern={id:"sub_fixture",status:"active",items:{data:[{current_period_end:end}]},latest_invoice:{status:"paid",parent:{subscription_details:{subscription:{id:"sub_fixture"}}},lines:{data:[{parent:{type:"subscription_item_details",subscription_item_details:{subscription:"sub_fixture"}},period:{end}}]}}};
 assert.equal(invoiceSubscriptionId(modern.latest_invoice),"sub_fixture");
 assert.deepEqual(derivePaidSubscriptionState(modern),{status:"active",currentPeriodEnd:new Date(end*1000)});
 assert.deepEqual(derivePaidSubscriptionState({...modern,items:{data:[{current_period_end:end},{current_period_end:end+30}]}}),{status:"pending"});
});
test("signed global gate, subscription identity, atomic settlement and retry; no fabricated period",()=>{
 const s=readFileSync(new URL("../../stripeWebhook.ts",import.meta.url),"utf8");
 const gate=s.indexOf('if(!env.STRIPE_WEBHOOK_SECRET)return res.status(503)');
 assert(gate>0&&gate<s.indexOf('constructEvent(req.body,sig,env.STRIPE_WEBHOOK_SECRET)'));
 assert(!s.includes("JSON.parse(req.body.toString())"));
 assert(s.includes("payment.stripeSessionId!==session.id")&&s.includes("payment.userId!==userId")&&s.includes("pm?.planCode!==planCode"));
 assert(s.includes("pg_advisory_xact_lock")&&s.includes('if(settled.newlyPaid)')&&s.includes("payment.status!==\"paid\""));
 assert(s.includes("...(evidence.currentPeriodEnd?{currentPeriodEnd:evidence.currentPeriodEnd}:{})"));
 assert(s.includes('if(isRecurringEvent){console.error')&&s.includes("res.status(503).json"));
});
