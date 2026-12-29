/** PostgreSQL research-only accounting. No app installation or real resolver.
 * Voice reservations are intentionally NOT reused (distinct media and stop
 * semantics). All admission/attempt/settlement gates serialize in the DB. */
import {createHash,randomUUID} from "node:crypto";
import type {Pool,PoolClient} from "pg";
import type {WebLedger,WebReservationPlan,WebReserveResult} from "./runtime-contract.js";
import type {WebUsageEvidence} from "./provider-contract.js";
import {WEB_TIMEOUT_MS} from "./policy.js";
const max=(a:bigint,b:bigint)=>a>b?a:b;
const min=(a:bigint,b:bigint)=>a<b?a:b;
const count=(n:unknown):n is number=>typeof n==="number"&&Number.isSafeInteger(n)&&n>=0&&n<=2_147_483_647;
const validRef=(s:unknown):s is string=>typeof s==="string"&&/^resp_[A-Za-z0-9_-]{1,140}$/.test(s);
const money=(n:unknown):n is bigint=>typeof n==="bigint"&&n>=0n&&n<=9_000_000_000_000_000_000n;
const uuid=(s:unknown):s is string=>typeof s==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const hash=(s:string)=>createHash("sha256").update(s).digest("hex");
type Rates={input_rate:string;output_rate:string;search_rate:string;extra_rate:string};
const cost=(r:Rates,i:number,o:number,c:number)=>((BigInt(i)*BigInt(r.input_rate)+999999n)/1000000n)+((BigInt(o)*BigInt(r.output_rate)+999999n)/1000000n)+BigInt(c)*BigInt(r.search_rate)+BigInt(r.extra_rate);
type Gate=Rates&{enabled:boolean;grant_enabled:boolean;paid_proof_hash:string;tariff_version:string;model:string;tariff_until:Date;profile:string;period_start:Date;period_end:Date;input_limit:number;output_limit:number;account_day_count:number;global_day_count:number;concurrent_limit:number;account_day_micros:string;global_day_micros:string;day_count:number;period_count:number;day_micros:string;period_micros:string;now:Date;day:Date;next_day:Date};
type Row=Rates&{id:string;account_id:string;request_id:string;grant_id:string;period_start:Date;period_end:Date;model:string;tariff_version:string;max_input:number;max_output:number;reserved_micros:string;liability_micros:string;state:string;outcome:string|null;deadline_at:Date;provider_ref:string|null;observed_input:number|null;observed_output:number|null;observed_calls:number|null;observed_micros:string|null;billing_proof_hash:string|null};
export type WebBillingEvidence=Readonly<{reservationId:string;providerRef:string;model:string;tariffVersion:string;proofRef:string;final:true;inputTokens:number;outputTokens:number;searchCalls:number;billedMicros:bigint}>;
/** Future verifier must authenticate/reconcile authoritative billing evidence
 * bound to the exact reservation and provider response. Default denies all.
 * No network implementation or caller-facing endpoint is present. */
export type WebBillingVerifier=(e:WebBillingEvidence)=>Promise<boolean>;
/** Verify the grant against authoritative paid evidence under this same DB
 * transaction/lock; no implicit grant from a text subscription. */
export type WebGrantVerifier=(client:PoolClient,grant:{accountId:number;grantId:string;profile:string;periodStart:Date;periodEnd:Date;paidProofHash:string})=>Promise<boolean>;
const goodUsage=(u:WebUsageEvidence|undefined):u is WebUsageEvidence=>!!u&&validRef(u.providerRef)&&count(u.inputTokens)&&count(u.outputTokens)&&count(u.searchCalls)&&typeof u.terminal==="boolean";
export class PgWebLedger implements WebLedger {
 constructor(private readonly pool:Pool,private readonly verifyBilling:WebBillingVerifier=async()=>false,private readonly verifyGrant:WebGrantVerifier=async()=>false){}
 private async tx<T>(fn:(c:PoolClient)=>Promise<T>):Promise<T>{const c=await this.pool.connect();try{await c.query("BEGIN");await c.query("SET LOCAL statement_timeout='4s'");await c.query("SET LOCAL lock_timeout='3s'");await c.query("SELECT pg_advisory_xact_lock(27711,2)");const v=await fn(c);await c.query("COMMIT");return v;}catch(e){await c.query("ROLLBACK").catch(()=>undefined);throw e;}finally{c.release();}}
 private async gate(c:PoolClient,p:WebReservationPlan):Promise<Gate|null>{
  const r=(await c.query<Gate>(`WITH t AS MATERIALIZED (SELECT clock_timestamp() AS now)
   SELECT x.*,g.enabled AS grant_enabled,g.paid_proof_hash,g.profile,g.period_start,g.period_end,g.day_count,g.period_count,g.day_micros,g.period_micros,t.now,
   (date_trunc('day',t.now AT TIME ZONE 'UTC') AT TIME ZONE 'UTC') AS day,
   ((date_trunc('day',t.now AT TIME ZONE 'UTC')+interval '1 day') AT TIME ZONE 'UTC') AS next_day
   FROM in_web_research_control x JOIN in_web_research_grants g ON g.scope=x.scope CROSS JOIN t
   WHERE x.scope='standalone' AND g.grant_id=$1 AND g.account_id=$2 FOR UPDATE OF x,g`,[p.grantId,p.accountId])).rows[0];
  if(!r?.enabled||!r.grant_enabled||r.profile!==p.profile||r.model!==p.model||r.tariff_version!==p.tariffVersion||r.tariff_until.getTime()<=r.now.getTime()||r.period_start.getTime()!==p.periodStart||r.period_end.getTime()!==p.periodEnd||r.period_start>r.now||r.period_end<=r.now||p.expiresAt>Math.min(r.period_end.getTime(),r.tariff_until.getTime())||p.expiresAt<=r.now.getTime()||p.maxToolCalls!==1||!count(p.maxBillableInputTokens)||!count(p.maxOutputTokens)||p.maxBillableInputTokens<1||p.maxBillableInputTokens>r.input_limit||p.maxOutputTokens<16||p.maxOutputTokens>r.output_limit||!money(p.reservedMicros)||p.reservedMicros!==cost(r,p.maxBillableInputTokens,p.maxOutputTokens,1))return null;
  if(!await this.verifyGrant(c,{accountId:p.accountId,grantId:p.grantId,profile:r.profile,periodStart:new Date(r.period_start),periodEnd:new Date(r.period_end),paidProofHash:r.paid_proof_hash}).catch(()=>false))return null;
  return r;
 }
 private async budget(c:PoolClient,p:WebReservationPlan,g:Gate,except:string|null):Promise<"budget"|"capacity"|null>{
  const r=(await c.query<{global_count:string;account_count:string;global_cost:string;account_cost:string;period_count:string;period_cost:string;concurrent:string}>(`SELECT
  count(*) FILTER(WHERE created_at >= $1)::text AS global_count,
  count(*) FILTER(WHERE created_at >= $1 AND account_id=$2)::text AS account_count,
  coalesce(sum(liability_micros) FILTER(WHERE created_at >= $1),0)::text AS global_cost,
  coalesce(sum(liability_micros) FILTER(WHERE created_at >= $1 AND account_id=$2),0)::text AS account_cost,
  count(*) FILTER(WHERE account_id=$2 AND created_at >= $3 AND created_at < $4)::text AS period_count,
  coalesce(sum(liability_micros) FILTER(WHERE account_id=$2 AND created_at >= $3 AND created_at < $4),0)::text AS period_cost,
  count(*) FILTER(WHERE state IN ('reserved','attempted','uncertain'))::text AS concurrent
  FROM in_web_research_reservations WHERE scope='standalone' AND ($5::uuid IS NULL OR id<>$5::uuid)`,[g.day,p.accountId,g.period_start,g.period_end,except])).rows[0];
  if(!r||!count(p.globalDailyRequests)||!count(p.accountDailyRequests)||!count(p.accountPeriodRequests)||!count(p.globalConcurrent)||!money(p.globalDailyMicros)||!money(p.accountDailyMicros)||!money(p.accountPeriodMicros))return "budget";
  if(Number(r.concurrent)>=Math.min(p.globalConcurrent,g.concurrent_limit))return "capacity";
  if(Number(r.global_count)>=Math.min(p.globalDailyRequests,g.global_day_count)||Number(r.account_count)>=Math.min(p.accountDailyRequests,g.account_day_count,g.day_count)||Number(r.period_count)>=Math.min(p.accountPeriodRequests,g.period_count)||BigInt(r.global_cost)+p.reservedMicros>min(p.globalDailyMicros,BigInt(g.global_day_micros))||BigInt(r.account_cost)+p.reservedMicros>min(p.accountDailyMicros,min(BigInt(g.account_day_micros),BigInt(g.day_micros)))||BigInt(r.period_cost)+p.reservedMicros>min(p.accountPeriodMicros,BigInt(g.period_micros)))return "budget";
  return null;
 }
 async reserve(p:WebReservationPlan):Promise<WebReserveResult>{return this.tx(async c=>{
  const existing=(await c.query("SELECT id FROM in_web_research_reservations WHERE scope='standalone' AND account_id=$1 AND request_id=$2",[p.accountId,p.requestId])).rowCount;if(existing)return {kind:"duplicate"};
  const g=await this.gate(c,p);if(!g)return {kind:"unavailable"};const denial=await this.budget(c,p,g,null);if(denial)return {kind:denial};
  const id=randomUUID(),deadline=new Date(Math.min(g.now.getTime()+WEB_TIMEOUT_MS,g.next_day.getTime(),p.expiresAt));
  if(deadline<=g.now)return {kind:"unavailable"};
  await c.query(`INSERT INTO in_web_research_reservations(id,account_id,scope,request_id,grant_id,period_start,period_end,model,tariff_version,max_input,max_output,input_rate,output_rate,search_rate,extra_rate,reserved_micros,liability_micros,state,created_at,deadline_at)
   VALUES($1,$2,'standalone',$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$15,'reserved',$16,$17)`,[id,p.accountId,p.requestId,p.grantId,g.period_start,g.period_end,p.model,p.tariffVersion,p.maxBillableInputTokens,p.maxOutputTokens,g.input_rate,g.output_rate,g.search_rate,g.extra_rate,p.reservedMicros.toString(),g.now,deadline]);return {kind:"reserved",id};
 });}
 private async row(c:PoolClient,id:string):Promise<Row|null>{if(!uuid(id))return null;return (await c.query<Row>("SELECT * FROM in_web_research_reservations WHERE id=$1 FOR UPDATE",[id])).rows[0]??null;}
 async begin(id:string,p:WebReservationPlan):Promise<{remainingMs:number}|false>{return this.tx(async c=>{
  const r=await this.row(c,id);if(!r||r.state!=="reserved"||Number(r.account_id)!==p.accountId||r.request_id!==p.requestId||r.grant_id!==p.grantId||r.model!==p.model||r.tariff_version!==p.tariffVersion||r.max_input!==p.maxBillableInputTokens||r.max_output!==p.maxOutputTokens||BigInt(r.reserved_micros)!==p.reservedMicros)return false;
  const g=await this.gate(c,p);if(!g||r.deadline_at<=g.now||r.input_rate!==g.input_rate||r.output_rate!==g.output_rate||r.search_rate!==g.search_rate||r.extra_rate!==g.extra_rate||await this.budget(c,p,g,id))return false;
  const admitted=(await c.query<{deadline_at:Date;db_now:Date}>("UPDATE in_web_research_reservations SET state='attempted',attempted_at=clock_timestamp() WHERE id=$1 AND state='reserved' AND deadline_at>clock_timestamp() RETURNING deadline_at,clock_timestamp() AS db_now",[id])).rows[0];
  return admitted?{remainingMs:Math.max(0,admitted.deadline_at.getTime()-admitted.db_now.getTime())}:false;
 });}
 private async halt(c:PoolClient,reason:string){await c.query("UPDATE in_web_research_control SET enabled=false,circuit_reason=$1 WHERE scope='standalone'",[reason]);}
 /** Server-only emergency stop: blocks new reservations/begins. It does not
  * pretend to cancel or refund an already attempted external operation. */
 async disable():Promise<void>{await this.tx(c=>this.halt(c,"manual_stop"));}
 async record(id:string,e:Parameters<WebLedger["record"]>[1]):Promise<boolean>{return this.tx(async c=>{
  const r=await this.row(c,id);if(!r||r.state!=="attempted")return false;
  const u=goodUsage(e.usage)?e.usage:null;
  const duplicate=u&&(await c.query("SELECT id FROM in_web_research_reservations WHERE provider_ref=$1 AND id<>$2",[u.providerRef,id])).rowCount;
  const estimated=u?cost(r,u.inputTokens,u.outputTokens,u.searchCalls):null;
  const valid=!!u&&!duplicate&&estimated!==null&&money(estimated)&&e.chargedMicros===estimated&&u.inputTokens<=r.max_input&&u.outputTokens<=r.max_output&&u.searchCalls<=1&&estimated<=BigInt(r.reserved_micros)&&u.terminal===true&&(e.status==="ok"||e.status==="no_sources");
  const observed=money(e.chargedMicros)?e.chargedMicros:null;
  const liability=max(BigInt(r.reserved_micros),max(observed??0n,estimated!==null&&money(estimated)?estimated:0n));
  const reason=valid?e.status:liability>BigInt(r.reserved_micros)||e.status==="limit_exceeded"?"limit_exceeded":duplicate?"duplicate_provider_ref":"unverified_usage";
  await c.query(`UPDATE in_web_research_reservations SET state=$2,recorded_at=clock_timestamp(),outcome=$3,provider_ref=$4,observed_input=$5,observed_output=$6,observed_calls=$7,observed_micros=$8,liability_micros=$9 WHERE id=$1`,[id,valid?"awaiting_billing":"uncertain",reason,u&&!duplicate?u.providerRef:null,u?.inputTokens??null,u?.outputTokens??null,u?.searchCalls??null,observed?.toString()??null,liability.toString()]);
  if(!valid)await this.halt(c,reason);return valid;
 });}
 /** Only never-attempted expired reservations may release their cost without
  * billing proof. Attempted rows remain held through process restart. */
 async expireUnattempted():Promise<number>{return this.tx(async c=>(await c.query("UPDATE in_web_research_reservations SET state='closed',liability_micros=0,outcome='never_attempted_expired' WHERE state='reserved' AND attempted_at IS NULL AND deadline_at<=clock_timestamp()")).rowCount??0);}
 async reconcile(input:WebBillingEvidence):Promise<boolean>{
  if(!input)return false;
  const e=Object.freeze({...input});
  if(!e||!uuid(e.reservationId)||!validRef(e.providerRef)||e.final!==true||typeof e.proofRef!=="string"||!/^[A-Za-z0-9._:-]{8,180}$/.test(e.proofRef)||!count(e.inputTokens)||!count(e.outputTokens)||!count(e.searchCalls)||!money(e.billedMicros))return false;
  // No network proof verifier is supplied by default. Must authenticate the
  // complete evidence, including reservation binding, before any reduction.
  if(!await this.verifyBilling(e).catch(()=>false))return false;
  return this.tx(async c=>{const r=await this.row(c,e.reservationId);if(!r||!["attempted","awaiting_billing","uncertain"].includes(r.state)||r.model!==e.model||r.tariff_version!==e.tariffVersion||BigInt(r.liability_micros)>BigInt(r.reserved_micros)||r.outcome==="billing_overrun"||r.outcome==="limit_exceeded"||(r.provider_ref&&r.provider_ref!==e.providerRef))return false;
   const proof=hash(e.proofRef);if((await c.query("SELECT id FROM in_web_research_reservations WHERE (billing_proof_hash=$1 OR provider_ref=$2) AND id<>$3",[proof,e.providerRef,r.id])).rowCount){await this.halt(c,"duplicate_billing_proof");return false;}
   const covers=e.inputTokens>=(r.observed_input??0)&&e.outputTokens>=(r.observed_output??0)&&e.searchCalls>=(r.observed_calls??0);
   const within=e.inputTokens<=r.max_input&&e.outputTokens<=r.max_output&&e.searchCalls<=1&&e.billedMicros<=BigInt(r.reserved_micros);
   if(!covers||!within){await c.query("UPDATE in_web_research_reservations SET state='uncertain',liability_micros=$2,outcome='billing_overrun' WHERE id=$1",[r.id,max(BigInt(r.liability_micros),e.billedMicros).toString()]);await this.halt(c,"billing_overrun");return false;}
   return (await c.query(`UPDATE in_web_research_reservations SET state='closed',provider_ref=$2,billing_proof_hash=$3,final_input=$4,final_output=$5,final_calls=$6,liability_micros=$7,outcome='billing_verified' WHERE id=$1`,[r.id,e.providerRef,proof,e.inputTokens,e.outputTokens,e.searchCalls,e.billedMicros.toString()])).rowCount===1;
  });
 }
}
