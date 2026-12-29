/** Public discovery is opt-in. This policy affects crawlers, never navigation or permissions. */
export const NOINDEX_META = '<meta name="robots" content="noindex" />';

export const PUBLIC_STATIC_PATHS = new Set([
  "/", "/acheter", "/acheter/particulier", "/acheter/professionnel", "/acheter/mkapms-officiel",
  "/acheter/estimation", "/acheter/encheres", "/acheter/moto", "/acheter/reprise", "/louer", "/louer/particulier", "/louer/pro",
  "/louer/utilitaires", "/louer/camions", "/louer/minibus", "/louer/mkapms", "/louer/vtc-taxi",
  "/vendre", "/depot-annonce", "/garages", "/garage", "/garage/demande-devis",
  "/garage/controle-technique", "/garage/carrosserie-garage", "/garage/depannage-garage",
  "/pieces", "/depannage", "/livraison", "/livraison-vehicule", "/historique",
  "/demarches", "/demarches/carte-grise-demarche", "/demarches/changement-adresse",
  "/demarches/changement-titulaire", "/demarches/declaration-cession", "/demarches/duplicata-demarche",
  "/demarches/immatriculation-provisoire", "/demarches/importation-vehicule",
  "/demarches/plaques-immatriculation", "/demarches/succession-vehicule", "/demarches/w-w-garage",
  "/aide", "/confidentialite", "/suppression-compte", "/confiance", "/mission",
  "/rejoindre", "/abonnements", "/univers", "/recherche-universelle", "/b2b", "/partenaires", "/partenaires/inscription-partenaire",
  "/missions-professionnelles", "/pro/demarrer", "/import-africa", "/garage-plus", "/comptables", "/finance", "/intelligences",
  "/ia/abonnements", "/ia/abonnements/automobile", "/investisseurs/espace-investisseurs", "/investisseurs/objectif-global", "/investissement/devenir-investisseur", "/marketing",
  "/marketing/publicites-pro", "/marketing/espaces-publicitaires", "/demande-publicite",
  "/operations/controle-qualite-global", "/voiture-occasion",
]);

/** Les références explicitement de démonstration ou de test ne font pas partie du catalogue public indexable. */
export const NON_PUBLIC_LISTING_REFERENCE_PATTERN = '^(DEMO|TEST|FIXTURE)-';
export function isPublicListingReference(reference: string | null | undefined) {
  return !new RegExp(NON_PUBLIC_LISTING_REFERENCE_PATTERN, 'i').test(reference?.trim() ?? '');
}

export type IndexKind = "static" | "listing" | "garage" | "review" | "collection" | "programmatic" | "part" | "excluded";
export function indexKind(rawPath: string, domain: string, query = ""): IndexKind {
  const path = rawPath.replace(/\/+$/, "") || "/";
  // Ces trois pages sont des portes d’entrée éditoriales, pas des résultats/query ni des dossiers.
  // Seuls les paramètres de présentation et d’attribution connus peuvent canonicaliser la porte d’entrée.
  if (["/acheter/moto", "/recherche-universelle", "/acheter/reprise"].includes(path)
    && [...new URLSearchParams(query).keys()].some(key => !/^(?:pays|lang|v|utm_(?:source|medium|campaign|id|term|content))$/i.test(key))) return "excluded";
  // Exclude personal/transaction state even on a normally public landing.
  if ([...new URLSearchParams(query).keys()].some(key => /^(token|jeton|key|password|code|reference|email|vin|plaque|mon-cabinet|dossier|panier|checkout|session|reset|auth)$/i.test(key))) return "excluded";
  if ([...new URLSearchParams(query).keys()].some(key => /^(resultats|q|recherche|ville|zone|codePostal|distance|latitude|longitude|lat|lng|depot|boost|premium|tri|page)$/i.test(key))) return "excluded";
  if (domain === "pro" && /^\/(acheter|louer)\/particulier(?:\/|$)/.test(path)) return "excluded";
  if (PUBLIC_STATIC_PATHS.has(path)) return "static";
  if (/^\/(?:acheter\/(?:particulier|professionnel|mkapms-officiel)\/|louer\/(?:particulier|pro|utilitaires|camions|minibus|mkapms|vtc-taxi)\/)?vehicule\/\d+$/.test(path)) return "listing";
  if (/^\/pieces\/produit\/\d+$/.test(path)) return "part";
  if (/^\/garages\/[^/]+$/.test(path)) return "garage";
  if (/^\/avis\/[a-z0-9_-]+$/i.test(path)) return "review";
  if (/^\/(marque|carburant)\/[^/]+$/.test(path)) return "collection";
  // A local page must be accurate: national fallbacks are not indexable.
  if (path === "/location/mes-candidatures") return "excluded";
  if (/^\/(service|piece|location)\/[^/]+$/.test(path) || /^\/marque\/[^/]+\/[^/]+$/.test(path) || /^\/reparation\/[^/]+(?:\/[^/]+)?$/.test(path)) return "programmatic";
  return "excluded";
}

export function validProgrammaticPage(row: { slug: string; title: string; metaDescription: string; h1: string | null; content: string | null }) {
  return indexKind("/" + row.slug, "site") === "programmatic"
    && Boolean(row.title.trim() && row.metaDescription.trim() && row.h1?.trim() && (row.content?.replace(/<[^>]+>/g, "").trim().length ?? 0) >= 120);
}

export function excludedHtml(html: string): string {
  const cleaned = html.replace(/<meta\s+name=["']robots["'][^>]*>/gi, "");
  return cleaned.includes("<!--SEO-->") ? cleaned.replace("<!--SEO-->", NOINDEX_META)
    : cleaned.replace(/<\/head>/i, NOINDEX_META + "</head>");
}


/** The public IA directory is a navigation aid, not the assistant landing page.
 * Keep the destination accessible but give legacy search results truthful metadata.
 * Do not derive metadata from query parameters or private routes. */
export function excludedPageHtml(html: string, rawPath: string): string {
  const path = rawPath.replace(/\/+$/, "") || "/";
  if (path !== "/ia") return excludedHtml(html);
  const title = "AL-HUDHUD·M — Outils et services IA MKA.P-MS";
  const description = "Découvrez les parcours d’assistance IA, les offres d’abonnement et les outils disponibles selon votre accès.";
  const clean = html
    .replace(/<title>[\s\S]*?<\/title>/gi, "")
    .replace(/<meta\s+name=["']description["'][^>]*>/gi, "")
    .replace(/<meta\s+property=["']og:title["'][^>]*>/gi, "")
    .replace(/<meta\s+property=["']og:description["'][^>]*>/gi, "")
    .replace(/<meta\s+name=["']twitter:title["'][^>]*>/gi, "")
    .replace(/<meta\s+name=["']twitter:description["'][^>]*>/gi, "");
  const meta = `<title>${title}</title><meta name="description" content="${description}" /><meta property="og:title" content="${title}" /><meta property="og:description" content="${description}" /><meta name="twitter:title" content="${title}" /><meta name="twitter:description" content="${description}" />`;
  return excludedHtml(clean.replace(/<\/head>/i, meta + "</head>"));
}
