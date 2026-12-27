/** Signalement ciblé d'une réponse IA réellement persistée. Aucune question,
 * conversation complète, contexte interne, image ou secret n'est copié dans
 * la file support. Le réviseur autorisé ouvre uniquement l'extrait signalé. */
import { TRPCError } from "@trpc/server";
import { pool } from "../db.js";
import { z } from "zod";
import { AI_REPORT_REASONS, AI_REPORT_LABELS } from "@shared/ai-response-report.js";

export const responseReportInput=z.object({sessionId:z.number().int().positive().max(2147483647),responseId:z.number().int().positive().max(Number.MAX_SAFE_INTEGER).optional(),reportRef:z.string().uuid().optional(),portee:z.enum(["plateforme","standalone"]).optional(),guestKey:z.string().uuid().optional(),reason:z.enum(AI_REPORT_REASONS)}).strict().refine(v=>v.responseId!==undefined||v.reportRef!==undefined,"Réponse à signaler manquante.");
export type ResponseReportInput=z.infer<typeof responseReportInput>;
type Actor={userId:number|null;email:string|null;visitor:string};
export interface ReportQuery { query<T extends Record<string,unknown>>(sql:string,params?:unknown[]):Promise<{rows:T[]}> }
const PREFIX="ia_response:";
const MAX_REPORTS=5;
const absent=()=>new TRPCError({code:"NOT_FOUND",message:"Réponse introuvable ou non accessible."});

/** Appelée uniquement à l'intérieur d'une transaction. Tous les signalements
 * d'un même compte/visiteur sont sérialisés ; le double clic est idempotent. */
export async function recordResponseReport(c:ReportQuery,input:ResponseReportInput,actor:Actor){
 if(actor.userId===null&&!input.reportRef)throw absent();
 const scope=actor.userId!==null?`user:${actor.userId}`:`guest:${actor.visitor}`;
 await c.query("SELECT pg_advisory_xact_lock(27710,hashtext($1))",[scope]);
 const [m]=(await c.query<{id:string|number;user_id:number|null;cote:string;visiteur:string|null}>(`SELECT m.id,s.user_id,s.cote,s.visiteur
   FROM in_messages m JOIN in_sessions s ON s.id=m.session_id
   WHERE m.session_id=$1 AND m.role='moteur' AND m.ok=true AND length(trim(m.contenu))>0
     AND ($2::bigint IS NULL OR m.id=$2) AND ($3::text IS NULL OR m.trace_id=$3) AND m.cote=s.cote
   LIMIT 1 FOR SHARE OF m,s`,[input.sessionId,input.responseId??null,input.reportRef??null])).rows;
 if(!m||(actor.userId!==null?m.user_id!==actor.userId:m.user_id!==null||m.cote!=="public"||m.visiteur!==actor.visitor))throw absent();
 const reference=PREFIX+String(m.id);
 const [existing]=(await c.query<{ticket_id:number}>("SELECT ticket_id FROM signalements WHERE ref_type=$1 AND ticket_id IS NOT NULL LIMIT 1",[reference])).rows;
 if(existing)return {ticketId:existing.ticket_id,alreadyReported:true};
 // La portée anonyme utilise uniquement l'empreinte déjà enregistrée dans le registre de sessions.
 const count=actor.userId!==null
  ? (await c.query<{n:number}>("SELECT count(*)::int AS n FROM signalements WHERE left(ref_type,12)='ia_response:' AND ticket_id IS NOT NULL AND user_id=$1 AND created_at>=now()-interval '24 hours'",[actor.userId])).rows[0]?.n
  : (await c.query<{n:number}>(`SELECT count(*)::int AS n FROM signalements a JOIN in_messages m ON a.ref_type='ia_response:'||m.id::text
       JOIN in_sessions s ON s.id=m.session_id WHERE a.ticket_id IS NOT NULL AND a.user_id IS NULL AND s.cote='public' AND s.visiteur=$1 AND a.created_at>=now()-interval '24 hours'`,[actor.visitor])).rows[0]?.n;
 if(Number(count??0)>=MAX_REPORTS)throw new TRPCError({code:"TOO_MANY_REQUESTS",message:"Limite de 5 signalements sur 24 heures atteinte. Revenez plus tard."});
 const reason=AI_REPORT_LABELS[input.reason];
 const sujet=`Signalement IA — réponse #${m.id}`;
 const message=`Motif : ${reason}\nRéférence de la réponse : ${m.id}\nAucun contenu de la conversation n'est copié. La Direction peut consulter uniquement l'extrait de cette réponse signalée.`;
 const [ticket]=(await c.query<{id:number}>(`INSERT INTO support_tickets(user_id,contact_nom,contact_email,sujet,message,priority,status)
   VALUES($1,$2,$3,$4,$5,$6,'ouvert') RETURNING id`,[actor.userId,actor.userId===null?"Signalement anonyme":"Compte MKA.P-MS",actor.email??"",sujet,message,input.reason==="dangereux"||input.reason==="confidentialite"?"elevee":"normale"])).rows;
 if(!ticket)throw new Error("REPORT_NOT_RECORDED");
 await c.query("INSERT INTO signalements(user_id,type,ref_type,description,ticket_id,status) VALUES($1,'comportement',$2,$3,$4,'ouvert')",[actor.userId,reference,reason,ticket.id]);
 await c.query("INSERT INTO audit_logs(actor_id,action,entity_type,entity_id) VALUES($1,'ia.response.report','support_ticket',$2)",[actor.userId,ticket.id]);
 return {ticketId:ticket.id,alreadyReported:false};
}
export async function signalerReponseIa(input:ResponseReportInput,actor:Actor){
 const client=await pool.connect();
 try{await client.query("BEGIN");const result=await recordResponseReport(client,input,actor);await client.query("COMMIT");return result;}
 catch(e){await client.query("ROLLBACK");throw e;}finally{client.release();}
}
export async function readResponseReport(c:ReportQuery,ticketId:number,reviewerId:number){
 const [row]=(await c.query<{ref_type:string;description:string|null;extrait:string|null;tronque:boolean|null}>(`SELECT a.ref_type,a.description,left(m.contenu,2000) AS extrait,(length(m.contenu)>2000) AS tronque
   FROM signalements a LEFT JOIN in_messages m ON a.ref_type='ia_response:'||m.id::text AND m.role='moteur' AND m.ok=true
   WHERE a.ticket_id=$1 AND left(a.ref_type,12)='ia_response:' LIMIT 1`,[ticketId])).rows;
 if(!row)throw new TRPCError({code:"NOT_FOUND",message:"Signalement IA introuvable."});
 await c.query("INSERT INTO audit_logs(actor_id,action,entity_type,entity_id) VALUES($1,'ia.response.review','support_ticket',$2)",[reviewerId,ticketId]);
 return {reference:row.ref_type.slice(PREFIX.length),motif:row.description??"",extrait:row.extrait,tronque:row.tronque===true};
}
export async function lireSignalementIa(ticketId:number,reviewerId:number){return readResponseReport(pool,ticketId,reviewerId);}
