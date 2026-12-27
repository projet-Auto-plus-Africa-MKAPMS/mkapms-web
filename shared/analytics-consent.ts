/** Consentement de mesure, renouvelé lors d’une information substantiellement modifiée. */
export const ANALYTICS_COOKIE = "mkapms_audience_v1";
/** Choix séparé : l’accord pages/visites v1 ne vaut pas accord pour les statistiques de recherche. */
export const SEARCH_ANALYTICS_COOKIE = "mkapms_search_metrics_v2";
export const CHOICE_MAX_AGE = 60 * 60 * 24 * 180;
function explicitChoice(cookies: string | undefined, cookie: string): boolean | null {
  const values = (cookies ?? "").split(";").map(v => v.trim()).filter(v => v.startsWith(cookie + "="));
  if (values.length !== 1) return null;
  if (values[0] === cookie + "=yes") return true;
  if (values[0] === cookie + "=no") return false;
  return null;
}
export function audienceChoice(cookies: string | undefined): boolean | null {
  return explicitChoice(cookies, ANALYTICS_COOKIE);
}
export function searchAudienceChoice(cookies: string | undefined): boolean | null {
  return explicitChoice(cookies, SEARCH_ANALYTICS_COOKIE);
}

/** Périmètre facultatif : vitrines publiques uniquement, aucun identifiant
 * de dossier, compte, conversation ou écran PDG dans les statistiques. */
const PUBLIC_AUDIENCE_ROUTES = new Set([
 "/", "/acheter", "/acheter/mkapms-officiel", "/acheter/professionnel", "/acheter/particulier", "/acheter/moto", "/acheter/utilitaires",
 "/acheter/camions", "/acheter/camions-engins", "/acheter/minibus", "/acheter/promotions", "/acheter/vtc-taxi",
 "/louer", "/louer/particulier", "/louer/pro", "/louer/mkapms", "/louer/vtc-taxi", "/louer/utilitaires", "/louer/camions", "/louer/minibus",
 "/vendre", "/univers", "/services", "/garages", "/devis", "/pieces", "/finance", "/livraison", "/livraison-vehicule", "/depannage",
 "/garage/controle-technique", "/historique", "/demarches", "/carte-grise", "/b2b", "/partenaires", "/espace-pro",
 "/abonnements", "/aide", "/confidentialite", "/contact", "/recherche-universelle", "/recherche", "/rechercher", "/acheter/estimation",
]);
export function publicAudiencePath(path: unknown): string | null {
 if(typeof path!=="string"||path.length>200||!path.startsWith("/")||/[?#\\]/.test(path))return null;
 const clean=path.replace(/\/+$/,"")||"/";
 if(PUBLIC_AUDIENCE_ROUTES.has(clean))return clean;
 const detail=/^(\/(?:acheter\/(?:mkapms-officiel|professionnel|particulier)|louer\/(?:mkapms|particulier|pro|vtc-taxi|camions|utilitaires|minibus))\/vehicule)\/(?:\d+|:id)$/.exec(clean);
 if(detail)return detail[1]+"/:id";
 if(/^\/pieces\/produit\/(?:\d+|:id)$/.test(clean))return "/pieces/produit/:id";
 return null;
}
