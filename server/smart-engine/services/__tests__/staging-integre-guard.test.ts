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
import { and, eq } from "drizzle-orm";
import { db } from "../../../db.js";
import { smartStaging, smartActionTasks } from "../../schema.js";
import { createStagingItem, transitionStaging } from "../preproduction.js";
import { closeActionTask } from "../action-tasks.js";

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

  await closeActionTask(tache2!.id, "termine", acteurTest, "Réalisée manuellement par la direction (test).");

  const integre2 = await transitionStaging(item2.id, "integre", acteurTest);
  verif(
    "3. (cas 2) une fois la tâche terminée manuellement, « intégré » est enfin accepté",
    integre2?.status === "integre",
  );

  // Nettoyage.
  await db.delete(smartActionTasks).where(eq(smartActionTasks.sourceId, item2.id));
  await db.delete(smartStaging).where(eq(smartStaging.id, item2.id));

  console.log(`\n${ok}/${total} vérifications réussies.`);
  if (ok !== total) process.exitCode = 1;
}

main().catch((e) => {
  console.error("ÉCHEC INATTENDU :", e);
  process.exitCode = 1;
});
