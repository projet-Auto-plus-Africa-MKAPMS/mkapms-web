/**
 * Projection minimale de recherche : aucune donnée issue d'un texte libre
 * ne quitte cette frontière vers l'analyse durable ou la mémoire commune.
 * Les identifiants sont ceux effectivement acceptés par le catalogue annonces.
 */
import { and, inArray, isNull, or, sql } from "drizzle-orm";
import { ACHAT_CATEGORIES, type AchatCategory } from "@shared/achat-catalogue.js";
import { WORLD_COUNTRIES } from "@shared/countries.js";
import { publicAudiencePath, searchAudienceChoice } from "@shared/analytics-consent.js";
import { smartKbEntries, smartSearchLogs } from "../schema.js";

export const SEARCH_METRIC_SCHEMA = "taxonomie_anonyme_v2";
export type SearchMetricOrigin = "annonces_list" | "client_declared";
const countries = WORLD_COUNTRIES.map(c => c.code);
const types = ["vente", "location"] as const;
const sellerTypes = ["officielle", "professionnelle", "particulier"] as const;
const families = ["auto", "moto", "engin"] as const;

export function canonicalSearchCategory(value: unknown): AchatCategory | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  return ACHAT_CATEGORIES.find(category => category === normalized) ?? null;
}
export function canonicalSearchMarket(value: unknown): string | null {
  if (typeof value !== "string" || !/^[A-Za-z]{2}$/.test(value.trim())) return null;
  return countries.find(country => country === value.trim().toUpperCase()) ?? null;
}
function canonicalChoice<T extends string>(value: unknown, values: readonly T[]): T | null {
  return values.find(v => v === value) ?? null;
}

export function projectSearchTaxonomy(input: { query?: string; filters?: Record<string, unknown> | null; pays?: string }, origin: SearchMetricOrigin) {
  const filters = input.filters ?? {};
  const rawCategories = Array.isArray(filters.categories) ? filters.categories.slice(0, ACHAT_CATEGORIES.length) : [];
  const queryCategory = canonicalSearchCategory(input.query);
  const categories = [...new Set([queryCategory, canonicalSearchCategory(filters.categorie),
    ...rawCategories.map(canonicalSearchCategory)].filter((value): value is AchatCategory => value !== null))];
  const type = canonicalChoice(filters.type, types);
  const categorieAnnonce = canonicalChoice(filters.categorieAnnonce, sellerTypes);
  const famille = canonicalChoice(filters.famille, families);
  return {
    query: queryCategory ?? (categories.length === 1 ? categories[0] : null),
    filters: {
      schema: SEARCH_METRIC_SCHEMA,
      origin,
      categories,
      ...(type ? { type } : {}),
      ...(categorieAnnonce ? { categorieAnnonce } : {}),
      ...(famille ? { famille } : {}),
      ...(typeof input.query === "string" && input.query.trim() && !queryCategory ? { texteLibreNonConserve: true } : {}),
    },
    pays: canonicalSearchMarket(input.pays),
  };
}

type SearchRequest = { headers?: { cookie?: string; referer?: string; host?: string } } | undefined;
/** Seuls le choix séparé explicite et un écran public de la même origine
 * permettent une mesure. Les URL/referrers ne sont jamais enregistrés. */
export function canMeasureSearch(req: SearchRequest): boolean {
  if (searchAudienceChoice(req?.headers?.cookie) !== true) return false;
  const referer = req?.headers?.referer;
  const host = req?.headers?.host;
  if (!referer || !host) return false;
  try {
    const url = new URL(referer);
    return (url.protocol === "https:" || url.protocol === "http:") &&
      !url.username && !url.password && url.host.toLowerCase() === host.toLowerCase() &&
      publicAudiencePath(url.pathname) !== null;
  } catch { return false; }
}

/** Provenance vérifiable de la nouvelle mesure, sans réécrire les anciennes lignes.
 * Les consommateurs automatisés n'utilisent aucune ligne historique non attestée. */
export function anonymousSearchScope() {
  return and(sql<boolean>`${smartSearchLogs.filters}->>'schema' = ${SEARCH_METRIC_SCHEMA}`,
    sql<boolean>`${smartSearchLogs.filters}->>'origin' IN ('annonces_list', 'client_declared')`,
    isNull(smartSearchLogs.userId), isNull(smartSearchLogs.sessionId), isNull(smartSearchLogs.ville),
    or(isNull(smartSearchLogs.query), inArray(smartSearchLogs.query, [...ACHAT_CATEGORIES])),
    or(isNull(smartSearchLogs.pays), inArray(smartSearchLogs.pays, countries)));
}
export function serverObservedSearchScope() {
  return and(anonymousSearchScope(), sql<boolean>`${smartSearchLogs.filters}->>'origin' = 'annonces_list'`);
}
export function canonicalSearchSignal() {
  return and(serverObservedSearchScope(), inArray(smartSearchLogs.query, [...ACHAT_CATEGORIES]));
}
export function canonicalMarketSearchSignal() {
  return and(canonicalSearchSignal(), inArray(smartSearchLogs.pays, countries));
}
/** Les connaissances manuelles et les autres sources demeurent disponibles.
 * Une ancienne entrée issue d'une recherche libre n'est pas réinjectée en proposition.
 * Les valeurs de recherche réutilisables sont limitées à la taxonomie publiée. */
export function nonSearchKnowledge() {
  return inArray(smartKbEntries.firstSource, ["manuel", "systeme", "annonce", "depot"]);
}
export function safeKnowledgeForSearchProposal() {
  return or(nonSearchKnowledge(), inArray(smartKbEntries.value, [...ACHAT_CATEGORIES]));
}
