/** Destinations explicites de la recherche : réutiliser les parcours réels, jamais un hub pour un besoin connu. */
export const LOCAL_SERVICE_DESTINATIONS = {
  garage: "/garages?proximite=1",
  comptable: "/comptables#annuaire-comptable",
  pieces: "/pieces?proximite=1",
  controle_technique: "/garage/controle-technique#ct-annuaire",
  depannage: "/depannage",
  livraison: "/livraison",
  vtc_taxi: "/louer/vtc-taxi",
  location: "/louer",
} as const;
export type LocalServiceCode = keyof typeof LOCAL_SERVICE_DESTINATIONS;
export function localServiceDestination(code: string | null | undefined): string | undefined {
  return code && Object.prototype.hasOwnProperty.call(LOCAL_SERVICE_DESTINATIONS, code)
    ? LOCAL_SERVICE_DESTINATIONS[code as LocalServiceCode] : undefined;
}

// Les anciennes URLs restent accessibles hors recherche. Dans la recherche, une seule fiche par service.
const ALIASES: Record<string, string> = {
  "/garages": LOCAL_SERVICE_DESTINATIONS.garage,
  "/garage/demande-devis?service=mecanicien-domicile": "/mecanicien-domicile",
  "/garage/controle-technique": LOCAL_SERVICE_DESTINATIONS.controle_technique,
  "/comptables": LOCAL_SERVICE_DESTINATIONS.comptable,
  "/services": "/demarches",
  "/acheter/historique-vehicule": "/historique",
  "/carte-grise": "/demarches/carte-grise-demarche",
  "/garage/assistance-routiere": "/depannage",
  "/garage/centre-lavage": "/garage/demande-devis?service=lavage-esthetique",
  "/garage/esthetique-auto": "/garage/demande-devis?service=lavage-esthetique",
  "/garage/pneumatiques": "/garage/demande-devis?service=pneus",
  "/garage/pneumatiques-avance": "/garage/demande-devis?service=pneus",
  "/acheter/mes-annonces": "/vente/mes-annonces",
  "/pro": "/espace-pro",
};
export function canonicalSearchDestination(path: string): string {
  if (path.startsWith("/pres-de-moi?")) {
    const code = new URLSearchParams(path.slice(path.indexOf("?") + 1)).get("service");
    return localServiceDestination(code) ?? path;
  }
  return ALIASES[path] ?? path;
}

export function uniqueSearchTargets<T>(items: readonly T[], path: (item:T)=>string): T[] {
  const seen = new Set<string>();
  return items.filter(item => {const target = canonicalSearchDestination(path(item));if(seen.has(target))return false;seen.add(target);return true;});
}


// Explicit vehicle intents, not a generic service hub. A search result is
// filtered to the selected transaction; location still requires user consent.
export function nearbyVehicleIntent(query: string): "vente" | "location" | undefined {
  const text = query.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (!/\b(pres de moi|pres de chez moi|autour de moi|proche|a proximite|nearby)\b/.test(text)) return undefined;
  if (/\b(vtc|taxi|garage|depannage|remorquage|comptable|pieces|piece|transport|livraison|controle|estimer|estimation|deposer|publier)\b/.test(text)) return undefined;
  if (/\bvendre\b/.test(text) && !/\ba vendre\b/.test(text)) return undefined;
  if (/\b(location|louer|rent|a louer)\b/.test(text)) return "location";
  if (/\b(achat|acheter|a acheter|a vendre|occasion)\b/.test(text)) return "vente";
  return undefined;
}


// No country-wide fallback disguised as local results.
export function canShowNearbyVehicles(position: {latitude: number; longitude: number} | null, city: string, country: string): boolean {
  return Boolean(position || (city.trim() && country.trim()));
}
export function nearbyDistanceMatches(hasPosition: boolean, distanceKm: number | null, radiusKm: number): boolean {
  return !hasPosition || (distanceKm !== null && Number.isFinite(distanceKm) && distanceKm <= radiusKm);
}
