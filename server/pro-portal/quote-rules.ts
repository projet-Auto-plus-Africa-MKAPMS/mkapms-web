import { TRPCError } from "@trpc/server";
import type { PortalModule } from "./service.js";

export const ADVERTISING_MODULE = "mod_publicite";
export const ADVERTISING_PRODUCT = "pro_mod_publicite";

function invalid(message: string): never {
  throw new TRPCError({ code: "BAD_REQUEST", message });
}

/** Build only a proposal; this does not charge or grant any entitlement. */
export function validateSelection(modules: PortalModule[], chosen: string[], requiredCodes: string[] = []) {
  if (new Set(chosen).size !== chosen.length) invalid("Sélection de services en double.");
  const byCode = new Map(modules.map(m => [m.code, m]));
  const selected = new Set<string>();
  const visiting = new Set<string>();
  const autoAdded: string[] = [];
  function add(code: string, automatic: boolean) {
    if (visiting.has(code)) invalid("Dépendance circulaire dans le catalogue.");
    if (selected.has(code)) return;
    if (code === ADVERTISING_MODULE && !chosen.includes(code)) invalid("L’option publicité nécessite votre sélection explicite.");
    const module = byCode.get(code);
    if (!module) return invalid("Un service ou sa dépendance n’est pas disponible pour ce métier et ce pays.");
    visiting.add(code);
    for (const dep of module.dependencies) add(dep, !chosen.includes(dep));
    visiting.delete(code);
    selected.add(code);
    if (automatic && !chosen.includes(code)) autoAdded.push(code);
  }
  for (const code of requiredCodes) add(code, true);
  for (const m of modules) if (m.required && m.code !== ADVERTISING_MODULE) add(m.code, true);
  for (const code of chosen) add(code, false);
  const items = [...selected].map(code => byCode.get(code)!);
  const currencies = new Set<string>();
  for (const m of items) {
    if (m.price == null || m.currency == null) continue;
    if (!Number.isFinite(m.price) || m.price < 0 || !/^[A-Z]{3}$/.test(m.currency)) invalid("Tarif ou devise invalide dans le catalogue.");
    if (m.periodicity !== null && m.periodicity !== "monthly") invalid("Périodicité non compatible avec ce devis mensuel.");
    if (m.code === ADVERTISING_MODULE && m.periodicity !== "monthly") invalid("L’option publicité exige un tarif mensuel.");
    currencies.add(m.currency);
  }
  if (currencies.size > 1) invalid("Les services choisis ne sont pas tarifés dans la même devise. Demandez un devis distinct.");
  return { items, autoAdded, currency: [...currencies][0] };
}
