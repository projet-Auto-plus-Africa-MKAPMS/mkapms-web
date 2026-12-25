/**
 * Marketplace Comptabilité (point 26 B) — « je cherche un comptable ».
 *
 * Recherche par pays → ville → spécialité → langue → disponibilité → note.
 * Aucune note, aucun tarif et aucune disponibilité ne sont inventés : un champ
 * absent reste absent côté résultat, il n'est jamais remplacé par une valeur
 * flatteuse.
 */
import { and, desc, eq, sql, inArray, or, gt, isNull, type SQL } from "drizzle-orm";
import { db } from "../db.js";
import { accountantProfiles, accountantRequests } from "./schema.js";
import { requireOpenCountry, getCountry } from "../country-os/index.js";
import { subscriptions, kycProfiles, cabinetMembres, cabinetsComptables } from "../schema.js";
import { TRPCError } from "@trpc/server";
import { COMPTABILITE_PLANS, COMPTABLE_INDEPENDANT_PLANS } from "@shared/plans.js";
const CABINET_PLANS=COMPTABILITE_PLANS.map(p=>p.code);
const INDEPENDANT_PLANS=COMPTABLE_INDEPENDANT_PLANS.map(p=>p.code);
const PLAN_CODES=[...CABINET_PLANS,...INDEPENDANT_PLANS];
const codesFor=(kind?:"cabinet"|"independant"|null)=>kind==="cabinet"?CABINET_PLANS:kind==="independant"?INDEPENDANT_PLANS:PLAN_CODES;
const activePlan = (userId: typeof accountantProfiles.userId) => sql`exists (select 1 from ${subscriptions} where ${subscriptions.userId} = ${userId} and ${subscriptions.status} = 'active' and ((${accountantProfiles.profileKind}='cabinet' and ${inArray(subscriptions.planCode,CABINET_PLANS)}) or (${accountantProfiles.profileKind}='independant' and ${inArray(subscriptions.planCode,INDEPENDANT_PLANS)}) or (${accountantProfiles.profileKind} is null and ${inArray(subscriptions.planCode,PLAN_CODES)})) and (${subscriptions.currentPeriodEnd} is null or ${subscriptions.currentPeriodEnd}>now()))`;
export async function planActif(userId:number,kind?:"cabinet"|"independant"|null) {
  const [row]=await db.select({ planCode:subscriptions.planCode }).from(subscriptions).where(and(eq(subscriptions.userId,userId),eq(subscriptions.status,"active"),inArray(subscriptions.planCode,codesFor(kind)),or(isNull(subscriptions.currentPeriodEnd),gt(subscriptions.currentPeriodEnd,new Date())))).orderBy(desc(subscriptions.createdAt)).limit(1);
  return row?.planCode ?? null;
}
async function kycValide(userId:number){
  const [row]=await db.select({status:kycProfiles.status}).from(kycProfiles).where(eq(kycProfiles.userId,userId)).orderBy(desc(kycProfiles.createdAt),desc(kycProfiles.id)).limit(1);
  return row?.status==="valide";
}

export interface AccountantSearch {
  countryCode: string;
  city?: string | null;
  specialty?: string | null;
  language?: string | null;
  availableOnly?: boolean;
  limit?: number;
}

export async function searchAccountants(input: AccountantSearch) {
  if (!(await getCountry(input.countryCode))?.active) return [];
  const conditions: SQL[] = [
    activePlan(accountantProfiles.userId),
    eq(accountantProfiles.published, true),
    eq(accountantProfiles.verified, true),
    eq(accountantProfiles.countryCode, input.countryCode.toUpperCase()),
  ];
  if (input.city) {
    conditions.push(sql`lower(${accountantProfiles.city}) = lower(${input.city})`);
  }
  if (input.specialty) {
    conditions.push(sql`${accountantProfiles.specialties} ? ${input.specialty}`);
  }
  if (input.language) {
    conditions.push(sql`${accountantProfiles.languages} ? ${input.language}`);
  }
  if (input.availableOnly) {
    conditions.push(eq(accountantProfiles.availability, "disponible"));
  }

  const rows = await db
    .select()
    .from(accountantProfiles)
    .where(and(...conditions))
    // Les mieux notés d'abord, mais une fiche sans note n'est pas cachée :
    // elle passe simplement après, sans note affichée.
    .orderBy(desc(accountantProfiles.ratingAvg), desc(accountantProfiles.ratingCount))
    .limit(input.limit ?? 40);

  return rows.map((r) => ({
    id:r.id, displayName:r.displayName, countryCode:r.countryCode, city:r.city,
    profileKind:r.profileKind, postalCode:r.postalCode, specialties:r.specialties, languages:r.languages,
    availability:r.availability, bio:r.bio, services:r.services,
    ratingCount:r.ratingCount,
    tarif: r.hourlyRate === null ? null : `${r.hourlyRate} ${r.currency}`,
    noteAffichable: r.ratingCount > 0 ? r.ratingAvg : null,
  }));
}

export async function upsertProfile(input: {
  userId: number;
  displayName: string;
  countryCode: string;
  city?: string | null;
  postalCode?: string | null;
  cabinetId?: number | null;
  specialties?: string[];
  languages?: string[];
  hourlyRate?: number | null;
  currency?: string;
  availability?: string;
  bio?: string | null;
  services?: {title:string;description:string}[];
  profileKind?:"cabinet"|"independant";
  professionalRegistration?:string | null;
  reviewRequested?:boolean;
}) {
  const pays = await requireOpenCountry(input.countryCode);
  return db.transaction(async tx=>{
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"accountant-profile:"+input.userId}))`);
  if(input.cabinetId!=null){
    const [member]=await tx.select({id:cabinetMembres.id}).from(cabinetMembres).innerJoin(cabinetsComptables,eq(cabinetsComptables.id,cabinetMembres.cabinetId)).where(and(eq(cabinetMembres.cabinetId,input.cabinetId),eq(cabinetMembres.userId,input.userId),eq(cabinetMembres.actif,true),eq(cabinetsComptables.active,true))).limit(1);
    if(!member)throw new TRPCError({code:"FORBIDDEN",message:"Ce cabinet n’est pas rattaché à votre compte."});
  }
  const existing = await tx
    .select({ id: accountantProfiles.id, cabinetId:accountantProfiles.cabinetId, services:accountantProfiles.services, professionalRegistration:accountantProfiles.professionalRegistration,profileKind:accountantProfiles.profileKind })
    .from(accountantProfiles)
    .where(eq(accountantProfiles.userId, input.userId))
    .orderBy(desc(accountantProfiles.updatedAt),desc(accountantProfiles.id)).limit(1);

  const values = {
    userId: input.userId,
    cabinetId: input.cabinetId ?? existing[0]?.cabinetId ?? null,
    displayName: input.displayName,
    countryCode: input.countryCode.toUpperCase(),
    city: input.city ?? null,
    postalCode: input.postalCode ?? null,
    specialties: input.specialties ?? [],
    languages: input.languages ?? ["fr"],
    hourlyRate: input.hourlyRate === null || input.hourlyRate === undefined ? null : String(input.hourlyRate),
    currency: input.currency ?? pays.defaultCurrency,
    availability: input.availability ?? "sur_rdv",
    bio: input.bio ?? null,
    services: input.services ?? existing[0]?.services ?? [],
    profileKind:input.profileKind ?? existing[0]?.profileKind ?? null,
    professionalRegistration: input.professionalRegistration ?? existing[0]?.professionalRegistration ?? null,
    reviewRequested: input.reviewRequested ?? false,
    verified:false, published:false,
    updatedAt: new Date(),
  };

  if (existing.length > 0) {
    // Une ancienne fiche concurrente ne doit pas rester visible après modification.
    await tx.update(accountantProfiles).set({verified:false,published:false,reviewRequested:false}).where(eq(accountantProfiles.userId,input.userId));
    const [row] = await tx
      .update(accountantProfiles)
      .set(values)
      .where(eq(accountantProfiles.id, existing[0].id))
      .returning();
    return row;
  }
  const [row] = await tx.insert(accountantProfiles).values(values).returning();
  return row;
  });
}

export async function myProfile(userId: number) {
  const [row] = await db
    .select()
    .from(accountantProfiles)
    .where(eq(accountantProfiles.userId, userId))
    .orderBy(desc(accountantProfiles.updatedAt),desc(accountantProfiles.id)).limit(1);
  return row ?? null;
}

/** Publication réservée à l'administration : la vérification reste humaine. */
export async function reviewProfile(input: { id:number; verified:boolean; published:boolean; expectedUpdatedAt:Date }) {
  const [profile]=await db.select().from(accountantProfiles).where(eq(accountantProfiles.id,input.id)).limit(1);
  if(!profile || !profile.updatedAt || profile.updatedAt.getTime()!==input.expectedUpdatedAt.getTime())throw new TRPCError({code:"CONFLICT",message:"La fiche a changé. Rechargez-la avant de décider."});
  if(input.published && (!input.verified || !profile.professionalRegistration?.trim() || !profile.profileKind || !profile.reviewRequested || !await planActif(profile.userId,profile.profileKind) || !await kycValide(profile.userId)))throw new TRPCError({code:"PRECONDITION_FAILED",message:"Publication : inscription professionnelle, demande de revue, KYC valide et abonnement actif requis."});
  if(input.published)await requireOpenCountry(profile.countryCode);
  const [row]=await db.update(accountantProfiles).set({verified:input.verified,published:input.published,reviewRequested:false,updatedAt:new Date()}).where(and(eq(accountantProfiles.id,input.id),eq(accountantProfiles.updatedAt,input.expectedUpdatedAt))).returning();
  if(!row)throw new TRPCError({code:"CONFLICT",message:"La fiche a changé. Rechargez-la avant de décider."});
  return row;
}
export async function pendingProfiles(){
  const rows=await db.select().from(accountantProfiles).where(eq(accountantProfiles.reviewRequested,true)).orderBy(desc(accountantProfiles.updatedAt)).limit(100);
  return Promise.all(rows.map(async r=>({...r,planCode:await planActif(r.userId,r.profileKind),kycValide:await kycValide(r.userId)})));
}

export async function createRequest(input: {
  userId: number;
  accountantId: number;
  countryCode: string;
  city?: string | null;
  specialty?: string | null;
  message?: string | null;
}) {
  await requireOpenCountry(input.countryCode);
  return db.transaction(async tx=>{
  {
    const [target]=await tx.select({id:accountantProfiles.id,userId:accountantProfiles.userId}).from(accountantProfiles).where(and(eq(accountantProfiles.id,input.accountantId),eq(accountantProfiles.countryCode,input.countryCode.toUpperCase()),eq(accountantProfiles.published,true),eq(accountantProfiles.verified,true),activePlan(accountantProfiles.userId))).for("share").limit(1);
    if(!target||target.userId===input.userId)throw new TRPCError({code:"NOT_FOUND",message:"Ce cabinet n’est pas disponible pour cette recherche."});
  }
  const [row] = await tx
    .insert(accountantRequests)
    .values({
      userId: input.userId,
      accountantId: input.accountantId,
      countryCode: input.countryCode.toUpperCase(),
      city: input.city ?? null,
      specialty: input.specialty ?? null,
      message: input.message ?? null,
    })
    .returning();
  return row;
  });
}

export async function myRequests(userId: number) {
  return db
    .select()
    .from(accountantRequests)
    .where(eq(accountantRequests.userId, userId))
    .orderBy(desc(accountantRequests.createdAt))
    .limit(100);
}

/** Les demandes reçues ne sont lisibles que par le propriétaire de la fiche; aucune écriture comptable. */
export async function receivedRequests(userId:number) {
  return db.select({id:accountantRequests.id,countryCode:accountantRequests.countryCode,city:accountantRequests.city,specialty:accountantRequests.specialty,message:accountantRequests.message,status:accountantRequests.status,createdAt:accountantRequests.createdAt}).from(accountantRequests).innerJoin(accountantProfiles,eq(accountantRequests.accountantId,accountantProfiles.id)).where(eq(accountantProfiles.userId,userId)).orderBy(desc(accountantRequests.createdAt)).limit(100);
}

export interface MarketplaceHealth {
  health: "ok" | "degraded" | "down";
  fichesPubliees: number;
  fichesEnAttente: number;
  paysCouverts: string[];
  demandesSansReponse: number;
  details: string[];
}

export async function marketplaceHealth(): Promise<MarketplaceHealth> {
  const [published] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(accountantProfiles)
    .where(and(eq(accountantProfiles.published, true), eq(accountantProfiles.verified, true)));

  const [pending] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(accountantProfiles)
    .where(eq(accountantProfiles.verified, false));

  const countries = await db
    .selectDistinct({ code: accountantProfiles.countryCode })
    .from(accountantProfiles)
    .where(eq(accountantProfiles.published, true));

  const [openRequests] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(accountantRequests)
    .where(eq(accountantRequests.status, "envoyee"));

  const publiees = Number(published?.n ?? 0);
  const details = [
    `${publiees} fiche(s) publiée(s) et vérifiée(s) sur ${countries.length} pays.`,
    `${Number(pending?.n ?? 0)} fiche(s) en attente de vérification humaine.`,
    `${Number(openRequests?.n ?? 0)} demande(s) client sans réponse.`,
  ];
  if (publiees === 0) {
    details.push("Annuaire vide : la recherche « je cherche un comptable » ne renverra aucun résultat.");
  }

  return {
    // Un annuaire vide est un manque de contenu, pas une panne du moteur :
    // il est signalé « partiel », jamais masqué par un vert de complaisance.
    health: publiees > 0 ? "ok" : "degraded",
    fichesPubliees: publiees,
    fichesEnAttente: Number(pending?.n ?? 0),
    paysCouverts: countries.map((c) => c.code),
    demandesSansReponse: Number(openRequests?.n ?? 0),
    details,
  };
}
