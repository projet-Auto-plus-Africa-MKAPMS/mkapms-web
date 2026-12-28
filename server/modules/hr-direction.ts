import { z } from 'zod';
import { sql, eq,and,desc,inArray } from 'drizzle-orm';
import { TRPCError } from '@trpc/server';
import { db } from '../db.js';
import {notifyDirection} from '../notification-os/triggers.js';
import { hrRecords, hrWeeklyTasks, hrLeaves,hrEvaluations,users, auditLogs,notifications } from '../schema.js';
export const staffProfileInput = z.object({id:z.number().int().positive(),nom:z.string().trim().min(2).max(160),email:z.string().trim().email().max(190),tel:z.string().max(32),poste:z.string().max(128),service:z.string().max(128),adresse:z.string().max(500),statut:z.enum(['actif','conge','absent'])});
export const staffTaskInput = z.object({userId:z.number().int().positive(),requestId:z.string().uuid(),day:z.number().int().min(0).max(6),startMinute:z.number().int().min(0).max(1439),endMinute:z.number().int().min(1).max(1440),title:z.string().trim().min(2).max(255)}).refine(x=>x.endMinute>x.startMinute,{message:'La fin doit suivre le début.'});
export async function staffDirectory() {
 const rows=await db.execute(sql`SELECT u.id,u.name,u.email,u.phone,u.status, h.poste,h.contract_type AS "contractType",h.date_embauche AS "dateEmbauche",h.profile,
 (SELECT score FROM hr_evaluations WHERE user_id=u.id AND score IS NOT NULL ORDER BY created_at DESC,id DESC LIMIT 1) AS performance,
 EXISTS(SELECT 1 FROM hr_leaves WHERE user_id=u.id AND status='approuve' AND start_date <= now() AND end_date >= now()) AS "onLeave"
 FROM users u LEFT JOIN hr_records h ON h.user_id=u.id WHERE u.role IN ('employee','admin','super_admin') ORDER BY u.name,u.id`);
 return rows.rows as unknown as {id:number;name:string;email:string;phone:string|null;status:string;poste:string|null;contractType:string|null;dateEmbauche:string|null;profile:{service?:string;adresse?:string;statut?:string;diplome?:string;competences?:string[]}|null;performance:number|null;onLeave:boolean}[];
}
async function requireStaff(tx: Pick<typeof db,'execute'>,id:number,actorRole?:string) {
 const r=await tx.execute(sql`SELECT role FROM users WHERE id=${id} FOR UPDATE`);const role=r.rows[0]?.role;
 if(!['employee','admin','super_admin'].includes(String(role)))throw new TRPCError({code:'NOT_FOUND',message:'Employé introuvable.'});
 if(actorRole && actorRole!=='super_admin' && role!=='employee')throw new TRPCError({code:'FORBIDDEN',message:'Seul le PDG peut modifier un compte de direction.'});
}
export async function saveStaffProfile(actor:{uid:number;role:string},input:z.infer<typeof staffProfileInput>) {
 return db.transaction(async tx=>{
 await requireStaff(tx,input.id,actor.role);
 const [current]=await tx.select().from(hrRecords).where(eq(hrRecords.userId,input.id));
 await tx.update(users).set({name:input.nom,email:input.email.toLowerCase(),phone:input.tel||null}).where(eq(users.id,input.id));
 const profile={...current?.profile,service:input.service,adresse:input.adresse,statut:input.statut};
 await tx.insert(hrRecords).values({userId:input.id,poste:input.poste,profile,contractType:"autre"}).onConflictDoUpdate({target:hrRecords.userId,set:{poste:input.poste,profile,updatedAt:new Date()}});
 await tx.insert(auditLogs).values({actorId:actor.uid,action:'hr.profile.update',entityType:'user',entityId:input.id,metadata:{fields:['name','email','phone','poste','service','adresse','statut']}});
 return {ok:true};
 });
}
export async function staffPlanning(userId:number) {
 await requireStaff(db,userId);
 return db.select().from(hrWeeklyTasks).where(eq(hrWeeklyTasks.userId,userId));
}
export async function addStaffTask(actor:{uid:number;role:string},input:z.infer<typeof staffTaskInput>) {
 return db.transaction(async tx=>{
 await requireStaff(tx,input.userId,actor.role);
 const [same]=await tx.select().from(hrWeeklyTasks).where(eq(hrWeeklyTasks.requestId,input.requestId));
 if(same){if(same.userId!==input.userId||same.day!==input.day||same.title!==input.title||same.startMinute!==input.startMinute||same.endMinute!==input.endMinute)throw new TRPCError({code:'CONFLICT',message:'Identifiant de demande déjà utilisé.'});return same;}
 const overlap=await tx.execute(sql`SELECT id FROM hr_weekly_tasks WHERE user_id=${input.userId} AND day=${input.day} AND cancelled=false AND start_minute<${input.endMinute} AND end_minute>${input.startMinute} LIMIT 1`);
 if(overlap.rows.length)throw new TRPCError({code:'CONFLICT',message:'Ce créneau chevauche une mission existante.'});
 const [task]=await tx.insert(hrWeeklyTasks).values({...input,createdBy:actor.uid}).returning();
 await tx.insert(auditLogs).values({actorId:actor.uid,action:'hr.planning.add',entityType:'hr_weekly_task',entityId:task.id,metadata:{userId:input.userId}});return task;
 });
}
export async function cancelStaffTask(actor:{uid:number;role:string},id:number) {
 return db.transaction(async tx=>{
 const [task]=await tx.select().from(hrWeeklyTasks).where(eq(hrWeeklyTasks.id,id));
 if(!task)throw new TRPCError({code:'NOT_FOUND',message:'Mission introuvable.'});await requireStaff(tx,task.userId,actor.role);
 const changed=await tx.execute(sql`UPDATE hr_weekly_tasks SET cancelled=true WHERE id=${id} AND cancelled=false RETURNING id`);
 if(changed.rows.length)await tx.insert(auditLogs).values({actorId:actor.uid,action:'hr.planning.cancel',entityType:'hr_weekly_task',entityId:id,metadata:{userId:task.userId}});
 return {ok:true};
 });
}

/** One actual employee dossier (Direction only through the router), never a
 * synthetic directory row and never a public account. */
export async function staffDetail(userId:number){
 return db.transaction(async tx=>{
  await requireStaff(tx,userId);
  const [identity]=await tx.select({id:users.id,name:users.name,email:users.email,phone:users.phone,role:users.role,status:users.status}).from(users).where(eq(users.id,userId));
  const [record]=await tx.select().from(hrRecords).where(eq(hrRecords.userId,userId));
  const tasks=await tx.select().from(hrWeeklyTasks).where(eq(hrWeeklyTasks.userId,userId));
  const leaves=await tx.select().from(hrLeaves).where(eq(hrLeaves.userId,userId)).orderBy(desc(hrLeaves.createdAt));
  const evaluations=await tx.select().from(hrEvaluations).where(eq(hrEvaluations.userId,userId)).orderBy(desc(hrEvaluations.createdAt));
  return {identity,record:record??null,tasks,leaves,evaluations};
 });
}
export async function ensureStaffTarget(userId:number,role:string){await requireStaff(db,userId,role);}
const leaveType=z.enum(["conge","absence","maladie","formation"]);
const dateInput=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v=>{const d=new Date(v+"T00:00:00Z");return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===v;});
const endOfLeave=(d:string)=>new Date(/^\d{4}-\d{2}-\d{2}$/.test(d)?d+"T23:59:59.999Z":d);
const dateOrLegacy=z.string().datetime({offset:true}).or(dateInput);
export const createStaffLeaveInput=z.object({userId:z.number().int().positive(),type:leaveType.default("conge"),startDate:dateOrLegacy.optional(),endDate:dateOrLegacy.optional(),reason:z.string().trim().max(1000).optional()}).refine(v=>!v.startDate||!v.endDate||new Date(v.endDate)>=new Date(v.startDate),{message:"La fin doit suivre le début."});
export const myLeaveInput=z.object({type:leaveType,startDate:dateInput,endDate:dateInput,reason:z.string().trim().max(1000).optional()}).refine(v=>v.endDate>=v.startDate,{message:"La fin doit suivre le début."});
const leaveUrl=(id:number,owner=false)=>`/superadmin/centre-r-h?${owner?"mes":"demande"}=${id}`;
type Actor={uid:number;role:string};
type HrTx=Parameters<Parameters<typeof db.transaction>[0]>[0];
type Leave=typeof hrLeaves.$inferSelect;
async function leaveAudit(tx:Pick<HrTx,"select">,id:number){
 const rows=await tx.select().from(auditLogs).where(and(eq(auditLogs.entityType,"leave"),eq(auditLogs.entityId,id),inArray(auditLogs.action,["hr.leave","hr.leave.requested","hr.leave.correction_requested","hr.leave.corrected"]))).orderBy(desc(auditLogs.id));
 return rows;
}
function currentLeaveCorrection(rows:Awaited<ReturnType<typeof leaveAudit>>){
 const e=rows.find(x=>x.action==="hr.leave.correction_requested"||x.action==="hr.leave.corrected");
 if(e?.action!=="hr.leave.correction_requested")return null;
 const metadata=e.metadata as Record<string,unknown>|null;
 return {id:e.id,message:typeof metadata?.message==="string"?metadata.message:"Compléments demandés.",createdAt:e.createdAt};
}
async function lockedLeave(tx:HrTx,id:number,owner?:number){
 const [leave]=await tx.select().from(hrLeaves).where(and(eq(hrLeaves.id,id),owner===undefined?undefined:eq(hrLeaves.userId,owner))).for("update");
 if(!leave)throw new TRPCError({code:"NOT_FOUND",message:"Demande RH introuvable."});return leave;
}
function isStaffRole(role:string){return ["employee","admin","super_admin"].includes(role);}
export async function listMyLeaves(actor:Actor){
 if(!isStaffRole(actor.role))throw new TRPCError({code:"FORBIDDEN",message:"Accès salarié requis."});
 return db.select().from(hrLeaves).where(eq(hrLeaves.userId,actor.uid)).orderBy(desc(hrLeaves.createdAt)).limit(200);
}
export async function hrLeaveDetail(id:number,actor:Actor,owner:boolean){
 if(owner&&!isStaffRole(actor.role))throw new TRPCError({code:"FORBIDDEN",message:"Accès salarié requis."});
 return db.transaction(async tx=>{
  const [leave]=await tx.select().from(hrLeaves).where(and(eq(hrLeaves.id,id),owner?eq(hrLeaves.userId,actor.uid):undefined)).limit(1);
  if(!leave)throw new TRPCError({code:"NOT_FOUND",message:"Demande RH introuvable."});
  const history=await leaveAudit(tx,leave.id),correction=currentLeaveCorrection(history);
  if(owner)return {leave,identity:null,correction,history:history.map(x=>({action:x.action,createdAt:x.createdAt,message:typeof (x.metadata as Record<string,unknown>|null)?.message==="string"?(x.metadata as Record<string,unknown>).message as string:null}))};
  const [identity]=await tx.select({id:users.id,name:users.name,role:users.role}).from(users).where(eq(users.id,leave.userId));
  return {leave,identity:identity??null,correction,history:history.map(x=>({action:x.action,createdAt:x.createdAt,message:typeof (x.metadata as Record<string,unknown>|null)?.message==="string"?(x.metadata as Record<string,unknown>).message as string:null,actorId:x.actorId}))};
 });
}
export async function createStaffLeave(actor:Actor,input:z.infer<typeof createStaffLeaveInput>,owner=false){
 const leave=await db.transaction(async tx=>{
  if(owner){if(!isStaffRole(actor.role)||input.userId!==actor.uid)throw new TRPCError({code:"FORBIDDEN",message:"Accès salarié requis."});await requireStaff(tx,actor.uid);}
  else await requireStaff(tx,input.userId,actor.role);
  const [l]=await tx.insert(hrLeaves).values({userId:input.userId,type:input.type,startDate:input.startDate?new Date(input.startDate):null,endDate:input.endDate?endOfLeave(input.endDate):null,reason:input.reason??null}).returning();
  await tx.insert(auditLogs).values({actorId:actor.uid,action:"hr.leave.requested",entityType:"leave",entityId:l.id,metadata:{status:"demande"}});
  return l;
 });
 if(owner)await notifyDirection("Nouvelle demande RH",{reference:leave.id},leaveUrl(leave.id)).catch(()=>{});
 return leave;
}
export async function askLeaveCorrection(actor:Actor,input:{id:number;message:string}){
 return db.transaction(async tx=>{
  const l=await lockedLeave(tx,input.id);await requireStaff(tx,l.userId,actor.role);
  if(l.status!=="demande"||currentLeaveCorrection(await leaveAudit(tx,l.id)))throw new TRPCError({code:"CONFLICT",message:"Cette demande n’est plus disponible pour correction."});
  await tx.insert(auditLogs).values({actorId:actor.uid,action:"hr.leave.correction_requested",entityType:"leave",entityId:l.id,metadata:{message:input.message}});
  await tx.insert(notifications).values({userId:l.userId,type:"systeme",title:"Compléments demandés — RH",body:"Consultez votre demande RH.",url:leaveUrl(l.id,true)});
  return {ok:true};
 });
}
export async function correctMyLeave(actor:Actor,input:z.infer<typeof myLeaveInput>&{id:number;correctionId:number}){
 if(!isStaffRole(actor.role))throw new TRPCError({code:"FORBIDDEN",message:"Accès salarié requis."});
 const l=await db.transaction(async tx=>{
  const old=await lockedLeave(tx,input.id,actor.uid);await requireStaff(tx,actor.uid);
  const pending=currentLeaveCorrection(await leaveAudit(tx,old.id));if(old.status!=="demande"||pending?.id!==input.correctionId)throw new TRPCError({code:"CONFLICT",message:"Aucun complément en attente."});
  await tx.update(hrLeaves).set({type:input.type,startDate:new Date(input.startDate),endDate:endOfLeave(input.endDate),reason:input.reason??null}).where(eq(hrLeaves.id,old.id));
  // Preserve operational dates/type; never duplicate medical details in audit.
  await tx.insert(auditLogs).values({actorId:actor.uid,action:"hr.leave.corrected",entityType:"leave",entityId:old.id,metadata:{correctionId:pending.id,before:{type:old.type,startDate:old.startDate?.toISOString()??null,endDate:old.endDate?.toISOString()??null},after:{type:input.type,startDate:input.startDate,endDate:input.endDate}}});
  return old;
 });
 await notifyDirection("Compléments RH reçus",{reference:l.id},leaveUrl(l.id)).catch(()=>{});return {ok:true};
}
export async function decideStaffLeave(actor:Actor,input:{id:number;status:"demande"|"approuve"|"refuse";message?:string}){
 return db.transaction(async tx=>{
  const l=await lockedLeave(tx,input.id);await requireStaff(tx,l.userId,actor.role);
  if(l.status===input.status)return {ok:true};
  if(l.status!=="demande"||input.status==="demande")throw new TRPCError({code:"CONFLICT",message:"Une décision définitive existe déjà."});
  if(currentLeaveCorrection(await leaveAudit(tx,l.id)))throw new TRPCError({code:"CONFLICT",message:"Des compléments sont encore attendus."});
  await tx.update(hrLeaves).set({status:input.status}).where(eq(hrLeaves.id,l.id));
  await tx.insert(auditLogs).values({actorId:actor.uid,action:"hr.leave",entityType:"leave",entityId:l.id,metadata:{status:input.status,...(input.message?{message:input.message}:{})}});
  await tx.insert(notifications).values({userId:l.userId,type:"systeme",title:"Décision enregistrée — RH",body:"Consultez votre demande RH.",url:leaveUrl(l.id,true)});
  return {ok:true};
 });
}
/** Update only operational RH fields. Never rewrite login/name/contact or
 * contract/salary from a potentially stale detail view. */
export const staffOperationalInput=z.object({id:z.number().int().positive(),poste:z.string().trim().max(128),service:z.string().trim().max(128),adresse:z.string().trim().max(500),statut:z.enum(["actif","conge","absent"])}).strict();
export async function saveStaffOperational(actor:Actor,input:z.infer<typeof staffOperationalInput>){
 return db.transaction(async tx=>{
  await requireStaff(tx,input.id,actor.role);
  const [current]=await tx.select().from(hrRecords).where(eq(hrRecords.userId,input.id));
  const profile={...current?.profile,service:input.service,adresse:input.adresse,statut:input.statut};
  await tx.insert(hrRecords).values({userId:input.id,poste:input.poste,profile,contractType:"autre"}).onConflictDoUpdate({target:hrRecords.userId,set:{poste:input.poste,profile,updatedAt:new Date()}});
  await tx.insert(auditLogs).values({actorId:actor.uid,action:"hr.operational.update",entityType:"user",entityId:input.id,metadata:{fields:["poste","service","adresse","statut"]}});
  return {ok:true};
 });
}
