import { and, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { db } from "../db.js";
import { auditLogs, devisGarageRequests, garageServiceTariffs, garagesPublics, kycProfiles, messageThreads, messages, rdvGarage, users } from "../schema.js";
import { partnerApplications } from "../partner-engine/schema.js";
import { assertCanSend } from "../messaging-os/index.js";
import { notifyEvent } from "../notification-os/triggers.js";
import type { ClientMeta } from "../audit.js";
import { WORLD_COUNTRIES } from "@shared/countries.js";

const notFound=()=>new TRPCError({code:"NOT_FOUND",message:"Garage introuvable."});
export const garageDossierId=z.number().int().positive().max(2147483647);
const optionalText=(max:number)=>z.string().trim().max(max).transform(v=>v||null);
export const garageCorrectionInput=z.object({
 id:garageDossierId,expectedUpdatedAt:z.string().datetime(),reason:z.string().trim().min(3).max(500),
 name:z.string().trim().min(2).max(255),description:optionalText(6000),
 addressLine:optionalText(255),city:optionalText(128),postalCode:optionalText(16),
 country:z.string().trim().refine(v=>v===""||WORLD_COUNTRIES.some(c=>c.code===v),"Pays non reconnu").transform(v=>v||null),
 phone:optionalText(32),email:z.union([z.literal(""),z.string().trim().email().max(255)]).transform(v=>v||null),
 hours:optionalText(2000),services:optionalText(5000),specialites:optionalText(5000)
});
export async function garageDossier(id:number,actorId:number){
 const [g]=await db.select().from(garagesPublics).where(eq(garagesPublics.id,id)).limit(1);
 if(!g)throw notFound();
 // Les données propriétaires ne sont pas jointes sur nom, adresse ou email.
 const [owner]=g.ownerId?await db.select({id:users.id,name:users.name,companyName:users.companyName,email:users.email,phone:users.phone,status:users.status,accountType:users.accountType}).from(users).where(eq(users.id,g.ownerId)).limit(1):[];
 const [kyc,applications,tariffs,quotes,appointments,audit]=await Promise.all([
 owner?db.select({id:kycProfiles.id,status:kycProfiles.status,submittedAt:kycProfiles.submittedAt,validatedAt:kycProfiles.validatedAt}).from(kycProfiles).where(eq(kycProfiles.userId,owner.id)).orderBy(desc(kycProfiles.updatedAt)).limit(20):[],
 owner?db.select({id:partnerApplications.id,reference:partnerApplications.reference,companyName:partnerApplications.companyName,profession:partnerApplications.profession,status:partnerApplications.status,countryCode:partnerApplications.countryCode,city:partnerApplications.city,createdAt:partnerApplications.createdAt}).from(partnerApplications).where(and(eq(partnerApplications.userId,owner.id),inArray(partnerApplications.profession,["garage","carrosserie"]))).orderBy(desc(partnerApplications.createdAt)).limit(50):[],
 db.select().from(garageServiceTariffs).where(eq(garageServiceTariffs.garageId,id)).orderBy(garageServiceTariffs.serviceKey).limit(101),
 db.select({id:devisGarageRequests.id,type:devisGarageRequests.typeIntervention,status:devisGarageRequests.status,country:devisGarageRequests.pays,offerVersion:devisGarageRequests.offerVersion,createdAt:devisGarageRequests.createdAt,amount:sql<string|null>`case when ${devisGarageRequests.offerSnapshot}->>'garageId' = ${id}::text then ${devisGarageRequests.offerSnapshot}->>'totalTtc' else null end`,currency:sql<string|null>`case when ${devisGarageRequests.offerSnapshot}->>'garageId' = ${id}::text then ${devisGarageRequests.offerSnapshot}->>'currency' else null end`}).from(devisGarageRequests).where(eq(devisGarageRequests.garageId,id)).orderBy(desc(devisGarageRequests.createdAt),desc(devisGarageRequests.id)).limit(101),
 db.select({id:rdvGarage.id,type:rdvGarage.type,status:rdvGarage.status,dateHeure:rdvGarage.dateHeure}).from(rdvGarage).where(eq(rdvGarage.garageId,id)).orderBy(desc(rdvGarage.dateHeure),desc(rdvGarage.id)).limit(101),
 db.select({id:auditLogs.id,actorId:auditLogs.actorId,action:auditLogs.action,metadata:auditLogs.metadata,createdAt:auditLogs.createdAt}).from(auditLogs).where(and(eq(auditLogs.entityType,"garage"),eq(auditLogs.entityId,id))).orderBy(desc(auditLogs.createdAt),desc(auditLogs.id)).limit(101),
 ]);
 const [thread]=owner?await db.select({id:messageThreads.id}).from(messageThreads).where(and(isNull(messageThreads.annonceId),or(and(eq(messageThreads.user1Id,actorId),eq(messageThreads.user2Id,owner.id)),and(eq(messageThreads.user2Id,actorId),eq(messageThreads.user1Id,owner.id))))).orderBy(desc(messageThreads.lastMessageAt)).limit(1):[];
 return {garage:g,owner:owner??null,kyc,applications,tariffs:tariffs.slice(0,100),quotes:quotes.slice(0,100),appointments:appointments.slice(0,100),audit:audit.slice(0,100).map(a=>{const m=a.metadata as Record<string,unknown>|null;return {...a,metadata:{reason:typeof m?.reason==="string"?m.reason:null,fields:Array.isArray(m?.fields)?m.fields.filter((v):v is string=>typeof v==="string"):[]}};}),more:{tariffs:tariffs.length>100,quotes:quotes.length>100,appointments:appointments.length>100,audit:audit.length>100},threadId:thread?.id??null};
}
export async function correctGarage(actorId:number,input:z.output<typeof garageCorrectionInput>,meta:ClientMeta){
 const {id,expectedUpdatedAt,reason,...fields}=input;
 return db.transaction(async tx=>{
  const [before]=await tx.select().from(garagesPublics).where(eq(garagesPublics.id,id)).for("update");
  if(!before)throw notFound();
  if(before.updatedAt.toISOString()!==expectedUpdatedAt)throw new TRPCError({code:"CONFLICT",message:"La fiche a été modifiée. Rechargez le dossier."});
  // Le pays d'un garage déjà opérationnel conditionne les tarifs et les devis.
  // Une correction d'adresse ne réécrit ni la fiscalité, ni les coordonnées GPS.
  if(before.country!==fields.country && before.status==="valide")throw new TRPCError({code:"BAD_REQUEST",message:"Le pays d'un garage validé ne peut être modifié dans ce formulaire."});
  if(before.latitude!==null||before.longitude!==null){
   if(before.addressLine!==fields.addressLine||before.city!==fields.city||before.postalCode!==fields.postalCode||before.country!==fields.country)throw new TRPCError({code:"BAD_REQUEST",message:"Adresse géolocalisée : vérifier les coordonnées avant correction."});
  }
  const changed=Object.keys(fields).filter(key=>before[key as keyof typeof fields]!==fields[key as keyof typeof fields]);
  if(!changed.length)return {changed:false,updatedAt:before.updatedAt};
  const [updated]=await tx.update(garagesPublics).set({...fields,updatedAt:new Date(Math.max(Date.now(),before.updatedAt.getTime()+1))}).where(eq(garagesPublics.id,id)).returning();
  // Pas de copie historique de coordonnées personnelles : motif et champs concernés.
  await tx.insert(auditLogs).values({actorId,entityType:"garage",entityId:id,action:"garage.dossier.correct",metadata:{reason,fields:changed},...meta});
  return {changed:true,updatedAt:updated.updatedAt};
 });
}
export async function sendGarageOwnerMessage(actorId:number,input:{id:number;expectedOwnerId:number;body:string},meta:ClientMeta){
 const result=await db.transaction(async tx=>{
  const [g]=await tx.select({id:garagesPublics.id,name:garagesPublics.name,ownerId:garagesPublics.ownerId}).from(garagesPublics).where(eq(garagesPublics.id,input.id)).for("update");
  if(!g)throw notFound();
  if(g.ownerId!==input.expectedOwnerId||g.ownerId===actorId)throw new TRPCError({code:"CONFLICT",message:"Compte propriétaire indisponible ou modifié."});
  const [owner]=await tx.select({id:users.id,status:users.status}).from(users).where(eq(users.id,g.ownerId)).limit(1);
  if(!owner||owner.status!=="active")throw new TRPCError({code:"PRECONDITION_FAILED",message:"Le compte propriétaire n'est pas actif."});
  const content=`Direction MKA.P-MS — Garage #${g.id} : ${g.name}\n\n${input.body}`;
  // Réutilise les garde-fous du moteur Messagerie (blocage/anti-spam).
  await assertCanSend(actorId,owner.id,content);
  let [thread]=await tx.select({id:messageThreads.id}).from(messageThreads).where(and(isNull(messageThreads.annonceId),or(and(eq(messageThreads.user1Id,actorId),eq(messageThreads.user2Id,owner.id)),and(eq(messageThreads.user2Id,actorId),eq(messageThreads.user1Id,owner.id))))).orderBy(desc(messageThreads.lastMessageAt)).limit(1);
  if(!thread)[thread]=await tx.insert(messageThreads).values({user1Id:actorId,user2Id:owner.id}).returning({id:messageThreads.id});
  const [message]=await tx.insert(messages).values({threadId:thread.id,senderId:actorId,content}).returning({id:messages.id});
  await tx.update(messageThreads).set({lastMessageAt:new Date()}).where(eq(messageThreads.id,thread.id));
  await tx.insert(auditLogs).values({actorId,entityType:"garage",entityId:g.id,action:"garage.dossier.owner_message",metadata:{threadId:thread.id,messageId:message.id},...meta});
  return {threadId:thread.id,ownerId:owner.id};
 });
 let notificationSent=true;
 try{notificationSent=(await notifyEvent({userId:result.ownerId,event:"message_nouveau",url:`/messagerie?thread=${result.threadId}`,channels:["inapp"]})).inapp==="created";}catch{notificationSent=false;}
 return {threadId:result.threadId,notificationSent};
}
