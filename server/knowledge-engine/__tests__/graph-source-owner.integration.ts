import assert from "node:assert/strict";
if(!process.env.TEST_DATABASE_URL||process.env.DATABASE_URL!==process.env.TEST_DATABASE_URL)throw Error("Disposable TEST_DATABASE_URL and matching DATABASE_URL required.");
const testUrl=new URL(process.env.TEST_DATABASE_URL);
if(!["localhost","127.0.0.1"].includes(testUrl.hostname)||testUrl.pathname!=="/test_knowledge_discovery")throw Error("Local disposable database test_knowledge_discovery required.");
const {db}=await import("../../db.js");const {akeNodes,akeSources,akeProvenance}=await import("../schema.js");
const {upsertNode,upsertNodesEnMasse,nodeMemory}=await import("../service.js");const {eq,inArray}=await import("drizzle-orm");
const suffix=`fixture-graph-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,label=`Label ${suffix}`,massLabel=`Mass ${suffix}`;
const sources=await db.insert(akeSources).values(["a","b","c","foreign","denied"].map((code,i)=>({code:`${suffix}-${code}`,label:`fixture ${code}`,kind:"api",countryCode:i===3?"FR":null,authorization:i===4?"interdite":"publique",authorizationRef:"Synthetic test license",status:"actif",everSynced:true,lastSyncAt:new Date()}))).returning();
const [a,b,c,foreign,denied]=sources;const input={domain:"modele",kind:"modele",label,summary:"GN description",countryCode:"GN"};
const proof=(code:string,ref:string,country="GN")=>({sourceCode:code,sourceRef:ref,countryCode:country,license:"publique"});
const load=async(id:number)=>(await db.select().from(akeNodes).where(eq(akeNodes.id,id)))[0];
try{
 await assert.rejects(upsertNode({...input,provenance:proof(denied.code,"fixture:denied")}));
 assert.equal((await db.select().from(akeNodes).where(eq(akeNodes.label,label))).length,0);
 const [first,replay]=await Promise.all([upsertNode({...input,provenance:proof(a.code,"fixture:a")}),upsertNode({...input,provenance:proof(a.code,"fixture:a")})]);
 assert.equal(first.id,replay.id);const nodeId=first.id;assert.equal((await load(nodeId)).observations,1);
 assert.equal((await db.select().from(akeProvenance).where(eq(akeProvenance.nodeId,nodeId))).length,1);
 await upsertNode({...input,provenance:proof(a.code,"fixture:a2")});assert.equal((await load(nodeId)).observations,1);
 await upsertNode({...input,countryCode:"FR",summary:"FR summary must not overwrite GN",provenance:proof(foreign.code,"fixture:foreign","FR")});
 assert.equal((await load(nodeId)).countryCode,"GN");assert.equal((await load(nodeId)).summary,"GN description");assert.equal((await load(nodeId)).observations,1);
 await db.update(akeNodes).set({observations:99}).where(eq(akeNodes.id,nodeId)); // simulate inflated historical fixture only
 await upsertNode({...input,provenance:proof(b.code,"fixture:b")});assert.equal((await load(nodeId)).status,"propose");
 await upsertNode({...input,provenance:proof(c.code,"fixture:c")});assert.equal((await load(nodeId)).status,"confirme");
 const mem=await nodeMemory(nodeId);assert(mem);assert.equal(mem.publiable,false);assert.equal(mem.provenanceReutilisable,true);
 const mass={domain:"modele",kind:"modele",label:massLabel,sourceRef:"fixture:mass"};
 const result=await upsertNodesEnMasse([mass],{sourceCode:a.code,license:"publique"},"fixture");const mid=[...result.ids.values()][0];assert(mid);
 await db.update(akeNodes).set({observations:99}).where(eq(akeNodes.id,mid));
 await Promise.all([upsertNodesEnMasse([mass],{sourceCode:b.code,license:"publique"},"fixture"),upsertNodesEnMasse([mass],{sourceCode:b.code,license:"publique"},"fixture")]);
 assert.equal((await load(mid)).observations,100);assert.equal((await load(mid)).status,"propose");
 await upsertNodesEnMasse([mass],{sourceCode:c.code,license:"publique"},"fixture");assert.equal((await load(mid)).status,"confirme");
 console.log("PASS denied source writes nothing, repeated and concurrent source dedupe, no cross-country overwrite, historic counter cannot manufacture confirmation, public release still blocked, mass existing-source rules");
}finally{
 const nodes=await db.select({id:akeNodes.id}).from(akeNodes).where(inArray(akeNodes.label,[label,massLabel]));const ids=nodes.map(n=>n.id);
 if(ids.length){await db.delete(akeProvenance).where(inArray(akeProvenance.nodeId,ids));await db.delete(akeNodes).where(inArray(akeNodes.id,ids));}
 await db.delete(akeSources).where(inArray(akeSources.id,sources.map(s=>s.id)));
}
process.exit(0);
