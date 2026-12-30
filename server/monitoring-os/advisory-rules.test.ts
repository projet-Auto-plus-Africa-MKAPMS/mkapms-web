import {test} from "node:test";
import assert from "node:assert/strict";
import {advisoryReadFailure,advisorySignal,mayRaiseAdvisory,ADVISORY_COOLDOWN_MS} from "./advisory-rules.js";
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

test("empty aggregate, normal measurement and unavailable source stay distinct",()=>{
 const neutral={count:0,total:0,lastEvidenceId:null,lastEvidenceAt:null};
 for(const code of ["auth_failures","event_delivery_failures","order_history","payment_routing","notification_failures","engine_health"] as const){
  const empty=advisorySignal(code,neutral),unavailable=advisorySignal(code,null),normal=advisorySignal(code,{...neutral,total:4});
  assert.deepEqual([empty.readState,empty.observed,empty.count,empty.total,empty.level],["no_records",false,0,0,"unknown"]);
  assert.deepEqual([unavailable.readState,unavailable.observed,unavailable.count,unavailable.total,unavailable.level],["unavailable",false,null,null,"unknown"]);
  assert.deepEqual([normal.readState,normal.observed,normal.count,normal.total,normal.level],["measured",true,0,4,"normal"]);
  for(const signal of [empty,unavailable,normal])assert.equal(mayRaiseAdvisory(signal,undefined,now),false);
 }
 const pending=advisorySignal("event_pending",{...neutral,total:null});
 assert.deepEqual([pending.readState,pending.observed,pending.count,pending.level],["measured",true,0,"normal"]);
 for(const invalid of [{...neutral,count:1},{...neutral,count:-1},{...neutral,total:null}])assert.equal(advisorySignal("auth_failures",invalid).readState,"unavailable");
});

test("database failure category exposes no raw SQL, errors or private data",()=>{
 for(const [code,kind] of [["42P01","schema"],["42703","schema"],["42501","permission"],["57014","timeout_or_cancelled"],["08006","connection"],["PRIVATE_VALUE","other"]] as const){
  const failure=advisoryReadFailure({message:"PRIVATE_ERROR",cause:{code,query:"PRIVATE_SQL"}});assert.equal(failure,kind);
  const signal=advisorySignal("auth_failures",null,failure);assert.equal(signal.readFailure,kind);assert.doesNotMatch(JSON.stringify(signal),/PRIVATE_/);assert.equal(signal.level,"unknown");
 }
});
