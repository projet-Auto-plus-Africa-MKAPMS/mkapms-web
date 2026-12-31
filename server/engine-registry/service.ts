/**
 * MKA.P-MS Engine Registry — Service (logique métier).
 *
 * Fournit au Core Engine et au portail PDG :
 *  - l'enregistrement idempotent des moteurs ;
 *  - la lecture de l'état / santé / dépendances ;
 *  - le changement d'état (journalisé) ;
 *  - la publication et le routage des événements inter-moteurs.
 *
 * Aucune écriture directe dans les tables d'un autre moteur.
 */
import { and, desc, eq, isNotNull, sql } from "drizzle-orm";
import { db } from "../db.js";
import {
  engineRegistry,
  engineEvents,
  engineHealthLog,
  engineAdminLog,
} from "./schema.js";
import { ENGINE_CONTRACTS } from "./contracts.js";
import { ENGINE_CATALOG } from "./catalog.js";
import { MOTEURS } from "../data/moteurs.js";
import { businessActivationBlockReason } from "./business-capabilities.js";
import { inspectBusinessActivation } from "./business-activation-proof.js";
import { activationTestEvidence } from "../activation-audit/schema.js";

export type EngineState =
  | "active"
  | "read_only"
  | "maintenance"
  | "disabled"
  | "staging";
export type EngineHealth = "ok" | "degraded" | "down" | "unknown";

export interface RegisterInput {
  name: string;
  label: string;
  category?: "core" | "transversal" | "univers" | "service" | "sous_section";
  version?: string;
  state?: EngineState;
  description?: string;
  dependencies?: string[];
}

/**
 * Dépendances réelles d'un moteur : le catalogue de référence (source de
 * l'inventaire des moteurs) réuni à ce que déclare l'appelant. Un contrat ou
 * un pont OS qui en connaît moins que le catalogue ne peut plus en effacer.
 */
export function resolveDependencies(name: string, declared?: string[]): string[] {
  const seed = ENGINE_CATALOG.find((e) => e.name === name);
  const catalog = [...(seed?.dependencies ?? []),...(seed?.optionalReadDependencies ?? [])];
  const detected = MOTEURS.find((m) => m.moteur === name)?.dependancesDetectees ?? [];
  return Array.from(new Set([...catalog, ...detected, ...(ENGINE_CONTRACTS.find((c) => c.id === name)?.dependencies ?? []), ...(declared ?? [])])).filter(
    (d) => d !== name,
  );
}

function sameList(a: string[] | null, b: string[]): boolean {
  return a !== null && a.length === b.length && a.every((x, i) => x === b[i]);
}

/**
 * Enregistre (ou met à jour) un moteur. Idempotent : si le moteur existe déjà,
 * on met à jour label/version/description/dépendances mais on NE force PAS
 * l'état (l'état est piloté par le PDG via setState).
 */
export async function registerEngine(input: RegisterInput) {
  const now = new Date();
  const dependencies = resolveDependencies(input.name, input.dependencies);
  const [existing] = await db
    .select()
    .from(engineRegistry)
    .where(eq(engineRegistry.name, input.name))
    .limit(1);

  if (existing) {
    const [row] = await db
      .update(engineRegistry)
      .set({
        label: input.label,
        category: input.category ?? existing.category,
        version: input.version ?? existing.version,
        description: input.description ?? existing.description,
        dependencies,
        updatedAt: now,
      })
      .where(eq(engineRegistry.id, existing.id))
      .returning();
    return row;
  }

  const [row] = await db
    .insert(engineRegistry)
    .values({
      name: input.name,
      label: input.label,
      category: input.category ?? "univers",
      version: input.version ?? "0.0.0",
      state: businessActivationBlockReason(input.name, "absent", input.state ?? "active") ? "staging" : input.state ?? "active",
      description: input.description ?? null,
      dependencies,
      createdAt: now,
      updatedAt: now,
    })
    .returning();
  return row;
}

/**
 * Amorce le registre à partir du catalogue de référence. Idempotent :
 * ajoute les moteurs manquants et réaligne les dépendances des moteurs déjà
 * présents sur le catalogue ; ne touche jamais à l'état (décision du PDG).
 *
 * Correctif (point 91 bis) : réaligner voulait dire ici « union avec ce qui
 * est déjà en base », donc une dépendance ne pouvait plus jamais être
 * retirée une fois seedée — même après avoir corrigé une déclaration fausse
 * ou inversée dans catalog.ts (ex. comptabilite <-> accounting_internal,
 * seo, politique_pays <-> smart), la base vivante gardait l'ancienne valeur
 * pour toujours. resolveDependencies(name, declared) reste nécessaire pour
 * registerEngine() — un contrat qui déclare ses propres dépendances au
 * démarrage ne doit pas pouvoir en connaître MOINS que le catalogue — mais
 * ensureSeeded() n'a pas de "declared" propre à protéger : le catalogue et les connexions détectées dans le code constituent la
 * référence courante. Les anciennes valeurs en base ne sont pas réinjectées.
 */
export async function ensureSeeded() {
  const rows = await db
    .select({ name: engineRegistry.name, dependencies: engineRegistry.dependencies })
    .from(engineRegistry);
  const known = new Map(rows.map((r) => [r.name, r.dependencies]));
  for (const e of ENGINE_CATALOG) {
    if (known.has(e.name)) {
      const current = known.get(e.name) ?? null;
      const wanted = resolveDependencies(e.name, undefined);
      if (!sameList(current, wanted)) {
        await db
          .update(engineRegistry)
          .set({ dependencies: wanted, updatedAt: new Date() })
          .where(eq(engineRegistry.name, e.name));
      }
      continue;
    }
    await db.insert(engineRegistry).values({
      name: e.name,
      label: e.label,
      category: e.category,
      state: e.state,
      description: e.description,
      dependencies: resolveDependencies(e.name),
    });
  }
}

export async function listEngines() {
  await ensureSeeded();
  return db
    .select()
    .from(engineRegistry)
    .orderBy(engineRegistry.category, engineRegistry.name);
}

/**
 * Retire du registre les moteurs qui ne sont plus dans le catalogue de
 * référence — le cas d'un moteur fusionné dans un autre (ex. l'ancien
 * "encheres", fusionné dans "auction_engine" : sans ce nettoyage, sa ligne
 * seedée avant la fusion restait indéfiniment en base, jamais mise à jour
 * par `ensureSeeded()` (qui n'ajoute et ne réaligne que ce qui existe encore
 * au catalogue), et réapparaissait comme moteur "non connecté" fantôme dans
 * l'audit d'activation et partout où le registre est lu.
 *
 * La ligne est journalisée puis supprimée : `engine_admin_log`/
 * `engine_health_log` ne référencent le nom que par texte (pas de clé
 * étrangère), l'historique reste donc intact et daté sous l'ancien nom.
 */
export async function retireOrphanEngines(): Promise<string[]> {
  const known = new Set(ENGINE_CATALOG.map((e) => e.name));
  const rows = await db.select({ name: engineRegistry.name }).from(engineRegistry);
  const orphans = rows.map((r) => r.name).filter((name) => !known.has(name));
  for (const name of orphans) {
    await journalAdmin(name, "retired_orphan", { fromState: "unknown" });
    await db.delete(engineRegistry).where(eq(engineRegistry.name, name));
  }
  return orphans;
}

/**
 * Vrai si un humain a déjà décidé de l'état de ce moteur. Sert de garde-fou :
 * une correction automatique ne doit jamais écraser un choix du PDG.
 */
export async function hasManualStateDecision(name: string): Promise<boolean> {
  const [row] = await db
    .select({ id: engineAdminLog.id })
    .from(engineAdminLog)
    .where(
      and(
        eq(engineAdminLog.engineName, name),
        eq(engineAdminLog.action, "set_state"),
        isNotNull(engineAdminLog.userId),
      ),
    )
    .limit(1);
  return Boolean(row);
}

export async function getEngine(name: string) {
  const [row] = await db
    .select()
    .from(engineRegistry)
    .where(eq(engineRegistry.name, name))
    .limit(1);
  return row ?? null;
}

/** Change l'état d'un moteur (action sensible → journalisée). */
export async function setState(name: string, state: EngineState, userId?: number) {
  // Sérialise le contrôle et le changement avec le journal dans la même
  // transaction ; aucune mutation directe, restauration ou relance ne peut
  // contourner une activation métier non prouvée.
  return db.transaction(async tx => {
    const [current] = await tx.select().from(engineRegistry)
      .where(eq(engineRegistry.name, name)).for("update");
    if (!current) throw new Error(`Moteur inconnu: ${name}`);
    const { blocker, evidence } = await inspectBusinessActivation(name, current.state, state, tx);
    if (blocker) throw new Error(blocker);
    if (evidence && (!userId || !Number.isSafeInteger(userId) || userId < 1)) {
      throw new Error("Une décision explicite de la Direction est requise après vérification métier.");
    }
    const [row] = await tx.update(engineRegistry).set({ state, updatedAt: new Date() })
      .where(eq(engineRegistry.name, name)).returning();
    await tx.insert(engineAdminLog).values({
      engineName: name, action: "set_state", fromState: current.state,
      toState: state, userId: userId ?? null,
    });
    if (evidence) {
      // Audit only: this copy never authorizes a later activation (including
      // rollback). The server must read/verify fresh domain evidence again.
      // No personal content or provider secrets: only opaque source references.
      await tx.insert(activationTestEvidence).values({
        domain: name, kind: "production_verifiee", scenario: "Décision de mise en service après vérification métier",
        passed: evidence.references.length, total: evidence.references.length, success: true,
        source: "business-production-verifier",
        detail: JSON.stringify({ actorId: userId, checkedAt: evidence.checkedAt, references: evidence.references }),
      });
    }
    return row;
  });
}

/** Heartbeat + santé envoyés par un moteur. */
export async function heartbeat(
  name: string,
  status: EngineHealth,
  opts?: { message?: string; metrics?: unknown; version?: string },
) {
  const now = new Date();
  const precedent = (await getEngine(name))?.health ?? "unknown";
  await db
    .update(engineRegistry)
    .set({
      health: status,
      lastHeartbeat: now,
      version: opts?.version ?? sql`${engineRegistry.version}`,
      updatedAt: now,
    })
    .where(eq(engineRegistry.name, name));
  await db.insert(engineHealthLog).values({
    engineName: name,
    status: status === "unknown" ? "down" : status,
    message: opts?.message ?? null,
    metrics: (opts?.metrics as object) ?? null,
  });
  // Point 105 — un changement d'état est annoncé au bus. Seul le *changement*
  // est publié : répéter le même état à chaque sonde noierait le journal.
  try {
    const { emitSafe } = await import("../event-bus/service.js");
    if (status === precedent) {
      return { ok: true };
    }
    if (status === "degraded" || status === "down") {
      await emitSafe({
        source: "engine_registry",
        type: "moteur.degrade",
        payload: { moteur: name, etat: status, detail: opts?.message ?? "" },
      });
    } else if (status === "ok") {
      await emitSafe({ source: "engine_registry", type: "moteur.retabli", payload: { moteur: name } });
    }
  } catch {
    /* la supervision ne doit jamais empêcher un battement de cœur */
  }
  return { ok: true };
}

/**
 * Publie un événement inter-moteurs. Le routage réel vers les moteurs abonnés
 * sera assuré par le Core Engine ; ici on persiste l'événement (statut
 * "pending") de façon traçable. Les moteurs désactivés ne reçoivent rien.
 */
export async function publishEvent(input: {
  source: string;
  type: string;
  payload?: unknown;
  targets?: string[];
}) {
  const [row] = await db
    .insert(engineEvents)
    .values({
      source: input.source,
      type: input.type,
      payload: (input.payload as object) ?? null,
      targets: input.targets ?? [],
      status: "pending",
    })
    .returning();
  return row;
}

export async function listEvents(limit = 100) {
  return db
    .select()
    .from(engineEvents)
    .orderBy(desc(engineEvents.createdAt))
    .limit(limit);
}

export async function markEventDispatched(id: number, error?: string) {
  const [row] = await db
    .update(engineEvents)
    .set({
      status: error ? "failed" : "dispatched",
      error: error ?? null,
      dispatchedAt: new Date(),
    })
    .where(eq(engineEvents.id, id))
    .returning();
  return row;
}

export async function getStats() {
  await ensureSeeded();
  const [totals] = await db
    .select({
      total: sql<number>`count(*)::int`,
      active: sql<number>`count(*) filter (where ${engineRegistry.state} = 'active')::int`,
      disabled: sql<number>`count(*) filter (where ${engineRegistry.state} = 'disabled')::int`,
      degraded: sql<number>`count(*) filter (where ${engineRegistry.health} = 'degraded')::int`,
      down: sql<number>`count(*) filter (where ${engineRegistry.health} = 'down')::int`,
    })
    .from(engineRegistry);

  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [eventTotals] = await db
    .select({
      events24h: sql<number>`count(*)::int`,
      pending: sql<number>`count(*) filter (where ${engineEvents.status} = 'pending')::int`,
      failed: sql<number>`count(*) filter (where ${engineEvents.status} = 'failed')::int`,
    })
    .from(engineEvents)
    .where(sql`${engineEvents.createdAt} >= ${since24h}`);

  return {
    totalEngines: totals?.total ?? 0,
    activeEngines: totals?.active ?? 0,
    disabledEngines: totals?.disabled ?? 0,
    degradedEngines: totals?.degraded ?? 0,
    downEngines: totals?.down ?? 0,
    events24h: eventTotals?.events24h ?? 0,
    pendingEvents: eventTotals?.pending ?? 0,
    failedEvents: eventTotals?.failed ?? 0,
  };
}

export async function getHealthLog(name: string, limit = 50) {
  return db
    .select()
    .from(engineHealthLog)
    .where(eq(engineHealthLog.engineName, name))
    .orderBy(desc(engineHealthLog.createdAt))
    .limit(limit);
}

/**
 * Journalise une action d'exploitation d'un moteur (démarrage, redémarrage,
 * changement de version, dépendance manquante, erreur critique…). Additif :
 * écrit uniquement dans engine_admin_log.
 */
export async function journalAdmin(
  engineName: string,
  action: string,
  opts?: { fromState?: string; toState?: string; userId?: number },
) {
  await db.insert(engineAdminLog).values({
    engineName,
    action,
    fromState: opts?.fromState ?? null,
    toState: opts?.toState ?? null,
    userId: opts?.userId ?? null,
  });
}

export async function getAdminLog(limit = 100) {
  return db
    .select()
    .from(engineAdminLog)
    .orderBy(desc(engineAdminLog.createdAt))
    .limit(limit);
}
