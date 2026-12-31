/**
 * Régression : un même constat ne doit pas revenir après intégration,
 * mais une nouvelle occurrence ne doit jamais être masquée.
 * Base PostgreSQL locale jetable uniquement.
 */
import assert from "node:assert/strict";
import { eq, sql } from "drizzle-orm";
import { db, pool } from "../../../db.js";
import { smartAlerts, smartStaging, smartActionTasks, smartActionSteps } from "../../schema.js";
import { generateEvolutionProposals } from "../autonomous-evolution.js";

const target = new URL(process.env.DATABASE_URL ?? "postgresql://invalid/invalid");
assert.ok(["localhost", "127.0.0.1"].includes(target.hostname) &&
  target.pathname === "/test_evolution_dedup", "Base de test locale jetable requise.");

const title = "__fixture_evolution_exact__";
const titleOf = (t: string) => `Traiter l'alerte : ${t}`.slice(0, 240);
const day = (n: number) => new Date(Date.UTC(2026, 11, n));

async function alert(t: string, description: string, createdAt: Date) {
  const [row] = await db.insert(smartAlerts).values({
    title: t, category: "bouton", description, createdAt,
    severity: "critical", status: "acknowledged",
  }).returning();
  return row;
}
async function legacy(t: string, description: string, createdAt: Date,
  status: "integre" | "brouillon" | "rejete") {
  const [row] = await db.insert(smartStaging).values({
    title: titleOf(t), description, type: "correction",
    status, createdAt, metadata: { origin: "evolution_autonome" },
  }).returning();
  return row;
}
async function bySource(id: number) {
  return db.select().from(smartStaging)
    .where(sql`${smartStaging.metadata}->>'sourceAlertId' = ${String(id)}`);
}
async function main() {
  const historic = await alert(title, "ancien constat", day(1));
  const proved = await legacy(title, "ancien constat", day(2), "integre");
  const [task] = await db.insert(smartActionTasks).values({
    source: "staging", sourceId: proved.id, title: proved.title,
    actionType: "manuel:correction", status: "termine", signature: "fixture:evolution:proved",
  }).returning();
  await db.insert(smartActionSteps).values({
    taskId: task.id, step: "termine", status: "info",
    detail: "Fixture : correction et vérification humaine.",
    evidence: { verification: "human_declaration" },
  });
  const unproved = await alert(title + "_sans_preuve", "constat", day(1));
  await legacy(unproved.title, "constat", day(2), "integre");
  const active = await alert(title + "_actif", "constat", day(1));
  const activeRow = await legacy(active.title, "constat", day(2), "brouillon");
  // Sortir délibérément les lignes historiques des 300 dernières.
  await db.insert(smartStaging).values(Array.from({ length: 310 }, (_, i) => ({
    title: `__fixture_evolution_history_${i}`, type: "optimisation" as const,
    status: "integre" as const, createdAt: day(3),
  })));
  const rejected = await alert(title + "_rejete", "constat", day(1));
  const rejectedRow = await legacy(rejected.title, "constat", day(2), "rejete");
  // Même titre et texte, mais nouvelle occurrence postérieure à l'intégration.
  const recurrence = await alert(title, "ancien constat", day(4));
  // Même titre et autre constat : ce n'est pas le même signal.
  const changed = await alert(title, "nouveau constat", day(5));
  const longTitle = title + "x".repeat(220);
  const long = await alert(longTitle, "long", day(5));
  // Deux déclencheurs simultanés, comme audit + cron.
  await Promise.all([generateEvolutionProposals(), generateEvolutionProposals()]);
  assert.equal((await bySource(historic.id)).length, 0, "ancienne intégration prouvée retrouvée >300");
  assert.equal((await bySource(active.id)).length, 0, "brouillon historique conservé >300");
  assert.equal((await bySource(rejected.id)).length, 0, "rejet humain conservé");
  for (const a of [unproved, recurrence, changed, long]) {
    const rows = await bySource(a.id);
    assert.equal(rows.length, 1, "une seule proposition pour "+a.id);
    assert.equal(rows[0].status, "brouillon");
    assert.equal(rows[0].title, titleOf(a.title));
    assert.equal(rows[0].description, a.description);
  }
  const [r] = await bySource(recurrence.id);
  // Même ID source après un rejet ne doit pas se recréer.
  await db.update(smartStaging).set({status:"rejete"}).where(eq(smartStaging.id,r.id));
  const newer = await alert(title, "ancien constat", day(6));
  await generateEvolutionProposals();
  assert.equal((await bySource(newer.id)).length, 1, "nouvelle ID même texte non masquée");
  assert.equal((await bySource(recurrence.id)).length, 1, "même ID rejeté non recréé");
  for (const row of [proved, activeRow, rejectedRow]) {
    const [stored] = await db.select().from(smartStaging).where(eq(smartStaging.id,row.id));
    assert.equal(stored.status,row.status,"aucune décision historique changée");
    assert.deepEqual(stored.metadata,row.metadata,"aucune preuve historique modifiée");
  }
  for(const a of [historic, unproved, active, rejected, recurrence, changed, long, newer]) {
    const [stored] = await db.select().from(smartAlerts).where(eq(smartAlerts.id,a.id));
    assert.equal(stored.status,"acknowledged","aucune alerte résolue artificiellement");
  }
  console.log("OK : historique >300, preuve, nouvelle occurrence, concurrence, décision et alerte préservées.");
}
main().catch(e=>{ console.error(e); process.exitCode=1; }).finally(()=>pool.end());
