/** Disposable PostgreSQL only. No provider/SMTP calls; actual bus subscribers and replay. */
import assert from "node:assert/strict";
const target = new URL(process.env.DATABASE_URL ?? "postgresql://localhost/forbidden");
assert(["postgres:","postgresql:"].includes(target.protocol)&&["localhost","127.0.0.1","[::1]"].includes(target.hostname)&&target.pathname==="/test_outreach_events","Base jetable loopback test_outreach_events obligatoire.");
assert(!process.env.SMTP_USER && !process.env.SMTP_PASS,"Aucun transport e-mail pour ce test.");
// Le fetch global interdit tout appel à un fournisseur, même si une variable
// de configuration résiduelle existe. Aucune valeur de clé IA n'est lue ici.
let externalCalls=0;
globalThis.fetch = async () => { externalCalls++; throw Error("Provider calls forbidden in disposable fixture."); };

const {db,pool}=await import("../../db.js");
const {eq,and}=await import("drizzle-orm");
const {engineEvents}=await import("../../engine-registry/schema.js");
const {auditLogs}=await import("../../schema.js");
const {inMemoire}=await import("../../intelligences/schema.js");
const {ensureSubscriptions,emit,dispatchPending}=await import("../service.js");
const source="partner_outreach_engine";
const email="outreach-fixture@example.invalid";

try {
  await ensureSubscriptions();
  const created=await emit({source,type:"outreach.contact_created",payload:{outreachContactId:12345,email,extra:"synthetic-private-note"}});
  assert.equal(created.statut,"dispatched");
  assert.ok(created.remises.some(x=>x.engine==="intelligences"&&x.statut==="remise"));
  assert.ok(created.remises.some(x=>x.engine==="audit_os"&&x.statut==="remise"));
  const [event]=await db.select().from(engineEvents).where(eq(engineEvents.id,created.eventId));
  assert.deepEqual(event.payload,{outreachContactId:12345});

  const status=await emit({source,type:"outreach.status_changed",payload:{outreachContactId:12345,actorId:123,from:"identifie",to:"contacte",email}});
  assert.equal(status.statut,"dispatched");
  const [state]=await db.select().from(engineEvents).where(eq(engineEvents.id,status.eventId));
  assert.deepEqual(state.payload,{outreachContactId:12345,actorId:123,from:"identifie",to:"contacte"});

  const invalid=await emit({source,type:"outreach.status_changed",payload:{outreachContactId:12345,actorId:123,from:"identifie",to:email}});
  assert.equal(invalid.statut,"failed");assert.equal(invalid.remises.length,0);
  const [invalidRow]=await db.select().from(engineEvents).where(eq(engineEvents.id,invalid.eventId));
  assert.ok(!JSON.stringify(invalidRow).includes(email));
  const unknown=await emit({source:"test_fixture",type:"fixture.unknown",payload:{marker:"legacy"}});
  assert.equal(unknown.statut,"dispatched");
  const [unknownRow]=await db.select().from(engineEvents).where(eq(engineEvents.id,unknown.eventId));
  assert.deepEqual(unknownRow.payload,{marker:"legacy"});

  // Simulate an existing, not-yet-dispatched legacy event. Its original
  // historical payload remains intact; newly written remembrance is minimal.
  const [legacy]=await db.insert(engineEvents).values({source,type:"outreach.contact_created",payload:{outreachContactId:67890,email},status:"pending"}).returning();
  await dispatchPending({trigger:"test",limit:100});
  const [retried]=await db.select().from(engineEvents).where(eq(engineEvents.id,legacy.id));
  assert.equal(retried.status,"dispatched");
  assert.deepEqual(retried.payload,{outreachContactId:67890,email},"historical record unchanged");

  const audits=await db.select().from(auditLogs).where(and(eq(auditLogs.action,"bus.outreach.contact_created"),eq(auditLogs.entityType,"event_bus")));
  assert.ok(audits.length>=2);
  assert.ok(audits.some(a=>JSON.stringify(a.metadata).includes("12345")));
  assert.ok(audits.some(a=>JSON.stringify(a.metadata).includes("67890")));
  assert.ok(audits.every(a=>!JSON.stringify(a.metadata).includes(email)&&!JSON.stringify(a.metadata).includes("synthetic-private-note")));
  const memories=await db.select().from(inMemoire).where(eq(inMemoire.cle,"bus:outreach.contact_created"));
  assert.ok(memories.length>=2);
  assert.ok(memories.some(m=>m.contenu.includes("12345")));
  assert.ok(memories.some(m=>m.contenu.includes("67890")));
  assert.ok(memories.every(m=>!m.contenu.includes(email)&&!m.contenu.includes("synthetic-private-note")));
  assert.equal(externalCalls,0);
  console.log("PASS actual outreach event bus: new, status, invalid, unknown, historical retry, audit and memory minimization.");
} finally { await pool.end(); }
