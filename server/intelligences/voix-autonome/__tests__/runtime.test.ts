import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { authorizeVoice, reserveCost, VOICE_PROFILES, VOICE_LANGUAGES, type VoiceApproval, type VoiceGrant, type VoicePlan, type VoicePrincipal, type VoiceRequest } from "../policy.js";
import { AutonomousVoiceRuntime } from "../runtime.js";
import type { VoiceLedger, VoiceReservation, VoiceReserveDecision, VoiceProvider, VoiceConnection, VoiceCloseEvidence, VoiceState, VoiceStopReason, VoiceEventSink, VoiceProviderEvent, VoiceProviderEventSink, VoicePublicEvent } from "../contracts.js";
const later = () => Date.now()+60_000;
const principal: VoicePrincipal = {accountId:7,profile:"customer"};
const grant = (): VoiceGrant => ({accountId:7,profile:"customer",scopes:["general"],expiresAt:later(),enabled:true,grantId:"fixture-grant",periodStart:Date.now()-3_600_000,periodEnd:Date.now()+86_400_000,sessionDurationMs:1_000,sessionResponses:10,dailySessions:10,dailyDurationMs:60_000,dailyMicros:1_000_000n,periodSessions:100,periodDurationMs:600_000,periodMicros:10_000_000n});
const request = (overrides: Partial<VoiceRequest> = {}): VoiceRequest => ({requestId:randomUUID(),scope:"general",language:"fr-FR",voice:"fixture",media:"audio",...overrides});
const approval = (patch: Partial<VoiceApproval> = {}): VoiceApproval => ({enabled:true,profiles:["customer","professional","developer","automotive","staff","direction"],languages:VOICE_LANGUAGES,voices:["fixture"],tariff:{provider:"fixture",modelSnapshot:"fixture-2026-01-01",version:"fixture-price-v1",source:"https://example.invalid/fixture-pricing",verifiedUntil:later(),currency:"USD",maxInputMicrosPerMillion:32_000_000n,maxOutputMicrosPerMillion:64_000_000n,maxExtraMicros:10n},limits:{durationMs:500,responses:2,inputTokensPerResponse:100,outputTokensPerResponse:10,pcmBytes:64,outputPcmBytes:64,frameBytes:16,minFrameIntervalMs:1,accountSessionsPerDay:10,globalSessionsPerDay:100,globalConcurrent:5,accountDurationMsPerDay:60_000,globalDurationMsPerDay:600_000,accountDailyMicros:1_000_000n,globalDailyMicros:10_000_000n},proof:{transport:"server-owned",provider:"fixture",modelSnapshot:"fixture-2026-01-01",tariffVersion:"fixture-price-v1",immutableModel:true,verifiedHardLimits:true,verifiedPricing:true,verifiedServerStop:true,verifiedUsageCounters:true,maxDurationMs:1_000,maxResponses:10,maxInputTokensPerResponse:1_000,maxOutputTokensPerResponse:100},...patch});
const wait = (ms: number) => new Promise(resolve=>setTimeout(resolve,ms));
const error = (reason: string) => ({name:"VoiceRejected",reason});
class FakeLedger implements VoiceLedger {
  rows = new Map<string,VoiceReservation>(); calls:string[]=[];
  async reserve(plan:VoicePlan):Promise<VoiceReserveDecision> {
    this.calls.push("reserve");
    const existing=[...this.rows.values()].find(x=>x.actor===plan.actor&&x.requestId===plan.requestId);
    if(existing)return {kind:"existing",reservation:existing};
    if([...this.rows.values()].some(x=>x.state==="uncertain"))return {kind:"unavailable"};
    if([...this.rows.values()].some(x=>x.actor===plan.actor&&x.state!=="closed"))return {kind:"capacity"};
    const r:VoiceReservation={id:randomUUID(),actor:plan.actor,requestId:plan.requestId,state:"reserved",provider:plan.provider,model:plan.model,tariffVersion:plan.tariffVersion,attempted:false,reconciliationRequired:false,providerRef:null,reservedDurationMs:plan.limits.durationMs,reservedMicros:plan.reservedMicros,chargedMicros:plan.reservedMicros,deadlineMs:Date.now()+plan.limits.durationMs,remainingMs:plan.limits.durationMs,lease:null};this.rows.set(r.id,r);return {kind:"new",reservation:r};
  }
  row(id:string){return this.rows.get(id)!;}
  update(id:string,patch:Partial<VoiceReservation>){this.rows.set(id,{...this.row(id),...patch});}
  async claim(id:string,lease:string){this.calls.push("claim");if(this.row(id).state!=="reserved")return null;this.update(id,{state:"opening",lease});return this.row(id);}
  async beginProvider(id:string,lease:string){this.calls.push("begin");if(this.row(id).lease!==lease||this.row(id).attempted)return null;this.update(id,{attempted:true});return this.row(id).remainingMs;}
  async activate(id:string,lease:string,providerRef:string){this.calls.push("activate");if(this.row(id).lease!==lease||[...this.rows.values()].some(r=>r.id!==id&&r.providerRef===providerRef))return false;this.update(id,{state:"active",providerRef});return true;}
  async markClosing(id:string,lease:string,reason:VoiceStopReason,providerRef?:string,requiresReview=false){this.calls.push("closing:"+reason);if(this.row(id).lease!==lease||this.row(id).state==="closed"||providerRef&&[...this.rows.values()].some(r=>r.id!==id&&r.providerRef===providerRef))return false;this.update(id,{state:"closing",reconciliationRequired:this.row(id).reconciliationRequired||requiresReview,providerRef:providerRef??this.row(id).providerRef});return true;}
  async finish(id:string,lease:string,evidence:VoiceCloseEvidence|null,reason:VoiceStopReason){this.calls.push("finish:"+reason);const r=this.row(id);if(r.lease!==lease||!['closing','uncertain'].includes(r.state))return;this.update(id,{state:!r.reconciliationRequired&&(evidence?.kind==="never-opened"&&!r.attempted||evidence?.kind==="provider"&&evidence.stopped&&evidence.usageComplete&&evidence.billedMicros<=r.reservedMicros)?"closed":"uncertain",chargedMicros:r.reconciliationRequired?r.reservedMicros:evidence?.kind==="never-opened"&&!r.attempted?0n:evidence?.kind==="provider"?evidence.billedMicros:r.reservedMicros});}
  async claimExpired(lease:string,limit:number){const out=[...this.rows.values()].filter(r=>r.state!=="closed"&&r.deadlineMs<=Date.now()).slice(0,limit);for(const r of out)this.update(r.id,{state:"closing",lease});return out.map(r=>({...r,lease}));}
}
class FakeProvider implements VoiceProvider {
  readonly id="fixture"; calls:string[]=[]; lastConfig:Parameters<VoiceProvider["open"]>[0]|null=null; evidence:VoiceCloseEvidence|null={kind:"provider",providerRef:"rtc_fixture",model:"fixture-2026-01-01",tariffVersion:"fixture-price-v1",stopped:true,usageComplete:true,billedMicros:500n};
  failOpen=false; lostStop=false; openDelay=0; respondDelay=0; hungRespond=false; active=false; eventSink:VoiceProviderEventSink|null=null; outputEvents:VoiceProviderEvent[]=[]; earlyOutput=false;missingUsage=false;usageOverrun=false;responseCount=0;
  async open(config:Parameters<VoiceProvider["open"]>[0],signal:AbortSignal,events:VoiceProviderEventSink):Promise<VoiceConnection>{
    this.calls.push("open");this.lastConfig=config;this.eventSink=events;if(this.earlyOutput)events({type:"audio",pcm:new Uint8Array(8)});if(this.openDelay)await wait(this.openDelay);if(this.failOpen)throw new Error("fixture");this.active=true;
    return {ref:"rtc_fixture",appendPcm:async frame=>{this.calls.push("pcm:"+frame.byteLength);},respond:async signal=>{this.calls.push("respond");this.responseCount++;for(const event of this.outputEvents){if(!events(event))break;}if(this.hungRespond)await new Promise<void>(()=>undefined);if(this.respondDelay)await wait(this.respondDelay);if(!this.missingUsage)events({type:"usage",responses:this.responseCount,inputTokens:this.usageOverrun?999999:this.responseCount*10,outputTokens:this.responseCount*5,extraMicros:0n});},close:()=>{this.calls.push("local-close");}};
  }
  async terminate(ref:string,pricing:Readonly<{model:string;tariffVersion:string}>,signal:AbortSignal){assert.equal(ref,"rtc_fixture");assert.equal(pricing.model,"fixture-2026-01-01");assert.equal(pricing.tariffVersion,"fixture-price-v1");this.calls.push("terminate");if(this.lostStop)throw new Error("stop unavailable");this.active=false;return this.evidence;}
}
function kit(a:VoiceApproval|null=approval()){
  const ledger=new FakeLedger(),provider=new FakeProvider();let entitlement:VoiceGrant|null=grant(),lookups=0;
  const runtime=new AutonomousVoiceRuntime(ledger,async()=>{lookups++;return entitlement;},a,new Map([[provider.id,provider]]));
  return {runtime,ledger,provider,lookups:()=>lookups,revoke:()=>{entitlement=null;}};
}

test("off by default, no entitlement lookup or provider; all profiles require separate account proof",async()=>{
  const k=kit(null);await assert.rejects(k.runtime.start(principal,request()),error("disabled"));assert.equal(k.lookups(),0);assert.deepEqual(k.ledger.calls,[]);assert.deepEqual(k.provider.calls,[]);
  for(const profile of VOICE_PROFILES){const p={accountId:7,profile};assert.throws(()=>authorizeVoice(approval(),p,null,request(),Date.now()),error(profile==="guest"?"auth":"entitlement"));if(profile!=="guest")assert.equal(authorizeVoice(approval(),p,{...grant(),profile},request(),Date.now()).profile,profile);}
  assert.throws(()=>authorizeVoice(approval(),{accountId:null,profile:"guest"},grant(),request(),Date.now()),error("auth"));
  assert.throws(()=>authorizeVoice(approval(),{accountId:8,profile:"customer"},grant(),request(),Date.now()),error("entitlement"));
  assert.throws(()=>authorizeVoice(approval(),principal,grant(),request({scope:"automotive"}),Date.now()),error("entitlement"));
});
test("pricing uses worst-case complete context, exact micro-USD, explicit model and tariff proof",()=>{
  const a=approval();assert.equal(reserveCost(a.tariff,a.limits),7_690n);const p=authorizeVoice(a,principal,grant(),request(),Date.now());assert.equal(p.reservedMicros,7_690n);
  const precise={...a.tariff,maxInputMicrosPerMillion:1n,maxOutputMicrosPerMillion:1n,maxExtraMicros:0n};assert.equal(reserveCost(precise,{...a.limits,inputTokensPerResponse:1,outputTokensPerResponse:1}),4n);
  for(const patch of [{proof:{...a.proof,verifiedServerStop:false}},{proof:{...a.proof,modelSnapshot:"other-model"}},{proof:{...a.proof,immutableModel:false}},{tariff:{...a.tariff,verifiedUntil:Date.now()-1}},{tariff:{...a.tariff,source:"http://example.invalid"}},{limits:{...a.limits,durationMs:3_600_001}},{limits:{...a.limits,outputTokensPerResponse:101}},{limits:{...a.limits,globalDailyMicros:1n}}])assert.throws(()=>authorizeVoice(approval(patch),principal,grant(),request(),Date.now()),error("configuration"));
  assert.throws(()=>authorizeVoice(approval({limits:{...a.limits,accountDailyMicros:1n}}),principal,grant(),request(),Date.now()),error("budget"));
  for(const language of VOICE_LANGUAGES)assert.equal(authorizeVoice(a,principal,grant(),request({language}),Date.now()).language,language);
  assert.throws(()=>authorizeVoice(a,principal,grant(),request({media:"video" as "audio"}),Date.now()),error("request"));
  assert.throws(()=>authorizeVoice(a,principal,grant(),request({voice:"arbitrary-voice"}),Date.now()),error("request"));
  assert.throws(()=>authorizeVoice(approval({languages:["fr-FR"]}),principal,grant(),request({language:"ar-SA"}),Date.now()),error("request"));
});
test("reservation before open, idempotency, restricted provider configuration, verified close and no audio persistence",async()=>{
  const k=kit();const req=request();const a=await k.runtime.start(principal,req);assert.equal(a.kind,"started");if(a.kind!=="started")return;
  assert.deepEqual(k.ledger.calls,["reserve","claim","begin","activate"]);assert.deepEqual(k.provider.calls,["open"]);assert.deepEqual(await k.runtime.start(principal,req),{kind:"existing",sessionId:a.sessionId});assert.equal(k.provider.calls.length,1);
  assert.deepEqual(Object.keys(k.provider.lastConfig!).sort(),["durationMs","language","maxInputTokens","maxOutputPcmBytes","maxOutputTokens","maxPcmBytes","maxResponses","model","scope","tariffVersion","voice"].sort());
  await a.handle.appendPcm(new Uint8Array(8));await a.handle.respond();await a.handle.respond();await a.handle.stop();assert.deepEqual(k.provider.calls,["open","pcm:8","respond","respond","local-close","terminate"]);assert.equal(k.ledger.row(a.sessionId).state,"closed");assert.equal(k.ledger.row(a.sessionId).chargedMicros,500n);assert(!k.provider.active);assert(!("frame" in k.ledger.row(a.sessionId)));await assert.rejects(a.handle.respond(),error("unavailable"));
});
test("revoked entitlement stops provider before any further media or output",async()=>{
  const k=kit();const a=await k.runtime.start(principal,request());if(a.kind!=="started")assert.fail();k.revoke();await assert.rejects(a.handle.appendPcm(new Uint8Array(8)),error("entitlement"));assert.deepEqual(k.provider.calls,["open","local-close","terminate"]);assert.equal(k.ledger.row(a.sessionId).state,"closed");
});
test("oversize PCM and overlapping operations do not bypass limits",async()=>{
  const k=kit();const a=await k.runtime.start(principal,request());if(a.kind!=="started")assert.fail();await assert.rejects(a.handle.appendPcm(new Uint8Array(18)),error("request"));assert(!k.provider.calls.some(x=>x.startsWith("pcm")));assert.equal(k.ledger.row(a.sessionId).state,"closed");
  const j=kit();j.provider.respondDelay=40;const b=await j.runtime.start(principal,request());if(b.kind!=="started")assert.fail();const pending=b.handle.respond();await assert.rejects(b.handle.respond(),error("capacity"));await pending;await b.handle.stop();assert.equal(j.provider.calls.filter(x=>x==="respond").length,1);
});
test("hard deadline aborts ignored provider response and terminates upstream without client stop",async()=>{
  const a=approval();const k=kit({...a,limits:{...a.limits,durationMs:80}});k.provider.hungRespond=true;const x=await k.runtime.start(principal,request());if(x.kind!=="started")assert.fail();await assert.rejects(x.handle.respond(),error("unavailable"));assert(!k.provider.active);assert(k.provider.calls.includes("terminate"));assert.equal(k.ledger.row(x.sessionId).state,"closed");
});
test("opening timeout terminates a late result; uncertain payment retained until proof",async()=>{
  const a=approval();const k=kit({...a,limits:{...a.limits,durationMs:35}});k.provider.openDelay=100;await assert.rejects(k.runtime.start(principal,request()),error("unavailable"));const row=[...k.ledger.rows.values()][0];assert.equal(row.state,"uncertain");assert.equal(row.chargedMicros,row.reservedMicros);await wait(120);assert.equal(k.ledger.row(row.id).state,"closed");assert(!k.provider.active);assert(k.provider.calls.includes("terminate"));
});
test("provider failure freezes ledger and recovery retries known references; unknown remains charged",async()=>{
  const k=kit();k.provider.lostStop=true;const a=await k.runtime.start(principal,request());if(a.kind!=="started")assert.fail();await a.handle.stop();assert.equal(k.ledger.row(a.sessionId).state,"uncertain");assert.equal(k.ledger.row(a.sessionId).chargedMicros,k.ledger.row(a.sessionId).reservedMicros);await assert.rejects(k.runtime.start(principal,request()),error("unavailable"));k.ledger.update(a.sessionId,{deadlineMs:Date.now()-1});k.provider.lostStop=false;assert.equal(await k.runtime.recover(),1);assert.equal(k.ledger.row(a.sessionId).state,"closed");
  const j=kit();j.provider.failOpen=true;await assert.rejects(j.runtime.start(principal,request()),error("unavailable"));const row=[...j.ledger.rows.values()][0];j.ledger.update(row.id,{deadlineMs:Date.now()-1});assert.equal(await j.runtime.recover(),1);assert.equal(j.ledger.row(row.id).state,"uncertain");assert.equal(j.ledger.row(row.id).chargedMicros,row.reservedMicros);
});
test("recovery of genuinely unclaimed reservations uses zero provider spend and no call",async()=>{
  const k=kit();const p=authorizeVoice(approval(),principal,grant(),request(),Date.now());const d=await k.ledger.reserve(p);if(d.kind!=="new")assert.fail();k.ledger.update(d.reservation.id,{deadlineMs:Date.now()-1});assert.equal(await k.runtime.recover(),1);assert.equal(k.ledger.row(d.reservation.id).state,"closed");assert.equal(k.ledger.row(d.reservation.id).chargedMicros,0n);assert.deepEqual(k.provider.calls,[]);
});

test("only actual provider output is forwarded; oversized or unsolicited output force close",async()=>{
  const k=kit();const received:VoicePublicEvent[]=[];const a=await k.runtime.start(principal,request(),e=>{received.push(e);return true;});if(a.kind!=="started")assert.fail();assert.equal(received.length,0);k.provider.outputEvents=[{type:"state",state:"thinking"},{type:"state",state:"speaking"},{type:"audio",pcm:new Uint8Array(12)},{type:"state",state:"listening"}];await a.handle.respond();assert.deepEqual(received.map(e=>e.type),["state","state","audio","state"]);assert.equal((received[2] as {pcm:Uint8Array}).pcm.byteLength,12);await a.handle.stop();assert.equal(k.provider.eventSink?.({type:"audio",pcm:new Uint8Array(4)}),false);assert.equal(received.length,4);
  const j=kit();j.provider.outputEvents=[{type:"audio",pcm:new Uint8Array(66)}];let bad=0;const b=await j.runtime.start(principal,request(),()=>{bad++;return true;});if(b.kind!=="started")assert.fail();await assert.rejects(b.handle.respond(),error("unavailable"));assert.equal(bad,0);assert(!j.provider.active);
  const z=kit();z.provider.earlyOutput=true;await assert.rejects(z.runtime.start(principal,request()),error("unavailable"));assert(!z.provider.active);assert(z.provider.calls.includes("terminate"));
});
test("grant caps reduce approved session and fail-closed on independent idle revocation",async()=>{
  const a=approval();const g={...grant(),sessionDurationMs:40,sessionResponses:1};const p=authorizeVoice(a,principal,g,request(),Date.now());assert.equal(p.limits.durationMs,40);assert.equal(p.limits.responses,1);assert.equal(p.reservedMicros,3_850n);
  const ledger=new FakeLedger(),provider=new FakeProvider();let entitlement:VoiceGrant|null={...grant(),sessionDurationMs:3_000};const runtime=new AutonomousVoiceRuntime(ledger,async()=>entitlement,{...a,limits:{...a.limits,durationMs:3_000},proof:{...a.proof,maxDurationMs:3_000}},new Map([[provider.id,provider]]));const x=await runtime.start(principal,request());if(x.kind!=="started")assert.fail();entitlement=null;await wait(1_150);assert(!provider.active);assert(ledger.calls.includes("closing:revoked"));assert.equal(ledger.row(x.sessionId).state,"closed");
});

test("missing or excessive authoritative usage prevents further responses and exposes no accounting event to caller",async()=>{
  const k=kit();k.provider.missingUsage=true;const a=await k.runtime.start(principal,request());if(a.kind!=="started")assert.fail();await assert.rejects(a.handle.respond(),error("unavailable"));assert(!k.provider.active);assert.equal(k.ledger.row(a.sessionId).state,"uncertain");assert.equal(k.provider.calls.filter(x=>x==="respond").length,1);
  const j=kit();j.provider.usageOverrun=true;let delivered=0;const b=await j.runtime.start(principal,request(),()=>{delivered++;return true;});if(b.kind!=="started")assert.fail();await assert.rejects(b.handle.respond(),error("unavailable"));assert(!j.provider.active);assert.equal(j.ledger.row(b.sessionId).state,"uncertain");assert.equal(delivered,0);
});

test("duplicate upstream reference never terminates another account's bound call",async()=>{
  const ledger=new FakeLedger(),provider=new FakeProvider();const runtime=new AutonomousVoiceRuntime(ledger,async p=>({...grant(),accountId:p.accountId!}),approval(),new Map([[provider.id,provider]]));const first=await runtime.start(principal,request());if(first.kind!=="started")assert.fail();await assert.rejects(runtime.start({...principal,accountId:8},request()),error("unavailable"));assert.equal(provider.calls.filter(x=>x==="terminate").length,0);assert.equal(ledger.row(first.sessionId).state,"active");assert([...ledger.rows.values()].some(r=>r.id!==first.sessionId&&r.state==="uncertain"&&r.reconciliationRequired));await first.handle.stop();assert.equal(provider.calls.filter(x=>x==="terminate").length,1);
});
