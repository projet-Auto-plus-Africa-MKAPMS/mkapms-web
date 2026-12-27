/**
 * Feature 1 — Analyse des recherches
 * Enregistre et analyse les recherches, mots-clés, filtres, résultats.
 */
import { db } from "../../db.js";
import { smartSearchLogs, smartSearchMetrics } from "../schema.js";
import { desc, eq, sql, and, gte } from "drizzle-orm";
import { learnFromSearch } from "./knowledge-base.js";
import { serverObservedSearchScope, canonicalSearchSignal, canMeasureSearch, projectSearchTaxonomy, metricFilters, type SearchMetricOrigin } from "./search-taxonomy.js";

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
  additionalCriteria?: boolean; // fourni uniquement par le serveur annonces
  qualifiedListing?: boolean; // jamais exposé par le routeur déclaratif
  clickedAnnonceId?: number;
}

export async function logSearch(input: SearchLogInput, req?: Parameters<typeof canMeasureSearch>[0], origin: SearchMetricOrigin = "client_declared") {
  if ((origin === "annonces_list" && input.qualifiedListing !== true) || !canMeasureSearch(req) || !Number.isSafeInteger(input.resultCount) || input.resultCount < 0 || input.resultCount > 2147483647) return null;

  const projected = projectSearchTaxonomy(input, origin);
  const [row] = await db.insert(smartSearchMetrics).values({ ...projected,
    resultCount: input.resultCount, hasResults: input.resultCount > 0, qualifiedSearch: origin === "annonces_list" && input.qualifiedListing === true,
  }).returning();
  if (origin === "annonces_list") await learnFromSearch({ categories: projected.categories }).catch(() => {});
  return { ...row, filters: metricFilters(row) };
}

export async function getSearchesWithoutResults(limit = 50) {
  const rows = await db.select().from(smartSearchMetrics)
    .where(and(serverObservedSearchScope(), eq(smartSearchMetrics.hasResults, false)))
    .orderBy(desc(smartSearchMetrics.createdAt)).limit(limit);
  return rows.map(row => ({ id: row.id, query: row.query, filters: metricFilters(row), pays: row.pays, createdAt: row.createdAt }));
}

export async function getTopSearches(days = 30, limit = 20) {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  return db
    .select({
      query: smartSearchMetrics.query,
      count: sql<number>`count(*)::int`.as("count"),
      avgResults: sql<number>`avg(${smartSearchMetrics.resultCount})::int`.as("avg_results"),
    })
    .from(smartSearchMetrics)
    .where(and(gte(smartSearchMetrics.createdAt, since), canonicalSearchSignal()))
    .groupBy(smartSearchMetrics.query)
    .orderBy(sql`count(*) DESC`)
    .limit(limit);
}

export async function getSearchStats(days = 30) {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const [stats] = await db
    .select({
      total: sql<number>`count(*)::int`,
      withResults: sql<number>`count(*) filter (where ${smartSearchMetrics.hasResults} = true)::int`,
      withoutResults: sql<number>`count(*) filter (where ${smartSearchMetrics.hasResults} = false)::int`,
      uniqueUsers: sql<number | null>`NULL::int`, // non mesurés dans les nouvelles statistiques
    })
    .from(smartSearchMetrics)
    .where(and(serverObservedSearchScope(), gte(smartSearchMetrics.createdAt, since)));
  const [declared] = await db.select({ declaredTotal: sql<number>`count(*)::int` }).from(smartSearchMetrics)
    .where(and(eq(smartSearchMetrics.origin, "client_declared"), gte(smartSearchMetrics.createdAt, since)));
  const [historical] = await db.select({ historicalTotal: sql<number>`count(*)::int`, historicalUniqueUsers: sql<number>`count(distinct ${smartSearchLogs.userId})::int` }).from(smartSearchLogs)
    .where(gte(smartSearchLogs.createdAt, since));
  const [unqualified] = await db.select({ n: sql<number>`count(*)::int` }).from(smartSearchMetrics)
    .where(and(eq(smartSearchMetrics.origin,"annonces_list"),eq(smartSearchMetrics.qualifiedSearch,false),gte(smartSearchMetrics.createdAt,since)));
  return { ...stats, ...declared, ...historical, historicalTotal: historical.historicalTotal + unqualified.n };
}
