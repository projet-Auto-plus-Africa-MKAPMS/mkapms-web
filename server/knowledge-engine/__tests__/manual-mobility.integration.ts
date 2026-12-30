import assert from "node:assert/strict";
if(!process.env.TEST_DATABASE_URL||process.env.DATABASE_URL!==process.env.TEST_DATABASE_URL)throw Error("Disposable TEST_DATABASE_URL and matching DATABASE_URL required.");
const testUrl=new URL(process.env.TEST_DATABASE_URL);
if(!["localhost","127.0.0.1"].includes(testUrl.hostname)||testUrl.pathname!=="/test_knowledge_discovery")throw Error("Local disposable database test_knowledge_discovery required.");
const {db,pool}=await import("../../db.js");
const {countryCountries}=await import("../../country-os/index.js");
const {akeNodes,akeSources,akeProvenance,akeDiscoveries}=await import("../schema.js");
const {smartActionTasks}=await import("../../smart-engine/schema.js");
const {knowledgeEngineRouter}=await import("../index.js");
const {eq,and,inArray,sql}=await import("drizzle-orm");
const base=`fixture_${Date.now()}`;
const caller=(role:string|null)=>knowledgeEngineRouter.createCaller({req:{} as never,res:{} as never,user:role?{uid:999,role,email:"fixture@example.invalid"}:null});
const owner=caller("super_admin");
const countries=await owner.paysReferenceMobilite();
const country=countries.find(c=>c.code==="CA")??countries[0];assert(country,"At least one seeded active country expected in disposable fixture");
const foreign=countries.find(c=>c.code!==country.code);assert(foreign);
const sourceCode=`mobilite_ref_${country.code.toLowerCase()}_${base}`;
const input={countryCode:country.code,sourceCode,sourceLabel:"Fixture official catalogue",sourceRef:"https://example.invalid/fixture/catalogue",licenseRef:"https://example.invalid/fixture/licence",rightsNote:"Synthetic fixture: metadata publicly reusable with attribution.",label:`Fixture climate routes ${base}`,summary:"Synthetic fixture: consult the local official mobility directory for details.",reviewed:true as const};
const [initialActions]=await db.select({n:sql<number>`count(*)::int`}).from(smartActionTasks);
const [initialDiscoveries]=await db.select({n:sql<number>`count(*)::int`}).from(akeDiscoveries);
try{
 for(const role of [null,"admin","employee","pro","user"]){const c=caller(role);await assert.rejects(c.paysReferenceMobilite());await assert.rejects(c.apercuReferenceMobilite(input));await assert.rejects(c.enregistrerReferenceMobilite(input));}
 // Generic direction methods may not bypass the reserved manual workflow.
 await assert.rejects(caller("admin").declarerSource({code:sourceCode,label:input.sourceLabel,kind:"documentation",authorization:"publique",countryCode:country.code}));
 await assert.rejects(caller("admin").enregistrerConnaissance({domain:"mobilite",kind:"ressource_officielle",label:input.label,countryCode:country.code,dataClass:"publique",sourceCode,license:"publique"}));
 await assert.rejects(owner.apercuReferenceMobilite({...input,countryCode:foreign.code}));
 await assert.rejects(owner.enregistrerReferenceMobilite({...input,reviewed:false as true}));
 await assert.rejects(owner.enregistrerReferenceMobilite({...input,licenseRef:"http://example.invalid/fixture"}));
 const preview=await owner.apercuReferenceMobilite(input);assert.equal(preview.status,"propose");assert.equal(preview.publiable,false);assert.equal(preview.collecteurActif,false);
 assert.equal((await db.select().from(akeSources).where(eq(akeSources.code,sourceCode))).length,0);
 const [first,second]=await Promise.all([owner.enregistrerReferenceMobilite(input),owner.enregistrerReferenceMobilite(input)]);
 assert.equal(first.id,second.id);assert.equal(Number(first.created)+Number(second.created),1);
 const m=await owner.memoire({nodeId:first.id});assert(m);assert.equal(m.node.countryCode,country.code);assert.equal(m.node.status,"propose");assert.equal(m.node.observations,1);assert.equal(m.publiable,false);assert.equal(m.provenance.length,1);assert.equal(m.provenance[0].licenseRef,input.licenseRef);
 assert.equal(m.node.attributes.referenceNavigation,true);assert.equal(m.node.attributes.donneesImportees,false);
 await assert.rejects(owner.enregistrerSynchronisation({code:sourceCode,ok:true,detail:"Synthetic fixture cannot activate a manual reference."}));
 const [source]=await db.select().from(akeSources).where(eq(akeSources.code,sourceCode));assert.equal(source.everSynced,false);assert.equal(source.status,"non_configure");assert.equal(source.apiEndpoint,null);assert.equal(source.lastSyncAt,null);
 await assert.rejects(owner.enregistrerReferenceMobilite({...input,rightsNote:"Synthetic fixture with different and conflicting rights document."}));
 const alternate=`${sourceCode}_new`;await assert.rejects(owner.enregistrerReferenceMobilite({...input,sourceCode:alternate,summary:"Different original fixture summary cannot overwrite the proposal."}));
 assert.equal((await db.select().from(akeSources).where(eq(akeSources.code,alternate))).length,0,"Atomic rollback of alternate source after conflict");
 const after=await owner.memoire({nodeId:first.id});assert(after);assert.equal(after.node.summary,input.summary);assert.equal(after.provenance.length,1);assert.equal(after.node.status,"propose");assert.equal(after.publiable,false);
 assert.deepEqual(await db.select({n:sql<number>`count(*)::int`}).from(smartActionTasks),[initialActions]);assert.deepEqual(await db.select({n:sql<number>`count(*)::int`}).from(akeDiscoveries),[initialDiscoveries]);
 console.log("PASS PDG-only; exact active country and explicit HTTPS rights; preview no write; atomic create/replay; source collision rollback; one proposal and proof; no publish, collect or action closure.");
}finally{
 const nodes=await db.select({id:akeNodes.id}).from(akeNodes).where(and(eq(akeNodes.kind,"ressource_officielle"),eq(akeNodes.label,`${country.code} — ${input.label}`)));const ids=nodes.map(n=>n.id);
 if(ids.length){await db.delete(akeProvenance).where(inArray(akeProvenance.nodeId,ids));await db.delete(akeNodes).where(inArray(akeNodes.id,ids));}
 await db.delete(akeSources).where(inArray(akeSources.code,[sourceCode,`${sourceCode}_new`]));await pool.end();
}
