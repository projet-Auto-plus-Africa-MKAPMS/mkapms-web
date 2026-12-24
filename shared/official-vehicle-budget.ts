/**
 * Repères arithmétiques sans engagement, jamais un barème de financement.
 * Fractionné : limites du moteur installments (5 pro / 10 particulier).
 * LOA : hypothèse de rachat à 15 % du prix (exemple de Finance.tsx),
 * modélisée sans apport ni frais réels, PAS une valeur résiduelle validée.
 */
export const OFFICIAL_LOA_DURATIONS = [24, 36, 48, 60] as const;
export function officialInstallmentParts(isPro: boolean): number[] {
  return isPro ? [2, 3, 4, 5] : [2, 3, 4, 5, 10];
}
export function officialVehicleBudget(price: unknown, mode: "paiement" | "loa", months: number, isPro = false) {
  if ((typeof price !== "number" && typeof price !== "string") || !Number.isFinite(Number(price)) || Number(price) <= 0) return null;
  if (mode === "paiement" ? !officialInstallmentParts(isPro).includes(months) : !OFFICIAL_LOA_DURATIONS.some(d => d === months)) return null;
  const total = Number(price);
  const option = mode === "loa" ? Math.round(total * 15) / 100 : 0;
  return { monthly: (total - option) / months, option, total, months };
}
/** Localisation publiée uniquement, jamais les coordonnées précises, adresse ou données du lecteur. */
export function officialSellerMapQuery(city?: string | null, postal?: string | null, country?: string | null): string | null {
  const town = city?.trim();
  const code = postal?.trim();
  if (!town && !code) return null;
  return [town, code, country?.trim()].filter(Boolean).join(" ");
}
