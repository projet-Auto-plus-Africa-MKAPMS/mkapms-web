import { countryName, WORLD_COUNTRIES } from "./countries.js";

/**
 * Les slugs SEO historiquement déclarés (PAYS et CITIES_BY_COUNTRY) sont
 * interprétés uniquement par code ISO, jamais comme une ville. Canada est
 * une entrée ISO explicitement reconnue ; ceci ne publie pas une page SEO.
 */
const COUNTRY_SLUGS: Record<string, string> = {
  france: "FR", belgique: "BE", suisse: "CH", guinee: "GN",
  "cote-d-ivoire": "CI", senegal: "SN", maroc: "MA", espagne: "ES",
  allemagne: "DE", mali: "ML", canada: "CA",
};
const ISO_CODES = new Set(WORLD_COUNTRIES.map(c => c.code));

export function seoCountryCode(slug: string): string | undefined {
  return Object.prototype.hasOwnProperty.call(COUNTRY_SLUGS, slug)
    ? COUNTRY_SLUGS[slug] : undefined;
}
export function knownSeoCountryCode(code: string): boolean {
  return ISO_CODES.has(code);
}
export function seoCountryLocation(slug: string, knownCity?: string | null) {
  const segments = slug.split("/");
  if (segments[0] !== "pays") return null;
  const code = seoCountryCode(segments[1] ?? "");
  if (!code || segments.length < 2 || segments.length > 3
      || (segments.length === 3 && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(segments[2]!))) {
    return { valid: false as const };
  }
  const citySlug = segments[2];
  const canonicalCity = knownCity?.toLowerCase().normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const city = citySlug ? (canonicalCity === citySlug ? knownCity! : citySlug.replace(/-/g," ")) : undefined;
  return { valid: true as const, code, name: countryName(code), city, citySlug };
}

/** Prix natif du vendeur, sans conversion ni repli forcé en euros. */
export function seoListingPrice(amount: string | null | undefined, currency: string | null | undefined): string | null {
  const value = Number(amount);
  const code = currency?.trim();
  if (!amount || !Number.isFinite(value) || value <= 0 || !code || !/^[A-Z]{3}$/.test(code)) return null;
  try {
    return new Intl.NumberFormat("fr-FR", { style: "currency", currency: code, currencyDisplay: "code" }).format(value);
  } catch {
    return null;
  }
}
