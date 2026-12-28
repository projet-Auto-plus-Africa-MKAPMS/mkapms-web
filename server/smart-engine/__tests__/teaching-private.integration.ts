import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
// Never use real lessons/accounts. The DB must be disposable, isolated and explicitly selected.
if (!process.env.TEST_DATABASE_URL || process.env.DATABASE_URL !== process.env.TEST_DATABASE_URL)
  throw new Error("Disposable TEST_DATABASE_URL and matching DATABASE_URL required.");
const url = new URL(process.env.TEST_DATABASE_URL);
if (!["localhost","127.0.0.1","::1"].includes(url.hostname) || url.pathname !== "/test_teaching_private")
  throw new Error("Expected dedicated localhost test_teaching_private only.");
// Any attempt at an external model call fails the fixture.
let attemptedFetch = 0;
globalThis.fetch = async () => { attemptedFetch++; throw new Error("No fetch allowed in private learning"); };
const { db, pool } = await import("../../db.js");
const { smartEngineRouter } = await import("../router.js");
const { smartTeachings } = await import("../schema.js");
const caller = (role: string | null) => smartEngineRouter.createCaller({
  req: {} as never, res: {} as never,
  user: role ? { uid: 999, role: role as never, email: "fixture@example.invalid" } : null,
});
try {
  await pool.query(await readFile(new URL("../../../drizzle/0022_smart_teachings.sql", import.meta.url), "utf8"));
  const owner = caller("super_admin");
  const baseline = await owner.teachingStats();
  assert.equal(baseline.totalMessages, 0, "Dedicated fixture database must be empty");
  for (const role of [null, "user", "particulier", "pro", "admin", "employee", "supplier", "carrier"]) {
    const restricted = caller(role);
    for (const action of [
      () => restricted.teachingStats(),
      () => restricted.teachingConversation(),
      () => restricted.teachingLessons(),
      () => restricted.teach({ message: "Note : no unauthorized write" }),
    ]) await assert.rejects(action, error => (error as {code: string}).code === "FORBIDDEN");
  }
  await assert.rejects(owner.teach({message: " \n  "}));
  const first = await owner.teach({message:"Note : architecture fictive à construire", topic:"architecture"});
  assert(first.pdgTurn.isLesson);
  assert.equal(first.lessons, 1);
  assert.match(first.systemTurn.message, /1 leçon\(s\) enregistrée/);
  assert.doesNotMatch(first.systemTurn.message, /Leçon liée/);
  assert.match(first.systemTurn.message, /ne signifie pas/);
  const greet = await owner.teach({message:"Bonjour"});
  assert(!greet.pdgTurn.isLesson);
  assert.equal(greet.lessons, 1);
  assert.match(greet.systemTurn.message, /1 leçon\(s\)/);
  const replay = await Promise.all([
    owner.teach({message:"NOTE :  ARCHITECTURE fictive à construire"}),
    owner.teach({message:"Note : architecture fictive à construire"}),
  ]);
  assert(replay.every(r => !r.pdgTurn.isLesson && r.lessons === 1 && r.systemTurn.message.includes("#"+first.pdgTurn.id)));
  const concurrent = await Promise.all([
    owner.teach({message:"Note : le garage fictif respecte une nouvelle règle"}),
    owner.teach({message:"Note : le garage fictif respecte une nouvelle règle"}),
  ]);
  assert.equal(concurrent.filter(r=>r.pdgTurn.isLesson).length,1);
  assert(concurrent.every(r=>r.lessons === 2));
  const recall=await owner.teach({message:"Quelle architecture ?"});
  assert(!recall.pdgTurn.isLesson);
  assert(recall.systemTurn.message.includes("Leçon #"+first.pdgTurn.id));
  assert.equal(recall.lessons,2);
  const notImplemented=await owner.teach({message:"Corrige la route fictive"});
  assert(!notImplemented.pdgTurn.isLesson);
  assert.match(notImplemented.systemTurn.message,/Aucune action ni correction/);
  const badSearch=await owner.teachingLessons({query:"%"});
  assert.equal(badSearch.rows.length,0);
  assert.equal((await owner.teachingLessons({query:"architecture"})).rows.length,1);
  const page=await owner.teachingLessons({limit:1});
  assert.equal(page.rows.length,1);
  assert(page.nextBeforeId);
  const earlier=await owner.teachingLessons({limit:1,beforeId:page.nextBeforeId!});
  assert.equal(earlier.rows[0].id,first.pdgTurn.id);
  assert.equal(earlier.nextBeforeId,null);
  // Failure between insert PDG and insert system must roll the entire conversation back.
  await pool.query(`CREATE FUNCTION fixture_fail_system() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
    IF NEW.role = 'system' THEN RAISE EXCEPTION 'fixture fail'; END IF; RETURN NEW; END $$;
    CREATE TRIGGER fixture_fail_system BEFORE INSERT ON smart_teachings FOR EACH ROW EXECUTE FUNCTION fixture_fail_system();`);
  const before = await owner.teachingStats();
  try {
    await assert.rejects(owner.teach({message:"Note : nouvelle règle jamais enregistrée"}));
  } finally { await pool.query("DROP TRIGGER fixture_fail_system ON smart_teachings; DROP FUNCTION fixture_fail_system()"); }
  assert.deepEqual(await owner.teachingStats(),before);
  // Simulate out-of-order transaction-start timestamps on disposable fixture rows.
  await pool.query("UPDATE smart_teachings SET created_at = timestamp '2099-01-01 00:00:00' WHERE id IN ($1, $2)", [first.pdgTurn.id, first.systemTurn.id]);
  const events = await owner.teachingConversation({limit:200});
  assert.equal(events.length,before.totalMessages);
  assert(events.every((r,i)=>i===0||r.id>events[i-1].id));
  assert.deepEqual((await owner.teachingConversation({limit:2})).map(r=>r.id), [notImplemented.pdgTurn.id, notImplemented.systemTurn.id]);
  const persisted=await db.select().from(smartTeachings);
  assert.equal(persisted.filter(r=>r.isLesson).length,2);
  assert.equal(persisted.find(r=>r.id===first.pdgTurn.id)?.message,first.pdgTurn.message);
  assert.equal(attemptedFetch,0);
  console.log("PASS private teaching PostgreSQL: true count, exact replay, concurrent dedup, atomic rollback, source IDs, query pagination, preserved history, PDG role isolation, no external fetch");
} finally {
  await pool.end();
}
