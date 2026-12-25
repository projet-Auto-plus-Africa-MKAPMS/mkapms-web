/** PostgreSQL jetable, jamais production. */
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {and,eq,isNull} from "drizzle-orm";
import {db,pool} from "../../db.js";
import {docTemplates,getTemplate,seedDefaultTemplate} from "../index.js";
import {DEFAULT_TEMPLATES,ensureDefaultTemplates} from "../templates.js";
const url=new URL(process.env.DATABASE_URL||"http://invalid");
assert.ok(["localhost","127.0.0.1"].includes(url.hostname)&&["/test_document","/univers_test"].includes(url.pathname));
const count=async(typeCode:string)=> (await db.select().from(docTemplates).where(and(eq(docTemplates.typeCode,typeCode),isNull(docTemplates.countryCode)))).length;
try {
  const prior="Modèle généré TEST";
  const hash=createHash("sha256").update(prior).digest("hex");
  await db.insert(docTemplates).values({typeCode:"test-default",language:"fr",htmlBody:prior});
  await db.insert(docTemplates).values({typeCode:"test-default",language:"fr",htmlBody:prior});
  const input={typeCode:"test-default",language:"fr",countryCode:null,htmlBody:"Nouveau modèle TEST",variables:[],active:true} as const;
  const results=await Promise.all([seedDefaultTemplate({...input,variables:[]},hash),seedDefaultTemplate({...input,variables:[]},hash)]);
  assert.deepEqual(results.sort(),["inserted","skipped"]);assert.equal(await count("test-default"),3);
  assert.equal((await getTemplate("test-default","fr"))?.htmlBody,input.htmlBody);
  await db.insert(docTemplates).values({typeCode:"devis",language:"fr",htmlBody:"Modèle personnalisé PDG TEST"});
  await db.insert(docTemplates).values({typeCode:"facture",language:"fr",countryCode:"FR",htmlBody:"Modèle pays TEST"});
  await db.insert(docTemplates).values({typeCode:"contrat_location",language:"fr",htmlBody:"Modèle désactivé TEST",active:false});
  assert.equal((await ensureDefaultTemplates()).inserted,DEFAULT_TEMPLATES.length-2);
  assert.equal((await ensureDefaultTemplates()).inserted,0);
  assert.equal(await count("facture"),1);
  assert.equal(await count("devis"),1);
  assert.equal(await count("contrat_location"),1);
  assert.equal((await getTemplate("devis","fr"))?.htmlBody,"Modèle personnalisé PDG TEST");
  assert.equal((await getTemplate("facture","fr","FR"))?.htmlBody,"Modèle pays TEST");
  assert.match((await getTemplate("facture","fr","GN"))!.htmlBody,/document-brand\/brand-watermark\.png/);
  assert.match((await getTemplate("facture","fr","GN"))!.htmlBody,/document-brand\/brand-compact\.png/);
  assert.doesNotMatch((await getTemplate("facture","fr","GN"))!.htmlBody,/Signé électroniquement/);
  console.log("PASS : seed 2 fois, concurrence NULL, anciens doublons conservés, modèle personnalisé + désactivé + pays préservés, nouveaux assets exacts.");
} finally { await pool.end(); }
