import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const s=readFileSync(new URL("../../server/ia-commerce/router.ts",import.meta.url),"utf8").split("checkoutAbonnement:")[1];
const checkout=s.indexOf("return createPaymentCheckout(");
assert(checkout>0);
for(const marker of ["requireSignedCheckout()",'eq(subscriptions.status,"active")',"gt(subscriptions.currentPeriodEnd,new Date())"]){const position=s.indexOf(marker);assert(position>=0&&position<checkout,marker);}
assert(s.includes("eq(subscriptions.planCode,produit.code)")&&s.includes('if(kind==="ia_abonnement")'));
const generic=readFileSync(new URL("../../server/payment-engine/checkout.ts",import.meta.url),"utf8");
assert(generic.includes('mode: "payment"'));
console.log("PASS exact-code active future period check and Stripe preflight before generic payment; explicit one-time period model.");
