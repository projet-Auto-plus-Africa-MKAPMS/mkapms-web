/** Inactive orchestration to test budget/once-only ordering. No implementation
 * of the durable ledger or transport, no production route, no secret. A future
 * adapter must reuse the existing Responses transport and verify all proofs. */
import {authorizeWeb,WEB_TIMEOUT_MS,WebRejected,type WebApproval,type WebGrant,type WebPlan,type WebPrincipal,type WebRequest} from "./policy.js";
import {buildWebRequest,decodeWebResponse,WEB_RESPONSES_PATH,type WebPublicResult,type WebUsageEvidence} from "./provider-contract.js";

/** Never pass query text or language to budget ledger. */
export type WebReservationPlan = Omit<WebPlan,"query"|"language"|"tariff">;
export type WebReserveResult = {kind:"reserved";id:string}|{kind:"duplicate"|"budget"|"capacity"|"unavailable"};
export interface WebLedger {
  /** Atomic DB transaction across all workers: unique account/request, current
   * paid grant and period, day+period+global count/cost/concurrency reservation.
   * Never release an uncertain or attempted reservation on expiry alone. */
  reserve(plan:WebReservationPlan):Promise<WebReserveResult>;
  /** Durable one-time CAS; revalidate grant, tariff/time and kill switch under
   * DB lock. Only the successful owner can attempt a provider operation. */
  begin(id:string,plan:WebReservationPlan):Promise<{remainingMs:number}|false>;
  /** Persist actual evidence and uncertainty. Reservation STAYS held until
   * authoritative billing reconciliation; unknown usage never reduces it.
   * Overrun must trip the global circuit breaker, not silently clamp. */
  record(id:string,evidence:{chargedMicros:bigint|null;usage?:WebUsageEvidence;status:"ok"|"no_sources"|"unverified_usage"|"invalid_response"|"limit_exceeded"|"transport_failed"}):Promise<boolean>;
}
export interface BoundedWebTransport {
  /** One fixed Responses HTTP request, no redirect, no retry, no secret in
   * logs, bounded response bytes. No request to a URL found in the results. */
  once(input:{path:typeof WEB_RESPONSES_PATH;body:ReturnType<typeof buildWebRequest>;signal:AbortSignal}):Promise<unknown>;
}
export type WebRunResult = {ok:true;result:WebPublicResult}|{ok:false;reason:string};
export async function runBoundedWebSearch(input:{principal:WebPrincipal;grant:WebGrant|null;request:WebRequest;approval:WebApproval|null;ledger:WebLedger;transport:BoundedWebTransport;clock?:()=>number}):Promise<WebRunResult>{
  const now=input.clock??Date.now;
  let plan:WebPlan;try{plan=authorizeWeb(input.principal,input.grant,input.request,input.approval,now());}catch(e){return {ok:false,reason:e instanceof WebRejected?e.reason:"unavailable"};}
  const {query: _query,language: _language,tariff: _tariff,...budgetPlan}=plan;
  let reservation:WebReserveResult;try{reservation=await input.ledger.reserve(budgetPlan);}catch{return {ok:false,reason:"unavailable"};}
  if(reservation.kind!=="reserved")return {ok:false,reason:reservation.kind};
  // No provider attempt if grant expires or durable begin rejects. Existing
  // reservation is left to ledger reconciliation, never falsely refunded.
  if(now()>=plan.expiresAt)return {ok:false,reason:"entitlement"};
  const beginMonotonic=performance.now();
  let started:{remainingMs:number}|false;
  try{started=await input.ledger.begin(reservation.id,budgetPlan);if(!started||!Number.isSafeInteger(started.remainingMs)||started.remainingMs<=0)return {ok:false,reason:"unavailable"};}catch{return {ok:false,reason:"unavailable"};}
  if(now()>=plan.expiresAt)return {ok:false,reason:"entitlement"};
  const controller=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined;
  let raw:unknown;
  try{
    const timeout=Math.min(WEB_TIMEOUT_MS,plan.expiresAt-now(),started.remainingMs-Math.ceil(performance.now()-beginMonotonic));
    if(timeout<=0)throw new Error("expired");
    const deadline=new Promise<never>((_,reject)=>{timer=setTimeout(()=>{reject(new Error("timeout"));controller.abort();},timeout);});
    raw=await Promise.race([deadline,input.transport.once({path:WEB_RESPONSES_PATH,body:buildWebRequest(plan),signal:controller.signal})]);
  }catch{try{await input.ledger.record(reservation.id,{chargedMicros:null,status:"transport_failed"});}catch{}return {ok:false,reason:"unavailable"};}
  finally{if(timer!==undefined)clearTimeout(timer);controller.abort();}
  const decoded=decodeWebResponse(plan,raw,now());
  try{if(!await input.ledger.record(reservation.id,{chargedMicros:decoded.chargedMicros,...(decoded.usage?{usage:decoded.usage}:{}),status:decoded.reason}))return {ok:false,reason:"unavailable"};}catch{return {ok:false,reason:"unavailable"};}
  if(now()>=plan.expiresAt)return {ok:false,reason:"entitlement"};
  return decoded.result?{ok:true,result:decoded.result}:{ok:false,reason:decoded.reason};
}
