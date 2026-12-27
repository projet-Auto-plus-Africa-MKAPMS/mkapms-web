/** Only a fresh loopback PostgreSQL test DB, no production or money. */
import assert from "node:assert/strict";
import test from "node:test";
const database = new URL(process.env.DATABASE_URL??"postgresql://no-test-db.invalid/none");
assert.ok(["localhost","127.0.0.1"].includes(database.hostname)&&database.pathname==="/mkapms_guest_fixture","Requires disposable loopback database");
const {db,pool}=await import("../db.js");
const {partsShops,partsCatalog,partsStock,partsGuestOrders,partsOrders,payments,users,partsOrderTracking}=await import("../schema.js");
const {guestCheckout,settleGuestSession,claimGuestOrder,updateGuestOrderStatus,claimGuestByReference}=await import("./guest-checkout.js");
const {eq}=await import("drizzle-orm");
const {identities,identityEmailVerifications}=await import("../identity-os/schema.js");
const {guestOrderInput}=await import("./guest-quote.js");
import type Stripe from "stripe";
import type { CheckoutInput,CheckoutResult } from "../payment-engine/checkout.js";
let seq=0,sendCount=0,claimToken="";
const email="guest@example.test";
const fixtureCheckout=async (input:CheckoutInput):Promise<CheckoutResult>=>{
 const g=input.guestParts!;
 const id="cs_fixture_"+g.paymentId;
 await db.update(payments).set({stripeSessionId:id}).where(eq(payments.id,g.paymentId));
 return {url:"https://checkout.stripe.com/c/pay/fixture",configured:true,paymentId:g.paymentId,provider:"stripe"};
};
const deps={enabled:()=>true,authorisedPickup:()=>true,provider:async()=>({providerCode:"stripe",providerLabel:"Fixture",reason:"Fixture",rejected:[]}),checkout:fixtureCheckout};
const mail=async (target:string,_subject:string,html:string)=>{
 assert.equal(target,email);sendCount++;
 const found=html.match(/commande=([A-Za-z0-9_-]{43})/);assert.ok(found);
 claimToken=found[1];return true;
};
test("Order reserve / signed evidence projection / claim / exact-once stock (fixture Stripe)",async()=>{
 try{
  const [seller]=await db.insert(users).values({email:"seller@example.test",name:"Seller fixture",role:"pro"}).returning();
  const [owner]=await db.insert(users).values({email,name:"Owner fixture",emailVerified:true,passwordHash:"fixture-preserve"}).returning();
  const [unverified]=await db.insert(users).values({email,name:"Unverified fixture",emailVerified:false}).returning();
  const [other]=await db.insert(users).values({email:"other@example.test",name:"Other fixture",emailVerified:true}).returning();
  const [shop]=await db.insert(partsShops).values({ownerId:seller.id,nom:"Store fixture",adresse:"10 Rue de test",ville:"Paris",codePostal:"75001",countryCode:"FR"}).returning();
  const [part]=await db.insert(partsCatalog).values({shopId:shop.id,nom:"Part fixture",referenceInterne:"FIXTURE-1",prixHt:"10",prixTtc:"12",currency:"EUR"}).returning();
  const [stock]=await db.insert(partsStock).values({catalogId:part.id,quantite:8,quantiteReservee:0}).returning();
  const payload=()=>guestOrderInput.parse({shopId:shop.id,items:[{catalogId:part.id,quantite:2}],email,attempt:String(++seq).padStart(64,"a"),acceptedCents:2400});
  const input=payload();
  await assert.rejects(guestCheckout(input,{...deps,authorisedPickup:()=>false}));
  await assert.rejects(guestCheckout({...input,acceptedCents:1},deps));
  await guestCheckout(input,deps);await guestCheckout(input,deps);
  const [guest]=await db.select().from(partsGuestOrders);
  assert.equal((await db.select().from(partsGuestOrders)).length,1);
  assert.equal((await db.select().from(partsStock).where(eq(partsStock.id,stock.id)))[0].quantiteReservee,2);
  assert.equal((await db.select().from(users).where(eq(users.id,guest.technicalBuyerId)))[0].status,"suspended");
  const session={id:"cs_fixture_"+guest.paymentId,metadata:{guest_parts:"1",payment_kind:"pieces_order",payment_id:String(guest.paymentId),user_id:String(guest.technicalBuyerId),order_id:String(guest.orderId)},mode:"payment",amount_total:2400,currency:"eur",payment_status:"paid",status:"complete",payment_intent:"pi_fixture"} as unknown as Stripe.Checkout.Session;
  assert.equal(await settleGuestSession({...session,payment_status:"unpaid"},"paid",mail),false);
  assert.equal(await settleGuestSession({...session,amount_total:1},"paid",mail),false);
  assert.equal(sendCount,0);
  assert.equal(await settleGuestSession(session,"paid",mail),true);
  assert.equal(await settleGuestSession(session,"paid",mail),true);assert.equal(sendCount,1);
  await assert.rejects(claimGuestOrder(other.id,claimToken));
  await assert.rejects(claimGuestOrder(unverified.id,claimToken));
  const result=await claimGuestOrder(owner.id,claimToken);assert.equal(result.orderId,guest.orderId);
  await assert.rejects(claimGuestOrder(owner.id,claimToken));
  const [preserved]=await db.select().from(users).where(eq(users.id,owner.id));assert.equal(preserved.passwordHash,"fixture-preserve");
  const [claimed]=await db.select().from(partsGuestOrders).where(eq(partsGuestOrders.orderId,guest.orderId));assert.equal(claimed.contactEmail,null);assert.equal(claimed.claimHash,null);
  const [p]=await db.select().from(payments).where(eq(payments.id,guest.paymentId));assert.equal(p.status,"paid");assert.equal(p.userId,guest.technicalBuyerId);
  await assert.rejects(updateGuestOrderStatus({uid:other.id,role:"pro"},guest.orderId,"livre"));
  await updateGuestOrderStatus({uid:seller.id,role:"pro"},guest.orderId,"livre");
  await updateGuestOrderStatus({uid:seller.id,role:"pro"},guest.orderId,"termine");
  const [current]=await db.select().from(partsStock).where(eq(partsStock.id,stock.id));assert.equal(current.quantite,6);assert.equal(current.quantiteReservee,0);
  assert.equal((await db.select().from(partsOrderTracking).where(eq(partsOrderTracking.orderId,guest.orderId))).length,4);
  await guestCheckout(payload(),deps);const newGuest=(await db.select().from(partsGuestOrders)).find(g=>g.orderId!==guest.orderId)!;
  const expired={...session,id:"cs_fixture_"+newGuest.paymentId,metadata:{...session.metadata,payment_id:String(newGuest.paymentId),user_id:String(newGuest.technicalBuyerId),order_id:String(newGuest.orderId)},status:"expired",payment_status:"unpaid"} as Stripe.Checkout.Session;
  assert.equal(await settleGuestSession(expired,"expired",mail),true);assert.equal(await settleGuestSession(expired,"expired",mail),true);
  const [finalStock]=await db.select().from(partsStock).where(eq(partsStock.id,stock.id));assert.equal(finalStock.quantite,6);assert.equal(finalStock.quantiteReservee,0);
  const [expiredOrder]=await db.select().from(partsOrders).where(eq(partsOrders.id,newGuest.orderId));assert.equal(expiredOrder.status,"annule");
  assert.equal(sendCount,1);
  // Mail delivery can fail independently of paid settlement. The purchaser can
  // recover from the returned reference using the same actual verified email.
  await guestCheckout(payload(),deps);const failedMailGuest=(await db.select().from(partsGuestOrders)).find(g=>g.state==="pending")!;
  const paidNoMail={...session,id:"cs_fixture_"+failedMailGuest.paymentId,metadata:{...session.metadata,payment_id:String(failedMailGuest.paymentId),user_id:String(failedMailGuest.technicalBuyerId),order_id:String(failedMailGuest.orderId)}} as Stripe.Checkout.Session;
  assert.equal(await settleGuestSession(paidNoMail,"paid",async()=>false),true);
  const [noMail]=await db.select().from(partsGuestOrders).where(eq(partsGuestOrders.orderId,failedMailGuest.orderId));
  assert.equal(noMail.state,"paid");assert.equal(noMail.emailState,"failed");
  const [failedMailOrder]=await db.select().from(partsOrders).where(eq(partsOrders.id,failedMailGuest.orderId));
  await assert.rejects(claimGuestByReference(other.id,failedMailOrder.reference!));
  await assert.rejects(claimGuestByReference(owner.id,failedMailOrder.reference!)); // a boolean alone is not evidence
  const [identity]=await db.insert(identities).values({legacyUserId:owner.id,type:"user",email,emailVerified:true}).returning();
  await db.insert(identityEmailVerifications).values({identityId:identity.id,email,tokenHash:"fixture",expiresAt:new Date(),verifiedAt:new Date()});
  assert.equal((await claimGuestByReference(owner.id,failedMailOrder.reference!)).orderId,failedMailOrder.id);
  await assert.rejects(claimGuestByReference(owner.id,failedMailOrder.reference!));
 }finally{await pool.end()}
});
