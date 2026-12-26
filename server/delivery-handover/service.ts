import { and, desc, eq, gt, inArray, isNull, isNotNull, notExists, or } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { LIVRAISON_PLANS } from "@shared/plans.js";
import { db } from "../db.js";
import { deliveryHandoverAssignments as assignments, deliveryHandoverCodes as codes, deliveryMissions, deliveryProfiles, deliveryTracking, serviceTracking, subscriptions } from "../schema.js";
import { VD_ETAPES, vdExpeditions, vdSuivi } from "../vehicle-delivery/schema.js";
import { CODE_TTL_MS, MAX_ATTEMPTS, digestCode, generateCode, matchesCode } from "./code.js";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type Kind = "parcel" | "vehicle";
export type Phase = "pickup" | "handover";
export type Method = "manual" | "qr";
const PLAN_CODES = LIVRAISON_PLANS.map(p => p.code);
const forbidden = () => new TRPCError({code:"FORBIDDEN", message:"Dossier ou droit de livraison non autorisé."});
const conflict = (message: string) => new TRPCError({code:"CONFLICT", message});
const reference = (kind:Kind,id:number) => kind === "parcel" ? `LIV-${id}` : `Expédition véhicule ${id}`;

/** Tous les changements du sujet verrouillent la ligne métier en premier. */
async function lockSubject(tx:Tx,kind:Kind,id:number) {
  if(kind==="parcel") {
    const [s]=await tx.select().from(deliveryMissions).where(eq(deliveryMissions.id,id)).for("update");
    if(!s) throw forbidden();
    return {ownerId:s.clientId,status:s.status,profileId:s.profileId,requiredVehicle:s.vehicleTypeRequis,reference:reference(kind,id)};
  }
  const [s]=await tx.select().from(vdExpeditions).where(eq(vdExpeditions.id,id)).for("update");
  if(!s) throw forbidden();
  return {ownerId:s.clientId,status:s.statut,profileId:null,requiredVehicle:null,reference:s.reference};
}
async function eligible(tx:Tx,profileId:number,actorId:number) {
  const [p]=await tx.select({id:deliveryProfiles.id,type:deliveryProfiles.type}).from(deliveryProfiles).where(and(eq(deliveryProfiles.id,profileId),eq(deliveryProfiles.userId,actorId),eq(deliveryProfiles.active,true))).for("share");
  if(!p) return false;
  const eligibleCodes=["moto","scooter"].includes(p.type)?PLAN_CODES:PLAN_CODES.filter(code=>code.startsWith("livraison_util_"));
  const [s]=await tx.select({id:subscriptions.id}).from(subscriptions).where(and(eq(subscriptions.userId,actorId),eq(subscriptions.status,"active"),inArray(subscriptions.planCode,eligibleCodes),gt(subscriptions.currentPeriodEnd,new Date()))).limit(1).for("share");
  return !!s;
}
/** Lecture publique inexistante : projections sans adresse, digest ou code. */
export async function listForActor(uid:number,assignmentId?:number) {
  const rows=await db.select({id:assignments.id,kind:assignments.kind,subjectId:assignments.subjectId,ownerId:assignments.ownerId,actorId:assignments.actorId,profileId:assignments.profileId,carrier:deliveryProfiles.nom}).from(assignments).innerJoin(deliveryProfiles,eq(assignments.profileId,deliveryProfiles.id)).where(and(or(eq(assignments.ownerId,uid),eq(assignments.actorId,uid)),assignmentId==null?undefined:eq(assignments.id,assignmentId))).orderBy(desc(assignments.id)).limit(50);
  if(!rows.length)return [];
  const parcelIds=rows.filter(a=>a.kind==="parcel").map(a=>a.subjectId),vehicleIds=rows.filter(a=>a.kind==="vehicle").map(a=>a.subjectId);
  const [parcels,vehicles,proofs,stages]=await Promise.all([
    parcelIds.length?db.select({id:deliveryMissions.id,status:deliveryMissions.status}).from(deliveryMissions).where(inArray(deliveryMissions.id,parcelIds)):[],
    vehicleIds.length?db.select({id:vdExpeditions.id,status:vdExpeditions.statut,reference:vdExpeditions.reference}).from(vdExpeditions).where(inArray(vdExpeditions.id,vehicleIds)):[],
    db.select({assignmentId:codes.assignmentId,phase:codes.phase,consumedAt:codes.consumedAt,method:codes.method}).from(codes).where(and(inArray(codes.assignmentId,rows.map(a=>a.id)),isNotNull(codes.consumedAt))),
    vehicleIds.length?db.select({expeditionId:vdSuivi.expeditionId,etape:vdSuivi.etape,status:vdSuivi.statut}).from(vdSuivi).where(inArray(vdSuivi.expeditionId,vehicleIds)).orderBy(desc(vdSuivi.id)):[],
  ]);
  return rows.map(a=>{
    const s=a.kind==="parcel"?parcels.find(p=>p.id===a.subjectId):vehicles.find(v=>v.id===a.subjectId);
    const proof=proofs.filter(p=>p.assignmentId===a.id).map(({phase,consumedAt,method})=>({phase,consumedAt,method}));
    const history=stages.filter(h=>h.expeditionId===a.subjectId);
    const finalReady=a.kind==="parcel"||history.find(h=>h.etape==="livraison_finale")?.status==="fait"&&VD_ETAPES.filter(etape=>etape!=="remise_pv"&&history.some(h=>h.etape===etape)).every(etape=>history.find(h=>h.etape===etape)?.status==="fait");
    return {id:a.id,kind:a.kind,subjectId:a.subjectId,party:a.ownerId===uid?"owner" as const:"carrier" as const,carrier:a.carrier,status:s?.status??"indisponible",reference:a.kind==="parcel"?reference(a.kind,a.subjectId):vehicles.find(v=>v.id===a.subjectId)?.reference??reference(a.kind,a.subjectId),proof,finalReady};
  });
}
export async function listDirection() {
  const [parcels,vehicles,profiles,active]=await Promise.all([
    db.select({id:deliveryMissions.id,status:deliveryMissions.status,profileId:deliveryMissions.profileId}).from(deliveryMissions).where(and(inArray(deliveryMissions.status,["creee","en_recherche","acceptee"]),notExists(db.select({id:assignments.id}).from(assignments).where(and(eq(assignments.kind,"parcel"),eq(assignments.subjectId,deliveryMissions.id)))))).orderBy(desc(deliveryMissions.id)).limit(50),
    db.select({id:vdExpeditions.id,status:vdExpeditions.statut,reference:vdExpeditions.reference}).from(vdExpeditions).where(and(eq(vdExpeditions.statut,"a_planifier"),notExists(db.select({id:assignments.id}).from(assignments).where(and(eq(assignments.kind,"vehicle"),eq(assignments.subjectId,vdExpeditions.id)))))).orderBy(desc(vdExpeditions.id)).limit(50),
    db.selectDistinct({id:deliveryProfiles.id,nom:deliveryProfiles.nom,type:deliveryProfiles.type,countryCode:deliveryProfiles.countryCode}).from(deliveryProfiles).innerJoin(subscriptions,eq(subscriptions.userId,deliveryProfiles.userId)).where(and(eq(deliveryProfiles.active,true),eq(subscriptions.status,"active"),inArray(subscriptions.planCode,PLAN_CODES),gt(subscriptions.currentPeriodEnd,new Date()))).orderBy(deliveryProfiles.id).limit(100),
    db.select({id:assignments.id,subjectId:assignments.subjectId,reference:vdExpeditions.reference,status:vdExpeditions.statut}).from(assignments).innerJoin(vdExpeditions,eq(assignments.subjectId,vdExpeditions.id)).where(and(eq(assignments.kind,"vehicle"),inArray(vdExpeditions.statut,["en_cours","bloquee"]))).orderBy(desc(assignments.id)).limit(50),
  ]);
  const activeVehicles=await Promise.all(active.map(async x=>{
    const history=await db.select({etape:vdSuivi.etape,status:vdSuivi.statut}).from(vdSuivi).where(eq(vdSuivi.expeditionId,x.subjectId)).orderBy(desc(vdSuivi.id));
    const next=VD_ETAPES.find(etape=>etape!=="enlevement"&&etape!=="remise_pv"&&history.some(h=>h.etape===etape)&&history.find(h=>h.etape===etape)?.status!=="fait");
    return {...x,next:next??null};
  }));
  return {parcels,vehicles,profiles,activeVehicles};
}
export async function assign(kind:Kind,id:number,profileId:number,directionId:number,confirmedCapacity:true) {
  if(confirmedCapacity!==true)throw conflict("Attestation expresse de la Direction requise.");
  return db.transaction(async tx=>{
    const s=await lockSubject(tx,kind,id);
    if(kind==="parcel"?!["creee","en_recherche","acceptee"].includes(s.status):s.status!=="a_planifier") throw conflict("Le dossier doit être avant enlèvement.");
    if(kind==="vehicle"){
      const stages=await tx.select({etape:vdSuivi.etape,statut:vdSuivi.statut}).from(vdSuivi).where(eq(vdSuivi.expeditionId,id));
      if(!["enlevement","livraison_finale","remise_pv"].every(etape=>stages.some(x=>x.etape===etape))||stages.some(x=>x.statut!=="attendu"))throw conflict("Les étapes de l'expédition doivent être planifiées et non commencées.");
    }
    if(s.profileId!=null&&s.profileId!==profileId) throw conflict("Un autre livreur est déjà attribué à ce dossier.");
    const [profile]=await tx.select({userId:deliveryProfiles.userId,nom:deliveryProfiles.nom,type:deliveryProfiles.type}).from(deliveryProfiles).where(eq(deliveryProfiles.id,profileId)).for("share");
    if(!profile||profile.userId===s.ownerId||!await eligible(tx,profileId,profile.userId))throw forbidden();
    // Le choix Direction ne peut contourner le gabarit minimal du moteur colis.
    const rank:Record<string,number>={moto:0,scooter:0,vehicule_leger:1,utilitaire:2,fourgon:3,camion:4};
    if(kind==="parcel"&&s.requiredVehicle!=null&&(rank[profile.type]??-1)<(rank[s.requiredVehicle]??Infinity))throw conflict("Le gabarit du transporteur est inférieur au minimum du dossier.");
    if(kind==="vehicle"&&["moto","scooter"].includes(profile.type))throw conflict("Ce profil moto/scooter ne peut pas être affecté à l’acheminement d’un véhicule.");
    const [a]=await tx.insert(assignments).values({kind,subjectId:id,ownerId:s.ownerId,profileId,actorId:profile.userId,assignedBy:directionId,qualificationAttestedAt:new Date()}).onConflictDoNothing().returning({id:assignments.id});
    if(!a)throw conflict("Une attribution avec preuve existe déjà.");
    if(kind==="parcel"){
      await tx.update(deliveryMissions).set({profileId,status:"acceptee",updatedAt:new Date()}).where(eq(deliveryMissions.id,id));
      await tx.insert(deliveryTracking).values({missionId:id,status:"acceptee",note:"Transporteur attribué par la Direction après attestation humaine de vérification de la capacité, de l’identité et des autorisations nécessaires. Preuve de remise requise."});
      await tx.insert(serviceTracking).values({userId:s.ownerId,serviceType:"livraison",serviceId:id,reference:s.reference,titre:`Livraison ${s.reference}`,status:"acceptee",statusLabel:"Transporteur attribué avec preuve"});
    }else{
      await tx.update(vdExpeditions).set({transporteur:profile.nom.slice(0,120),updatedAt:new Date()}).where(eq(vdExpeditions.id,id));
      await tx.insert(vdSuivi).values({expeditionId:id,etape:"enlevement",statut:"attendu",note:"Transporteur attribué par la Direction après attestation humaine de vérification de la capacité, de l’identité et des autorisations nécessaires. Preuve de remise requise.",auteurId:directionId,constateAt:new Date()});
    }
    return a;
  });
}
async function scoped(tx:Tx,id:number,uid:number,party:"owner"|"carrier") {
  const [a]=await tx.select().from(assignments).where(eq(assignments.id,id));
  if(!a||uid!==(party==="owner"?a.ownerId:a.actorId))throw forbidden();
  const s=await lockSubject(tx,a.kind,a.subjectId);
  if(s.ownerId!==a.ownerId||(a.kind==="parcel"&&s.profileId!==a.profileId)||!await eligible(tx,a.profileId,a.actorId))throw forbidden();
  return {a,s};
}
async function verifyPhase(tx:Tx,a:typeof assignments.$inferSelect,status:string,phase:Phase) {
  const done=await tx.select({id:codes.id}).from(codes).where(and(eq(codes.assignmentId,a.id),eq(codes.phase,phase),isNotNull(codes.consumedAt))).limit(1);
  if(done.length)throw conflict("Cette preuve a déjà été enregistrée.");
  if(phase==="pickup"){
    if(status!==(a.kind==="parcel"?"acceptee":"a_planifier"))throw conflict("Le dossier n'est pas prêt pour l'enlèvement.");
  }else{
    const [pickup]=await tx.select({id:codes.id}).from(codes).where(and(eq(codes.assignmentId,a.id),eq(codes.phase,"pickup"),isNotNull(codes.consumedAt))).limit(1);
    if(!pickup||status!=="en_cours")throw conflict("L'enlèvement doit être confirmé avant la remise.");
    if(a.kind==="vehicle"){
      const history=await tx.select({etape:vdSuivi.etape,status:vdSuivi.statut}).from(vdSuivi).where(eq(vdSuivi.expeditionId,a.subjectId)).orderBy(desc(vdSuivi.id));
      const allDone=history.find(h=>h.etape==="livraison_finale")?.status==="fait"&&VD_ETAPES.filter(etape=>etape!=="remise_pv"&&history.some(h=>h.etape===etape)).every(etape=>history.find(h=>h.etape===etape)?.status==="fait");
      if(!allDone)throw conflict("La Direction doit constater chaque étape prévue avant la remise finale du véhicule.");
    }
  }
}
export async function issue(id:number,uid:number,phase:Phase) {
  return db.transaction(async tx=>{
    const {a,s}=await scoped(tx,id,uid,"owner");
    await verifyPhase(tx,a,s.status,phase);
    const now=new Date();
    // La réémission annule tout ancien secret ; le journal ne contient aucun code.
    await tx.update(codes).set({digest:null,revokedAt:now}).where(and(eq(codes.assignmentId,a.id),eq(codes.phase,phase),isNull(codes.revokedAt),isNull(codes.consumedAt)));
    const code=generateCode(),expiresAt=new Date(now.getTime()+CODE_TTL_MS);
    await tx.insert(codes).values({assignmentId:a.id,phase,digest:digestCode(a.id,phase,code),issuedAt:now,expiresAt});
    return {code,expiresAt};
  });
}
export async function consume(id:number,uid:number,phase:Phase,raw:string,method:Method) {
  const result=await db.transaction(async tx=>{
    const {a,s}=await scoped(tx,id,uid,"carrier");
    await verifyPhase(tx,a,s.status,phase);
    const [c]=await tx.select().from(codes).where(and(eq(codes.assignmentId,a.id),eq(codes.phase,phase),isNull(codes.revokedAt),isNull(codes.consumedAt))).limit(1).for("update");
    const now=new Date();
    if(!c||!c.digest||c.attempts>=MAX_ATTEMPTS)return {ok:false as const};
    if(c.expiresAt<=now){await tx.update(codes).set({digest:null,revokedAt:now}).where(eq(codes.id,c.id));return {ok:false as const};}
    if(!matchesCode(c.digest,a.id,phase,raw)){
      const attempts=c.attempts+1;
      await tx.update(codes).set({attempts,...(attempts>=MAX_ATTEMPTS?{digest:null,revokedAt:now}:{})}).where(eq(codes.id,c.id));
      return {ok:false as const};
    }
    await tx.update(codes).set({digest:null,consumedAt:now,consumedBy:uid,method}).where(eq(codes.id,c.id));
    const note=phase==="pickup"?"Enlèvement confirmé par code à usage unique.":"Remise confirmée par code à usage unique.";
    if(a.kind==="parcel"){
      const status=phase==="pickup"?"en_cours":"livree";
      await tx.update(deliveryMissions).set({status,updatedAt:now}).where(eq(deliveryMissions.id,a.subjectId));
      await tx.insert(deliveryTracking).values({missionId:a.subjectId,status,note});
      await tx.insert(serviceTracking).values({userId:a.ownerId,serviceType:"livraison",serviceId:a.subjectId,reference:s.reference,titre:`Livraison ${s.reference}`,status,statusLabel:note});
    }else{
      const etape=phase==="pickup"?"enlevement":"remise_pv";
      await tx.insert(vdSuivi).values({expeditionId:a.subjectId,etape,statut:"fait",note,auteurId:uid,constateAt:now});
      await tx.update(vdExpeditions).set({etapeCourante:etape,statut:phase==="pickup"?"en_cours":"livree",updatedAt:now}).where(eq(vdExpeditions.id,a.subjectId));
    }
    return {ok:true as const,confirmedAt:now,phase};
  });
  // Mauvais essai committé avant erreur : le rollback ne réinitialise pas le compteur.
  if(!result.ok)throw conflict("Code invalide, expiré ou bloqué. Demandez un nouveau code au titulaire.");
  return result;
}
/** Appeler uniquement une fois la ligne métier verrouillée dans la transaction. */
export async function hasSecureAssignment(tx:Tx,kind:Kind,subjectId:number) {
  const [a]=await tx.select({id:assignments.id}).from(assignments).where(and(eq(assignments.kind,kind),eq(assignments.subjectId,subjectId))).limit(1);
  return !!a;
}

/** L'IA lit un dossier expressément désigné, jamais les secrets ou les adresses. */
export async function statusForActor(uid:number,assignmentId:number) {
  const [a]=await listForActor(uid,assignmentId);
  if(!a)throw forbidden();
  return {reference:a.reference,kind:a.kind,status:a.status,proof:a.proof,limite:"Preuves enregistrées de passage de main, distinctes d'une inspection, d'une position GPS ou d'un paiement."};
}
