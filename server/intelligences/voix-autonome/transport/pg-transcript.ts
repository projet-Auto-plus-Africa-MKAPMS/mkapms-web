import {createHash,randomUUID} from "node:crypto";
import type {Pool,PoolClient} from "pg";
import {acquireVoiceStorageClient,boundedVoiceStorageAuthority} from "./storage-boundary.js";

/** Server-internal, NOT a client payload. A future authenticated standalone
 * chat route must attest this exact owner/conversation/mode and current grant
 * and consent. The legacy session fields alone do not identify standalone.
 */
export type VerifiedChatBinding=Readonly<{
  accountId:number;conversationId:number;authSessionVersion:number;
  reservationId:string;originLease:string;grantId:string;noticeVersion:string;
  surface:"standalone-personal-chat";scope:"general";retainFinalTurns:true;
}>;
export type VerifiedFinalVoiceTurn=Readonly<{
  turnId:string;ordinal:number;generation:number;userText:string;assistantText:string;
  /** Trusted adapter final-event proof reference. Stored as hash only.
   * Not independent proof of provider billing or model termination. */
  finalProofRef:string;
}>;
export type StoredVoiceTurn=Readonly<{
  id:string;turnId:string;ordinal:number;generation:number;userText:string;assistantText:string;createdAt:string;
}>;
export type StoreDecision={kind:"inserted"|"existing";turn:StoredVoiceTurn}|{kind:"denied"|"conflict"|"unavailable"};
export type BindDecision="bound"|"existing"|"denied"|"conflict"|"unavailable";
/** Must use the same transaction, resolve real current grant + consent +
 * standalone route attestation and adapter evidence; NO network/provider.
 * Default false means no binding/write even if all database rows exist.
 */
export type VerifiedHistoryPrincipal=Readonly<{accountId:number;authSessionVersion:number}>;
/** Future authenticated server route verifies the actual principal, never the
 * browser's claimed ID/version. No read/revoke access granted by default. */
export type TranscriptHistoryAuthority=(client:PoolClient,owner:VerifiedHistoryPrincipal,conversationId:number,signal:AbortSignal)=>Promise<boolean>;
export type TranscriptAuthority=(client:PoolClient,binding:VerifiedChatBinding,phase:"bind"|"append"|"attach"|"admit",turn:VerifiedFinalVoiceTurn|undefined,signal:AbortSignal)=>Promise<boolean>;
const uuid=(s:unknown):s is string=>typeof s==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(s);
const int=(n:unknown,min:number,max:number)=>typeof n==="number"&&Number.isSafeInteger(n)&&n>=min&&n<=max;
const safeRef=(s:unknown,max:number):s is string=>typeof s==="string"&&s.length>=1&&s.length<=max&&/^[A-Za-z0-9._:-]+$/.test(s);
const textOk=(s:unknown):s is string=>typeof s==="string"&&s.trim().length>0&&s.length<=12000&&!s.includes("\0");
const validBinding=(b:VerifiedChatBinding)=>!!b&&int(b.accountId,1,2147483647)&&int(b.conversationId,1,2147483647)&&int(b.authSessionVersion,0,2147483647)&&
  uuid(b.reservationId)&&uuid(b.originLease)&&safeRef(b.grantId,100)&&typeof b.noticeVersion==="string"&&/^[A-Za-z0-9._-]{1,80}$/.test(b.noticeVersion)&&
  b.surface==="standalone-personal-chat"&&b.scope==="general"&&b.retainFinalTurns===true;
const validTurn=(t:VerifiedFinalVoiceTurn)=>!!t&&uuid(t.turnId)&&int(t.ordinal,1,200)&&int(t.generation,1,200)&&textOk(t.userText)&&textOk(t.assistantText)&&safeRef(t.finalProofRef,200);
const actor=(accountId:number)=>createHash("sha256").update(`mkapms:voice-account:${accountId}`).digest("hex");
const proofHash=(ref:string)=>createHash("sha256").update(`mkapms:voice-final:${ref}`).digest("hex");
type BindingRow={reservation_id:string;account_id:number;conversation_id:number;auth_session_version:number;origin_lease:string;grant_id:string;notice_version:string;surface:string;scope:string;revoked_at:Date|null;duplex_attached_at:Date|null;admitted_generation:number};
type ReservationRow={actor:string;profile:string;scope:string;grant_id:string;origin_lease:string|null;lease:string|null;state:string;provider_attempted_at:Date|null;provider_ref:string|null;reconciliation_required:boolean;max_responses:number;observed_responses:number;live:boolean};
type TurnRow={id:string;turn_id:string;ordinal:number;generation:number;user_text:string;assistant_text:string;final_proof_hash:string;created_at:Date};
const map=(r:TurnRow):StoredVoiceTurn=>Object.freeze({id:r.id,turnId:r.turn_id,ordinal:r.ordinal,generation:r.generation,userText:r.user_text,assistantText:r.assistant_text,createdAt:r.created_at.toISOString()});
const matches=(r:BindingRow,b:VerifiedChatBinding)=>r.reservation_id===b.reservationId&&r.account_id===b.accountId&&r.conversation_id===b.conversationId&&r.auth_session_version===b.authSessionVersion&&
 r.origin_lease===b.originLease&&r.grant_id===b.grantId&&r.notice_version===b.noticeVersion&&r.surface===b.surface&&r.scope===b.scope;
const reservationMatches=(r:ReservationRow|undefined,b:VerifiedChatBinding)=>!!r&&r.actor===actor(b.accountId)&&r.scope==="general"&&r.profile!=="direction"&&r.grant_id===b.grantId&&r.origin_lease===b.originLease;
const active=(r:ReservationRow|undefined,b:VerifiedChatBinding)=>reservationMatches(r,b)&&r!.state==="active"&&r!.lease===b.originLease&&!!r!.provider_attempted_at&&!!r!.provider_ref&&!r!.reconciliation_required&&r!.live;
const ownerSql=`SELECT u.id FROM users u JOIN in_sessions s ON s.user_id=u.id
 WHERE u.id=$1 AND s.id=$2 AND u.auth_session_version=$3 AND u.status='active' AND u.role<>'super_admin'
 AND s.cote='direction' AND s.visiteur IS NULL AND s.projet_actif_id IS NULL`;
export class PgPersonalVoiceTranscriptStore {
  constructor(private readonly pool:Pool,private readonly authority:TranscriptAuthority=async()=>false,private readonly readAuthority:TranscriptHistoryAuthority=async()=>false){}
  private async tx<T>(signal:AbortSignal,unavailable:T,fn:(c:PoolClient)=>Promise<T>):Promise<T>{
    if(signal.aborted)return unavailable;
    let c:PoolClient|undefined;
    try{
      c=(await acquireVoiceStorageClient(this.pool,signal))??undefined;if(!c||signal.aborted)return unavailable;
      await c.query("BEGIN");await c.query("SET LOCAL statement_timeout='5s'; SET LOCAL lock_timeout='2s'; SET LOCAL idle_in_transaction_session_timeout='5s'");
      const result=await fn(c);
      if(signal.aborted){await c.query("ROLLBACK");return unavailable;}
      await c.query("COMMIT");
      // A committed write may complete after caller cancellation. Do not claim
      // rollback; the owner can reload history, idempotent same-turn retry.
      return result;
    }catch{
      // Destroy the physical client on failure, rather than returning a
      // transaction to the pool while an aborted authority callback may still
      // be pending. PostgreSQL rolls back on disconnect.
      try{c?.release(true);}catch{};c=undefined;return unavailable;
    }
    finally{c?.release();}
  }
  private async owner(c:PoolClient,b:VerifiedChatBinding){
    return (await c.query(ownerSql+" FOR UPDATE OF u,s",[b.accountId,b.conversationId,b.authSessionVersion])).rowCount===1;
  }
  private async reservation(c:PoolClient,b:VerifiedChatBinding){
    return (await c.query<ReservationRow>(`SELECT actor,profile,scope,grant_id,origin_lease,lease,state,provider_attempted_at,provider_ref,
      reconciliation_required,max_responses,observed_responses,deadline_at>clock_timestamp() AS live
      FROM in_voice_reservations WHERE id=$1 FOR UPDATE`,[b.reservationId])).rows[0];
  }
  private async binding(c:PoolClient,id:string){
    return (await c.query<BindingRow>("SELECT * FROM in_voice_chat_bindings WHERE reservation_id=$1 FOR UPDATE",[id])).rows[0];
  }
  /** One verified active reserved session binds to exactly one existing
   * personal chat. Refuses ambiguous old threads without trusted authority. */
  async bind(b:VerifiedChatBinding,signal:AbortSignal):Promise<BindDecision>{
    if(!validBinding(b)||signal.aborted)return "denied";
    const v=Object.freeze({...b});
    return this.tx<BindDecision>(signal,"unavailable",async c=>{
      if(!await this.owner(c,v))return "denied";
      const r=await this.reservation(c,v);
      if(!active(r,v)||!await boundedVoiceStorageAuthority(signal,a=>this.authority(c,v,"bind",undefined,a))||signal.aborted)return "denied";
      const existing=await this.binding(c,v.reservationId);
      if(existing)return matches(existing,v)&&!existing.revoked_at?"existing":"conflict";
      const inserted=await c.query(`INSERT INTO in_voice_chat_bindings(reservation_id,account_id,conversation_id,auth_session_version,origin_lease,grant_id,notice_version,surface,scope)
       SELECT $1,$2,$3,$4,$5,$6,$7,$8,$9 FROM in_voice_reservations r
       WHERE r.id=$1 AND r.state='active' AND r.origin_lease=$5 AND r.lease=$5 AND r.scope='general'
       AND NOT r.reconciliation_required AND r.deadline_at>clock_timestamp() RETURNING reservation_id`,
       [v.reservationId,v.accountId,v.conversationId,v.authSessionVersion,v.originLease,v.grantId,v.noticeVersion,v.surface,v.scope]);
      return inserted.rowCount===1?"bound":"denied";
    });
  }
  /** Claim the one physical media attachment for this origin lease. It cannot
   * be replayed after reconnect/process restart; recover/terminate the reserved
   * provider instead. No automatic re-opening. */
  async claimDuplexAttachment(b:VerifiedChatBinding,signal:AbortSignal):Promise<boolean>{
    if(!validBinding(b)||signal.aborted)return false;
    const v=Object.freeze({...b});
    return this.tx<boolean>(signal,false,async c=>{
      if(!await this.owner(c,v))return false;
      const r=await this.reservation(c,v),bound=await this.binding(c,v.reservationId);
      if(!active(r,v)||!bound||!matches(bound,v)||bound.revoked_at||bound.duplex_attached_at||
         r!.observed_responses!==0||bound.admitted_generation!==0||
         !await boundedVoiceStorageAuthority(signal,a=>this.authority(c,v,"attach",undefined,a))||signal.aborted)return false;
      const q=await c.query(`UPDATE in_voice_chat_bindings b SET duplex_attached_at=clock_timestamp()
        FROM in_voice_reservations r WHERE b.reservation_id=$1 AND r.id=b.reservation_id
        AND b.duplex_attached_at IS NULL AND b.revoked_at IS NULL AND b.admitted_generation=0
        AND r.state='active' AND r.origin_lease=$2 AND r.lease=$2 AND r.observed_responses=0
        AND NOT r.reconciliation_required AND r.deadline_at>clock_timestamp() RETURNING b.reservation_id`,[v.reservationId,v.originLease]);
      return q.rowCount===1;
    });
  }
  /** Durably consume exactly one generation BEFORE response.create. A retry or
   * crash cannot reuse that permit. The reservation already holds worst-case
   * financial exposure. A prior incomplete/unknown response blocks the next. */
  async admitGeneration(b:VerifiedChatBinding,generation:number,signal:AbortSignal):Promise<boolean>{
    if(!validBinding(b)||!int(generation,1,200)||signal.aborted)return false;
    const v=Object.freeze({...b});
    return this.tx<boolean>(signal,false,async c=>{
      if(!await this.owner(c,v))return false;
      const r=await this.reservation(c,v),bound=await this.binding(c,v.reservationId);
      if(!active(r,v)||!bound||!matches(bound,v)||bound.revoked_at||!bound.duplex_attached_at||
         generation!==bound.admitted_generation+1||r!.observed_responses!==generation-1||generation>r!.max_responses||
         !await boundedVoiceStorageAuthority(signal,a=>this.authority(c,v,"admit",undefined,a))||signal.aborted)return false;
      const q=await c.query(`UPDATE in_voice_chat_bindings b SET admitted_generation=$3
        FROM in_voice_reservations r WHERE b.reservation_id=$1 AND r.id=b.reservation_id
        AND b.duplex_attached_at IS NOT NULL AND b.revoked_at IS NULL AND b.admitted_generation=$3-1
        AND r.state='active' AND r.origin_lease=$2 AND r.lease=$2 AND r.observed_responses=$3-1
        AND r.max_responses >= $3 AND NOT r.reconciliation_required AND r.deadline_at>clock_timestamp()
        RETURNING b.reservation_id`,[v.reservationId,v.originLease,generation]);
      return q.rowCount===1;
    });
  }
  async appendFinalTurn(b:VerifiedChatBinding,turn:VerifiedFinalVoiceTurn,signal:AbortSignal):Promise<StoreDecision>{
    if(!validBinding(b)||!validTurn(turn)||signal.aborted)return {kind:"denied"};
    const v=Object.freeze({...b}),t=Object.freeze({...turn}),hash=proofHash(turn.finalProofRef);
    return this.tx<StoreDecision>(signal,{kind:"unavailable"},async c=>{
      if(!await this.owner(c,v))return {kind:"denied"};
      const r=await this.reservation(c,v);
      if(!reservationMatches(r,v))return {kind:"denied"};
      const bound=await this.binding(c,v.reservationId);
      if(!bound||!matches(bound,v)||bound.revoked_at||!await boundedVoiceStorageAuthority(signal,a=>this.authority(c,v,"append",t,a))||signal.aborted)return {kind:"denied"};
      const prev=(await c.query<TurnRow>("SELECT * FROM in_voice_chat_turns WHERE reservation_id=$1 AND turn_id=$2",[v.reservationId,t.turnId])).rows[0];
      if(prev){
        if(prev.ordinal!==t.ordinal||prev.generation!==t.generation||prev.user_text!==t.userText||prev.assistant_text!==t.assistantText||prev.final_proof_hash!==hash)
          return {kind:"conflict"};
        return {kind:"existing",turn:map(prev)};
      }
      // Never create a NEW final pair after close/expiry/recovery/unknown
      // accounting. A completed response must have its observed usage durable
      // before projection. Exact current admitted/observed generation only;
      // trusted append authority must attest SUCCESSFUL terminal evidence,
      // never a canceled/partial response. Generation may skip a canceled
      // turn, ordinal cannot.
      if(!active(r,v)||!bound.duplex_attached_at||t.generation!==bound.admitted_generation||t.generation>r!.max_responses||t.generation!==r!.observed_responses)return {kind:"denied"};
      const latest=(await c.query<{ordinal:number;generation:number}>("SELECT ordinal,generation FROM in_voice_chat_turns WHERE reservation_id=$1 ORDER BY ordinal DESC LIMIT 1",[v.reservationId])).rows[0];
      if(t.ordinal!==(latest?.ordinal??0)+1||t.generation<=(latest?.generation??0))return {kind:"conflict"};
      const reused=(await c.query("SELECT id FROM in_voice_chat_turns WHERE reservation_id=$1 AND final_proof_hash=$2",[v.reservationId,hash])).rowCount;
      if(reused)return {kind:"conflict"};
      if(signal.aborted)return {kind:"denied"};
      const row=(await c.query<TurnRow>(`INSERT INTO in_voice_chat_turns(id,reservation_id,turn_id,ordinal,generation,user_text,assistant_text,final_proof_hash)
         SELECT $1,$2,$3,$4,$5,$6,$7,$8 FROM in_voice_reservations r
         WHERE r.id=$2 AND r.state='active' AND r.origin_lease=$9 AND r.lease=$9 AND r.scope='general'
         AND NOT r.reconciliation_required AND r.deadline_at>clock_timestamp() AND r.observed_responses=$5 AND r.max_responses>=$5
         AND EXISTS (SELECT 1 FROM in_voice_chat_bindings b WHERE b.reservation_id=r.id AND b.duplex_attached_at IS NOT NULL AND b.admitted_generation = $5 AND b.revoked_at IS NULL)
         RETURNING *`,[randomUUID(),v.reservationId,t.turnId,t.ordinal,t.generation,t.userText,t.assistantText,hash,v.originLease])).rows[0];
      return row?{kind:"inserted",turn:map(row)}:{kind:"denied"};
    });
  }
  /** Revoke further appending; retained finalized owner history stays until
   * owner deletes the conversation/account. Does not stop/cancel provider by
   * itself; future runtime must receive revocation independently. */
  async revoke(b:VerifiedChatBinding,signal:AbortSignal):Promise<boolean>{
    if(!validBinding(b)||signal.aborted)return false;
    return this.tx<boolean>(signal,false,async c=>{
      if(!await this.owner(c,b)||!await boundedVoiceStorageAuthority(signal,a=>this.readAuthority(c,{accountId:b.accountId,authSessionVersion:b.authSessionVersion},b.conversationId,a))||signal.aborted)return false;
      const bound=await this.binding(c,b.reservationId);
      if(!bound||!matches(bound,b))return false;
      await c.query("UPDATE in_voice_chat_bindings SET revoked_at=COALESCE(revoked_at,clock_timestamp()) WHERE reservation_id=$1",[b.reservationId]);
      return true;
    });
  }
  /** Owner-only read after reservation/accounting archive, not gated by paid
   * subscription. Existing chat loader may merge these stable voice IDs into
   * its original history; nothing is returned to another account, guest or PDG.
   * No browser route or model/tool context reads this store today.
   */
  async history(owner:VerifiedHistoryPrincipal,conversationId:number,signal:AbortSignal,
    before?:Readonly<{createdAt:string;id:string}>,limit=50):Promise<{kind:"ok";turns:StoredVoiceTurn[]}|{kind:"denied"|"unavailable"}>{
    if(!int(owner.accountId,1,2147483647)||!int(owner.authSessionVersion,0,2147483647)||!int(conversationId,1,2147483647)||
       !int(limit,1,100)||signal.aborted||before&&(!uuid(before.id)||typeof before.createdAt!=="string"||!Number.isFinite(Date.parse(before.createdAt))||new Date(before.createdAt).toISOString()!==before.createdAt))return {kind:"denied"};
    type Result={kind:"ok";turns:StoredVoiceTurn[]}|{kind:"denied"|"unavailable"};
    return this.tx<Result>(signal,{kind:"unavailable"},async c=>{
      const base=[owner.accountId,conversationId,owner.authSessionVersion];
      if((await c.query(ownerSql+" FOR SHARE OF u,s",base)).rowCount!==1||!await boundedVoiceStorageAuthority(signal,a=>this.readAuthority(c,owner,conversationId,a))||signal.aborted)return {kind:"denied"};
      const rows=(await c.query<TurnRow>(`SELECT t.* FROM in_voice_chat_turns t JOIN in_voice_chat_bindings b ON b.reservation_id=t.reservation_id
       WHERE b.account_id=$1 AND b.conversation_id=$2 AND b.surface='standalone-personal-chat' AND b.scope='general'
       AND ($3::timestamptz IS NULL OR (t.created_at,t.id)<($3::timestamptz,$4::uuid))
       ORDER BY t.created_at DESC,t.id DESC LIMIT $5`,[owner.accountId,conversationId,before?.createdAt??null,before?.id??null,limit])).rows;
      return {kind:"ok",turns:rows.map(map)};
    });
  }
}
