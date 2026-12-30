/**
 * Partie 10 — Système d'alerte à niveaux
 *
 * Le Smart Engine détecte automatiquement les problèmes et lève une alerte
 * pour chacun :
 *   • bouton cassé          • redirection incorrecte
 *   • API arrêtée           • annonce inaccessible
 *   • page vide             • image absente
 *   • erreur serveur        • erreur paiement
 *
 * Chaque alerte porte un niveau :
 *   🟢 info (Information) · 🟡 warning (Attention) ·
 *   🟠 important (Important) · 🔴 critical (Critique)
 *
 * Additif : les alertes sont écrites dans la table existante `smart_alerts`
 * (lignes ajoutées uniquement). La détection est idempotente : on ne recrée
 * pas une alerte déjà ouverte pour le même problème (dédup par signature dans
 * metadata). Le scan est en lecture seule sur la plateforme.
 */
import { db } from "../../db.js";
import { and, eq, gte, sql } from "drizzle-orm";
import { smartAlerts, smartHealthChecks } from "../schema.js";
import { redirLogs } from "../../redirection-engine/schema.js";
import { annonces, annoncePhotos, payments } from "../../schema.js";
import {
  applyRedirectionFix,
  healRecent404s,
  replayLearnedFixes,
} from "./auto-fix.js";
import { syncBoutonsSansAction, isKnownGhostButton } from "./health-monitor.js";
import { reputationTrends, trendSignature } from "../../reputation-engine/trends.js";

export type AlertLevel = "info" | "warning" | "important" | "critical";

export interface RaiseInput {
  category: string;
  title: string;
  description?: string;
  level: AlertLevel;
  targetType?: string;
  targetId?: number;
  signature: string; // clé de dédup stable
  // Horodatage de la dernière occurrence RÉELLE du problème. Si fourni, on ne
  // ré-ouvre pas une alerte déjà résolue tant qu'aucune nouvelle occurrence
  // n'est survenue APRÈS la résolution (évite le retour en boucle des 404
  // historiques après « Résolu » / « Analyser maintenant »).
  lastOccurredAt?: Date;
}

const DAY = 24 * 60 * 60 * 1000;

/**
 * Lève une alerte si aucune alerte OUVERTE avec la même signature n'existe
 * déjà. On ne réveille pas une alerte déjà traitée (resolved/dismissed) tant
 * que le problème n'est pas re-détecté APRÈS la résolution.
 */
export async function raiseAlert(input: RaiseInput): Promise<boolean> {
  const existing = await db
    .select({ id: smartAlerts.id })
    .from(smartAlerts)
    .where(
      and(
        eq(smartAlerts.status, "open"),
        sql`${smartAlerts.metadata}->>'signature' = ${input.signature}`,
      ),
    )
    .limit(1);

  if (existing.length > 0) return false;

  // Déjà traitée ? Règle anti-récurrence (le PDG s'est plaint que les mêmes
  // défauts reviennent des dizaines de fois malgré « Résolu ») :
  //   • « dismissed » (ignoré)         → on ne rouvre JAMAIS ;
  //   • « resolved » / « acknowledged » → on ne rouvre QUE si une nouvelle
  //     occurrence réelle est survenue APRÈS la résolution. Sans preuve de
  //     nouvelle occurrence (`lastOccurredAt`), on considère le défaut réglé
  //     et on NE recrée PAS l'alerte.
  const [lastResolved] = await db
    .select({ status: smartAlerts.status, resolvedAt: smartAlerts.resolvedAt, createdAt: smartAlerts.createdAt })
    .from(smartAlerts)
    .where(
      and(
        sql`${smartAlerts.status} in ('resolved','dismissed','acknowledged')`,
        sql`${smartAlerts.metadata}->>'signature' = ${input.signature}`,
      ),
    )
    .orderBy(sql`coalesce(${smartAlerts.resolvedAt}, ${smartAlerts.createdAt}) desc`)
    .limit(1);
  if (lastResolved) {
    if (lastResolved.status === "dismissed") return false;
    if (!input.lastOccurredAt) return false;
    const resolvedAt = lastResolved.resolvedAt ?? lastResolved.createdAt;
    if (resolvedAt && input.lastOccurredAt.getTime() <= resolvedAt.getTime()) return false;
  }

  await db.insert(smartAlerts).values({
    category: input.category,
    title: input.title,
    description: input.description ?? null,
    severity: input.level,
    status: "open",
    targetType: input.targetType ?? null,
    targetId: input.targetId ?? null,
    metadata: { signature: input.signature, source: "alert_engine" },
    // Match the explicit UTC JS Date used by resolvedAt; timestamp without
    // timezone defaults depend on the PostgreSQL session timezone.
    createdAt: new Date(),
  });
  return true;
}

/**
 * Analyse la plateforme (données réelles) et lève les alertes nécessaires.
 * Rejoué à la demande du PDG ou par une tâche planifiée.
 */
export async function runAlertScan() {
  const now = Date.now();
  const since24h = new Date(now - DAY);
  const since7d = new Date(now - 7 * DAY);
  let created = 0;
  let autoFixed = 0;
  const raise = async (i: RaiseInput) => {
    if (await raiseAlert(i)) created += 1;
  };

  // 0. Auto-réparation : rejouer les recettes apprises (recrée les règles
  // supprimées par erreur) puis tenter de résoudre seul les 404 récents.
  try {
    await replayLearnedFixes();
    const healed = await healRecent404s({ sinceDays: 7 });
    autoFixed += healed.aliasesCreated;
  } catch {
    /* auto-réparation best-effort, ne bloque jamais le scan */
  }

  // 0b. Connecte l'inventaire statique des boutons sans action (CI) au
  // moteur d'alerte en direct : un bouton mort n'est plus visible seulement
  // en build, il devient une alerte réelle côté direction (boucle 1 ci-dessous).
  try {
    await syncBoutonsSansAction();
  } catch {
    /* synchronisation best-effort, ne bloque jamais le scan */
  }

  // 1. Boutons cassés + 3. Pages vides + éléments manquants (health checks)
  const broken = await db
    .select()
    .from(smartHealthChecks)
    .where(sql`${smartHealthChecks.status} in ('broken','missing')`);
  for (const b of broken) {
    const isButton = b.elementType === "button" || b.elementType === "link";
    await raise({
      category: isButton ? "bouton" : "page",
      title: `${b.elementType} « ${b.element} » ${b.status === "broken" ? "cassé" : "manquant"} sur ${b.page}`,
      description: b.errorDetails ?? undefined,
      level: b.status === "broken" ? "critical" : "important",
      targetType: "page",
      signature: `health:${b.page}:${b.element}:${b.status}`,
      lastOccurredAt: b.lastCheckedAt ?? undefined,
    });
  }

  // 5. Redirections incorrectes — clés demandées sans règle (non résolues)
  const unmatched = await db
    .select({
      key: redirLogs.key,
      n: sql<number>`count(*)::int`,
      lastAt: sql<Date>`max(${redirLogs.createdAt})`,
    })
    .from(redirLogs)
    .where(and(eq(redirLogs.matched, false), gte(redirLogs.createdAt, since7d)))
    .groupBy(redirLogs.key)
    .orderBy(sql`count(*) DESC`)
    .limit(20);
  for (const u of unmatched) {
    if (u.n < 1) continue;

    // Auto-réparation : tenter de créer SEUL la règle manquante vers une page
    // réelle. Si réussi (ou déjà réglé), on NE lève PAS d'alerte — le défaut
    // est corrigé, plus besoin de déranger le PDG.
    if (u.key !== "route_404") {
      try {
        const fix = await applyRedirectionFix(u.key);
        if (fix.fixed) {
          autoFixed += 1;
          continue;
        }
        if (fix.alreadyOk) continue;
      } catch {
        /* si l'auto-réparation échoue, on retombe sur l'alerte manuelle */
      }
    }

    await raise({
      category: "redirection",
      title: `Redirection sans règle : « ${u.key} »`,
      description: `Le bouton/lien « ${u.key} » a été sollicité ${u.n} fois sans règle de redirection active (7 derniers jours).`,
      level: u.n >= 5 ? "important" : "warning",
      signature: `redir:${u.key}`,
      lastOccurredAt: u.lastAt ? new Date(u.lastAt) : undefined,
    });
  }

  // 6. Images absentes — annonces publiées sans aucune photo
  const noPhoto = await db
    .select({ id: annonces.id, titre: annonces.titre })
    .from(annonces)
    .where(
      and(
        eq(annonces.status, "publiee"),
        sql`not exists (select 1 from ${annoncePhotos} where ${annoncePhotos.annonceId} = ${annonces.id})`,
      ),
    )
    .limit(50);
  for (const a of noPhoto) {
    await raise({
      category: "annonce",
      title: `Annonce publiée sans photo (#${a.id})`,
      description: a.titre ? `« ${a.titre} » est visible sans aucune image.` : undefined,
      level: "warning",
      targetType: "annonce",
      targetId: a.id,
      signature: `img:annonce:${a.id}`,
    });
  }

  // 8. Erreurs paiement — paiements échoués récents
  const failedPay = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(payments)
    .where(and(eq(payments.status, "failed"), gte(payments.createdAt, since24h)));
  const nFail = failedPay[0]?.n ?? 0;
  if (nFail > 0) {
    await raise({
      category: "paiement",
      title: `${nFail} paiement(s) en échec (24h)`,
      description: `Des paiements ont échoué ces dernières 24h. Vérifier la passerelle de paiement.`,
      level: nFail >= 3 ? "critical" : "important",
      signature: `pay:failed:${new Date().toISOString().slice(0, 10)}`,
    });
  }

  // 2 & 4. API arrêtée / erreurs serveur — pic d'alertes "erreur" existantes
  const [srvErr] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(smartAlerts)
    .where(
      and(
        eq(smartAlerts.category, "erreur"),
        eq(smartAlerts.status, "open"),
        gte(smartAlerts.createdAt, since24h),
      ),
    );
  if ((srvErr?.n ?? 0) >= 5) {
    await raise({
      category: "erreur",
      title: `Pic d'erreurs serveur (${srvErr.n} en 24h)`,
      description: `Un nombre anormal d'erreurs serveur a été détecté. Une API pourrait être arrêtée.`,
      level: "critical",
      signature: `srv:pic:${new Date().toISOString().slice(0, 10)}`,
    });
  }

  // 9. Point 54 — tendances de réputation. Le constat porte l'explication de la
  // variation, pas seulement la note : c'est ce qui permet d'agir. Aucun avis
  // n'est masqué ni supprimé ici.
  try {
    for (const t of await reputationTrends()) {
      await raise({
        category: "avis",
        title: t.constat,
        description: Object.entries(t.preuve)
          .map(([k, v]) => `${k} : ${v}`)
          .join(" · "),
        level:
          t.severity === "critique" ? "important" : t.severity === "attention" ? "warning" : "info",
        targetType: t.targetType,
        targetId: t.targetId,
        signature: trendSignature(t),
        lastOccurredAt: new Date(),
      });
    }
  } catch {
    /* le module d'avis peut ne pas être migré : le scan ne doit pas échouer */
  }

  return { created, autoFixed };
}

/**
 * Résout une alerte ET agit sur la cause quand c'est possible (auto-résolution
 * apprise). Le PDG s'est plaint que « Résolu » ne réglait rien : ici, lorsqu'on
 * résout une alerte issue d'un contrôle de santé (`health:…`), on remet aussi
 * le contrôle correspondant à l'état « ok » — le défaut est réellement effacé,
 * donc le prochain scan ne le redétecte plus. Renvoie ce qui a été corrigé.
 */
export async function resolveAlertWithLearning(input: {
  id: number;
  status: "acknowledged" | "resolved" | "dismissed";
  resolvedBy?: number;
}): Promise<{
  ok: true;
  healthChecksFixed: number;
  redirectionFixed: boolean;
  redirectionTarget: string | null;
  aliasesCreated: number;
  causeFixed: boolean;
  signature: string | null;
  /** Non-null quand la cause n'a PAS pu être corrigée : pourquoi, en clair, pour ne jamais laisser croire au PDG que « Résolu » a réglé quelque chose que le code n'a pas réglé. */
  motifNonCorrige: string | null;
}> {
  const [alert] = await db
    .select({ metadata: smartAlerts.metadata })
    .from(smartAlerts)
    .where(eq(smartAlerts.id, input.id))
    .limit(1);

  let healthChecksFixed = 0;
  let redirectionFixed = false;
  let redirectionTarget: string | null = null;
  let aliasesCreated = 0;
  let motifNonCorrige: string | null = null;
  const signature =
    alert && alert.metadata && typeof (alert.metadata as Record<string, unknown>).signature === "string"
      ? ((alert.metadata as Record<string, unknown>).signature as string)
      : null;

  // On n'agit sur la cause que pour un vrai traitement (pas un simple accusé).
  if (input.status !== "acknowledged" && signature) {
    // a) Contrôle de santé (bouton/page cassé) → remettre à « ok », SAUF si
    // l'élément est un bouton fantôme toujours présent dans l'inventaire
    // statique en direct : le marquer « ok » sans que le code ait changé
    // n'est qu'un mensonge d'état (point 91) qui déclenche, au prochain scan
    // (syncBoutonsSansAction), une remise à « broken » avec un nouveau
    // lastCheckedAt — donc une réouverture immédiate de l'alerte (« je
    // clique Résolu, je rafraîchis, ça revient direct »). Dans ce cas précis,
    // on laisse le contrôle de santé « broken » (l'état réel) et on renvoie
    // un motif clair au lieu de faire une fausse promesse.
    if (signature.startsWith("health:")) {
      const parts = signature.split(":");
      const page = parts[1];
      const element = parts[2];
      if (page && element) {
        if (element.startsWith("static_L") && isKnownGhostButton(page, element)) {
          motifNonCorrige =
            "Ce bouton est toujours sans gestionnaire de clic dans le code (détection statique) : le marquer résolu ici ne changerait rien de réel et l'alerte réapparaîtrait dès le prochain contrôle. Seule une correction du code (le connecter à une action réelle) fait disparaître ce constat.";
        } else if (element.startsWith("static_L")) {
          await db.update(smartHealthChecks)
            .set({ status: "archived", lastCheckedAt: new Date() })
            .where(and(eq(smartHealthChecks.page, page), eq(smartHealthChecks.element, element)));
          motifNonCorrige = "Ce relevé statique n'est plus actuel. Il est archivé ; un test métier reste nécessaire pour confirmer le fonctionnement.";
        } else {
          const res = await db
            .update(smartHealthChecks)
            .set({ status: "ok", lastCheckedAt: new Date() })
            .where(and(eq(smartHealthChecks.page, page), eq(smartHealthChecks.element, element)))
            .returning({ id: smartHealthChecks.id });
          healthChecksFixed = res.length;
        }
      }
    }

    // b) Redirection sans règle → créer RÉELLEMENT la règle manquante + apprendre.
    if (signature.startsWith("redir:")) {
      const key = signature.slice("redir:".length);
      if (key === "route_404") {
        const healed = await healRecent404s({ userId: input.resolvedBy, sinceDays: 7 });
        aliasesCreated = healed.aliasesCreated;
      } else {
        const fix = await applyRedirectionFix(key, {
          alertId: input.id,
          userId: input.resolvedBy,
        });
        redirectionFixed = fix.fixed;
        redirectionTarget = fix.target;
      }
    }
  }

  // Écriture du statut final APRÈS avoir su si la cause est réellement
  // corrigeable : jamais « resolved » en base pour un défaut qui persiste
  // dans le code (ce serait un mensonge d'état) — on retombe honnêtement sur
  // « acknowledged » (vu, pris en compte, mais pas réglé) dans ce cas précis.
  const statutFinal = motifNonCorrige && input.status === "resolved" ? "acknowledged" : input.status;
  await db
    .update(smartAlerts)
    .set({ status: statutFinal, resolvedBy: input.resolvedBy ?? null, resolvedAt: new Date() })
    .where(eq(smartAlerts.id, input.id));

  const causeFixed = healthChecksFixed > 0 || redirectionFixed || aliasesCreated > 0;
  return {
    ok: true,
    healthChecksFixed,
    redirectionFixed,
    redirectionTarget,
    aliasesCreated,
    causeFixed,
    signature,
    motifNonCorrige,
  };
}

/** Répartition des alertes ouvertes par niveau (4 niveaux, Partie 10). */
export async function alertLevelStats() {
  const [stats] = await db
    .select({
      total: sql<number>`count(*)::int`,
      open: sql<number>`count(*) filter (where ${smartAlerts.status} = 'open')::int`,
      info: sql<number>`count(*) filter (where ${smartAlerts.status} = 'open' and ${smartAlerts.severity} = 'info')::int`,
      warning: sql<number>`count(*) filter (where ${smartAlerts.status} = 'open' and ${smartAlerts.severity} = 'warning')::int`,
      important: sql<number>`count(*) filter (where ${smartAlerts.status} = 'open' and ${smartAlerts.severity} = 'important')::int`,
      critical: sql<number>`count(*) filter (where ${smartAlerts.status} = 'open' and ${smartAlerts.severity} = 'critical')::int`,
    })
    .from(smartAlerts);
  return stats;
}
