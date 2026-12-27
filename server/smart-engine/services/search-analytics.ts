/**
 * Feature 1 — Analyse des recherches
 * Enregistre et analyse les recherches, mots-clés, filtres, résultats.
 */
import { db } from "../../db.js";
import { smartSearchLogs } from "../schema.js";
import { desc, eq, sql, and, gte } from "drizzle-orm";
import { learnFromSearch } from "./knowledge-base.js";
import { anonymousSearchScope, serverObservedSearchScope, canonicalSearchSignal, canMeasureSearch, projectSearchTaxonomy, type SearchMetricOrigin } from "./search-taxonomy.js";

export interface SearchLogInput {
  userId?: number;
  sessionId?: string;
  query?: string;
  filters?: Record<string, unknown>;
  ville?: string;
  pays?: string;
  rayon?: number;
  budgetMin?: number;
  budgetMax?: number;
  resultCount: number;
  clickedAnnonceId?: number;
}

export async function logSearch(input: SearchLogInput, req?: Parameters<typeof canMeasureSearch>[0], origin: SearchMetricOrigin = "client_declared") {
  if (!canMeasureSearch(req) || !Number.isSafeInteger(input.resultCount) || input.resultCount < 0) return null;

  const projected = projectSearchTaxonomy(input, origin);
  const [row] = await db
    .insert(smartSearchLogs)
    .values({
      // Mesure sans compte, session, ville, coordonnées, budget ni clic sur une annonce.
      query: projected.query,
      filters: projected.filters,
      pays: projected.pays,
      resultCount: input.resultCount,
      hasResults: input.resultCount > 0,
    })
    .returning();

  // La recherche d'annonces reste fire-and-forget en amont. L'apprentissage
  // ne reçoit que les catégories canoniques, jamais l'entrée utilisateur.
  if (origin === "annonces_list") await learnFromSearch({ categories: projected.filters.categories }).catch(() => {});
  return row;
}

export async function getSearchesWithoutResults(limit = 50) {
  const rows = await db.select({ id: smartSearchLogs.id, query: smartSearchLogs.query,
    filters: smartSearchLogs.filters, pays: smartSearchLogs.pays, createdAt: smartSearchLogs.createdAt })
    .from(smartSearchLogs)
    .where(and(serverObservedSearchScope(), eq(smartSearchLogs.hasResults, false)))
    .orderBy(desc(smartSearchLogs.createdAt))
    .limit(limit);
  return rows.map(row => {
    const safe = projectSearchTaxonomy({ query: row.query ?? undefined, filters: row.filters, pays: row.pays ?? undefined }, "annonces_list");
    return { id: row.id, query: safe.query, filters: safe.filters, pays: safe.pays, createdAt: row.createdAt };
  });
}

export async function getTopSearches(days = 30, limit = 20) {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  return db
    .select({
      query: smartSearchLogs.query,
      count: sql<number>`count(*)::int`.as("count"),
      avgResults: sql<number>`avg(${smartSearchLogs.resultCount})::int`.as("avg_results"),
    })
    .from(smartSearchLogs)
    .where(and(gte(smartSearchLogs.createdAt, since), canonicalSearchSignal()))
    .groupBy(smartSearchLogs.query)
    .orderBy(sql`count(*) DESC`)
    .limit(limit);
}

export async function getSearchStats(days = 30) {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const [stats] = await db
    .select({
      total: sql<number>`count(*)::int`,
      withResults: sql<number>`count(*) filter (where ${smartSearchLogs.hasResults} = true)::int`,
      withoutResults: sql<number>`count(*) filter (where ${smartSearchLogs.hasResults} = false)::int`,
      uniqueUsers: sql<number | null>`NULL::int`, // non mesurés dans les nouvelles statistiques
    })
    .from(smartSearchLogs)
    .where(and(serverObservedSearchScope(), gte(smartSearchLogs.createdAt, since)));
  const [declared] = await db.select({ declaredTotal: sql<number>`count(*)::int` }).from(smartSearchLogs).where(and(anonymousSearchScope(), sql<boolean>`(${serverObservedSearchScope()}) IS NOT TRUE`, gte(smartSearchLogs.createdAt, since)));
  const [historical] = await db.select({ historicalTotal: sql<number>`count(*)::int`, historicalUniqueUsers: sql<number>`count(distinct ${smartSearchLogs.userId})::int` }).from(smartSearchLogs)
    .where(and(gte(smartSearchLogs.createdAt, since), sql<boolean>`(${anonymousSearchScope()}) IS NOT TRUE`));
  return { ...stats, ...declared, ...historical };
}
