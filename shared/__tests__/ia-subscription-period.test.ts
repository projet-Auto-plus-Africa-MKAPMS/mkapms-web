import assert from "node:assert/strict";
import {iaSubscriptionPeriodActive,iaPeriodEndMs} from "../ia-subscription-period.js";
const now=Date.parse("2026-12-26T01:00:00.000Z");
for(const value of [null,undefined,"","INVALID",new Date(NaN),new Date(now-1),new Date(now),new Date(now).toISOString()]) {
 assert.equal(iaSubscriptionPeriodActive({status:"active",currentPeriodEnd:value},now),false);
}
for(const status of ["pending","expired","cancelled","past_due"])assert.equal(iaSubscriptionPeriodActive({status,currentPeriodEnd:new Date(now+1)},now),false);
assert(iaSubscriptionPeriodActive({status:"active",currentPeriodEnd:new Date(now+1)},now));
assert(iaSubscriptionPeriodActive({status:"active",currentPeriodEnd:"2026-12-26T02:00:01+01:00"},now));
assert.equal(iaPeriodEndMs("bad"),null);
console.log("PASS strict future period, null/invalid/equal/expired dates, status and timezone edges");
