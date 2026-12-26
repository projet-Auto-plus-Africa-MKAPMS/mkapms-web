/** Three existing paid-catalog positions. Request workflow and creative publication remain separate. */
export const HOME_AD_PLACEMENTS = [
  { key: "ad_accueil_haut", request: "accueil-1", label: "Accueil — grand écran découverte", format: "Grand écran", aliases: ["accueil-1"] },
  { key: "ad_accueil_milieu", request: "accueil-services", label: "Accueil — écran compact des services", format: "Écran compact", aliases: ["accueil-services"] },
  { key: "ad_accueil_bas", request: "accueil-2", label: "Accueil — grand écran premium", format: "Grand écran", aliases: ["accueil-2"] },
] as const;
export type HomeAdPlacement = typeof HOME_AD_PLACEMENTS[number];
export type HomeAdKey = HomeAdPlacement["key"];
export function findHomeAdPlacement(key: HomeAdKey) {
  return HOME_AD_PLACEMENTS.find(p => p.key === key)!;
}
export function matchesHomeAdPlacement(placement: HomeAdPlacement, value: string | null | undefined) {
  return value === placement.key || placement.aliases.some(alias => alias === value);
}
export function homeAdRequestUrl(placement: HomeAdPlacement) {
  return "/demande-publicite?emplacement=" + placement.request;
}
/** Only intentional, browser-safe URLs. Never execute javascript/data or schemeless external links. */
export function safeBannerUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  const url = value.trim();
  if (/^\/(?!\/)[^\\\u0000-\u0020]*$/.test(url)) return url;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:" && !parsed.username && !parsed.password) return parsed.href;
  } catch {}
  return null;
}
