import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import type Stripe from "stripe";
import {env} from "../../env.js";
import {hasSignedCheckoutConfiguration,requireSignedCheckout} from "../../lib/stripe.js";
import {safeCheckoutSession} from "../../lib/payment-errors.js";
import {createPaymentCheckout} from "../../payment-engine/checkout.js";
const read=(p:string)=>readFileSync(new URL(p,import.meta.url),"utf8");
test("no checkout without both credential and signing configuration; configured mock remains functional",async()=>{
 const original=[env.STRIPE_SECRET_KEY,env.STRIPE_WEBHOOK_SECRET];
 let calls=0;
 const mock={checkout:{sessions:{create:async()=>{calls++;return {id:"cs_fixture"};}}}} as unknown as Stripe;
 try{
  env.STRIPE_SECRET_KEY="sk_test_fixture_only";env.STRIPE_WEBHOOK_SECRET="";
  assert.equal(hasSignedCheckoutConfiguration(env),false);
  assert.throws(()=>requireSignedCheckout(),e=>(e as {code?:string}).code==="PRECONDITION_FAILED");
  await assert.rejects(()=>safeCheckoutSession(mock,{mode:"payment"},{operation:"fixture"}),e=>(e as {code?:string}).code==="PRECONDITION_FAILED");
  await assert.rejects(()=>createPaymentCheckout({kind:"garage_prestation",userId:1,amount:10,successPath:"/test",cancelPath:"/test"}),e=>(e as {code?:string}).code==="PRECONDITION_FAILED");
  assert.equal(calls,0);
  env.STRIPE_SECRET_KEY="";env.STRIPE_WEBHOOK_SECRET="whsec_fixture";assert.equal(hasSignedCheckoutConfiguration(env),false);
  env.STRIPE_SECRET_KEY="sk_test_fixture_only";env.STRIPE_WEBHOOK_SECRET="whsec_fixture";
  assert.equal(hasSignedCheckoutConfiguration(env),true);
  assert.equal((await safeCheckoutSession(mock,{mode:"payment"},{operation:"fixture"})).id,"cs_fixture");
  assert.equal(calls,1);
 }finally{[env.STRIPE_SECRET_KEY,env.STRIPE_WEBHOOK_SECRET]=original;}
});
test("three actual creation paths fail closed before pending writes and never simulate",()=>{
 const subscriptions=read("../abonnements.ts").split("openPortal:")[0];
 assert(subscriptions.indexOf("requireSignedCheckout()")<subscriptions.indexOf(".insert(payments)"));
 const r=read("../reservations.ts");
 for(const chunk of [r.split("create: protectedProcedure")[1].split("buyNow:")[0],r.split("buyNow:")[1].split("payCaution:")[0]]){
  assert(chunk.indexOf("requireSignedCheckout()")>=0&&chunk.indexOf("requireSignedCheckout()")<chunk.indexOf(".insert(payments)"));
 }
 assert(r.indexOf("requireSignedCheckout()")<r.indexOf(".insert(bookings)"));
 const generic=read("../../payment-engine/checkout.ts");
 assert(generic.indexOf("requireSignedCheckout()")<generic.indexOf(".insert(payments)")&&generic.indexOf("routePayment({")<generic.indexOf(".insert(payments)"));
 for(const code of [subscriptions,r,generic])assert(!code.includes("/paiement/simulation"));
 const ia=read("../../ia-commerce/router.ts");
 assert(ia.indexOf("requireSignedCheckout();")<ia.indexOf("return createPaymentCheckout("));
});
