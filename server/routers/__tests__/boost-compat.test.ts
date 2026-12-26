/** Static boundary checks: never creates checkout, queries DB or calls Stripe. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read=(path:string)=>readFileSync(new URL(path,import.meta.url),"utf8");
test("legacy boost delegates exactly once to catalogue checkout without a payment mechanism of its own",()=>{
 const s=read("../annonces.ts");
 const legacy=s.slice(s.indexOf("boostAnnonce: protectedProcedure"));
 assert(legacy.includes("legacyBoostPlan(input.option)"));
 assert(legacy.includes("abonnementsRouter.createCaller(ctx).createCheckout({planCode,annonceId:input.annonceId})"));
 assert(!legacy.includes("createPaymentCheckout"));
 assert(!legacy.includes("priceByOption"));
 const checkout=read("../abonnements.ts");
 const start=checkout.indexOf("createCheckout:");
 const payment=checkout.slice(start,checkout.indexOf("openPortal:"));
 const insert=payment.indexOf(".insert(payments)");
 for(const guard of ["eq(annonces.ownerId,ctx.user.uid)",'eq(annonces.status,"publiee")',"if (!stripe)","!env.STRIPE_WEBHOOK_SECRET"]) {
   assert(payment.indexOf(guard)>=0 && payment.indexOf(guard)<insert,guard);
 }
 assert(!payment.includes("/paiement/simulation"));
});
test("boost expiry affects filtering, ordering, search scoring and public projection",()=>{
 const sql=read("../../modules/boost-active.ts");
 assert(sql.includes("boostedUntil} > now()"));
 const annonces=read("../annonces.ts");
 assert(annonces.includes("input.boosted ? boostActiveSql"));
 for(const p of ["../annonces.ts","../seo.ts","../../search-os/index.ts"]) {
   const source=read(p);
   assert(source.includes("desc(boostActiveSql)"),p);
   assert(!source.includes("desc(annonces.boosted)"),p);
 }
 assert(read("../../search-os/index.ts").includes("boosted: boostActiveSql"));
 assert(read("../../modules/annonce-publique.ts").includes("boosted: isBoostActive(annonce)"));
});
test("signed paid checkout delegates to atomic boost transaction",()=>{
 const s=read("../../stripeWebhook.ts");
 const guard=s.indexOf('session.payment_status !== "paid"');
 assert(guard>=0&&guard<s.indexOf("settleBoostInDatabase({",guard));
 assert(s.includes("if (paymentId && !boostSettlement)"));
 const db=read("../../modules/boost-settlement-db.ts");
 assert(db.includes("db.transaction"));
 assert(db.includes('.for("update")'));
 assert(db.includes('eq(annonces.ownerId,userId),eq(annonces.status,"publiee")'));
});
test("catalogue call uses helper for stored row and Stripe Session/Intent metadata, retains response",()=>{
 const s=read("../abonnements.ts");
 assert(s.includes("metadata: boostRecord ??"));
 assert(s.includes("const boostMetadata = boostRecord ? boostCheckoutMetadata(ctx.user.uid,pay.id,boostRecord)"));
 assert.equal((s.match(/metadata: boostMetadata \?\?/g)||[]).length,2);
 assert(s.includes("return { url: session.url, configured: true, paymentId: pay.id }"));
});
