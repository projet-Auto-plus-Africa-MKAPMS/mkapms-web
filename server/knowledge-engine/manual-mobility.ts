import { and, eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { db } from "../db.js";
import { countryCountries } from "../country-os/index.js";
import { akeNodes, akeProvenance, akeSources } from "./schema.js";
import { signatureOf } from "./service.js";

// A manual reference is metadata only. Never fetch the URL, activate a collector,
// certify an individual vehicle, publish content or close an action task here.
const httpsRef = z.string().trim().min(12).max(2000).refine(value => {
  try { const u = new URL(value); return u.protocol === "https:" && !u.username && !u.password && u.hostname.includes(".") && !/^[\d.]+$/.test(u.hostname) && !/\.(?:local|localhost|internal|test)$/.test(u.hostname); } catch { return false; }
}, "Référence HTTPS publique, sans identifiant ni mot de passe.");
export const manualMobilityInput = z.object({
  countryCode: z.string().regex(/^[A-Z]{2}$/),
  sourceCode: z.string().regex(/^mobilite_ref_[a-z]{2}_[a-z0-9_]{2,45}$/).max(64),
  sourceLabel: z.string().trim().min(5).max(160),
  sourceRef: httpsRef,
  licenseRef: httpsRef,
  rightsNote: z.string().trim().min(20).max(500),
  label: z.string().trim().min(5).max(230),
  summary: z.string().trim().min(25).max(1000),
  reviewed: z.literal(true),
}).strict().superRefine((input, ctx) => {
  if (input.licenseRef.length+input.rightsNote.length+1>2000) ctx.addIssue({code:"custom",path:["rightsNote"],message:"Référence des droits et justificatif : 2000 caractères maximum."});
  if (!input.sourceCode.startsWith(`mobilite_ref_${input.countryCode.toLowerCase()}_`)) ctx.addIssue({code:"custom",path:["sourceCode"],message:"La source doit porter le même pays."});
});
export type ManualMobilityInput = z.infer<typeof manualMobilityInput>;
const labelOf = (v: ManualMobilityInput) => `${v.countryCode} — ${v.label}`;
const rightsOf = (v: ManualMobilityInput) => `${v.licenseRef}\n${v.rightsNote}`;
const nodeKind = "ressource_officielle";
const sourceKind = "documentation";
const fail = (message: string): never => { throw new TRPCError({ code:"CONFLICT", message }); };
function sameSource(source: typeof akeSources.$inferSelect, v: ManualMobilityInput) {
  return source.code === v.sourceCode && source.label === v.sourceLabel && source.countryCode === v.countryCode && source.kind === sourceKind && source.authorization === "publique" && source.authorizationRef === rightsOf(v) && source.status === "non_configure" && !source.everSynced && source.apiEndpoint === null;
}
function sameNode(node: typeof akeNodes.$inferSelect, p: (typeof akeProvenance.$inferSelect)[], v: ManualMobilityInput) {
  return node.countryCode === v.countryCode && node.domain === "mobilite" && node.kind === nodeKind && node.label === labelOf(v) && node.summary === v.summary && node.status === "propose" && node.observations === 1 && node.dataClass === "publique" && node.attributes.referenceNavigation===true && node.attributes.donneesImportees===false && p.length === 1 && p[0].sourceCode === v.sourceCode && p[0].sourceRef === v.sourceRef && p[0].license === "publique" && p[0].licenseRef === v.licenseRef && p[0].countryCode === v.countryCode;
}
const signature = (v: ManualMobilityInput) => signatureOf("mobilite",nodeKind,labelOf(v));
export async function activeMobilityCountries() {
  return db.select({code:countryCountries.code,name:countryCountries.nameFr}).from(countryCountries).where(eq(countryCountries.active,true)).orderBy(countryCountries.nameFr);
}
export async function previewManualMobility(v: ManualMobilityInput, database = db) {
  const [country] = await database.select({code:countryCountries.code,name:countryCountries.nameFr}).from(countryCountries).where(and(eq(countryCountries.code,v.countryCode),eq(countryCountries.active,true)));
  if (!country) return fail("Pays non activé : aucune connaissance ne peut être enregistrée.");
  const [source] = await database.select().from(akeSources).where(eq(akeSources.code,v.sourceCode));
  if (source && !sameSource(source,v)) return fail("Code source déjà utilisé avec des droits ou un périmètre différents. Aucun écrasement.");
  const [node] = await database.select().from(akeNodes).where(eq(akeNodes.signature,signature(v)));
  if (node) {
    const proofs = await database.select().from(akeProvenance).where(eq(akeProvenance.nodeId,node.id));
    if (!source || !sameNode(node,proofs,v)) return fail("Libellé déjà utilisé pour une autre connaissance. Aucun écrasement.");
  }
  return {country, sourceCode:v.sourceCode, sourceLabel:v.sourceLabel, sourceRef:v.sourceRef, licenseRef:v.licenseRef, rightsNote:v.rightsNote, label:labelOf(v), summary:v.summary, sourceExists:!!source, nodeExists:!!node, status:"propose" as const, publiable:false as const, collecteurActif:false as const};
}
export async function registerManualMobility(v: ManualMobilityInput, actorId: number, database = db) {
  // Repeat authoritative validation under locks; concurrent replays return the
  // same node, and collisions roll back both source and proposal. This path does
  // not reuse the generic source upsert, which may change existing rights.
  return database.transaction(async tx => {
    const [country] = await tx.select({code:countryCountries.code}).from(countryCountries).where(and(eq(countryCountries.code,v.countryCode),eq(countryCountries.active,true))).for("share");
    if (!country) return fail("Pays non activé.");
    await tx.insert(akeSources).values({code:v.sourceCode,label:v.sourceLabel,kind:sourceKind,countryCode:v.countryCode,authorization:"publique",authorizationRef:rightsOf(v),status:"non_configure",everSynced:false,declaredBy:actorId}).onConflictDoNothing({target:akeSources.code});
    const [source] = await tx.select().from(akeSources).where(eq(akeSources.code,v.sourceCode)).for("update");
    if (!source || !sameSource(source,v)) return fail("La source a changé ou existe déjà avec d'autres droits. Aucun écrasement.");
    const now = new Date();
    const [inserted] = await tx.insert(akeNodes).values({domain:"mobilite",kind:nodeKind,label:labelOf(v),signature:signature(v),summary:v.summary,countryCode:v.countryCode,dataClass:"publique",attributes:{referenceNavigation:true,donneesImportees:false,revue:"attestation_direction"},status:"propose",observations:1,learnedByEngine:"direction",lastVerifiedAt:now}).onConflictDoNothing({target:akeNodes.signature}).returning();
    if (inserted) {
      await tx.insert(akeProvenance).values({nodeId:inserted.id,sourceCode:v.sourceCode,sourceRef:v.sourceRef,license:"publique",licenseRef:v.licenseRef,countryCode:v.countryCode,lastCheckedAt:now,learnedByEngine:`direction:${actorId}`});
      return {id:inserted.id,created:true,countryCode:v.countryCode,status:"propose" as const,publiable:false as const,sourceCode:v.sourceCode};
    }
    const [node] = await tx.select().from(akeNodes).where(eq(akeNodes.signature,signature(v))).for("update");
    if (!node) return fail("Connaissance indisponible.");
    const proofs = await tx.select().from(akeProvenance).where(eq(akeProvenance.nodeId,node.id));
    if (!sameNode(node,proofs,v)) return fail("Ce libellé existe déjà. Aucun écrasement.");
    return {id:node.id,created:false,countryCode:v.countryCode,status:"propose" as const,publiable:false as const,sourceCode:v.sourceCode};
  });
}
