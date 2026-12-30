/**
 * « Marquer intégré » ne doit jamais mentir sur ce qui a été fait.
 *
 * Constat direction (18/09, captures d'écran) : 667 propositions d'évolution
 * étaient passées « intégré » via ce bouton, alors que la quasi-totalité des
 * corrections de boutons n'ont aucun exécuteur automatique et restent
 * honnêtement « manuel_requis » côté Centre d'Actions — rien n'empêchait de
 * cliquer « intégré » quand même. Ce test vérifie que transitionStaging()
 * refuse maintenant cette transition tant que l'exécution réelle n'est pas un
 * succès (« termine »), et l'autorise dès qu'un exécuteur réel existe et
 * réussit.
 *
 * Nécessite une base de données accessible (voir DATABASE_URL) — non exécuté
 * en environnement sans accès réseau à Postgres, voir le rapport de ce lot.
 *
 * Lancement : npx tsx server/smart-engine/services/__tests__/staging-integre-guard.test.ts
 */
import assert from "node:assert/strict";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "../../../db.js";
import { smartStaging, smartActionTasks, smartActionSteps } from "../../schema.js";
import { createStagingItem, transitionStaging, listStaging } from "../preproduction.js";
import { closeActionTask, createActionTask } from "../action-tasks.js";

const fixtureUrl = new URL(process.env.TEST_DATABASE_URL || 'postgresql://invalid/');
assert.equal(process.env.TEST_DATABASE_URL, process.env.DATABASE_URL, "Base de test explicite requise");
assert.ok(["localhost", "127.0.0.1"].includes(fixtureUrl.hostname) && fixtureUrl.pathname === "/test_staging_workflow", "Base PostgreSQL jetable requise");

let ok = 0;
let total = 0;
function verif(nom: string, condition: boolean) {
  total++;
  if (condition) ok++;
  else console.error(`ÉCHEC : ${nom}`);
  assert.ok(condition, nom);
}

async function main() {
  // ── Cas 1 : une correction sans exécuteur automatique (le cas réel des
  // boutons cassés) ne peut jamais être marquée « intégré » après approbation.
  const item = await createStagingItem({
    type: "correction",
    title: `__test_integre_guard__ ${Date.now()}`,
    description: "Test — jamais une vraie proposition de la plateforme.",
    metadata: { origin: "test" },
  });

  const acteurTest = 999999;
  const approuve = await transitionStaging(item.id, "approuve", acteurTest);
  verif("1. l'approbation crée bien une tâche et mémorise son résultat réel", typeof approuve?.metadata?.executionStatus === "string");
  verif(
    "1. sans exécuteur pour ce type d'action, le résultat mémorisé est « manuel_requis » (honnête)",
    approuve?.metadata?.executionStatus === "manuel_requis",
  );

  await assert.rejects(
    () => transitionStaging(item.id, "integre", acteurTest),
    /Impossible de marquer « intégré »/,
    "2. transitionStaging refuse de marquer « intégré » une proposition dont l'exécution n'a pas réellement réussi",
  );
  ok++; total++; // assert.rejects a déjà vérifié — comptabilisé pour le résumé.

  const [apres] = await db.select({ status: smartStaging.status }).from(smartStaging).where(eq(smartStaging.id, item.id)).limit(1);
  verif("2. le statut reste « approuve », jamais forcé à « intégré » malgré la tentative", apres?.status === "approuve");

  // Nettoyage.
  await db.delete(smartActionTasks).where(eq(smartActionTasks.sourceId, item.id));
  await db.delete(smartStaging).where(eq(smartStaging.id, item.id));

  // ── Cas 2 : une fois la tâche RÉELLEMENT terminée à la main par un humain
  // (bouton « Marquer réalisée » du Centre d'Actions, closeActionTask), la
  // proposition correspondante doit enfin pouvoir être marquée « intégré » —
  // sinon une correction sans exécuteur automatique (le cas réel) resterait
  // bloquée pour toujours même après avoir été vérifiée et close par un humain.
  const item2 = await createStagingItem({
    type: "correction",
    title: `__test_integre_guard_manuel__ ${Date.now()}`,
    description: "Test — jamais une vraie proposition de la plateforme.",
    metadata: { origin: "test" },
  });
  const approuve2 = await transitionStaging(item2.id, "approuve", acteurTest);
  verif(
    "3. (cas 2) sans exécuteur, le résultat mémorisé à l'approbation est aussi « manuel_requis »",
    approuve2?.metadata?.executionStatus === "manuel_requis",
  );

  const [tache2] = await db
    .select({ id: smartActionTasks.id })
    .from(smartActionTasks)
    .where(and(eq(smartActionTasks.source, "staging"), eq(smartActionTasks.sourceId, item2.id)))
    .limit(1);
  verif("3. (cas 2) la tâche traçable du Centre d'Actions existe bien", typeof tache2?.id === "number");

  const listBefore = await listStaging(200, "approuve");
  const linkedBefore = listBefore.find(row => row.id === item2.id);
  verif("3. la liste approuvée lie la tâche réelle et interdit l’intégration", linkedBefore?.execution?.taskId === tache2.id && !linkedBefore?.execution?.canIntegrate);
  await assert.rejects(() => closeActionTask(tache2.id, "termine", acteurTest), /preuve/);
  await assert.rejects(() => closeActionTask(tache2.id, "termine", acteurTest, "Réalisée manuellement par la direction (test)."), /preuve/);
  await assert.rejects(() => closeActionTask(tache2.id, "termine", acteurTest, "Fixture : correction du lien /test sans vérification."), /preuve/);
  await closeActionTask(tache2.id, "termine", acteurTest, "Correctif : correction du lien /test en fixture.\nVérification : contrôle HTTP 200 et navigation vérifiés, référence test-3.");
  const listAfter = await listStaging(200, "approuve");
  const linkedAfter = listAfter.find(row => row.id === item2.id);
  verif("3. le statut réel après clôture manuelle remplace l'instantané périmé sans le réécrire", linkedAfter?.metadata?.executionStatus === "manuel_requis" && linkedAfter.execution?.canIntegrate === true && linkedAfter.execution.verification === "manual");
  const [closedTask] = await db.select().from(smartActionTasks).where(eq(smartActionTasks.id, tache2.id));
  verif("3. la déclaration ne crée pas une vérification automatique", closedTask.verifiedAt === null);
  await assert.rejects(() => closeActionTask(tache2.id, "termine", acteurTest, "Fixture : deuxième déclaration interdite."), /déjà clôturée/);

  const integre2 = await transitionStaging(item2.id, "integre", acteurTest);
  verif(
    "3. (cas 2) une fois la tâche terminée manuellement, « intégré » est enfin accepté",
    integre2?.status === "integre",
  );

  // Nettoyage.
  await db.delete(smartActionTasks).where(eq(smartActionTasks.sourceId, item2.id));
  await db.delete(smartStaging).where(eq(smartStaging.id, item2.id));

  // Legacy snapshot and fake verifiedAt alone must not certify a correction.
  const legacy = await createStagingItem({ type: "correction", title: "__test_staging_legacy__", metadata: { executionStatus: "termine" } });
  await db.update(smartStaging).set({ status: "approuve" }).where(eq(smartStaging.id, legacy.id));
  await assert.rejects(() => transitionStaging(legacy.id, "integre", acteurTest), /Impossible/);
  const oldTask = await createActionTask({ source: "staging", sourceId: legacy.id, actionType: "manuel:correction", title: legacy.title });
  await db.update(smartActionTasks).set({ status: "termine", verifiedAt: new Date() }).where(eq(smartActionTasks.id, oldTask.id));
  await db.insert(smartActionSteps).values({ taskId: oldTask.id, step: "termine", status: "info", detail: "Réalisée manuellement par la direction." });
  const historical = (await listStaging(200, "approuve")).find(row => row.id === legacy.id);
  verif("4. ancien verifiedAt manuel sans preuve n'est pas présenté comme vérification", historical?.execution?.verification === null && historical.execution.canIntegrate === false);
  await assert.rejects(() => transitionStaging(legacy.id, "integre", acteurTest), /Impossible/);
  await db.delete(smartActionSteps).where(eq(smartActionSteps.taskId, oldTask.id));
  await db.delete(smartActionTasks).where(eq(smartActionTasks.id, oldTask.id));
  await db.delete(smartStaging).where(eq(smartStaging.id, legacy.id));

  // 23 anciennes propositions approuvées parmi plus de 100 historiques intégrées.
  const stamp = Date.now();
  const oldRows = await db.insert(smartStaging).values(Array.from({ length: 23 }, (_, i) => ({
    type: "correction" as const, title: `__test_staging_23_${stamp}_${i}`, status: "approuve" as const, createdAt: new Date("2001-01-01"),
  }))).returning({ id: smartStaging.id });
  const newRows = await db.insert(smartStaging).values(Array.from({ length: 110 }, (_, i) => ({
    type: "correction" as const, title: `__test_staging_history_${stamp}_${i}`, status: "integre" as const, createdAt: new Date("2002-01-01"),
  }))).returning({ id: smartStaging.id });
  const allApproved = await listStaging(100, "approuve");
  verif("5. le filtre serveur retrouve les 23 propositions même derrière plus de 100 intégrées", oldRows.every(row => allApproved.some(item => item.id === row.id)));
  const firstPage=await listStaging(10, "approuve", 0), secondPage=await listStaging(10, "approuve", 10);
  verif("5. pagination stable sans doublon", firstPage.length===10&&secondPage.length===10&&firstPage.every(row=>!secondPage.some(item=>item.id===row.id)));
  await db.delete(smartStaging).where(inArray(smartStaging.id,[...oldRows,...newRows].map(row=>row.id)));

  console.log(`\n${ok}/${total} vérifications réussies.`);
  if (ok !== total) process.exitCode = 1;
}

main().catch((e) => {
  console.error("ÉCHEC INATTENDU :", e);
  process.exitCode = 1;
});
