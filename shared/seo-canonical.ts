/** Keep the active public domain and strip transient user/search query state. */
export function canonicalMainPageUrl(origin: string, requestedUrl: string): string {
  const active = new URL(origin);
  if (/^mkapms\.(site|fr|pro)$/i.test(active.hostname)) active.hostname = `www.${active.hostname}`;
  if (/^www\.mkapms\.(site|fr|pro)$/i.test(active.hostname)) active.protocol = "https:";
  const path = new URL(requestedUrl, origin).pathname.replace(/\/+$/, "") || "/";
  const listingId = path.match(/^\/(?:acheter\/(?:particulier|professionnel|mkapms-officiel)\/|louer\/(?:particulier|pro|utilitaires|camions|minibus|mkapms|vtc-taxi)\/)?vehicule\/(\d+)\/?$/)?.[1];
  return new URL(listingId ? `/vehicule/${listingId}` : path, active.origin).href;
}
