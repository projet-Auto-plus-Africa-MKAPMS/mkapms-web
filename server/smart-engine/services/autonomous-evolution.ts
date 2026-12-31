/**
 * Partie 16 — Évolution autonome (sous validation humaine)
 *
 * Le Système Intelligent observe la plateforme (qualité, alertes,
 * optimisations) et **génère automatiquement des propositions d'évolution**.
 * Ces propositions sont déposées en PRÉPRODUCTION (Partie 13) au statut
 * `brouillon` : elles ne sont JAMAIS appliquées seules. Elles suivent ensuite
 * le cycle test → attente de validation → approbation humaine → intégration.
 *
 * Le système ne prend aucune décision définitive : il analyse, propose et
 * prépare ; l'humain valide.
 *
 * Module additif : il n'écrit que dans `smart_staging` (Partie 13) et ne
 * modifie aucune donnée métier.
 */
import { db } from "../../db.js";
import { and, desc, eq, gte, inArray, notInArray, sql } from "drizzle-orm";
import { smartQualityAudits, smartStaging, smartAlerts } from "../schema.js";
import { createStagingItem, stagingExecution, type StagingType } from "./preproduction.js";
import { logActivity } from "./activity-log.js";

type EvolutionQuery = Pick<typeof db, "select">;

interface ProposalDraft {
  type: StagingType;
  title: string;
  description: string;
  riskNote?: string;
  sourceAlert?: { id: number; createdAt: Date | null };
}

/**
 * Analyse les données du Smart Engine et déduit des propositions d'évolution.
 * Aucune écriture ici : fonction pure de suggestion.
 */
async function buildProposals(executor: EvolutionQuery): Promise<ProposalDraft[]> {
  const proposals: ProposalDraft[] = [];

  // 1. À partir des derniers audits qualité faibles/moyens.
  const audits = await executor
    .select()
    .from(smartQualityAudits)
    .orderBy(desc(smartQualityAudits.createdAt))
    .limit(24);

  // On garde le dernier audit par catégorie.
  const seenCat = new Set<string>();
  for (const a of audits) {
    if (seenCat.has(a.category)) continue;
    seenCat.add(a.category);
    if (a.status === "bon") continue;
    proposals.push({
      type: "optimisation",
      title: `Améliorer la qualité : ${a.category} (score ${a.score}/100)`,
      description:
        a.recommendation ??
        `Le domaine « ${a.category} » a un score de ${a.score}/100. ${a.headline}`,
      riskNote: "Amélioration additive proposée automatiquement — à valider.",
    });
  }

  // 2. À partir des alertes non résolues importantes/critiques.
  const alerts = await executor
    .select()
    .from(smartAlerts)
    .where(inArray(smartAlerts.status, ["open", "acknowledged"]))
    .orderBy(desc(smartAlerts.createdAt))
    .limit(20);

  for (const al of alerts) {
    if (al.severity !== "important" && al.severity !== "critical") continue;
    proposals.push({
      type: "correction",
      sourceAlert: { id: al.id, createdAt: al.createdAt },
      title: `Traiter l'alerte : ${al.title}`,
      description: al.description ?? "Alerte importante détectée par le Système Intelligent.",
      riskNote: "Correction proposée automatiquement — à valider avant application.",
    });
  }

  return proposals;
}

/**
 * Dépose chaque alerte source une seule fois, sans la considérer résolue.
 * Les anciennes propositions sans ID sont rapprochées uniquement sur texte
 * exact et chronologie compatible ; une intégration ancienne sans preuve
 * n'empêche pas un nouvel examen. Une nouvelle alerte (nouvel ID) peut
 * toujours produire une proposition, même avec le même titre.
 */
export async function generateEvolutionProposals() {
  const { analysed, created } = await db.transaction(async (tx) => {
    // Toutes les entrées de génération (cron, audit, clic PDG) sont sérialisées.
    await tx.execute(sql`SELECT pg_advisory_xact_lock(734927)`);
    const drafts = await buildProposals(tx);
    let created = 0;
    for (const d of drafts) {
      const title = d.title.slice(0, 240);
      if (d.sourceAlert) {
        const source = d.sourceAlert;
        const [exact] = await tx.select({ id: smartStaging.id }).from(smartStaging)
          .where(and(eq(smartStaging.origin, "evolution_autonome"),
            sql`${smartStaging.metadata}->>'sourceAlertId' = ${String(source.id)}`))
          .limit(1);
        if (exact) continue;

        // Compatibilité avec l'historique généré avant l'ajout de l'ID source.
        // Une ancienne proposition antérieure à l'alerte ne couvre jamais
        // cette nouvelle occurrence.
        if (source.createdAt) {
          const legacy = await tx.select({ id: smartStaging.id, status: smartStaging.status })
            .from(smartStaging).where(and(
              eq(smartStaging.origin, "evolution_autonome"),
              eq(smartStaging.type, "correction"),
              sql`${smartStaging.metadata}->>'origin' = 'evolution_autonome'`,
              sql`${smartStaging.metadata}->>'sourceAlertId' IS NULL`,
              eq(smartStaging.title, title),
              eq(smartStaging.description, d.description),
              gte(smartStaging.createdAt, source.createdAt),
            ));
          const integrated = legacy.filter(row => row.status === "integre");
          if (legacy.some(row => row.status !== "integre")) continue;
          if (integrated.length) {
            const executions = await stagingExecution(integrated.map(row => row.id), tx);
            if (integrated.some(row => executions.get(row.id)?.canIntegrate)) continue;
          }
        }
      } else {
        // Les audits qualité sont périodiques : garder la déduplication d'un
        // problème déjà en cours, sans limite arbitraire de 300 lignes.
        const [active] = await tx.select({ id: smartStaging.id }).from(smartStaging)
          .where(and(eq(smartStaging.title, title),
            notInArray(smartStaging.status, ["rejete", "integre"])))
          .limit(1);
        if (active) continue;
      }
      await createStagingItem({
        type: d.type,
        title,
        description: d.description,
        riskNote: d.riskNote,
        metadata: { origin: "evolution_autonome", ...(d.sourceAlert
          ? { sourceAlertId: d.sourceAlert.id } : {}) },
      }, tx);
      created += 1;
    }
    return { analysed: drafts.length, created };
  });

  try {
    await logActivity({
      action: "evolution_autonome",
      result: `${created} proposition(s) d'évolution déposée(s) en préproduction (en attente de validation).`,
      proposedDecision: "À tester puis valider par un humain.",
    });
  } catch {
    /* isolé */
  }

  return { analysed, created };
}
