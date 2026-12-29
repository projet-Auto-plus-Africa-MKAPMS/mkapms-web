import test from "node:test";
import assert from "node:assert/strict";
import {selectApprovedDuplexAdapter,type ServerOwnedDuplexAdapter,type DuplexAdapterProof} from "./duplex-adapter-contract.js";
import type {VoiceApproval,VoicePlan} from "../policy.js";
const now=1000;
const plan={provider:"fixture",model:"immutable-fixture",tariffVersion:"v1",scope:"general",grantExpiresAt:2000,tariffExpiresAt:2000,maxExtraMicros:10n,
 limits:{durationMs:100,responses:2,inputTokensPerResponse:100,outputTokensPerResponse:50,frameBytes:960,minFrameIntervalMs:20}} as VoicePlan;
const approval={enabled:true,tariff:{provider:"fixture",modelSnapshot:"immutable-fixture",version:"v1",verifiedUntil:2000,maxExtraMicros:10n},
 limits:{durationMs:100,responses:2,inputTokensPerResponse:100,outputTokensPerResponse:50},
 proof:{provider:"fixture",modelSnapshot:"immutable-fixture",tariffVersion:"v1",immutableModel:true,verifiedHardLimits:true,verifiedServerStop:true,verifiedUsageCounters:true,verifiedPricing:true,transport:"server-owned",
 maxDurationMs:100,maxResponses:2,maxInputTokensPerResponse:100,maxOutputTokensPerResponse:50,maxExtraMicros:10n}} as VoiceApproval;
const proof:DuplexAdapterProof={provider:"fixture",model:"immutable-fixture",tariffVersion:"v1",scope:"general",transport:"server-owned-websocket",verifiedUntil:2000,proofId:"fixture-proof",
 immutableModel:true,noBrowserProviderChannel:true,verifiedOrderedPcm:true,verifiedProviderHardCostCap:true,verifiedIndependentStop:true,verifiedDurableUsage:true,verifiedFinalTurnEvents:true,verifiedSemanticVad:true,verifiedCancellation:true,
 maxDurationMs:100,maxResponses:2,maxExtraMicros:10n,maxInputTokensPerResponse:100,maxOutputTokensPerResponse:50};
const fixture=(p:DuplexAdapterProof=proof)=>{const a:ServerOwnedDuplexAdapter={proof:p,openReserved:async()=>{throw Error("must not open");},terminateOwned:async()=>{throw Error("must not terminate");}};return new Map([["fixture",a]]);};
test("disabled approval, empty registry, wrong scope, stale proof, browser-owned or unknown cap cannot select",()=>{
 assert.equal(selectApprovedDuplexAdapter(null,plan,fixture(),now),null);
 assert.equal(selectApprovedDuplexAdapter(approval,plan,new Map(),now),null);
 assert.equal(selectApprovedDuplexAdapter(approval,{...plan,scope:"automotive"},fixture(),now),null);
 for(const p of [{...proof,verifiedUntil:999},{...proof,noBrowserProviderChannel:false as true},{...proof,verifiedIndependentStop:false as true},
   {...proof,verifiedProviderHardCostCap:false as true},{...proof,verifiedSemanticVad:false as true},{...proof,model:"other"},{...proof,maxExtraMicros:9n},{...proof,maxResponses:1}]){
  assert.equal(selectApprovedDuplexAdapter(approval,plan,fixture(p),now),null);
 }
});
test("matching mock proof selection never invokes adapter/provider",()=>{
 const registry=fixture();assert.equal(selectApprovedDuplexAdapter(approval,plan,registry,now),registry.get("fixture"));
});

test("wider adapter cannot override plan approval or mismatched approval proof/NaN expiry",()=>{
 const registry=fixture({...proof,maxDurationMs:1000,maxResponses:100});
 assert.equal(selectApprovedDuplexAdapter(approval,{...plan,limits:{...plan.limits,durationMs:101}},registry,now),null);
 assert.equal(selectApprovedDuplexAdapter({...approval,proof:{...approval.proof,modelSnapshot:"other"}},plan,registry,now),null);
 assert.equal(selectApprovedDuplexAdapter(approval,{...plan,grantExpiresAt:NaN},registry,now),null);
});
