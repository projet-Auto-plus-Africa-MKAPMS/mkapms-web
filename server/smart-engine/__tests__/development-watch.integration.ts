import assert from "node:assert/strict";
// Explicit isolated database only. Never run this fixture against production.
if (!process.env.TEST_DATABASE_URL || process.env.DATABASE_URL !== process.env.TEST_DATABASE_URL)
  throw new Error("Disposable TEST_DATABASE_URL and matching DATABASE_URL required.");
const testDbUrl=new URL(process.env.TEST_DATABASE_URL);
if (!["localhost","127.0.0.1","::1"].includes(testDbUrl.hostname) || testDbUrl.pathname!=="/test_development_watch")
  throw new Error("Expected dedicated localhost test_development_watch only.");
const {db}=await import("../../db.js");
const {smartDevRegistry}=await import("../schema.js");
const {smartEngineRouter}=await import("../router.js");
const {users}=await import("../../schema.js");
const {inArray,eq}=await import("drizzle-orm");
const suffix=`fixture-development-watch-${Date.now()}-${Math.random().toString(36).slice(2,7)}`;
const [pdg,admin,employee]=await db.insert(users).values([
  {email:`${suffix}-pdg@example.invalid`,name:"Fixture PDG",role:"super_admin"},
  {email:`${suffix}-admin@example.invalid`,name:"Fixture Direction",role:"admin"},
  {email:`${suffix}-employee@example.invalid`,name:"Fixture employee",role:"employee"},
]).returning();
const [a,b,ignored,watched]=await db.insert(smartDevRegistry).values([
  {kind:"api",name:`${suffix}-a`,signature:`api|${suffix}-a`,status:"nouveau",permission:"requise"},
  {kind:"api",name:`${suffix}-b`,signature:`api|${suffix}-b`,status:"nouveau",permission:"publique"},
  {kind:"table",name:`${suffix}-ignored`,signature:`table|${suffix}-ignored`,status:"ignore",permission:"requise"},
  {kind:"table",name:`${suffix}-watched`,signature:`table|${suffix}-watched`,status:"surveille",permission:"requise",acknowledgedBy:admin.id,reviewLocked:true},
]).returning();
const ids=[a.id,b.id,ignored.id,watched.id],missing=Number.MAX_SAFE_INTEGER;
const caller=(u:typeof pdg)=>smartEngineRouter.createCaller({req:{} as never,res:{} as never,user:{uid:u.id,role:u.role,email:u.email}});
try{
 const owner=caller(pdg);
 await assert.rejects(caller(employee).devLearningWatchSelected({ids:[a.id]}));
 await assert.rejects(caller(admin).devLearningWatchSelected({ids:[a.id]}));
 await assert.rejects(owner.devLearningWatchSelected({ids:[]}));
 await assert.rejects(owner.devLearningWatchSelected({ids:[-1]}));
 await assert.rejects(owner.devLearningWatchSelected({ids:Array(501).fill(a.id)}));
 const [unchanged]=await db.select().from(smartDevRegistry).where(eq(smartDevRegistry.id,a.id));assert.equal(unchanged.status,"nouveau");
 const [first,second]=await Promise.all([owner.devLearningWatchSelected({ids:[a.id,a.id,b.id,ignored.id,watched.id,missing]}),owner.devLearningWatchSelected({ids:[b.id,a.id]})]);
 assert.deepEqual([...first.updatedIds,...second.updatedIds].sort((a,b)=>a-b),[a.id,b.id].sort((a,b)=>a-b));
 assert.equal(first.requested,5);assert.deepEqual(first.ineligibleIds,[ignored.id]);assert.deepEqual(first.missingIds,[missing]);assert(first.alreadyWatchedIds.includes(watched.id));
 const saved=await db.select().from(smartDevRegistry).where(inArray(smartDevRegistry.id,ids));const byId=new Map(saved.map(r=>[r.id,r]));
 assert.equal(byId.get(a.id)?.permission,"requise");assert.equal(byId.get(b.id)?.permission,"publique");assert.equal(byId.get(a.id)?.acknowledgedBy,pdg.id);assert.equal(byId.get(a.id)?.reviewLocked,true);
 assert.equal(byId.get(ignored.id)?.status,"ignore");assert.equal(byId.get(watched.id)?.acknowledgedBy,admin.id);assert.equal(byId.get(watched.id)?.lastSeenAt?.getTime(),watched.lastSeenAt?.getTime());
 const again=await owner.devLearningWatchSelected({ids:[a.id,b.id]});assert.equal(again.updatedIds.length,0);assert.equal(again.alreadyWatchedIds.length,2);
 const [after]=await db.select().from(smartDevRegistry).where(eq(smartDevRegistry.id,a.id));assert.equal(after.lastSeenAt?.getTime(),byId.get(a.id)?.lastSeenAt?.getTime());
 console.log("PASS PDG-only, bounded exact IDs, concurrent/replay idempotence, noneligible/missing reporting, permission unchanged");
}finally{
 await db.delete(smartDevRegistry).where(inArray(smartDevRegistry.id,ids));
 await db.delete(users).where(inArray(users.id,[pdg.id,admin.id,employee.id]));
}
process.exit(0);
