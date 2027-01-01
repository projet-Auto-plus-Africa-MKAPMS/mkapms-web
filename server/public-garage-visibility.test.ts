import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {publicGarageVisibleWhere, unchangedSeedGarageWhere} from "./public-garage-visibility.js";

const fingerprint=(s:string)=>createHash("sha256").update(s).digest("hex");
// Test the exact expression with artificial contact fingerprints. No actual
// seed contact is duplicated in fixtures and no database mutation is required.
const fakeOwner="seed.fixture@example.invalid", fakePhone="+999123456789";
const originalFingerprints=[...unchangedSeedGarageWhere.matchAll(/'[a-f0-9]{64}'/g)].map(m=>m[0]);
assert.equal(originalFingerprints.length,2);
assert(publicGarageVisibleWhere.includes("status = 'valide' and not"));
assert(unchangedSeedGarageWhere.includes("garages_publics.slug = 'mkapms-garage-paris'"));
assert(unchangedSeedGarageWhere.includes("and exists (select 1 from users seed_owner"));
const expr=publicGarageVisibleWhere.replace(originalFingerprints[0],`'${fingerprint(fakePhone)}'`).replace(originalFingerprints[1],`'${fingerprint(fakeOwner)}'`);
assert(!expr.includes(fakeOwner)&&!expr.includes(fakePhone));
const router=readFileSync(new URL("./routers/garages.ts",import.meta.url),"utf8");
assert(router.includes("const conds = [publicGarageVisibleSql]"));
const projection=router.slice(router.indexOf("const publicGarageFields"),router.indexOf("function cleanPublicGarage"));
assert(!/ownerId:|phone:|email:|website:/.test(projection));
const seed=readFileSync(new URL("./seed.ts",import.meta.url),"utf8");
assert(!seed.includes('slug: "mkapms-garage-paris"'));
console.log("PASS static visibility policy, contact-free projection and no new demonstration seed");

// Optional disposable PostgreSQL CTE fixture; SELECT only, no tables written.
if(process.env.QA_GARAGE_DATABASE_URL){
 const url=new URL(process.env.QA_GARAGE_DATABASE_URL);
 assert(["localhost","127.0.0.1"].includes(url.hostname),"Local test database required");
 const {Client}=await import("pg");
 const client=new Client({connectionString:url.toString()});await client.connect();
 try{
  const result=await client.query(`with users(id,email) as (values (1,$1::text),(2,'real.fixture@example.invalid')),
    garages_publics(id,owner_id,slug,name,description,city,postal_code,country,featured,rating,review_count,address_line,logo_url,cover_url,email,website,hours,services,specialites,latitude,longitude,phone,status) as (values
      (1,1,'mkapms-garage-paris','MKA.P-MS Garage Paris','Garage certifié MKA.P-MS — entretien, réparation, carrosserie.','Paris','75001','FR',true,4.8,128,null,null,null,null,null,null,null,null,null,null,$2::text,'valide'),
      (2,1,'mkapms-garage-paris','MKA.P-MS Garage Paris','Description corrigée et activité déclarée','Paris','75001','FR',true,4.8,128,null,null,null,null,null,null,null,null,null,null,$2::text,'valide'),
      (3,2,'garage-conakry','Garage Réel','Entretien','Conakry',null,'GN',false,0,0,null,null,null,null,null,null,'Entretien',null,null,null,null,'valide'),
      (4,2,'garage-attente','Garage Réel','Entretien','Conakry',null,'GN',false,0,0,null,null,null,null,null,null,'Entretien',null,null,null,null,'en_attente'))
    select id from garages_publics where ${expr} order by id`,[fakeOwner,fakePhone]);
  assert.deepEqual(result.rows.map(r=>r.id),[2,3]);
  console.log("PASS SQL: seed excluded, corrected same garage and distinct real garage retained, pending hidden");
 }finally{await client.end();}
}
