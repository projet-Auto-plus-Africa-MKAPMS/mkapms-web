import test from "node:test";
import assert from "node:assert/strict";
import { settleBoostPayment,type BoostConfirmation,type BoostPayment,type BoostSettlement,type BoostTx,type RunBoostTransaction } from "../../modules/boost-settlement.js";
import { boostCheckoutRecord, boostCheckoutMetadata } from "../../../shared/boost-checkout.js";

const start=1_800_000_000;
const now=start*1000;
const record=boostCheckoutRecord("boost_7j",81,7);
const stripeMeta=boostCheckoutMetadata(123,456,record);
const confirmation:BoostConfirmation={paymentId:Number(stripeMeta.payment_id),userId:Number(stripeMeta.user_id),annonceId:Number(stripeMeta.annonce_id),planCode:stripeMeta.plan_code,durationDays:7,metadataDurationDays:stripeMeta.boost_duration_days,sessionId:"cs-fixture",paymentIntentId:"pi-fixture",amountTotal:690,currency:"eur",eventId:"evt-fixture",eventCreated:start};

/** Transactional in-memory fixture models an exclusive row lock and rollback.
 * No database connection, secrets, payment service or external network. */
function fixture(opts:{available?:boolean;status?:string;fail?:boolean;metadata?:unknown}={}){
 let payment:BoostPayment={id:456,userId:123,type:"vehicle_boost",status:opts.status??"pending",amount:"6.90",currency:"EUR",metadata:opts.metadata??record,stripeSessionId:"cs-fixture"};
 let visibility:Date|null=null;
 let grants=0,marks=0;
 let locked=Promise.resolve();
 let fail=opts.fail??false;
 const transaction:RunBoostTransaction=async operation=>{
   let release!:()=>void;
   const prev=locked;locked=new Promise<void>(r=>{release=r;});
   await prev;
   const snapshot={payment:structuredClone(payment),visibility,grants,marks};
   try{
    const tx:BoostTx={
     async lockPayment(id){return id===payment.id?structuredClone(payment):undefined;},
     async grantListing(id,owner,expiry){
      if(opts.available===false||id!==81||owner!==123)return false;
      await new Promise(r=>setTimeout(r,5));grants++;visibility=expiry;return true;
     },
     async markPaid(_row,_c,meta){
      if(fail){fail=false;throw new Error("simulated commit failure");}
      marks++;payment={...payment,status:"paid",metadata:meta};
     },
    };
    return await operation(tx);
   }catch(e){payment=snapshot.payment;visibility=snapshot.visibility;grants=snapshot.grants;marks=snapshot.marks;throw e;}finally{release();}
 };
 return {transaction,get state(){return {payment,visibility,grants,marks}}};
}
test("metadata builder writes exact matching catalogue and Stripe fields; old API response remains additive",()=>{
 assert.deepEqual(record,{planCode:"boost_7j",annonceId:81,durationDays:7});
 assert.deepEqual(stripeMeta,{user_id:"123",payment_id:"456",plan_code:"boost_7j",annonce_id:"81",boost_duration_days:"7",payment_kind:"annonce_boost"});
});
test("concurrent/replayed deliveries grant exactly once and use original expiry",async()=>{
 const f=fixture();
 const results=await Promise.all([settleBoostPayment(f.transaction,confirmation,now),settleBoostPayment(f.transaction,confirmation,now+1000)]);
 assert.deepEqual(results.map(r=>r.status),["granted","already_processed"]);
 assert.equal(f.state.grants,1);assert.equal(f.state.marks,1);assert.equal(f.state.payment.status,"paid");
 assert.equal(f.state.visibility?.getTime(),now+7*86400000);
 assert.equal((f.state.payment.metadata as any).boostSettlement.eventId,"evt-fixture");
});
test("failure after grant rolls back entitlement and paid state, then replay succeeds",async()=>{
 const f=fixture({fail:true});
 await assert.rejects(settleBoostPayment(f.transaction,confirmation,now),/simulated commit failure/);
 assert.equal(f.state.payment.status,"pending");assert.equal(f.state.visibility,null);assert.equal(f.state.grants,0);
 assert.equal((await settleBoostPayment(f.transaction,confirmation,now)).status,"granted");
 assert.equal(f.state.grants,1);assert.equal(f.state.payment.status,"paid");
});
test("wrong payment, listing, currency, amount, duration never writes",async()=>{
 for(const bad of [{userId:124},{annonceId:999},{sessionId:"wrong"},{currency:"USD"},{amountTotal:691},{metadataDurationDays:"30"}]){
  const f=fixture();
  assert.equal((await settleBoostPayment(f.transaction,{...confirmation,...bad},now)).status,"invalid");
  assert.equal(f.state.grants,0);assert.equal(f.state.marks,0);
 }
});
test("unavailable listing or late event mark actual payment received, not delivered, for review",async()=>{
 for(const [f,time,reason] of [[fixture({available:false}),now,"listing_unavailable"],[fixture(),now+7*86400000,"expired_before_delivery"]] as const){
  const outcome=await settleBoostPayment(f.transaction,confirmation,time);
  assert.equal(outcome.status,"requires_review");assert.equal((outcome as any).reason,reason);
  assert.equal(f.state.payment.status,"paid");assert.equal(f.state.grants,0);
  assert.equal((f.state.payment.metadata as any).boostSettlement.reason,reason);
  assert.equal((await settleBoostPayment(f.transaction,confirmation,time+1)).status,"already_processed");
 }
});
test("refunded/cancelled or already paid historical record cannot be granted by replay",async()=>{
 for(const status of ["refunded","cancelled","paid"]){
  const f=fixture({status});
  assert.equal((await settleBoostPayment(f.transaction,confirmation,now)).status,"already_processed");
  assert.equal(f.state.grants,0);assert.equal(f.state.marks,0);
 }
});
test("older sessions without duration use old canonical duration, new duration remains immutable",async()=>{
 const legacy=fixture({metadata:{planCode:"boost_7j",annonceId:81}});
 assert.equal((await settleBoostPayment(legacy.transaction,{...confirmation,metadataDurationDays:undefined},now)).status,"granted");
 const revised=fixture();
 assert.equal((await settleBoostPayment(revised.transaction,{...confirmation,durationDays:30},now)).status,"granted");
 assert.equal(revised.state.visibility?.getTime(),now+7*86400000);
});
