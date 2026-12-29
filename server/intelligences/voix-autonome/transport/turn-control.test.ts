import assert from "node:assert/strict";
import test from "node:test";
import {createEnergyActivityDetector,createTurnGate,type VerifiedTurnEnd} from "./turn-control.js";
const frame=(v:number)=>{const a=new Uint8Array(960),d=new DataView(a.buffer);for(let i=0;i<960;i+=2)d.setInt16(i,v,true);return a;};
const end=(generation:number,inputTokens=10,outputTokens=5):VerifiedTurnEnd=>({generation,stopped:true,usageComplete:true,usage:{responses:generation,inputTokens,outputTokens,extraMicros:1n}});
const setup=()=>{
 let halts=0;const flush:number[]=[],persist:number[]=[],reasons:string[]=[];
 const authority=new AbortController();
 const port={cancel:async(id:number)=>end(id),persistObservedUsage:async(u:VerifiedTurnEnd["usage"])=>{persist.push(u.responses);return true;},flushPlayback:(id:number)=>{flush.push(id);return true;},halt:(reason:string)=>{halts++;reasons.push(reason);}};
 const limits={responses:2,inputPerResponse:100,outputPerResponse:50,extraMicros:10n};
 return{authority,port,limits,flush,persist,reasons,get halts(){return halts;}};
};
test("measured PCM energy only, short spike/silence/hysteresis; not semantic speech",()=>{
 const d=createEnergyActivityDetector({startThreshold:.2,endThreshold:.1,startFrames:2,endFrames:3});
 assert.equal(d.observe(frame(0)),null);assert.equal(d.observe(frame(16384)),null);assert.equal(d.observe(frame(0)),null);
 assert.equal(d.observe(frame(16384)),null);assert.equal(d.observe(frame(16384)),"begin");
 assert.equal(d.observe(frame(0)),null);assert.equal(d.observe(frame(5000)),null);assert.equal(d.observe(frame(0)),null);
 assert.equal(d.observe(frame(0)),null);assert.equal(d.observe(frame(0)),"end");assert.equal(d.observe(frame(0)),null);
});
test("barge-in locally drops old generation immediately, next denied until cancellation and durable usage",async()=>{
 const f=setup();let release!:()=>void;
 const p={...f.port,cancel:async(id:number)=>{await new Promise<void>(r=>{release=r;});return end(id);}};
 const gate=createTurnGate(p,f.authority.signal,f.limits);
 assert.equal(gate.allocate(),1);assert.equal(gate.canDeliverAudio(1),true);
 const stopping=gate.interrupt(1);await Promise.resolve();
 assert.deepEqual(f.flush,[1]);assert.equal(gate.canDeliverAudio(1),false);assert.equal(gate.allocate(),null);
 release();assert.equal(await stopping,true);assert.deepEqual(f.persist,[1]);assert.equal(gate.allocate(),2);
 assert.equal(gate.canDeliverAudio(1),false);assert.equal(gate.canDeliverAudio(2),true);
 assert.equal(await gate.complete(end(2,20,10)),true);assert.equal(gate.allocate(),null);gate.close();assert.equal(f.halts,1);
});
test("unproven/mismatched cancellation or usage overflow halts, never opens next response",async()=>{
 for(const bad of [{...end(2)},{...end(1,111)},{...end(1),usageComplete:false as true}]){
  const f=setup();const g=createTurnGate({...f.port,cancel:async()=>bad},f.authority.signal,f.limits);
  assert.equal(g.allocate(),1);assert.equal(await g.interrupt(1),false);assert.equal(g.allocate(),null);assert.equal(f.halts,1);
 }
});
test("failed persistence, local flush denial and authority revocation stop",async()=>{
 const f=setup();const g=createTurnGate({...f.port,persistObservedUsage:async()=>false},f.authority.signal,f.limits);
 assert.equal(g.allocate(),1);assert.equal(await g.complete(end(1)),false);assert.equal(f.halts,1);
 const h=setup();const a=createTurnGate({...h.port,flushPlayback:()=>false},h.authority.signal,h.limits);assert.equal(a.allocate(),1);assert.equal(await a.interrupt(1),false);assert.equal(h.halts,1);
 const t=setup();const b=createTurnGate({...t.port,cancel:()=>new Promise(()=>{})},t.authority.signal,t.limits);assert.equal(b.allocate(),1);
 const pending=b.interrupt(1);t.authority.abort();assert.equal(await pending,false);assert.deepEqual(t.reasons,["closed","proof-conflict"]);
});

test("a second turn cannot spend unused prior turn token capacity",async()=>{
 const f=setup(),g=createTurnGate(f.port,f.authority.signal,f.limits);
 assert.equal(g.allocate(),1);assert.equal(await g.complete(end(1,1,1)),true);
 assert.equal(g.allocate(),2);assert.equal(await g.complete(end(2,150,60)),false);
 assert.equal(f.halts,1);
});

test("malformed generation before allocation is never delivered or canceled",async()=>{
 const f=setup(),g=createTurnGate(f.port,f.authority.signal,f.limits);
 for(const id of [null,undefined,0,-1,NaN] as number[]){
  assert.equal(g.canDeliverAudio(id),false);assert.equal(await g.interrupt(id),false);
 }
 assert.equal(f.flush.length,0);assert.equal(g.allocate(),1);g.close();
});
test("late contradictory terminal after normal stop requests sticky durable conflict",async()=>{
 const f=setup(),g=createTurnGate(f.port,f.authority.signal,f.limits);
 assert.equal(g.allocate(),1);g.close();
 assert.equal(await g.complete(end(2)),false);
 assert.deepEqual(f.reasons,["closed","proof-conflict"]);
 assert.equal(await g.complete(end(2)),false);
 assert.deepEqual(f.reasons,["closed","proof-conflict"]);
});

test("provider finished but local playback may still be queued: purge completed generation without recancel or new budget",async()=>{
 const f=setup();let cancels=0;const g=createTurnGate({...f.port,cancel:async(id)=>{cancels++;return end(id);}},f.authority.signal,f.limits);
 assert.equal(g.allocate(),1);assert.equal(await g.complete(end(1)),true);
 assert.equal(g.flushCompleted(1),true);assert.equal(g.flushCompleted(1),false);
 assert.deepEqual(f.flush,[1]);assert.equal(cancels,0);assert.deepEqual(f.persist,[1]);assert.equal(g.allocate(),2);g.close();
});
