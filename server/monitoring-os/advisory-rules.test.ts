import {test} from "node:test";
import assert from "node:assert/strict";
import {advisorySignal,mayRaiseAdvisory,ADVISORY_COOLDOWN_MS} from "./advisory-rules.js";
const now=new Date("2026-01-03T00:00:00Z"),measurement=(count:number,total:number|null=100)=>({count,total,lastEvidenceId:"99",lastEvidenceAt:now});
test("no telemetry is not normal, thresholds are bounded and non-attributive",()=>{
 assert.equal(advisorySignal("auth_failures",null).level,"unknown");
 assert.equal(advisorySignal("auth_failures",measurement(0,0)).level,"unknown");
 assert.equal(advisorySignal("auth_failures",measurement(60,100)).level,"normal");
 assert.equal(advisorySignal("auth_failures",measurement(20,25)).level,"important");
 assert.equal(advisorySignal("auth_failures",measurement(50,60)).level,"critical");
 assert.equal(advisorySignal("engine_health",measurement(0,0)).observed,false);
 assert.equal(advisorySignal("event_pending",measurement(0,null)).observed,true);
 assert.equal(advisorySignal("document_state",measurement(1)).level,"important");
 assert.equal(advisorySignal("order_history",measurement(1)).level,"important");
 assert.equal(advisorySignal("payment_routing",measurement(3)).level,"important");
 assert.equal(advisorySignal("notification_failures",measurement(3)).level,"important");
});
test("open, dismissed, cooldown and non-recurrent evidence do not resend",()=>{
 const s=advisorySignal("auth_failures",measurement(50,60));
 assert.equal(mayRaiseAdvisory(s,undefined,now),true);
 const old=new Date(now.getTime()-ADVISORY_COOLDOWN_MS-1000);
 const last={status:"resolved",createdAt:old,resolvedAt:old,metadata:{evidenceId:"98",evidenceAt:old.toISOString()}};
 assert.equal(mayRaiseAdvisory(s,last,now),true);
 for(const row of [{...last,status:"open"},{...last,status:"dismissed"},{...last,createdAt:now},{...last,resolvedAt:now},{...last,metadata:{evidenceId:s.lastEvidenceId,evidenceAt:s.lastEvidenceAt}}])assert.equal(mayRaiseAdvisory(s,row,now),false);
 assert.equal(mayRaiseAdvisory(advisorySignal("auth_failures",measurement(1,2)),undefined,now),false);
});
