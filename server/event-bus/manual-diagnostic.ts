import { sql } from "drizzle-orm";
import { engineEvents } from "../engine-registry/schema.js";

/** Un test n'est jamais un événement métier ni une preuve de rétablissement. */
export const MANUAL_DIAGNOSTIC_EVENT = "bus.diagnostic.manuel";
export const MANUAL_DIAGNOSTIC_SOURCES = ["pdg", "continuous_test"] as const;

/**
 * Le seul événement contrôlable manuellement est un diagnostic d'audit vide.
 * Les événements métier internes existants ne sont pas filtrés par cette règle.
 * Les anciennes publications manuelles non sûres ne doivent pas être rejouées.
 */
export function manualDiagnosticIssue(source: string, type: string, payload: unknown): string | null {
  if (source === "continuous_test" && type === "moteur.retabli") return "Un test de remise ne prouve pas le rétablissement d'un moteur.";
  if (source !== "pdg" && type !== MANUAL_DIAGNOSTIC_EVENT) return null;
  if (type !== MANUAL_DIAGNOSTIC_EVENT || !MANUAL_DIAGNOSTIC_SOURCES.some(s => s === source)) {
    return "Publication manuelle non autorisée : seul le diagnostic du bus est admis.";
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload) || Object.keys(payload).length !== 0) {
    return "Le diagnostic ne reçoit aucune donnée ni aucun identifiant.";
  }
  return null;
}

/** Aucun abonné métier ou mémoire IA ne doit apprendre une fausse activité. */
export function diagnosticSubscribers<T extends {engine:string;handler:string}>(type: string, targets: T[]): T[] {
  return type === MANUAL_DIAGNOSTIC_EVENT
    ? targets.filter(target => target.engine === "audit_os" && target.handler === "audit_trace")
    : targets;
}

/** Quarantaine logique des anciennes lignes manuelles : aucune suppression,
 * reclassification historique ni remise à un abonné. */
export function isManualDiagnosticReplay(trigger?: string): boolean {
  return trigger === "manuel" || trigger === "manuel_diagnostic" || trigger === "manual";
}

/** Un déclenchement humain ne relance aucun flux métier. Le scheduler et les
 * producteurs internes conservent leur périmètre automatique existant. */
export function manualDiagnosticReplayFilter(trigger?: string) {
  const type = engineEvents.type, source = engineEvents.source;
  return sql`
    NOT (${source} = 'pdg' AND ${type} <> ${MANUAL_DIAGNOSTIC_EVENT})
    AND NOT (${source} = 'continuous_test' AND ${type} = 'moteur.retabli')
    AND NOT (${type} = ${MANUAL_DIAGNOSTIC_EVENT} AND
      (${source} NOT IN ('pdg', 'continuous_test')
       OR coalesce(${engineEvents.payload}, '{}'::jsonb) <> '{}'::jsonb))
    ${isManualDiagnosticReplay(trigger) ? sql`AND ${type} = ${MANUAL_DIAGNOSTIC_EVENT}` : sql``}
  `;
}
