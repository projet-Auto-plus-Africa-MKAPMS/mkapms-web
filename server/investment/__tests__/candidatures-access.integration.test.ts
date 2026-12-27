/** PostgreSQL fixture only. Requires a NEW disposable database named test_investor_candidatures. */
import assert from "node:assert/strict";
import {test} from "node:test";
const raw=process.env.TEST_INVESTOR_CANDIDATURE_DB;
test("candidatures: autorisation serveur et projection des données réellement lues", {skip:!raw}, async()=>{
  const url=new URL(raw!);
  assert(["localhost","127.0.0.1"].includes(url.hostname)&&url.pathname==="/test_investor_candidatures"&&!url.search&&!url.hash,"Base locale jetable uniquement");
  process.env.DATABASE_URL=url.href;
  const {pool,db}=await import("../../db.js");
  const {partnerApplications}=await import("../../partner-engine/schema.js");
  const {investmentRouter}=await import("../router.js");
  const {partnerEngineRouter}=await import("../../partner-engine/index.js");
  type Context=import("../../trpc.js").Context;
  const ctx=(role:string|null,uid=1):Context=>({user:role?{uid,role,email:"fixture@example.test"}:null,req:{} as Context["req"],res:{} as Context["res"]});
  try {
    // Refuse to overwrite any existing table even in a local test DB.
    await pool.query(`CREATE TABLE partner_applications (
      id serial PRIMARY KEY,reference varchar(24) NOT NULL UNIQUE,user_id integer,company_name varchar(180) NOT NULL,
      profession varchar(48) NOT NULL,country_code varchar(4) NOT NULL DEFAULT 'FR',city varchar(120),zone_radius_km integer,
      services jsonb NOT NULL DEFAULT '[]',contact_name varchar(160),contact_email varchar(255),contact_phone varchar(32),
      message text,details jsonb,status varchar(16) NOT NULL DEFAULT 'recue',opportunity_id integer,reviewed_by integer,
      reviewed_at timestamp,review_note text,partner_id integer,created_at timestamp NOT NULL DEFAULT now(),updated_at timestamp DEFAULT now()
    )`);
    await db.insert(partnerApplications).values([
      {reference:"FIX-OWNER-1",userId:1,companyName:"One",profession:"investisseur",countryCode:"GN",contactEmail:"one@example.test",reviewNote:"Private"},
      {reference:"FIX-OWNER-2",userId:2,companyName:"Two",profession:"investisseur",status:"en_examen"},
      {reference:"FIX-ANON",userId:null,companyName:"Anon",profession:"investisseur"},
      {reference:"FIX-GARAGE",userId:1,companyName:"Garage",profession:"garage"},
    ]);
    const mine=await investmentRouter.createCaller(ctx("user")).mineCandidatures();
    assert.deepEqual(mine.map(x=>x.reference),["FIX-OWNER-1"]);
    assert.deepEqual(Object.keys(mine[0]).sort(),["countryCode","createdAt","reference","reviewedAt","status"].sort());
    assert.deepEqual((await investmentRouter.createCaller(ctx("employee",2)).mineCandidatures()).map(x=>x.reference),["FIX-OWNER-2"]);
    assert.deepEqual(await investmentRouter.createCaller(ctx("user",3)).mineCandidatures(),[]);
    await assert.rejects(investmentRouter.createCaller(ctx(null)).mineCandidatures(),{code:"UNAUTHORIZED"});
    for(const role of ["user","employee","pro","supplier","carrier",null]){
      const caller=investmentRouter.createCaller(ctx(role));
      await assert.rejects(caller.candidaturesDirection(),{code:"FORBIDDEN"});
      await assert.rejects(caller.investisseurs(),{code:"FORBIDDEN"});
      await assert.rejects(caller.universUnivestissables(),{code:"FORBIDDEN"});
    }
    const direction=investmentRouter.createCaller(ctx("super_admin"));
    const all=await direction.candidaturesDirection();
    assert.deepEqual(all.map(x=>x.reference).sort(),["FIX-ANON","FIX-OWNER-1","FIX-OWNER-2"]);
    assert.deepEqual(Object.keys(all[0]).sort(),["reference","companyName","countryCode","city","status","createdAt","reviewedAt"].sort());
    assert.deepEqual((await direction.candidaturesDirection({status:"en_examen"})).map(x=>x.reference),["FIX-OWNER-2"]);
    const employee=partnerEngineRouter.createCaller(ctx("employee"));
    assert.deepEqual((await employee.applications()).map(x=>x.reference),["FIX-GARAGE"]);
    assert.deepEqual(await employee.applications({profession:"investisseur"}),[]);
    assert.equal((await partnerEngineRouter.createCaller(ctx("admin")).applications({profession:"investisseur"})).length,3);
  } finally {await pool.end();}
});
