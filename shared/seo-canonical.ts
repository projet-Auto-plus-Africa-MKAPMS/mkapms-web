/** Public professional content variations; not a free-form URL parameter. */
export const B2B_METIER_SEO = {
  atelier: { title: "Atelier professionnel et gestion de garage", description: "Explorez les outils d’atelier, le suivi des interventions et les parcours destinés aux garages et réparateurs." },
  vente: { title: "Vente de véhicules pour les professionnels de l’automobile", description: "Découvrez les parcours de publication et de gestion commerciale pour garages, vendeurs et concessionnaires." },
  transport: { title: "Transport, convoyage et livraison de véhicules pour professionnels", description: "Explorez les services logistiques, les demandes de transport et les parcours destinés aux professionnels." },
  partenaires: { title: "Partenariats et métiers de l’automobile", description: "Découvrez les métiers, les prestations et les parcours de candidature adaptés à votre entreprise." },
} as const;
export type B2BMetier = keyof typeof B2B_METIER_SEO;
export function getB2BMetier(value: string | null): B2BMetier | null {
  return value && Object.prototype.hasOwnProperty.call(B2B_METIER_SEO, value) ? value as B2BMetier : null;
}
/** Keep the active public domain and strip transient user/search query state. */
export function canonicalMainPageUrl(origin: string, requestedUrl: string): string {
  const active = new URL(origin);
  if (/^mkapms\.(site|fr|pro)$/i.test(active.hostname)) active.hostname = `www.${active.hostname}`;
  if (/^www\.mkapms\.(site|fr|pro)$/i.test(active.hostname)) active.protocol = "https:";
  const target = new URL(requestedUrl, origin);
  const path = target.pathname.replace(/\/+$/, "") || "/";
  const metier = path === "/b2b" ? getB2BMetier(target.searchParams.get("metier")) : null;
  if (metier) return new URL("/b2b?metier="+metier, active.origin).href;
  const listingId = path.match(/^\/(?:acheter\/(?:particulier|professionnel|mkapms-officiel)\/|louer\/(?:particulier|pro|utilitaires|camions|minibus|mkapms|vtc-taxi)\/)?vehicule\/(\d+)\/?$/)?.[1];
  return new URL(listingId ? `/vehicule/${listingId}` : path, active.origin).href;
}
