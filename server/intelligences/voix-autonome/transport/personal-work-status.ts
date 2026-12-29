import type {Pool,PoolClient} from "pg";
import {TYPES_PROJETS_PERSONNELS,planInitialProjetPersonnel,type TypeProjetPersonnel} from "../../../../shared/projets-personnels.js";
import {acquireVoiceStorageClient,boundedVoiceStorageAuthority} from "./storage-boundary.js";
import type {VerifiedHistoryPrincipal} from "./pg-transcript.js";

/** Only existing durable personal dossier preparation, NOT a job/mission
 * lifecycle. Non-PDG mode Travail currently makes a synchronous text request
 * with no tools or executors. Do not fabricate running/completed statuses.
 */
export type PersonalPreparationStatus=Readonly<{
  id:number;type:TypeProjetPersonnel;
  preparation:"dossier-initial"|"plan-enregistre";
  execution:"non-disponible";
  updatedAt:string;
}>;
export type WorkStatusAuthority=(c:PoolClient,principal:VerifiedHistoryPrincipal,signal:AbortSignal)=>Promise<boolean>;
const types=TYPES_PROJETS_PERSONNELS.map(t=>"personnel_"+t);
const plans=TYPES_PROJETS_PERSONNELS.map(t=>planInitialProjetPersonnel(t));
/** Read-only, default deny, no workspace path, name, plan body, code, secret,
 * tools or PDG mission data. Future authorized UI projection ONLY; never pass
 * this internal read mechanism to a voice model. No route attached. */
export async function listPersonalPreparationStatus(
  pool:Pool,principal:VerifiedHistoryPrincipal,signal:AbortSignal,authority:WorkStatusAuthority=async()=>false,
):Promise<{kind:"ok";dossiers:PersonalPreparationStatus[]}|{kind:"denied"|"unavailable"}>{
  if(!Number.isSafeInteger(principal.accountId)||principal.accountId<=0||
     !Number.isSafeInteger(principal.authSessionVersion)||principal.authSessionVersion<0||signal.aborted)return {kind:"denied"};
  let c:PoolClient|undefined;
  try{
    c=(await acquireVoiceStorageClient(pool,signal))??undefined;if(!c||signal.aborted)return {kind:"denied"};
    await c.query("BEGIN READ ONLY");await c.query("SET LOCAL statement_timeout='5s'");
    const account=await c.query("SELECT id FROM users WHERE id=$1 AND status='active' AND role<>'super_admin' AND auth_session_version=$2",[principal.accountId,principal.authSessionVersion]);
    if(account.rowCount!==1||!await boundedVoiceStorageAuthority(signal,a=>authority(c!,principal,a))||signal.aborted){await c.query("ROLLBACK");return {kind:"denied"};}
    const r=await c.query<{id:number|null;type_projet:string|null;updated_at:Date|null;plan_modifie:boolean|null}>(`
       SELECT dossier.* FROM users u LEFT JOIN LATERAL (
         SELECT p.id,p.type_projet,p.updated_at, p.dernier_plan<>defaults.initial_plan AS plan_modifie
         FROM in_projets p JOIN unnest($2::text[],$3::text[]) AS defaults(type_projet,initial_plan) ON p.type_projet=defaults.type_projet
         WHERE p.owner_id=u.id AND p.actor_id=u.id AND p.statut='cree' AND p.deployment_status='non_deploye'
         AND p.workspace_path LIKE 'dossier-personnel:%'
         ORDER BY p.updated_at DESC,p.id DESC LIMIT 100
       ) dossier ON true
       WHERE u.id=$1 AND u.status='active' AND u.role<>'super_admin' AND u.auth_session_version=$4
       ORDER BY dossier.updated_at DESC NULLS LAST,dossier.id DESC`,[principal.accountId,types,plans,principal.authSessionVersion]);
    if(r.rowCount===0){await c.query("ROLLBACK");return {kind:"denied"};}
    if(signal.aborted){await c.query("ROLLBACK");return {kind:"denied"};}
    await c.query("COMMIT");
    return {kind:"ok",dossiers:r.rows.filter((x):x is {id:number;type_projet:string;updated_at:Date;plan_modifie:boolean}=>x.id!==null&&x.type_projet!==null&&x.updated_at!==null&&x.plan_modifie!==null)
      .map(x=>Object.freeze({id:x.id,type:x.type_projet.slice("personnel_".length) as TypeProjetPersonnel,
      preparation:x.plan_modifie?"plan-enregistre" as const:"dossier-initial" as const,execution:"non-disponible" as const,updatedAt:x.updated_at.toISOString()}))};
  }catch{try{c?.release(true);}catch{};c=undefined;return {kind:"unavailable"};}
  finally{c?.release();}
}
