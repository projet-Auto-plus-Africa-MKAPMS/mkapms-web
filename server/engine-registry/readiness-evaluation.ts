/**
 * Registre central complet — état opérationnel réel de chaque moteur (point 41).
 *
 * Le registre ne disait que deux choses : un état administratif (`state`) décidé
 * par la direction, et une santé technique (`health`) issue du dernier battement
 * de cœur. Ce n'est pas suffisant pour piloter : un moteur pouvait afficher
 * « actif » et « ok » alors qu'il n'avait jamais battu une seule fois, ou que la
 * dépendance dont il a besoin était éteinte.
 *
 * Cinq états, calculés — jamais déclarés :
 *   • `ok`             vivant, sain, dépendances satisfaites
 *   • `partiel`        vivant mais limité (lecture seule, maintenance, battement
 *                      périmé, dépendance dégradée)
 *   • `degrade`        santé dégradée signalée par le moteur lui-même
 *   • `hors_service`   santé en panne, ou désactivé par la direction
 *   • `non_configure`  déclaré mais jamais mis en service (aucun battement) ou
 *                      dépendance absente du registre
 *
 * Un moteur n'est jamais présenté comme `ok` par défaut : sans preuve de vie,
 * c'est `non_configure`.
 */
 // Calcul pur : aucun appel à un moteur, ni lecture de base, ni mutation.

import { isOptionalReadDependency } from "./catalog.js";

export const OPERATIONAL_STATES = [
  "ok",
  "partiel",
  "degrade",
  "hors_service",
  "non_configure",
] as const;

export type OperationalState = (typeof OPERATIONAL_STATES)[number];

export const OPERATIONAL_STATE_LABELS: Record<OperationalState, string> = {
  ok: "Opérationnel",
  partiel: "Partiel",
  degrade: "Dégradé",
  hors_service: "Hors service",
  non_configure: "Non configuré",
};

/** Au-delà de ce délai sans battement, un moteur n'est plus « à jour ». */
const HEARTBEAT_STALE_MS = 2 * 60 * 60 * 1000;

export interface EngineReadiness {
  name: string;
  label: string;
  category: string;
  version: string;
  /** État administratif décidé par la direction. */
  state: string;
  /** Santé technique déclarée par le moteur. */
  health: string;
  operational: OperationalState;
  /** Pourquoi cet état — jamais un état sans motif. */
  reason: string;
  lastHeartbeat: string | null;
  heartbeatStale: boolean;
  dependencies: string[];
  /** Lectures métier facultatives indisponibles, sans blocage opérationnel. */
  unavailableOptionalReads: string[];
  /** Dépendances absentes du registre. */
  missingDependencies: string[];
  /** Dépendances présentes mais pas opérationnelles. */
  unhealthyDependencies: string[];
}

/** Projection minimale de la ligne du registre ; l'instant de référence est unique. */
export interface ReadinessRow {
  name: string;
  label: string;
  category: string;
  version: string;
  state: string;
  health: string;
  dependencies: string[] | null;
  lastHeartbeat: Date | string | null;
}
type TechnicalEdge = (from: string, to: string) => boolean;
const stale = (row: ReadinessRow, now: number) => {
  const ms = row.lastHeartbeat === null ? NaN : new Date(row.lastHeartbeat).getTime();
  return !Number.isFinite(ms) || now - ms > HEARTBEAT_STALE_MS;
};
const rawUnavailable = (row: ReadinessRow, now: number) =>
  row.health !== "ok" || row.state !== "active" || stale(row, now);

/**
 * Le graphe métier propage l'état en cascade jusqu'au point fixe. Les
 * intégrations techniques conservent leur garde locale historique : elles
 * ne sont pas un prérequis métier transitif. Les cycles métier sont signalés
 * dans le motif (ordre de démarrage non garanti), sans dégrader à eux seuls
 * des battements sains. Les défaillances réellement constatées traversent les
 * cycles comme toute autre dépendance métier.
 */
export function evaluateReadinessGraph(
  byName: ReadonlyMap<string, ReadinessRow>,
  isTechnical: TechnicalEdge,
  now = Date.now(),
): Map<string, EngineReadiness> {
  const business = new Map([...byName].map(([name, row]) =>
    [name, [...new Set(row.dependencies ?? [])].filter(dep => !isTechnical(name, dep) && !isOptionalReadDependency(name, dep))] as const));
  // Test d'appartenance à un cycle dans le graphe métier. L'ensemble visité
  // borne le parcours même avec boucles, branches et cycles qui se recoupent.
  const reaches = (from: string, target: string): boolean => {
    const seen = new Set<string>();
    const pending = [from];
    while (pending.length) {
      const current = pending.pop()!;
      if (current === target) return true;
      if (seen.has(current)) continue;
      seen.add(current);
      pending.push(...(business.get(current) ?? []));
    }
    return false;
  };
  const cycles = new Map<string, string[]>();
  for (const [name, deps] of business) {
    const circular = deps.filter(dep => byName.has(dep) && reaches(dep, name));
    if (circular.length) cycles.set(name, circular);
  }

  const result = new Map<string, EngineReadiness>();
  for (const [name, row] of byName) {
    const dependencies = [...new Set(row.dependencies ?? [])];
    const requiredDependencies = dependencies.filter(dep => !isOptionalReadDependency(name,dep));
    const unavailableOptionalReads = dependencies.filter(dep => {
      const target=byName.get(dep);
      return isOptionalReadDependency(name,dep) && (!target || rawUnavailable(target,now));
    });
    const missingDependencies = requiredDependencies.filter(dep => !byName.has(dep));
    const unhealthyDependencies = requiredDependencies.filter(dep => {
      const target = byName.get(dep);
      return !!target && rawUnavailable(target, now);
    });
    const heartbeatStale = stale(row, now);
    const heartbeatTime = row.lastHeartbeat === null ? NaN : new Date(row.lastHeartbeat).getTime();
    let operational: OperationalState;
    let reason: string;
    if (row.state === "disabled") {
      operational = "hors_service"; reason = "Désactivé par la direction.";
    } else if (row.health === "down") {
      operational = "hors_service"; reason = "Le moteur signale une panne.";
    } else if (missingDependencies.length) {
      operational = "non_configure"; reason = `Dépendance absente du registre : ${missingDependencies.join(", ")}.`;
    } else if (!Number.isFinite(heartbeatTime)) {
      operational = "non_configure"; reason = "Déclaré mais jamais mis en service : aucun signe de vie valide reçu.";
    } else if (row.state === "staging") {
      operational = "non_configure"; reason = "En préproduction : pas encore mis en service.";
    } else if (row.health === "degraded") {
      operational = "degrade"; reason = "Le moteur signale un fonctionnement dégradé.";
    } else if (unhealthyDependencies.length) {
      operational = "partiel"; reason = `Dépendance indisponible : ${unhealthyDependencies.join(", ")}.`;
    } else if (row.state === "read_only") {
      operational = "partiel"; reason = "En lecture seule : les écritures sont refusées.";
    } else if (row.state === "maintenance") {
      operational = "partiel"; reason = "En maintenance.";
    } else if (heartbeatStale) {
      operational = "partiel"; reason = "Dernier signe de vie trop ancien : état non garanti.";
    } else if (row.health === "unknown") {
      operational = "partiel"; reason = "Santé inconnue : le moteur n'expose pas encore de sonde.";
    } else if (cycles.has(name)) {
      operational = "ok"; reason = `Vivant et sain selon les battements. Cycle de dépendances métier via ${cycles.get(name)!.join(", ")} : ordre de démarrage non garanti.`;
    } else {
      operational = "ok"; reason = "Vivant, sain, dépendances satisfaites.";
    }
    result.set(name,{name:row.name,label:row.label,category:row.category,version:row.version,
      state:row.state,health:row.health,operational,reason,
      lastHeartbeat:Number.isFinite(heartbeatTime)?new Date(heartbeatTime).toISOString():null,
      heartbeatStale,dependencies,unavailableOptionalReads,missingDependencies,unhealthyDependencies});
  }

  // Chaque passage ne peut que dégrader un état "ok" en "partiel". Au plus
  // |V| changements, pas de récursion infinie et résultat indépendant de l'ordre.
  let changed = true;
  while (changed) {
    changed = false;
    for (const [name, item] of result) {
      if (item.operational !== "ok") continue;
      const blocking = (business.get(name) ?? []).filter(dep => {
        const d = result.get(dep);
        return !!d && d.operational !== "ok";
      });
      if (blocking.length) {
        item.operational = "partiel";
        item.reason = `Dépendance métier indisponible (directe ou en cascade) : ${blocking.join(", ")}.`;
        changed = true;
      }
    }
  }
  // Présenter la liste des voisins immédiats qui expliquent la cascade,
  // même lorsqu'une cause locale prioritaire explique déjà l'état.
  for (const [name,item] of result) {
    const blocking = new Set(item.unhealthyDependencies);
    for (const dep of business.get(name) ?? []) {
      const d = result.get(dep);
      if (d && d.operational !== "ok") blocking.add(dep);
    }
    item.unhealthyDependencies = item.dependencies.filter(dep => blocking.has(dep));
    if(item.unavailableOptionalReads.length){
      item.reason += ` Lectures métier facultatives indisponibles : ${item.unavailableOptionalReads.join(", ")} (information à confirmer).`;
    }
  }
  return result;
}
