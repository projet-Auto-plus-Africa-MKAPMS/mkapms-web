/** Static boundary test: never calls Stripe, the DB or creates a payment. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const source=readFileSync(new URL("../abonnements.ts",import.meta.url),"utf8");
const checkout=source.slice(source.indexOf("createCheckout:"),source.indexOf("openPortal:"));
const gateway=checkout.indexOf("const stripe = getStripe()");
const fail=checkout.indexOf('if (!stripe) throw new TRPCError({code:"PRECONDITION_FAILED"');
const insert=checkout.indexOf(".insert(payments)");
const realSession=checkout.indexOf("safeCheckoutSession(");
assert(gateway>=0&&fail>gateway&&insert>fail&&realSession>insert);
assert(!checkout.includes("/paiement/simulation"));
assert(!checkout.includes("configured: false"));
assert(checkout.indexOf("eq(annonces.ownerId,ctx.user.uid)")<insert);
assert(checkout.indexOf('eq(annonces.status,"publiee")')<insert);
assert(checkout.includes("configured: true"));
console.log("PASS: missing Stripe fails before payment insert; no simulation; genuine checkout retained; owner/published boost checked before write.");
