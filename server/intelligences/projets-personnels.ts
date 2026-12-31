/** Dossiers personnels persistants. Réutilise in_projets, sans outils shell/preview de Direction. */
import { and, desc, eq, inArray, count, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { db } from "../db.js";
import { inProjets } from "./schema.js";
import { randomUUID } from "node:crypto";
import { accesDeveloppeur } from "./acces-developpeur.js";
import { demander } from "./service.js";
import { CAPACITE_DOSSIERS_PERSONNELS, TYPES_PROJETS_PERSONNELS, type TypeProjetPersonnel, planInitialProjetPersonnel, questionProjetPersonnel } from "@shared/projets-personnels.js";

const prefix="personnel_";
const types = TYPES_PROJETS_PERSONNELS.map(t=>prefix+t);
const selection = {id:inProjets.id,nom:inProjets.nom,description:inProjets.description,typeProjet:inProjets.typeProjet,plan:inProjets.dernierPlan,updatedAt:inProjets.updatedAt};
type Ligne = Pick<typeof inProjets.$inferSelect,"id"|"nom"|"description"|"typeProjet"|"updatedAt"> & {plan:string};
function projection(l:Ligne){return {...l,type:l.typeProjet.slice(prefix.length) as TypeProjetPersonnel,typeProjet:undefined};}
function domaine(ownerId:number, id?:number){return and(eq(inProjets.ownerId,ownerId),inArray(inProjets.typeProjet,types),id===undefined?undefined:eq(inProjets.id,id));}
async function verifierAcces(ownerId:number){
  if(!(await accesDeveloppeur(ownerId)).disponible)throw new TRPCError({code:"FORBIDDEN",message:"Un abonnement développeur actif et des crédits sont requis."});
}
async function ouvrir(ownerId:number,id:number){
  const [ligne]=await db.select(selection).from(inProjets).where(domaine(ownerId,id)).limit(1);
  if(!ligne)throw new TRPCError({code:"NOT_FOUND",message:"Projet introuvable."});
  return projection(ligne);
}
export async function mesDossiers(ownerId:number){
  return (await db.select(selection).from(inProjets).where(domaine(ownerId)).orderBy(desc(inProjets.updatedAt),desc(inProjets.id))).map(projection);
}
export async function ouvrirDossier(ownerId:number,id:number){return ouvrir(ownerId,id);}
export async function nouveauDossier(ownerId:number,input:{nom:string;description:string;type:TypeProjetPersonnel}){
  await verifierAcces(ownerId);
  // Dossier de préparation : aucune création de répertoire ou de chantier.
  // Le verrou par titulaire couvre le comptage et l’insertion concurrente.
  return db.transaction(async tx=>{
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${"ia-personal-projects:"+ownerId}))`);
    const [n]=await tx.select({total:count()}).from(inProjets).where(domaine(ownerId));
    if(n.total>=CAPACITE_DOSSIERS_PERSONNELS)throw new TRPCError({code:"CONFLICT",message:"Capacité technique de 100 dossiers personnels atteinte."});
    const [p]=await tx.insert(inProjets).values({ownerId,actorId:ownerId,nom:input.nom,description:input.description,typeProjet:prefix+input.type,workspacePath:"dossier-personnel:"+randomUUID(),statut:"cree",dernierPlan:planInitialProjetPersonnel(input.type)}).returning(selection);
    return projection(p);
  });
}
/** L'accès aux documents du titulaire reste possible après l'échéance. Le plan est une note personnelle, pas une exécution. */
export async function enregistrerPlan(ownerId:number,id:number,plan:string){
  const [l]=await db.update(inProjets).set({dernierPlan:plan,updatedAt:new Date()}).where(domaine(ownerId,id)).returning(selection);
  if(!l)throw new TRPCError({code:"NOT_FOUND",message:"Projet introuvable."});
  return projection(l);
}
/** Le moteur Travail personnel contrôle à nouveau le paiement et les crédits.
 * Ne jamais lancer ici le chantier PDG, un outil, le dépôt ou une publication. */
export async function preparerDossier(ownerId:number,role:string,id:number){
  if(role==="super_admin")throw new TRPCError({code:"FORBIDDEN",message:"Utilisez le chantier Direction."});
  const p=await ouvrir(ownerId,id);
  await verifierAcces(ownerId);
  const r=await demander({question:questionProjetPersonnel(p.type,p.nom,p.description,p.plan),cote:"direction",userId:ownerId,role,mode:"travail",titreFixe:`Projet : ${p.nom}`});
  return {ok:r.ok,reponse:r.reponse,motif:r.motifPublic,sessionId:r.sessionId,responseId:r.ok?r.responseId:undefined};
}
