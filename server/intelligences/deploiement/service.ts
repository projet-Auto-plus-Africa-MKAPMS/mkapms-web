/**
 * Cycle de vie d'une demande de déploiement.
 *
 * Le moteur n'exécute jamais lui-même un déploiement (voir orchestrateur.ts,
 * étape "deploiement" : il constate seulement le verrou). Ce fichier ajoute la
 * brique manquante demandée par le PDG : une fois le verrou ouvert, une vraie
 * demande est posée devant une personne désignée (approbateurs.ts). Une fois
 * cette personne intervenue réellement (elle pousse le code, hors de cette
 * application), l'état Railway constaté ici vient toujours d'un appel réel.
 */
import { and,desc,eq,ne,sql } from "drizzle-orm";
import {canObserve,canBind,matchExactDeployment,validDeploymentId,VERIFIED_LINK} from "./verification.js";
import { db } from "../../db.js";
import { inDeploiements,inDeployApprovers } from "../schema.js";
import {users} from "../../schema.js";
import {logAction} from "../../audit.js";
import { estApprobateur, listerApprobateurs } from "./approbateurs.js";
import { dernierEtat } from "./railway.js";

export type StatutDeploiement =
  | "en_attente_approbation"
  | "approuve"
  | "refuse"
  | "publie_ok"
  | "publie_echec";

export async function demander(input: {
  missionId?: number | null;
  demandeParId?: number;
}): Promise<{ id: number; approbateurs: string[] }> {
  const approbateurs = await listerApprobateurs();
  const actifs = approbateurs.filter((a) => a.actif);
  const [ligne] = await db
    .insert(inDeploiements)
    .values({
      missionId: input.missionId ?? null,
      demandeParId: input.demandeParId ?? null,
    })
    .returning({ id: inDeploiements.id });
  return { id: ligne.id, approbateurs: actifs.map((a) => a.nom) };
}

async function decider(input:{id:number;approuveParId:number;motif:string},statut:"approuve"|"refuse"):Promise<{ok:boolean;detail:string}>{
 return db.transaction(async tx=>{
  const [account]=await tx.select({status:users.status}).from(users).where(eq(users.id,input.approuveParId)).for("update");
  const [approver]=await tx.select({id:inDeployApprovers.id}).from(inDeployApprovers).where(and(eq(inDeployApprovers.userId,input.approuveParId),eq(inDeployApprovers.actif,true))).for("update");
  if(account?.status!=="active"||!approver)return {ok:false,detail:"Cette personne n'est pas désignée comme approbatrice de déploiement."};
  const [ligne]=await tx.select().from(inDeploiements).where(eq(inDeploiements.id,input.id)).for("update");
  if(!ligne)return {ok:false,detail:"Demande de déploiement introuvable."};
  if(ligne.statut!=="en_attente_approbation")return {ok:false,detail:`Cette demande est déjà tranchée (${ligne.statut}).`};
  const [decidee]=await tx.update(inDeploiements).set({statut,approuveParId:input.approuveParId,approuveLe:new Date(),motifDecision:input.motif.slice(0,2000),updatedAt:new Date()}).where(and(eq(inDeploiements.id,input.id),eq(inDeploiements.statut,"en_attente_approbation"))).returning({id:inDeploiements.id});
  if(!decidee)return {ok:false,detail:"Cette demande a déjà été tranchée."};
  return {ok:true,detail:statut==="approuve"?"Déploiement approuvé. Cette application ne pousse jamais le code elle-même : une fois le déploiement réellement fait, revenez vérifier la publication.":"Déploiement refusé."};
 });
}
export async function approuver(input:{id:number;approuveParId:number;motif:string}){return decider(input,"approuve");}
export async function refuser(input:{id:number;approuveParId:number;motif:string}){return decider(input,"refuse");}

export async function verifierPublication(input:{id:number;actorId:number;role:string;deploymentId?:string}):Promise<{ok:boolean;detail:string}>{
 const [ligne]=await db.select().from(inDeploiements).where(eq(inDeploiements.id,input.id)).limit(1);
 const approver=await estApprobateur(input.actorId);
 const [account]=await db.select({role:users.role,status:users.status}).from(users).where(eq(users.id,input.actorId)).limit(1);
 const actor={id:input.actorId,role:account?.role??"",approver};
 if(!ligne||account?.status!=="active"||!canObserve(ligne,actor))return {ok:false,detail:"Demande de déploiement introuvable ou non accessible."};
 if(!["approuve","publie_ok","publie_echec"].includes(ligne.statut))return {ok:false,detail:"La demande doit être approuvée avant toute vérification."};
 const priorVerified=ligne.resultatVerification===VERIFIED_LINK;
 const id=priorVerified?ligne.railwayDeploymentId:input.deploymentId;
 if(!id||!validDeploymentId(id))return {ok:false,detail:"Référence Railway exacte requise : le dernier déploiement ne constitue pas une preuve de correspondance."};
 if(input.deploymentId&&input.deploymentId!==id)return {ok:false,detail:"Une autre référence a déjà été rattachée."};
 if(!priorVerified&&!canBind(actor))return {ok:false,detail:"Un approbateur désigné ou le PDG doit confirmer la référence exacte."};
 const etat=await dernierEtat(100);
 if(!etat.disponible)return {ok:false,detail:"Railway non vérifiable pour le service configuré."};
 const exact=matchExactDeployment(etat.deploiements,id,ligne.approuveLe);
 if(!exact)return {ok:false,detail:"Cette référence n'est pas vérifiable parmi les déploiements récents du projet/service/environnement configuré après approbation."};
 const statut:StatutDeploiement=exact.status==="SUCCESS"?"publie_ok":exact.status==="FAILED"||exact.status==="CRASHED"?"publie_echec":"approuve";
 const recorded=await db.transaction(async tx=>{
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${"railway-deployment-link:"+id}))`);
  const [activeAccount]=await tx.select({role:users.role,status:users.status}).from(users).where(eq(users.id,input.actorId)).for("update");
  const [activeApprover]=await tx.select({id:inDeployApprovers.id}).from(inDeployApprovers).where(and(eq(inDeployApprovers.userId,input.actorId),eq(inDeployApprovers.actif,true))).for("update");
  const currentActor={id:input.actorId,role:activeAccount?.role??"",approver:!!activeApprover};
  const [fresh]=await tx.select().from(inDeploiements).where(eq(inDeploiements.id,input.id)).for("update");
  if(!fresh||!["approuve","publie_ok","publie_echec"].includes(fresh.statut)||fresh.approuveLe?.getTime()!==ligne.approuveLe?.getTime())return false;
  if(fresh.resultatVerification===VERIFIED_LINK&&fresh.railwayDeploymentId!==id)return false;
  if(activeAccount?.status!=="active"||!canObserve(fresh,currentActor)||fresh.resultatVerification!==VERIFIED_LINK&&!canBind(currentActor))return false;
  const [other]=await tx.select({id:inDeploiements.id}).from(inDeploiements).where(and(eq(inDeploiements.railwayDeploymentId,id),eq(inDeploiements.resultatVerification,VERIFIED_LINK),ne(inDeploiements.id,input.id))).limit(1);
  if(other)return false;
  await tx.update(inDeploiements).set({railwayDeploymentId:id,railwayStatut:exact.status,statut,resultatVerification:VERIFIED_LINK,updatedAt:new Date()}).where(eq(inDeploiements.id,input.id));
  return true;
 });
 if(recorded)await logAction(input.actorId,"deployment.reference_verified","deployment_request",input.id,{railwayDeploymentId:id,railwayStatus:exact.status,association:"human_confirmed"});
 return recorded?{ok:true,detail:"Référence explicitement rattachée : Railway rapporte "+exact.status+". Le rattachement est humain ; aucune preuve automatique de commit, fusion ou déploiement n'est créée."}:{ok:false,detail:"La référence est déjà rattachée ou la demande a changé."};
}

export async function enAttentePour(userId: number) {
  const autorise = await estApprobateur(userId);
  if (!autorise) return [];
  return db
    .select()
    .from(inDeploiements)
    .where(eq(inDeploiements.statut, "en_attente_approbation"))
    .orderBy(desc(inDeploiements.createdAt));
}

export async function historique(limit = 40) {
  return db.select().from(inDeploiements).orderBy(desc(inDeploiements.createdAt)).limit(limit);
}
