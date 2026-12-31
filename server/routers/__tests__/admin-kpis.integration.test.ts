/** Native PostgreSQL only. No customer data, no production requests. */
import assert from "node:assert/strict";
const u=new URL(process.env.DATABASE_URL||"postgresql://invalid.invalid/no_database");
assert(process.env.ADMIN_KPIS_TEST_DB==="disposable"&&["postgresql:","postgres:"].includes(u.protocol)&&["localhost","127.0.0.1","[::1]"].includes(u.hostname)&&u.pathname==="/test_admin_kpis","Only dedicated disposable loopback test_admin_kpis database");
const {db,pool}=await import("../../db.js");
const {devisGarageRequests}=await import("../../schema.js");
const {adminRouter}=await import("../admin.js");
try{
 const caller=adminRouter.createCaller({user:{uid:1,role:"super_admin"}} as Parameters<typeof adminRouter.createCaller>[0]);
 const before=await caller.kpis();
 assert.equal(before.garage.devisCrees,0);
 assert.equal(before.garage.devisAcceptes,0);
 await db.insert(devisGarageRequests).values([
  {contactNom:"Fixture A",contactEmail:"fixture-a@example.invalid",typeIntervention:"fixture",status:"accepte",acceptedAt:new Date()},
  {contactNom:"Fixture B",contactEmail:"fixture-b@example.invalid",typeIntervention:"fixture",status:"nouveau"},
  {contactNom:"Fixture C",contactEmail:"fixture-c@example.invalid",typeIntervention:"fixture",status:"annule"},
  {contactNom:"Fixture D",contactEmail:"fixture-d@example.invalid",typeIntervention:"fixture",status:"termine"},
 ]);
 const after=await caller.kpis();
 assert.deepEqual(after.garage,{devisCrees:4,devisAcceptes:1,tauxAcceptation:25});
 console.log("PASS actual admin KPI query with valid PostgreSQL enum and four quote statuses");
}finally{await pool.end();}
