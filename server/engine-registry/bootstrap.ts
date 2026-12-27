/**
 * MKA.P-MS Engine Registry — Auto-enregistrement des moteurs au démarrage (PR 2).
 *
 * Au démarrage de l'application, chaque moteur existant (Core, Smart, Permission,
 * Redirection) :
 *   - vérifie son contrat ;
 *   - s'enregistre automatiquement dans engine_registry (aucun enregistrement manuel) ;
 *   - déclare sa version ;
 *   - vérifie ses dépendances ;
 *   - signale son état de santé (heartbeat).
 *
 * Si une dépendance est absente / inactive : la plateforme NE plante PAS ; le
 * moteur concerné passe en état de santé "dégradé", une alerte est publiée et
 * l'événement est journalisé.
 *
 * 100 % additif — n'écrit que dans les tables engine_* du registre.
 */
import { emitSafe } from "../event-bus/service.js";
import { seedLivraisons } from "../intelligences/livraisons.js";
import { seedFondations, seedPipelines } from "../intelligences/fondations.js";
import { seedConnaissancesPublication } from "../intelligences/connaissances-publication.js";
import { seedConnaissancesBoutique } from "../intelligences/connaissances-boutique.js";
import { seedConnaissancesTravaux } from "../intelligences/connaissances-travaux.js";
import { seedSouvenirsTravaux } from "../intelligences/fondations-travaux.js";
import { seedSouvenirsCentreCyberElectrique } from "../intelligences/souvenirs-centre-cyber-electrique.js";
import { seedReferentielAutomobile } from "../knowledge-engine/referentiel-seed.js";
import { synchroniserNhtsaSiNecessaire } from "../knowledge-engine/nhtsa.js";
import { initialiserBaremes } from "../vehicle-delivery/service.js";
import { retenir } from "../intelligences/memoire.js";
import { notifyDirection } from "../notification-os/triggers.js";
import { raiseAlert } from "../smart-engine/services/alert-engine.js";
import { ENGINE_CONTRACTS, type EngineContract } from "./contracts.js";
import { recordState, remember } from "./memory.js";
import { bridgeOsEngines } from "./os-bridge.js";
import { ENGINE_PROBES, runProbe } from "./probes.js";
import {
  registerEngine,
  resolveDependencies,
  getEngine,
  heartbeat,
  publishEvent,
  journalAdmin,
  ensureSeeded,
  retireOrphanEngines,
  setState,
  hasManualStateDecision,
  type EngineHealth,
} from "./service.js";

interface DependencyCheck {
  ok: boolean;
  missing: string[]; // dépendances absentes du registre
  inactive: string[]; // dépendances présentes mais non actives
}

/** Un moteur est considéré "disponible" comme dépendance s'il est actif/staging/read_only. */
function isAvailableState(state: string | undefined): boolean {
  return state === "active" || state === "staging" || state === "read_only";
}

async function checkDependencies(contract: EngineContract): Promise<DependencyCheck> {
  const missing: string[] = [];
  const inactive: string[] = [];
  for (const depId of resolveDependencies(contract.id, contract.dependencies)) {
    const dep = await getEngine(depId);
    if (!dep) {
      missing.push(depId);
    } else if (!isAvailableState(dep.state)) {
      inactive.push(depId);
    }
  }
  return { ok: missing.length === 0 && inactive.length === 0, missing, inactive };
}

/** Message de l'échec de migration du processus courant, s'il y en a eu un. */
let migrationFailure: string | null = null;

/** Enregistre un moteur et signale sa santé selon l'état de ses dépendances. */
async function bootEngine(contract: EngineContract): Promise<void> {
  // 1. Auto-enregistrement (idempotent : met à jour métadonnées + version,
  //    ne force pas l'état piloté par le PDG).
  const previous = await getEngine(contract.id);
  await registerEngine({
    name: contract.id,
    label: contract.publicName,
    category: contract.category,
    version: contract.version,
    state: contract.currentState,
    description: contract.description,
    dependencies: contract.dependencies,
  });

  // 2. Journaliser démarrage + éventuel changement de version.
  await journalAdmin(contract.id, previous ? "boot" : "register");
  if (previous && previous.version !== contract.version) {
    await journalAdmin(contract.id, "version_changed", {
      fromState: previous.version,
      toState: contract.version,
    });
  }

  // 3. Vérifier les dépendances. Le Core porte le schéma : tant que les
  //    migrations ont échoué dans ce processus, il reste hors service.
  if (contract.id === "core" && migrationFailure) {
    await heartbeat(contract.id, "down", {
      message: `Échec des migrations au démarrage : ${migrationFailure}`,
      version: contract.version,
    });
    return;
  }
  const deps = await checkDependencies(contract);
  if (deps.ok) {
    await heartbeat(contract.id, "ok", {
      message: "Démarrage OK, dépendances satisfaites.",
      version: contract.version,
    });
    return;
  }

  // 4. Dépendance absente/inactive → état dégradé + alerte + journal (sans planter).
  const details = [
    deps.missing.length ? `absentes: ${deps.missing.join(", ")}` : "",
    deps.inactive.length ? `inactives: ${deps.inactive.join(", ")}` : "",
  ]
    .filter(Boolean)
    .join(" ; ");

  const health: EngineHealth = "degraded";
  await heartbeat(contract.id, health, {
    message: `Dépendances manquantes (${details}).`,
    version: contract.version,
  });
  await publishEvent({
    source: contract.id,
    type: "engine.dependency_missing",
    payload: { engine: contract.id, missing: deps.missing, inactive: deps.inactive },
    targets: ["smart", "core"],
  });
  await journalAdmin(contract.id, "dependency_missing", { toState: details });
}

export interface ReconciliationReport {
  /** Origine des preuves : un audit d'activation daté, ou aucun. */
  source: "audit" | "aucun_audit";
  auditDate: string | null;
  /** Moteurs passés à `active` parce que l'audit les a prouvés opérationnels. */
  promus: string[];
  /** Moteurs laissés en place, avec le manque exact qui l'empêche. */
  refuses: { moteur: string; etat: string; manque: string }[];
}

/**
 * Aligne l'état des moteurs sur la PREUVE, jamais sur une déclaration.
 *
 * Un moteur semé `disabled` ou `staging` ne devient `active` que si le dernier
 * audit d'activation l'a classé « opérationnelle » — c'est-à-dire : procédure
 * tRPC réellement montée, battement de cœur reçu, données réelles en base et
 * preuve de test enregistrée. Sans audit, rien ne bouge : un moteur n'est
 * jamais marqué actif parce que son code existe.
 *
 * Une décision d'état prise par le PDG n'est jamais écrasée.
 */
export async function reconcileEngineStatesFromEvidence(options?: {
  runAudit?: boolean;
}): Promise<ReconciliationReport> {
  const report: ReconciliationReport = {
    source: "aucun_audit",
    auditDate: null,
    promus: [],
    refuses: [],
  };

  const { autoActivationHoldReason } = await import("./business-capabilities.js");
  const { latestActivationAudit, runActivationAudit } = await import(
    "../activation-audit/service.js"
  );
  const audit = options?.runAudit
    ? await runActivationAudit({ trigger: "reconciliation_moteurs" })
    : await latestActivationAudit();
  if (!audit) return report;

  report.source = "audit";
  report.auditDate = audit.checkedAt;

  for (const item of audit.items) {
    try {
      const engine = await getEngine(item.domain);
      if (!engine) continue;
      if (engine.state !== "disabled" && engine.state !== "staging") continue;

      // Même un audit antérieur "opérationnel" ne prouve pas une première mise en service métier.
      const hold = autoActivationHoldReason(item.domain, engine.state);
      if (hold) {
        report.refuses.push({ moteur: item.domain, etat: engine.state, manque: hold });
        continue;
      }

      if (item.etat !== "operationnelle") {
        report.refuses.push({
          moteur: item.domain,
          etat: engine.state,
          manque: item.manquant.length > 0 ? item.manquant.join(" ; ") : item.motif,
        });
        continue;
      }

      if (await hasManualStateDecision(item.domain)) continue;

      await setState(item.domain, "active");
      await journalAdmin(item.domain, "activation_prouvee", {
        fromState: engine.state,
        toState: "active",
      });
      report.promus.push(item.domain);
      console.log(
        `[MKA.P-MS] moteur ${item.domain}: activation prouvée par l'audit → active`,
      );
    } catch (err) {
      console.error(
        `[MKA.P-MS] réconciliation moteur ${item.domain} échouée:`,
        (err as Error).message,
      );
    }
  }

  return report;
}

/**
 * Fait battre le cœur des moteurs métier qui n'ont pas de surface MOS.
 * Sans cela ils restent en santé `unknown` à vie et paraissent hors service.
 * Chaque sonde est isolée : un domaine en panne n'empêche pas les autres de
 * se signaler.
 */
async function probeBusinessEngines(): Promise<void> {
  for (const probe of ENGINE_PROBES) {
    try {
      const result = await runProbe(probe);
      await heartbeat(probe.engine, result.health, {
        message: result.message,
        metrics: result.metrics,
      });
      // Mémoire du moteur (point 40) : l'état est conservé, et seul un vrai
      // changement d'état alerte la direction — sinon la même panne serait
      // renotifiée à chaque passage de sonde.
      const state = await recordState(probe.engine, result.health, result.message);
      if (state.changed && result.health === "down") {
        await remember({
          engineKey: probe.engine,
          scope: "anomalie",
          kind: "hors_service",
          refKey: result.message ?? "hors service",
          label: result.message ?? "Moteur hors service",
          value: { health: result.health, metrics: result.metrics ?? null },
        });
        await notifyDirection(
          "moteur_hors_service",
          { moteur: probe.engine, detail: result.message ?? "Sonde en échec." },
          "/admin/moteurs",
        );
      }

      // Une incapacité réelle est remontée au Core et au Système Intelligent
      // pour analyse ; la simple charge métier ne l'est pas.
      if (result.health !== "ok") {
        await publishEvent({
          source: probe.engine,
          type: "engine.probe_failed",
          payload: { engine: probe.engine, health: result.health, ...result.metrics },
          targets: ["smart", "core"],
        });
        // Sans cette alerte, une anomalie de santé constatée par la sonde ne
        // devenait jamais visible dans le tableau d'alertes de la direction
        // (smart_alerts) — voir continuous-test "central.alertes_remontees".
        await raiseAlert({
          category: "moteur",
          title: `${probe.engine} — santé ${result.health}`,
          description: result.message,
          level: result.health === "down" ? "critical" : "important",
          signature: `moteur:${result.health}:${probe.engine}`,
          lastOccurredAt: new Date(),
        });
      }
    } catch (err) {
      console.error(
        `[MKA.P-MS] sonde moteur ${probe.engine} échouée:`,
        (err as Error).message,
      );
    }
  }
}

/**
 * Rafraîchit le battement des 5 moteurs à contrat (Core, Smart, Permission,
 * Redirection, Boutons).
 *
 * `bootEngine` ne s'exécute qu'au démarrage du processus : sans repasse
 * périodique, leur `lastHeartbeat` ne bougeait plus jamais ensuite, et le
 * détecteur d'anomalies (`STALE_HEARTBEAT_MS` = 15 min, voir
 * central-engines/index.ts) les signalait donc en permanence « sans signal »
 * dès que le serveur tournait depuis plus d'un quart d'heure — une fausse
 * alerte de surveillance, pas une vraie panne. Cette passe ne fait que
 * revérifier les dépendances et re-battre le cœur (comme `probeBusinessEngines`
 * le fait déjà pour les 30 autres moteurs) : elle ne réenregistre pas le
 * moteur et n'écrit pas d'entrée « boot » dans le journal admin, réservée au
 * vrai démarrage du processus.
 */
async function probeContractEngines(): Promise<void> {
  for (const contract of ENGINE_CONTRACTS) {
    try {
      const deps = await checkDependencies(contract);
      const failedMigration = contract.id === "core" ? migrationFailure : null;
      const health: EngineHealth = failedMigration ? "down" : deps.ok ? "ok" : "degraded";
      const message = failedMigration
        ? `Échec des migrations au démarrage : ${failedMigration}`
        : deps.ok
        ? "Dépendances satisfaites."
        : `Dépendances manquantes (${[
            deps.missing.length ? `absentes: ${deps.missing.join(", ")}` : "",
            deps.inactive.length ? `inactives: ${deps.inactive.join(", ")}` : "",
          ]
            .filter(Boolean)
            .join(" ; ")}).`;
      await heartbeat(contract.id, health, { message, version: contract.version });
      const state = await recordState(contract.id, health, message);
      if (state.changed && health === "degraded") {
        await notifyDirection(
          "moteur_hors_service",
          { moteur: contract.id, detail: message },
          contract.controlCenter,
        );
      }
      if (health === "degraded") {
        await raiseAlert({
          category: "moteur",
          title: `${contract.publicName} — dépendances manquantes`,
          description: message,
          level: "important",
          signature: `moteur:degraded:${contract.id}`,
          lastOccurredAt: new Date(),
        });
      }
    } catch (err) {
      console.error(
        `[MKA.P-MS] battement moteur à contrat ${contract.id} échoué:`,
        (err as Error).message,
      );
    }
  }
}

/**
 * Un échec de migration au démarrage laisse la base sans une partie de ses
 * tables : chaque sonde métier le constatera ensuite table par table, mais la
 * cause racine doit être nommée une seule fois, au Core, à la direction et au
 * Système Intelligent — pas retrouvée à la main dans les journaux serveur.
 */
export async function reportMigrationFailure(message: string): Promise<void> {
  migrationFailure = message;
  const detail = `Échec des migrations au démarrage : ${message}`;
  try {
    await heartbeat("core", "down", { message: detail });
    const state = await recordState("core", "down", detail);
    if (state.changed) {
      await remember({
        engineKey: "core",
        scope: "anomalie",
        kind: "migration_echouee",
        refKey: message.slice(0, 200),
        label: detail,
        value: { message },
      });
      await notifyDirection(
        "moteur_hors_service",
        { moteur: "core", detail },
        "/admin/moteurs",
      );
    }
    await publishEvent({
      source: "core",
      type: "engine.migration_failed",
      payload: { engine: "core", health: "down", message },
      targets: ["smart", "core", "intelligences"],
    });
    // Bus central : le Système Intelligent ouvre l'alerte critique et
    // MKA.P-MS AI mémorise l'événement à la remise.
    await emitSafe({
      source: "core",
      type: "moteur.migration_echouee",
      payload: { moteur: "core", etat: "down", detail: message },
    });
    // Expérience retenue immédiatement : la remise du bus peut attendre le
    // prochain cycle, la cause exacte ne doit pas.
    await retenir({
      domaine: "moteurs",
      probleme: `Migrations de schéma échouées au démarrage — ${message}`,
      diagnostic:
        "Drizzle n'applique une migration que si son horodatage dépasse la dernière enregistrée en base ; un fichier absent du journal ou un horodatage en retard rend ses tables inexistantes, et les sondes des moteurs concernés les déclarent dégradés ou hors service à juste titre.",
      solution:
        "Vérifier drizzle/meta/_journal.json (npm run check:migrations), rétablir l'ordre, redéployer. Ne jamais forcer un moteur au vert : la table manque réellement.",
      resultat: "signale",
      blocage: "Correction du journal nécessaire avant tout redémarrage strict.",
    });
  } catch (err) {
    console.error(
      "[MKA.P-MS] signalement de l'échec de migration impossible:",
      (err as Error).message,
    );
  }
}

/**
 * Point d'entrée appelé au démarrage du serveur. Ne lève jamais d'exception :
 * toute erreur est journalisée mais n'interrompt pas le démarrage de la plateforme.
 */
export async function bootstrapEngines(): Promise<void> {
  // Le catalogue doit exister AVANT la vérification des dépendances : sinon un
  // moteur était déclaré dégradé simplement parce que sa dépendance n'avait pas
  // encore été semée.
  try {
    await ensureSeeded();
  } catch (err) {
    console.error(
      "[MKA.P-MS] seed du catalogue échoué:",
      (err as Error).message,
    );
  }

  // Retire les lignes d'un moteur fusionné/retiré du catalogue (ex. l'ancien
  // "encheres", fusionné dans "auction_engine") : sans cela, la ligne seedée
  // avant la fusion reste orpheline en base et réapparaît comme moteur
  // fantôme "non connecté" dans l'audit d'activation.
  try {
    const orphans = await retireOrphanEngines();
    if (orphans.length > 0) {
      console.log(`[MKA.P-MS] moteurs orphelins retirés du registre: ${orphans.join(", ")}`);
    }
  } catch (err) {
    console.error(
      "[MKA.P-MS] retrait des moteurs orphelins échoué:",
      (err as Error).message,
    );
  }

  for (const contract of ENGINE_CONTRACTS) {
    try {
      await bootEngine(contract);
    } catch (err) {
      // Erreur critique sur UN moteur : on continue, plateforme non bloquée.
      try {
        await heartbeat(contract.id, "down", {
          message: `Erreur critique au démarrage: ${(err as Error).message}`,
        });
        await journalAdmin(contract.id, "critical_error", {
          toState: (err as Error).message.slice(0, 16),
        });
      } catch {
        // On ne bloque jamais le démarrage à cause du registre.
      }
      console.error(
        `[MKA.P-MS] bootstrap moteur ${contract.id} échoué:`,
        (err as Error).message,
      );
    }
  }

  // Chaque moteur pose ses données de départ AVANT que le pont OS ne lise sa
  // sonde : un registre de barèmes vide rendrait la livraison véhicule dégradée.
  try {
    const r = await initialiserBaremes();
    if (r.inseres > 0) {
      console.log(`[MKA.P-MS] Vehicle Delivery : barème interne v1 posé (${r.inseres} lignes, non vérifiées).`);
    }
  } catch (err) {
    console.error(
      "[MKA.P-MS] initialisation des barèmes d'acheminement échouée:",
      (err as Error).message,
    );
  }

  // Connecte les moteurs « OS » (Identity / Country / Language) au registre
  // central via leur surface publique. Non bloquant.
  try {
    await bridgeOsEngines();
  } catch (err) {
    console.error(
      "[MKA.P-MS] connexion des moteurs OS échouée:",
      (err as Error).message,
    );
  }

  // Ce que les agents ont livré entre dans la connaissance de MKA.P-MS
  // Intelligences à chaque déploiement, pas seulement dans l'historique git.
  try {
    const r = await seedLivraisons();
    if (r.nouvelles > 0) {
      console.log(`[MKA.P-MS] Intelligences : ${r.nouvelles} livraison(s) apprise(s).`);
    }
  } catch (err) {
    console.error(
      "[MKA.P-MS] apprentissage des livraisons échoué:",
      (err as Error).message,
    );
  }

  // Mémoires propres (entreprise/décisions/apprentissage) : sans ceci, ces
  // catégories restent vides pour toujours, quel que soit le travail réel.
  try {
    const r = await seedFondations();
    if (r.nouvelles > 0) {
      console.log(`[MKA.P-MS] Intelligences : ${r.nouvelles} fondation(s) de mémoire posée(s).`);
    }
  } catch (err) {
    console.error(
      "[MKA.P-MS] pose des fondations de mémoire échouée:",
      (err as Error).message,
    );
  }

  // Connaissances de la plateforme sur la publication des applications (Android, Apple, Google Play, GitHub, Railway)
  // (base de connaissances, catégorie « procedures ») : posées une fois.
  try {
    const r = await seedConnaissancesPublication();
    if (r.nouvelles > 0) {
      console.log(`[MKA.P-MS] Intelligences : ${r.nouvelles} connaissance(s) de publication (Android, Apple, GitHub, Railway) posée(s).`);
    }
  } catch (err) {
    console.error(
      "[MKA.P-MS] pose des connaissances de publication échouée:",
      (err as Error).message,
    );
  }

  // Mémoire de la boutique (SHOP) copiée dans la mémoire de l'IA principale + règles de la connexion (décision du PDG du 2 octobre 2026).
  try {
    const r = await seedConnaissancesBoutique();
    if (r.nouvelles > 0) {
      console.log(`[MKA.P-MS] Intelligences : ${r.nouvelles} connaissance(s) de la boutique posée(s).`);
    }
  } catch (err) {
    console.error(
      "[MKA.P-MS] pose des connaissances de la boutique échouée:",
      (err as Error).message,
    );
  }

  // Consignes du PDG, documents de livraison de la boutique et récit des travaux des 1er et 2 octobre 2026 : posés une fois.
  try {
    const r = await seedConnaissancesTravaux();
    if (r.nouvelles > 0) {
      console.log(`[MKA.P-MS] Intelligences : ${r.nouvelles} connaissance(s) de récit des travaux posée(s).`);
    }
  } catch (err) {
    console.error(
      "[MKA.P-MS] pose des connaissances de récit des travaux échouée:",
      (err as Error).message,
    );
  }

  // Mémoires projets, recherche, décisions et apprentissage des 1er et 2 octobre 2026 : posées une fois.
  try {
    const r = await seedSouvenirsTravaux();
    if (r.nouveaux > 0) {
      console.log(`[MKA.P-MS] Intelligences : ${r.nouveaux} souvenir(s) des travaux posé(s) (projets, recherche, décisions, apprentissage).`);
    }
  } catch (err) {
    console.error(
      "[MKA.P-MS] pose des souvenirs des travaux échouée:",
      (err as Error).message,
    );
  }

  // Centre Cyber-Électrique / Frontier OS et règles permanentes de l'engagement (demande du PDG du 9 octobre 2026 : tout intégrer en mémoire) : posés une fois.
  try {
    const r = await seedSouvenirsCentreCyberElectrique();
    if (r.nouveaux > 0) {
      console.log(`[MKA.P-MS] Intelligences : ${r.nouveaux} souvenir(s) du Centre Cyber-Électrique posé(s) (règles permanentes, périmètre décliné, projet, leçons).`);
    }
  } catch (err) {
    console.error(
      "[MKA.P-MS] pose des souvenirs du Centre Cyber-Électrique échouée:",
      (err as Error).message,
    );
  }

  // Mémoire automobile : référentiel de départ (marques, types de véhicules, familles de pièces — connaissance générale NON
  // vérifiée), puis synchronisation des marques enregistrées à la NHTSA, sans attendre (au plus une fois par mois).
  try {
    const r = await seedReferentielAutomobile();
    if (r.refusee) console.error(`[MKA.P-MS] référentiel automobile refusé : ${r.refusee}`);
    else if (r.nouvelles > 0) console.log(`[MKA.P-MS] Mémoire automobile : ${r.nouvelles} nœud(s) du référentiel posé(s), ${r.liens} lien(s).`);
    void synchroniserNhtsaSiNecessaire()
      .then((s) => {
        if (s) console.log(`[MKA.P-MS] Mémoire automobile — NHTSA : ${s.ok ? s.detail : `échec — ${s.detail}`}`);
      })
      .catch((err) => console.error("[MKA.P-MS] synchronisation NHTSA échouée:", (err as Error).message));
  } catch (err) {
    console.error(
      "[MKA.P-MS] pose du référentiel automobile échouée:",
      (err as Error).message,
    );
  }

  // Passages de pipeline réellement vérifiés (mémoire « erreurs et solutions »,
  // fédérée depuis server/resilience) : startPipeline()/recordPipelineStep()
  // existaient sans jamais avoir été appelés.
  try {
    const r = await seedPipelines();
    if (r.nouveaux > 0) {
      console.log(`[MKA.P-MS] Résilience : ${r.nouveaux} passage(s) de pipeline consigné(s).`);
    }
  } catch (err) {
    console.error(
      "[MKA.P-MS] consignation des passages de pipeline échouée:",
      (err as Error).message,
    );
  }

  // Aligne les états sur les preuves du dernier audit d'activation (jamais sur
  // une simple déclaration). Aucun audit exécuté ici : le démarrage reste court.
  try {
    const r = await reconcileEngineStatesFromEvidence();
    if (r.promus.length > 0) {
      console.log(
        `[MKA.P-MS] ${r.promus.length} moteur(s) activé(s) sur preuve d'audit : ${r.promus.join(", ")}`,
      );
    }
  } catch (err) {
    console.error(
      "[MKA.P-MS] réconciliation des états moteurs échouée:",
      (err as Error).message,
    );
  }

  // Moteurs métier : sonde réelle de leur propre domaine.
  await probeBusinessEngines();

  // Journal des modifications d'agents : relève les migrations réellement
  // appliquées en base. Sans ce relevé, le journal reposerait sur de simples
  // déclarations sans preuve.
  try {
    const { syncAppliedMigrations } = await import("./agent-changes.js");
    const r = await syncAppliedMigrations();
    if (r.nouvelles > 0) {
      console.log(
        `[MKA.P-MS] journal des modifications : ${r.nouvelles} migration(s) relevée(s) sur ${r.releve}`,
      );
    }
  } catch (err) {
    console.error(
      "[MKA.P-MS] relevé des migrations échoué:",
      (err as Error).message,
    );
  }
}

/**
 * Supervision continue. Le registre ne se rafraîchissait qu'au démarrage du
 * serveur : un moteur rétabli restait affiché en panne jusqu'au redéploiement
 * suivant, et un moteur tombé après le démarrage n'était jamais signalé.
 * Cette passe périodique fait vivre les moteurs sans intervention humaine.
 */
export async function superviseEngines(): Promise<void> {
  if (migrationFailure) {
    await heartbeat("core", "down", {
      message: `Échec des migrations au démarrage : ${migrationFailure}`,
    });
  }
  try {
    await bridgeOsEngines();
  } catch (err) {
    console.error("[MKA.P-MS] supervision OS échouée:", (err as Error).message);
  }
  await probeContractEngines();
  await probeBusinessEngines();
}
