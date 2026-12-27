/**
 * Projection minimale de recherche : aucune donnée issue d'un texte libre
 * ne quitte cette frontière vers l'analyse durable ou la mémoire commune.
 * Les identifiants sont ceux effectivement acceptés par le catalogue annonces.
 */
import { and, eq, inArray } from "drizzle-orm";
import { ACHAT_CATEGORIES, achatGroupCategories, isAchatGroup, type AchatCategory } from "@shared/achat-catalogue.js";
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
function consentedPublicUrl(req: SearchRequest): URL | null {
  if (searchAudienceChoice(req?.headers?.cookie) !== true) return null;
  const referer = req?.headers?.referer;
  const host = req?.headers?.host;
  if (!referer || !host) return null;
  try {
    const url = new URL(referer);
    return (url.protocol === "https:" || url.protocol === "http:") &&
      !url.username && !url.password && url.host.toLowerCase() === host.toLowerCase() &&
      publicAudiencePath(url.pathname) !== null ? url : null;
  } catch { return null; }
}
export function canMeasureSearch(req: SearchRequest): boolean { return consentedPublicUrl(req) !== null; }

const listingSearchPages = new Set([
  "/acheter", "/acheter/mkapms-officiel", "/acheter/professionnel", "/acheter/particulier", "/acheter/moto", "/acheter/utilitaires", "/acheter/camions", "/acheter/camions-engins", "/acheter/minibus", "/acheter/vtc-taxi",
  "/louer", "/louer/particulier", "/louer/pro", "/louer/mkapms", "/louer/vtc-taxi", "/louer/utilitaires", "/louer/camions", "/louer/minibus",
  "/recherche", "/rechercher", "/recherche-universelle",
]);
// Les mêmes groupes que RentalCatalog, attestés par une route spécialisée ET
// un pays effectivement demandé dans l'URL. Pas une sélection par défaut.
const rentalGroups: Record<string, readonly string[]> = {
  "/louer/utilitaires": ["utilitaire","fourgon","camping-car"],
  "/louer/camions": ["camion","pick-up","engin","machine","tracteur","pelleteuse","grue","chariot","nacelle","compacteur"],
  "/louer/minibus": ["minibus"],
};
function sameCategories(actual: unknown, expected: readonly string[] | undefined): boolean {
  return Array.isArray(actual) && !!expected?.length && new Set(actual).size === expected.length && expected.every(c => actual.includes(c));
}
/** Qualification conservative : une requête calculée ne prouve pas une action
 * humaine. On ne garde que les recherches filtrées sur une page dédiée, dont
 * un critère réel concorde avec l'URL publique. Ni l'accueil, ni une page de
 * détail, ni les seuls paramètres automatiques, ni un marqueur déclaratif,
 * ni la pagination ne constituent cette preuve. L'URL n'est jamais stockée. */
export function qualifyListingSearch(req: SearchRequest, input: Record<string, unknown>): { qualified: boolean; market: string | null } {
  const url = consentedPublicUrl(req);
  const path = url && publicAudiencePath(url.pathname);
  if (!url || !path || !listingSearchPages.has(path) || (input.offset !== undefined && input.offset !== 0)) return {qualified:false,market:null};
  const type = input.type;
  if (type !== "vente" && type !== "location") return {qualified:false,market:null};
  if (path.startsWith("/louer") && type !== "location") return {qualified:false,market:null};
  const params = url.searchParams;
  if (path.startsWith("/acheter") && type === "location" && params.get("type") !== "location") return {qualified:false,market:null};
  const explicitMarket = params.getAll("pays").length === 1 && params.get("pays") === input.pays ? canonicalSearchMarket(input.pays) : null;
  // Un pays différent de celui demandé dans l'URL ne doit pas être attribué.
  if (params.has("pays") && params.get("pays") !== "monde" && params.get("pays") !== "" && !explicitMarket) return {qualified:false,market:null};
  const matches = (key: string, value: unknown) => typeof value === "string" && value.length > 0 && params.getAll(key).length === 1 && params.get(key) === value;
  const category = canonicalSearchCategory(input.categorie);
  const categoryMatch = category !== null && (matches("categorie",category) || (path.startsWith("/louer") && matches("type",category)));
  const group = params.get("groupe") || params.get("categorie");
  const groupMatch = params.getAll("groupe").length <= 1 && params.getAll("categorie").length <= 1 && isAchatGroup(group) && sameCategories(input.categories,achatGroupCategories(group));
  const rentalGroupMatch = type === "location" && !!explicitMarket && sameCategories(input.categoriesLocation,rentalGroups[path]);
  const textMatch = ["q","marque","modele","ville","codePostal","carburant","boite","etat","couleur"].some(k=>matches(k,input[k]));
  const numericMatch = ["prixMin","prixMax","anneeMin","anneeMax","kmMin","kmMax","places","portes","puissanceMin","puissanceMax","cylindreeMin","cylindreeMax"].some(k=>{
    const v=params.get(k);return v!==null&&v.trim()!==""&&params.getAll(k).length===1&&typeof input[k]==="number"&&Number(v)===input[k];
  });
  const qualified=categoryMatch||groupMatch||rentalGroupMatch||textMatch||numericMatch;
  return {qualified,market:qualified?explicitMarket:null};
}

/** Reproduit les critères qui restreignent réellement la requête SQL.
 * Les drapeaux `villeExacte` / `comparablesExacts` seuls et les listes vides
 * ne filtrent rien. Attention : les trois booléens de sélection appliquent
 * aussi une condition lorsqu'ils valent explicitement false. */
export function hasAdditionalListingCriteria(input: Record<string, unknown>): boolean {
  const neutral = new Set(["type","q","categorie","categories","categoriesLocation","pays","limit","offset","villeExacte","comparablesExacts"]);
  return Object.entries(input).some(([key,value])=>{
    if (neutral.has(key)||value===undefined||value===null) return false;
    if (["boosted","selectionMka","miseAvantAccueil","prixMin","prixMax"].includes(key)) return true;
    if (Array.isArray(value)) return value.length>0;
    if (typeof value === "boolean" || typeof value === "number" || typeof value === "string") return Boolean(value);
    return true; // futur critère : aucune attribution catégorielle non prouvée
  });
}

/** La provenance dépend de la table créée à la bascule, jamais d'un
 * marqueur historique manipulable par l'ancienne procédure publique. */
export function serverObservedSearchScope() {
  return and(eq(smartSearchMetrics.origin, "annonces_list"), eq(smartSearchMetrics.qualifiedSearch, true));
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
