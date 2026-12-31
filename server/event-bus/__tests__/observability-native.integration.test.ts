/** Real PostgreSQL timestamp decoding and independent read, only disposable fixture. */
import assert from "node:assert/strict";
import {eq,sql} from "drizzle-orm";
const target = new URL(process.env.DATABASE_URL || "postgresql://invalid.invalid/no_database");
assert(process.env.BUS_OBSERVABILITY_TEST_DB==="disposable" && ["postgresql:","postgres:"].includes(target.protocol) && ["localhost","127.0.0.1","[::1]"].includes(target.hostname) && target.pathname==="/test_bus_observability","Only dedicated disposable loopback test_bus_observability database is allowed");
const {db,pool}=await import("../../db.js");
const {engineEvents}=await import("../../engine-registry/schema.js");
const {ebDeliveries,ebSubscriptions}=await import("../schema.js");
const {observability,queueDiagnostics,ensureSubscriptions}=await import("../service.js");
const {eventBusRouter}=await import("../index.js");
try{
  assert.equal((await db.select({n:sql<number>`count(*)::int`}).from(ebDeliveries))[0].n,0);
  assert.equal((await db.select({n:sql<number>`count(*)::int`}).from(engineEvents))[0].n,0);
  await ensureSubscriptions();
  const recent=new Date(Date.now()-60_000),older=new Date(Date.now()-120_000);
  const rows=await db.insert(engineEvents).values([
    {source:"fixture_observability",type:"fixture.test_a",status:"dispatched",createdAt:older},
    {source:"fixture_observability",type:"fixture.test_b",status:"dispatched",createdAt:recent},
    {source:"fixture_observability",type:"fixture.stale",status:"pending",createdAt:new Date(Date.now()-9*86400000)},
  ]).returning();
  await db.insert(ebDeliveries).values([
    {eventId:rows[0].id,eventType:"fixture.test_a",engine:"intelligences",handler:"intelligences_memoire",statut:"remise",createdAt:older},
    {eventId:rows[1].id,eventType:"fixture.test_b",engine:"intelligences",handler:"intelligences_memoire",statut:"remise",createdAt:recent},
  ]);
  const view=await observability();
  const wildcard=view.abonnements.find(s=>s.engine==="intelligences"&&s.eventType==="*");
  assert(wildcard);
  assert.equal(wildcard.remises7j,2);
  assert.equal(wildcard.dernierUsage,recent.toISOString(),"Raw aggregate uses UTC mapped timestamp, not raw string");
  assert.equal(view.file.available,true);
  if(view.file.available)assert.equal(view.file.totals.historicPending,1);
  // Independent read doesn't synchronize subscriptions, dispatch or change it.
  const before=await db.select().from(ebSubscriptions);
  const pdg=eventBusRouter.createCaller({user:{uid:1,role:"super_admin"}} as Parameters<typeof eventBusRouter.createCaller>[0]);
  const admin=eventBusRouter.createCaller({user:{uid:2,role:"admin"}} as Parameters<typeof eventBusRouter.createCaller>[0]);
  const result=await pdg.diagnosticFile();
  assert.equal(result.available,true);
  if(result.available) assert.equal(result.totals.stalePending,1);
  await assert.rejects(()=>admin.diagnosticFile(),/PDG|autorisé|interdit|réservé/i);
  assert.deepEqual(await db.select().from(ebSubscriptions),before);
  assert.equal((await queueDiagnostics()).available,true);
  assert.equal((await db.select().from(engineEvents).where(eq(engineEvents.id,rows[2].id)))[0].status,"pending");
  assert.equal((await db.select({n:sql<number>`count(*)::int`}).from(ebDeliveries))[0].n,2);
  console.log("PASS PostgreSQL mapped aggregate UTC, PDG-only standalone file, no dispatch or alteration");
}finally{await pool.end();}
