/**
 * Projection minimale de recherche : aucune donnée issue d'un texte libre
 * ne quitte cette frontière vers l'analyse durable ou la mémoire commune.
 * Les identifiants sont ceux effectivement acceptés par le catalogue annonces.
 */
import { and, eq, inArray } from "drizzle-orm";
import { ACHAT_CATEGORIES, type AchatCategory } from "@shared/achat-catalogue.js";
import { WORLD_COUNTRIES } from "@shared/countries.js";
import { publicAudiencePath, searchAudienceChoice } from "@shared/analytics-consent.js";
import { smartKbEntries, smartSearchMetrics } from "../schema.js";

export const SEARCH_METRIC_SCHEMA = "taxonomie_anonyme_v3";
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

/** Les contraintes exactes du routeur sont fournies par le serveur, jamais
 * par le JSON déclaratif. Un q même égal à « suv » cherche dans les textes,
 * pas dans la catégorie : il reste donc du texte libre non conservé. */
export function projectSearchTaxonomy(input: { query?: string; filters?: Record<string, unknown> | null; pays?: string; additionalCriteria?: boolean }, origin: SearchMetricOrigin) {
  const filters = input.filters ?? {};
  const selections: AchatCategory[][] = [];
  const single = canonicalSearchCategory(filters.categorie);
  if (single) selections.push([single]);
  for (const raw of [filters.categories, filters.categoriesLocation]) {
    if (Array.isArray(raw)) selections.push(raw.slice(0, ACHAT_CATEGORIES.length).map(canonicalSearchCategory).filter((v): v is AchatCategory => v !== null));
  }
  // Les clauses SQL de catégorie se combinent par intersection, pas union.
  const categories = [...new Set(selections[0] ?? [])].filter(category => selections.every(set => set.includes(category)));
  const intent = canonicalChoice(filters.type, types);
  const sellerType = canonicalChoice(filters.categorieAnnonce, sellerTypes);
  const family = canonicalChoice(filters.famille, families);
  const freeText = typeof input.query === "string" && input.query.length > 0;
  const market = canonicalSearchMarket(input.pays);
  const additionalCriteria = Boolean(input.additionalCriteria || sellerType || family || (input.pays && !market));
  return {
    query: !freeText && !additionalCriteria && categories.length === 1 ? categories[0] : null,
    categories, intent, sellerType, family, freeText, additionalCriteria, origin,
    pays: market,
  };
}

/** Le format historique de l'interface reste disponible, reconstruit uniquement
 * depuis les colonnes contrôlées de la nouvelle table, jamais d'un JSON brut. */
export function metricFilters(metric: Pick<typeof smartSearchMetrics.$inferSelect, "origin" | "categories" | "intent" | "sellerType" | "family" | "freeText" | "additionalCriteria">) {
  return { schema: SEARCH_METRIC_SCHEMA, origin: metric.origin, categories: metric.categories,
    ...(metric.intent ? { type: metric.intent } : {}), ...(metric.sellerType ? { categorieAnnonce: metric.sellerType } : {}),
    ...(metric.family ? { famille: metric.family } : {}), ...(metric.freeText ? { texteLibreNonConserve: true } : {}),
    ...(metric.additionalCriteria ? { autresCriteresNonConserves: true } : {}) };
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

/** La provenance dépend de la table créée à la bascule, jamais d'un
 * marqueur historique manipulable par l'ancienne procédure publique. */
export function serverObservedSearchScope() {
  return eq(smartSearchMetrics.origin, "annonces_list");
}
export function canonicalSearchSignal() {
  return and(serverObservedSearchScope(), inArray(smartSearchMetrics.query, [...ACHAT_CATEGORIES]),
    eq(smartSearchMetrics.freeText, false), eq(smartSearchMetrics.additionalCriteria, false));
}
export function observedMarketSearchScope() {
  return and(serverObservedSearchScope(), inArray(smartSearchMetrics.pays, countries));
}
export function canonicalMarketSearchSignal() {
  return and(canonicalSearchSignal(), inArray(smartSearchMetrics.pays, countries));
}
/** Les connaissances manuelles et les autres sources demeurent disponibles.
 * Une ancienne entrée issue d'une recherche libre n'est pas réinjectée en proposition.
 * Les valeurs de recherche réutilisables sont limitées à la taxonomie publiée. */
export function nonSearchKnowledge() {
  return inArray(smartKbEntries.firstSource, ["manuel", "systeme", "annonce", "depot"]);
}
export function safeKnowledgeForSearchProposal() {
  return nonSearchKnowledge(); // les anciennes observations de recherche ne prouvent pas leur provenance
}
