import assert from "node:assert/strict";
import {inspectStoredPayment,paymentBusinessMetadata} from "../../modules/payment-admin-review.js";
const p={id:6,userId:2,amount:"19.25",currency:"EUR",stripeSessionId:"cs_fixture_6",stripePaymentIntentId:"pi_fixture_6"};
let reads=0;
const session={id:p.stripeSessionId,metadata:{payment_id:"6",user_id:"2"},payment_intent:p.stripePaymentIntentId,status:"complete",payment_status:"paid",currency:"eur",amount_total:1925};
const reader=(result:unknown)=>({retrieveSession:async(id:string)=>{assert.equal(id,p.stripeSessionId);reads++;return result},retrieveIntent:async()=>{throw Error("unexpected")}});
async function main(){
 assert.equal((await inspectStoredPayment({...p,stripeSessionId:null,stripePaymentIntentId:null},reader(session))).state,"missing_reference");
 assert.equal(reads,0);
 assert.equal((await inspectStoredPayment(p,null)).state,"not_configured");
 assert.equal((await inspectStoredPayment(p,reader({...session,metadata:{payment_id:"6",user_id:"3"}}))).state,"unverified");
 assert.equal((await inspectStoredPayment(p,reader({...session,payment_intent:"pi_wrong"}))).state,"unverified");
 assert.equal((await inspectStoredPayment(p,reader(session))).state,"matched");
 assert.equal((await inspectStoredPayment(p,reader({...session,amount_total:1926}))).state,"discrepancy");
 assert.equal((await inspectStoredPayment({...p,currency:"GNF"},reader({...session,currency:"gnf"}))).state,"partial");
 assert.deepEqual(paymentBusinessMetadata("garage_prestation",{devisId:"9",password:"secret",user_id:77}),{payment_kind:"garage_prestation",devisId:9});
 assert.deepEqual(paymentBusinessMetadata("livraison_mission",{missionId:-3}),{payment_kind:"livraison_mission"});
 console.log("PASS provider projection, exact persisted identity, EUR amount, conservative non-EUR, metadata allowlist");
}
main().catch(e=>{console.error(e);process.exit(1)});
