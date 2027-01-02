import {partPublicSupplierMasks,publicSourcedPart,vehiclePublicSupplierMasks,redactSupplierText} from "../modules/supplier-public-boundary.js";
import { publicGarageVisibleSql } from "../public-garage-visibility.js";
import { boostActiveSql } from "../modules/boost-active.js";
/**
 * Search OS — moteur de recherche unifié (Phase 52).
 *
 * Un seul point d'entrée pour rechercher sur toute la plateforme :
 * annonces (véhicules), garages/professionnels, villes et services. Ne
 * duplique aucune donnée : interroge les tables existantes (`annonces`,
 * `garages`). Recherche « intelligente » : normalisation (accents/casse),
 * tolérance aux fautes (tokens + ILIKE), synonymes et suggestions.
 *
 * Interconnexion : Supervision & Opérations (feed MOS).
 */
import { and, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db.js";
import { annonces, garages, garagesPublics, partsCatalog } from "../schema.js";
import { reputationForTargets } from "../reputation-engine/ranking.js";
import { publicProcedure, adminProcedure, router } from "../trpc.js";
import type { ControlCenterFeed, EngineDashboard, MaturityLevel } from "../identity-os/contract.js";

// ── Synonymes (expansion de requête) ─────────────────────────────────────
const SYNONYMS: Record<string, string[]> = {
  voiture: ["auto", "vehicule", "véhicule"],
  auto: ["voiture", "vehicule"],
  moto: ["scooter", "deux-roues"],
  utilitaire: ["camionnette", "fourgon"],
  camion: ["poids lourd", "utilitaire"],
  garage: ["mecanicien", "mécanicien", "atelier", "reparateur"],
  location: ["louer", "louer voiture", "rental"],
  vente: ["acheter", "achat", "occasion"],
  electrique: ["électrique", "ev", "zero emission"],
  pieces: ["pièces", "piece", "accessoire"],
};

/** Normalise : minuscules + suppression des accents. */
export function normalize(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

/**
 * Groupes de termes : chaque terme saisi devient un groupe (lui + ses synonymes).
 * Un résultat doit satisfaire chaque groupe, avec n'importe quel membre du groupe.
 */
export function termGroups(q: string): string[][] {
  return normalize(q)
    .split(/\s+/)
    .filter((t) => t.length >= 2)
    .map((t) => Array.from(new Set([t, ...(SYNONYMS[t] ?? []).map(normalize)])));
}

/** Découpe la requête en tokens significatifs + étend avec les synonymes. */
export function expandTokens(q: string): string[] {
  const base = normalize(q).split(/\s+/).filter((t) => t.length >= 2);
  const extra: string[] = [];
  for (const t of base) {
    const syn = SYNONYMS[t];
    if (syn) extra.push(...syn.map(normalize));
  }
  return Array.from(new Set([...base, ...extra]));
}

export type SearchType = "annonce" | "garage" | "ville" | "service" | "piece";

export interface SearchHit {
  type: SearchType;
  id: number;
  title: string;
  subtitle?: string;
  url: string;
  score: number;
}

// Services statiques indexés (portes d'entrée métier).
const SERVICES: { title: string; url: string; keywords: string[] }[] = [
  { title: "Garage automobile", url: "/garages", keywords: ["garage", "mecanique", "reparation", "entretien"] },
  { title: "Contrôle technique", url: "/service/controle-technique", keywords: ["controle technique", "ct", "contre visite"] },
  { title: "Carrosserie", url: "/service/carrosserie", keywords: ["carrosserie", "peinture", "debosselage", "pare-brise"] },
  { title: "Carte grise", url: "/demarches", keywords: ["carte grise", "immatriculation", "administratif", "ww"] },
  { title: "Pièces détachées", url: "/pieces", keywords: ["pieces", "piece detachee", "accessoire"] },
  { title: "Location de véhicule", url: "/louer", keywords: ["location", "louer", "vtc", "taxi"] },
  { title: "Achat de véhicule", url: "/acheter", keywords: ["acheter", "achat", "occasion", "vente"] },
  { title: "Dépannage / remorquage", url: "/depannage", keywords: ["depannage", "remorquage", "panne"] },
];

// ── Recherche ─────────────────────────────────────────────────────────────
async function searchAnnonces(tokens: string[], limit: number): Promise<SearchHit[]> {
  if (tokens.length === 0) return [];
  const conds = tokens.flatMap((t) => [
    ilike(annonces.titre, `%${t}%`),
    ilike(annonces.marque, `%${t}%`),
    ilike(annonces.modele, `%${t}%`),
    ilike(annonces.ville, `%${t}%`),
  ]);
  const rows = await db
    .select({ id: annonces.id, ownership:annonces.ownership,titre: annonces.titre, marque: annonces.marque, modele: annonces.modele, ville: annonces.ville, prix: annonces.prix, boosted: boostActiveSql })
    .from(annonces)
    .where(and(eq(annonces.status, "publiee"), or(...conds)))
    .orderBy(desc(boostActiveSql), desc(annonces.publishedAt))
    .limit(limit);
  const masks=await vehiclePublicSupplierMasks(rows.filter(r=>r.ownership==="partenaire").map(r=>r.id));
  return rows.map((r) => ({
    type: "annonce" as const,
    id: r.id,
    title: r.ownership==="partenaire"?(masks.get(r.id)?.length?redactSupplierText(r.titre,masks.get(r.id)!):`${r.marque} ${r.modele}`):r.titre,
    subtitle: [`${r.marque} ${r.modele}`.trim(), (r.ownership==="partenaire"?redactSupplierText(r.ville,masks.get(r.id)??[]):r.ville) ?? undefined].filter(Boolean).join(" · "),
    url: `/vehicule/${r.id}`,
    score: r.boosted ? 2 : 1,
  }));
}

async function searchGarages(tokens: string[], limit: number): Promise<SearchHit[]> {
  if (tokens.length === 0) return [];
  const conds = tokens.flatMap((t) => [
    ilike(garages.name, `%${t}%`),
    ilike(garages.city, `%${t}%`),
    ilike(garages.description, `%${t}%`),
  ]);
  const rows = await db
    .select({ id: garages.id, name: garages.name, slug: garages.slug, city: garages.city, rating: garages.rating })
    .from(garages)
    .where(and(eq(garages.status, "active"), or(...conds)))
    .orderBy(desc(garages.rating))
    .limit(limit);
  if (rows.length === 0) return [];

  // Point 53 : les avis portent sur la fiche publique (`garages_publics`), dont
  // l'identifiant diffère de celui de `garages`. Le rapprochement se fait par
  // slug — sans lui, on classerait sur les avis d'un autre garage.
  const fiches = await db
    .select({ id: garagesPublics.id, slug: garagesPublics.slug })
    .from(garagesPublics)
    .where(and(publicGarageVisibleSql, inArray(garagesPublics.slug, rows.map((r) => r.slug))));
  const ficheParSlug = new Map(fiches.map((f) => [f.slug, f.id]));
  const reputations = await reputationForTargets("garage", fiches.map((f) => f.id));

  return rows.filter(r=>ficheParSlug.has(r.slug)).map((r) => {
    const rep = reputations.get(ficheParSlug.get(r.slug) ?? -1);
    const note = rep && rep.total > 0 ? rep : null;
    return {
      type: "garage" as const,
      id: Number(r.id),
      title: r.name,
      subtitle: [
        r.city ?? undefined,
        // Une note n'est affichée qu'avec son volume : « ★ 5 » sur un seul avis
        // ne doit pas ressembler à une réputation établie.
        note ? `★ ${note.average} · ${note.total} avis` : undefined,
      ]
        .filter(Boolean)
        .join(" · "),
      url: `/garages/${r.slug}`,
      // Note lissée par le volume : la qualité pèse sans écraser la pertinence.
      score: note?.weighted != null ? 1 + note.weighted / 5 : 1,
    };
  });
}

// LOT 3 du Plan Maître Fournisseurs — la marketplace pièces (`parts_catalog`,
// alimentée par server/routers/pieces.ts et par le Parts Engine) n'était
// jusqu'ici indexée nulle part : "Pièces détachées" n'existait qu'en lien
// statique (SERVICES ci-dessus). Réutilise Search OS au lieu de recréer un
// moteur de recherche pièces séparé.
async function searchPieces(tokens: string[], limit: number): Promise<SearchHit[]> {
  if (tokens.length === 0) return [];
  const conds = tokens.flatMap((t) => [
    ilike(partsCatalog.nom, `%${t}%`),
    ilike(partsCatalog.categorie, `%${t}%`),
    ilike(partsCatalog.marquePiece, `%${t}%`),
    ilike(partsCatalog.referenceOem, `%${t}%`),
    ilike(partsCatalog.referenceInterne, `%${t}%`),
    ilike(partsCatalog.codeBarre, `%${t}%`),
  ]);
  const rows = await db
    .select({
      id: partsCatalog.id,shopId:partsCatalog.shopId,fournisseurId:partsCatalog.fournisseurId,
      nom: partsCatalog.nom,
      marquePiece: partsCatalog.marquePiece,
      categorie: partsCatalog.categorie,
      prixTtc: partsCatalog.prixTtc,
      prixHt: partsCatalog.prixHt,
    })
    .from(partsCatalog)
    .where(and(eq(partsCatalog.active, true), or(...conds)))
    .orderBy(desc(partsCatalog.updatedAt))
    .limit(limit);
  const masks=await partPublicSupplierMasks(rows);
  return rows.map((r) => ({
    type: "piece" as const,
    id: r.id,
    title: publicSourcedPart(r,masks.get(r.id)).nom,
    subtitle: [r.marquePiece ?? undefined, r.categorie ?? undefined].filter(Boolean).join(" · "),
    url: `/pieces/${r.id}`,
    score: 1,
  }));
}

function searchServices(tokens: string[]): SearchHit[] {
  if (tokens.length === 0) return [];
  const hits: SearchHit[] = [];
  SERVICES.forEach((svc, i) => {
    const hay = normalize(svc.title + " " + svc.keywords.join(" "));
    const match = tokens.some((t) => hay.includes(t));
    if (match) hits.push({ type: "service", id: i, title: svc.title, url: svc.url, score: 1.5 });
  });
  return hits;
}

async function searchVilles(tokens: string[], limit: number): Promise<SearchHit[]> {
  if (tokens.length === 0) return [];
  const conds = tokens.map((t) => ilike(annonces.ville, `%${t}%`));
  const rows = await db
    .select({ ville: annonces.ville, n: sql<number>`count(*)::int` })
    .from(annonces)
    .where(and(eq(annonces.status, "publiee"), or(...conds)))
    .groupBy(annonces.ville)
    .orderBy(sql`count(*) desc`)
    .limit(limit);
  return rows
    .filter((r) => r.ville)
    .map((r, i) => ({
      type: "ville" as const,
      id: i,
      title: r.ville as string,
      subtitle: `${r.n} annonce(s)`,
      url: `/ville/${normalize(r.ville as string).replace(/\s+/g, "-")}`,
      score: 1,
    }));
}

export interface SearchResult {
  query: string;
  tokens: string[];
  total: number;
  results: SearchHit[];
  byType: Record<SearchType, number>;
}

export async function search(q: string, opts?: { types?: SearchType[]; limit?: number }): Promise<SearchResult> {
  const tokens = expandTokens(q);
  const limit = opts?.limit ?? 10;
  const want = (t: SearchType) => !opts?.types || opts.types.includes(t);

  const [annoncesHits, garagesHits, villesHits, piecesHits] = await Promise.all([
    want("annonce") ? searchAnnonces(tokens, limit) : Promise.resolve([]),
    want("garage") ? searchGarages(tokens, limit) : Promise.resolve([]),
    want("ville") ? searchVilles(tokens, 5) : Promise.resolve([]),
    want("piece") ? searchPieces(tokens, limit) : Promise.resolve([]),
  ]);
  const servicesHits = want("service") ? searchServices(tokens) : [];

  const results = [...servicesHits, ...annoncesHits, ...garagesHits, ...villesHits, ...piecesHits].sort((a, b) => b.score - a.score);
  const byType: Record<SearchType, number> = { annonce: annoncesHits.length, garage: garagesHits.length, ville: villesHits.length, service: servicesHits.length, piece: piecesHits.length };
  return { query: q, tokens, total: results.length, results, byType };
}

/** Suggestions (autocomplétion) : marques + villes les plus fréquentes. */
export async function suggest(prefix: string, limit = 8): Promise<string[]> {
  const p = normalize(prefix);
  if (p.length < 1) return [];
  const [marques, villes] = await Promise.all([
    db.select({ v: annonces.marque, n: sql<number>`count(*)::int` }).from(annonces)
      .where(and(eq(annonces.status, "publiee"), ilike(annonces.marque, `${p}%`)))
      .groupBy(annonces.marque).orderBy(sql`count(*) desc`).limit(limit),
    db.select({ v: annonces.ville, n: sql<number>`count(*)::int` }).from(annonces)
      .where(and(eq(annonces.status, "publiee"), ilike(annonces.ville, `${p}%`)))
      .groupBy(annonces.ville).orderBy(sql`count(*) desc`).limit(limit),
  ]);
  const out = [...marques.map((r) => r.v), ...villes.map((r) => r.v)].filter(Boolean) as string[];
  return Array.from(new Set(out)).slice(0, limit);
}

// ── Métadonnées / Health / Feed / Dashboard ──────────────────────────────
const V = "0.1.0";
const M: MaturityLevel = "sprint_2_complete";
export const SEARCH_OS_META = {
  name: "search-os" as const,
  label: "Search Operating System" as const,
  version: V,
  maturityLevel: M,
  contract: "server/search-os/index.ts",
};

export async function healthStatus() {
  const s = Date.now();
  let status: "ok" | "degraded" | "down" = "ok";
  let indexable = 0;
  try {
    const [a] = await db.select({ n: sql<number>`count(*)::int` }).from(annonces).where(eq(annonces.status, "publiee"));
    indexable = Number(a?.n ?? 0);
  } catch { status = "degraded"; }
  return { engine: "search-os" as const, version: V, status, checkedAt: new Date().toISOString(), metrics: { indexableAnnonces: indexable, responseMs: Date.now() - s } };
}

export async function controlCenterFeed(): Promise<ControlCenterFeed> {
  const s = Date.now();
  const h = await healthStatus();
  return {
    engine: SEARCH_OS_META.name, label: SEARCH_OS_META.label,
    version: V, maturityLevel: M, health: h.status,
    load: { events5m: 0, events24h: 0 },
    performance: { lastResponseMs: Date.now() - s },
    errors: { last24h: 0 },
    lastSyncAt: new Date().toISOString(), status: "active",
  };
}

export async function dashboard(): Promise<EngineDashboard> {
  const feed = await controlCenterFeed();
  const h = await healthStatus();
  return { ...feed, businessMetrics: { indexable_annonces: h.metrics.indexableAnnonces, services: SERVICES.length }, recentEvents: [], recentErrors: [] };
}

// ── Router tRPC ─────────────────────────────────────────────────────────
export const searchOsRouter = router({
  meta: publicProcedure.query(() => SEARCH_OS_META),
  healthStatus: publicProcedure.query(() => healthStatus()),
  controlCenterFeed: publicProcedure.query(() => controlCenterFeed()),
  dashboard: adminProcedure.query(() => dashboard()),

  query: publicProcedure
    .input(z.object({
      q: z.string().min(1).max(120),
      types: z.array(z.enum(["annonce", "garage", "ville", "service", "piece"])).optional(),
      limit: z.number().int().min(1).max(50).default(10),
    }))
    .query(({ input }) => search(input.q, { types: input.types, limit: input.limit })),

  suggest: publicProcedure
    .input(z.object({ prefix: z.string().min(1).max(60), limit: z.number().int().min(1).max(20).default(8) }))
    .query(({ input }) => suggest(input.prefix, input.limit)),
});
