/** Nominal tyre dimensions from the existing size selectors. No fitment
 * database or vehicle homologation is inferred from this arithmetic. */
export const TIRE_WIDTHS = [145, 155, 165, 175, 185, 195, 205, 215, 225, 235, 245, 255] as const;
export const TIRE_ASPECTS = [35, 40, 45, 50, 55, 60, 65] as const;
export const TIRE_RIMS = [14, 15, 16, 17, 18, 19, 20] as const;
export const DEFAULT_TIRE_WIDTH = 225;
export const MM_PER_INCH = 25.4;

/** The collapsed list always displays the currently selected size; expanding
 * exposes every original value. The order and permitted sizes never change. */
export function visibleTireWidths(selected: number, expanded: boolean): readonly number[] {
  if (expanded) return TIRE_WIDTHS;
  const index = TIRE_WIDTHS.findIndex(w => w === selected);
  const start = Math.max(0, Math.min(TIRE_WIDTHS.length - 8, index - 4));
  return TIRE_WIDTHS.slice(start, start + 8);
}

export function tyreDimensions(widthMm: number, aspectPercent: number, rimInches: number) {
  const valid = [widthMm, aspectPercent, rimInches].every(n => Number.isFinite(n) && n > 0);
  if (!valid) throw new RangeError("Dimensions nominales invalides");
  const sidewallMm = widthMm * aspectPercent / 100;
  const rimMm = rimInches * MM_PER_INCH;
  return { widthMm, aspectPercent, sidewallMm, rimInches, rimMm, outerMm: rimMm + 2 * sidewallMm };
}

export const formatTireMm = (value: number) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(value);
