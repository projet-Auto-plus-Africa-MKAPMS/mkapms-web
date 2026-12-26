/** A paid boost is active only with a real, unexpired end date.
 * Official selection, subscriptions and other placement flags are separate. */
export type BoostState = { boosted?: boolean | null; boostedUntil?: Date | string | null };
export function isBoostActive(state: BoostState, now = Date.now()): boolean {
  if (state.boosted !== true || !state.boostedUntil) return false;
  const expiry = state.boostedUntil instanceof Date ? state.boostedUntil.getTime() : Date.parse(state.boostedUntil);
  return Number.isFinite(expiry) && expiry > now;
}
export function legacyBoostPlan(option: string): "boost_7j" | "boost_30j" | "premium_30j" | null {
  return option === "boost_7j" || option === "boost_30j" || option === "premium_30j" ? option : null;
}
