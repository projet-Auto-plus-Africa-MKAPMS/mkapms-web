import type {VoicePlan,VoiceApproval} from "../policy.js";
import type {VoiceReservation,VoiceCloseEvidence} from "../contracts.js";
import type {VerifiedDuplexPort} from "./relay.js";
import type {BudgetedTurnPort} from "./turn-control.js";
import type {VerifiedFinalVoiceTurn} from "./pg-transcript.js";

/** Inactive provider-neutral contract. No WebSocket listener/client, endpoint,
 * upstream implementation, credential, provider URL or default activation.
 * The current direct PDG WebRTC data channel CANNOT satisfy this contract.
 */
export type DuplexAdapterProof=Readonly<{
 provider:string;model:string;tariffVersion:string;scope:"general";transport:"server-owned-websocket";
 verifiedUntil:number;proofId:string;
 immutableModel:true;noBrowserProviderChannel:true;verifiedOrderedPcm:true;
 verifiedProviderHardCostCap:true;verifiedIndependentStop:true;verifiedDurableUsage:true;
 verifiedFinalTurnEvents:true;verifiedSemanticVad:true;verifiedCancellation:true;
 maxDurationMs:number;maxResponses:number;maxExtraMicros:bigint;
 maxInputTokensPerResponse:number;maxOutputTokensPerResponse:number;
}>;
export interface ServerOwnedDuplexSession {
 readonly providerRef:string;
 readonly media:VerifiedDuplexPort;
 readonly turns:BudgetedTurnPort;
 /** Trusted adapter final event only; no partial/audio content persisted. */
 onVerifiedFinal(receive:(event:VerifiedFinalVoiceTurn)=>void):()=>void;
}
export interface ServerOwnedDuplexAdapter {
 readonly proof:DuplexAdapterProof;
 /** Future runtime enters only AFTER durable lease, current grant, explicit
  * user permission, attempted marker and verified proof. Must bind exact ref,
  * meter every frame and own server-side termination. */
 openReserved(plan:VoicePlan,reservation:VoiceReservation,signal:AbortSignal):Promise<ServerOwnedDuplexSession>;
 /** Idempotent independent stop + authenticated usage/facture evidence. */
 terminateOwned(providerRef:string,reservation:VoiceReservation,signal:AbortSignal):Promise<VoiceCloseEvidence|null>;
}
const proofId=(s:unknown)=>typeof s==="string"&&/^[A-Za-z0-9._:-]{1,120}$/.test(s);
const positive=(n:unknown)=>typeof n==="number"&&Number.isSafeInteger(n)&&n>0;
/** Merely selects an already validated adapter, never opens/charges. Default
 * empty registry and disabled approval reject all. Proof booleans are not
 * evidence by themselves: future operator-reviewed attestation and actual
 * enforced upstream cost/stop tests are required before configuring. */
export function selectApprovedDuplexAdapter(
 approval:VoiceApproval|null,plan:VoicePlan,
 adapters:ReadonlyMap<string,ServerOwnedDuplexAdapter>=new Map(),
 now=Date.now(),
):ServerOwnedDuplexAdapter|null{
 const live=(x:unknown)=>typeof x==="number"&&Number.isFinite(x)&&x>now;
 if(!Number.isFinite(now)||!plan||!plan.limits||approval?.enabled!==true||!approval.tariff||!approval.limits||!approval.proof||
    plan.scope!=="general"||approval.tariff.provider!==plan.provider||
    approval.tariff.modelSnapshot!==plan.model||approval.tariff.version!==plan.tariffVersion||
    !live(approval.tariff.verifiedUntil)||!live(plan.grantExpiresAt)||!live(plan.tariffExpiresAt)||
    !positive(plan.limits.durationMs)||plan.limits.durationMs>1800000||
    !positive(plan.limits.responses)||plan.limits.responses>200||
    !positive(plan.limits.inputTokensPerResponse)||!positive(plan.limits.outputTokensPerResponse)||
    !positive(plan.limits.frameBytes)||plan.limits.frameBytes<960||
    !positive(plan.limits.minFrameIntervalMs)||plan.limits.minFrameIntervalMs>20||
    typeof plan.maxExtraMicros!=="bigint"||plan.maxExtraMicros<0n||
    typeof approval.tariff.maxExtraMicros!=="bigint"||approval.tariff.maxExtraMicros<plan.maxExtraMicros||
    approval.proof.provider!==plan.provider||approval.proof.modelSnapshot!==plan.model||approval.proof.tariffVersion!==plan.tariffVersion||
    approval.proof.immutableModel!==true||approval.proof.verifiedHardLimits!==true||approval.proof.verifiedServerStop!==true||approval.proof.verifiedUsageCounters!==true||
    approval.proof.verifiedPricing!==true||approval.proof.transport!=="server-owned"||
    !positive(approval.limits.durationMs)||approval.limits.durationMs<plan.limits.durationMs||
    !positive(approval.limits.responses)||approval.limits.responses<plan.limits.responses||
    !positive(approval.limits.inputTokensPerResponse)||approval.limits.inputTokensPerResponse<plan.limits.inputTokensPerResponse||
    !positive(approval.limits.outputTokensPerResponse)||approval.limits.outputTokensPerResponse<plan.limits.outputTokensPerResponse||
    !positive(approval.proof.maxDurationMs)||approval.proof.maxDurationMs<plan.limits.durationMs||
    !positive(approval.proof.maxResponses)||approval.proof.maxResponses<plan.limits.responses||
    !positive(approval.proof.maxInputTokensPerResponse)||approval.proof.maxInputTokensPerResponse<plan.limits.inputTokensPerResponse||
    !positive(approval.proof.maxOutputTokensPerResponse)||approval.proof.maxOutputTokensPerResponse<plan.limits.outputTokensPerResponse||
    typeof approval.proof.maxExtraMicros!=="bigint"||approval.proof.maxExtraMicros<plan.maxExtraMicros)return null;
 const adapter=adapters.get(plan.provider),p=adapter?.proof;
 if(!adapter||!p||p.provider!==plan.provider||p.model!==plan.model||p.tariffVersion!==plan.tariffVersion||
    p.scope!=="general"||p.transport!=="server-owned-websocket"||!proofId(p.proofId)||!Number.isFinite(p.verifiedUntil)||p.verifiedUntil<=now||
    p.immutableModel!==true||p.noBrowserProviderChannel!==true||p.verifiedOrderedPcm!==true||p.verifiedProviderHardCostCap!==true||
    p.verifiedIndependentStop!==true||p.verifiedDurableUsage!==true||p.verifiedFinalTurnEvents!==true||p.verifiedSemanticVad!==true||p.verifiedCancellation!==true||
    !positive(p.maxDurationMs)||!positive(p.maxResponses)||!positive(p.maxInputTokensPerResponse)||!positive(p.maxOutputTokensPerResponse)||
    typeof p.maxExtraMicros!=="bigint"||p.maxExtraMicros<0n||
    p.maxDurationMs<plan.limits.durationMs||p.maxResponses<plan.limits.responses||
    p.maxInputTokensPerResponse<plan.limits.inputTokensPerResponse||p.maxOutputTokensPerResponse<plan.limits.outputTokensPerResponse||
    p.maxExtraMicros<plan.maxExtraMicros)return null;
 return adapter;
}
