import { WORLD_COUNTRIES } from "./countries.js";
const known = new Set(WORLD_COUNTRIES.map(c => c.code));
export const isAdDestination = (value: unknown): value is string => typeof value === "string" && known.has(value);
export const validAdTargets = (value: unknown): value is string[] => Array.isArray(value) && value.length <= known.size && value.every(isAdDestination) && new Set(value).size === value.length;
// Null means unclassified, not worldwide. An empty array explicitly declares worldwide.
// This is an advertising declaration, never evidence of delivery availability.
export function adTargetsMatch(targets: unknown, destination?: string | null): boolean {
  const chosen = destination !== undefined && destination !== null && destination !== "";
  if (chosen && !isAdDestination(destination)) return false;
  if (targets === null || targets === undefined) return !chosen;
  if (!validAdTargets(targets)) return false;
  if (!targets.length) return true;
  return chosen && targets.includes(destination!);
}
export function sameAdTargets(a: unknown, b: unknown): boolean {
  if (a == null || b == null) return a == null && b == null;
  return validAdTargets(a) && validAdTargets(b) && a.length === b.length && a.every((value,i)=>value===b[i]);
}
