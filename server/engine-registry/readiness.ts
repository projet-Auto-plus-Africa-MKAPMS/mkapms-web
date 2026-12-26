/** Registre central : lecture des lignes puis évaluation pure et transitive. */
import { db } from "../db.js";
import { engineRegistry } from "./schema.js";
import { isTechnicalIntegration } from "./technical-integrations.js";
import { evaluateReadinessGraph, OPERATIONAL_STATES, type OperationalState, type EngineReadiness } from "./readiness-evaluation.js";
export { OPERATIONAL_STATES, OPERATIONAL_STATE_LABELS, type OperationalState, type EngineReadiness } from "./readiness-evaluation.js";

/** Compatibilité : les appelants unitaires utilisent exactement le même graphe. */
export function evaluate(
  row: typeof engineRegistry.$inferSelect,
  byName: Map<string, typeof engineRegistry.$inferSelect>,
): EngineReadiness {
  const rows = new Map(byName);
  rows.set(row.name, row);
  return evaluateReadinessGraph(rows, isTechnicalIntegration).get(row.name)!;
}
export interface RegistryOverview {
  total: number;
  parEtat: Record<OperationalState, number>;
  moteurs: EngineReadiness[];
  /** Moteurs dont une dépendance est absente ou indisponible. */
  dependancesEnDefaut: EngineReadiness[];
  checkedAt: string;
}

/** Registre complet : chaque moteur avec son état opérationnel et son motif. */
export async function registryOverview(): Promise<RegistryOverview> {
  const rows = await db.select().from(engineRegistry).orderBy(engineRegistry.name);
  const byName = new Map(rows.map((r) => [r.name, r]));
  const now = Date.now();
  const evaluations = evaluateReadinessGraph(byName, isTechnicalIntegration, now);
  const moteurs = rows.map((r) => evaluations.get(r.name)!);

  const parEtat = OPERATIONAL_STATES.reduce(
    (acc, s) => ({ ...acc, [s]: moteurs.filter((m) => m.operational === s).length }),
    {} as Record<OperationalState, number>,
  );

  return {
    total: moteurs.length,
    parEtat,
    moteurs,
    dependancesEnDefaut: moteurs.filter(
      (m) => m.missingDependencies.length > 0 || m.unhealthyDependencies.length > 0,
    ),
    checkedAt: new Date(now).toISOString(),
  };
}

/** État opérationnel d'un seul moteur. */
export async function engineReadiness(name: string): Promise<EngineReadiness | null> {
  const rows = await db.select().from(engineRegistry);
  const byName = new Map(rows.map((r) => [r.name, r]));
  const row = byName.get(name);
  return row ? evaluate(row, byName) : null;
}
