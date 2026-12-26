import assert from "node:assert/strict";
if(!process.env.TEST_DATABASE_URL||process.env.DATABASE_URL!==process.env.TEST_DATABASE_URL)throw Error("Disposable TEST_DATABASE_URL and matching DATABASE_URL required.");
const testUrl=new URL(process.env.TEST_DATABASE_URL);
if(!["localhost","127.0.0.1"].includes(testUrl.hostname)||testUrl.pathname!=="/test_knowledge_discovery")throw Error("Local disposable database test_knowledge_discovery required.");
const {db}=await import("../../db.js");const {users}=await import("../../schema.js");
const {akeDiscoveries,akeSources}=await import("../schema.js");
const {smartActionTasks,smartActionSteps,smartActivityLog}=await import("../../smart-engine/schema.js");
const {knowledgeEngineRouter}=await import("../index.js");
const {recordDiscovery}=await import("../discoveries.js");
const {archiveDiscoveryObservation}=await import("../discovery-observation.js");
const {closeActionTask}=await import("../../smart-engine/services/action-tasks.js");
const {eq,and,inArray}=await import("drizzle-orm");
const suffix=`fixture-discovery-${Date.now()}-${Math.random().toString(36).slice(2,7)}`;
const [pdg,admin]=await db.insert(users).values([{email:`${suffix}-pdg@example.invalid`,name:"Fixture PDG",role:"super_admin"},{email:`${suffix}-admin@example.invalid`,name:"Fixture admin",role:"admin"}]).returning();
const [source]=await db.insert(akeSources).values({code:suffix,label:"Fixture source",kind:"api",authorization:"licence",authorizationRef:"Synthetic test license",countryCode:"GN",status:"actif",everSynced:true,lastSyncAt:new Date()}).returning();
const created=await db.insert(akeDiscoveries).values([
 {title:`Fixture authorized source ${suffix}`,domain:"modele",signature:`modele|fixture authorized source ${suffix}|GN`,sourceCode:source.code,sourceRef:"fixture:reference",countryCode:"GN",evidence:{sample:true},createdAt:new Date("2025-01-01T10:00:00Z"),updatedAt:new Date("2025-01-01T10:00:00Z")},
 {title:"Fixture no source",domain:"modele",signature:`${suffix}|b`,countryCode:"GN"},
 {title:"Fixture wrong country",domain:"modele",signature:`${suffix}|c`,sourceCode:source.code,sourceRef:"fixture:other",countryCode:"FR"},
]).returning();
const ids=created.map(d=>d.id);
const caller=(u:typeof pdg)=>knowledgeEngineRouter.createCaller({req:{} as never,res:{} as never,user:{uid:u.id,role:u.role,email:u.email}});
try{
 const owner=caller(pdg);
 await assert.rejects(caller(admin).deciderDecouvertes({ids:[ids[0]]}));
 await assert.rejects(caller(admin).deciderDecouverte({id:ids[0],decision:"oui"}));
 await assert.rejects(owner.deciderDecouvertes({ids:Array(101).fill(ids[0])}));
 const refreshed=await recordDiscovery({title:created[0].title,domain:"modele",countryCode:"GN",sourceCode:source.code,sourceRef:"fixture:reference-v2",evidence:{sample:"latest",amount:42}});
 assert.equal(refreshed.id,ids[0]);assert.equal(refreshed.created,false);
 const [fresh]=await db.select().from(akeDiscoveries).where(eq(akeDiscoveries.id,ids[0]));
 const capture=archiveDiscoveryObservation(fresh);
 assert.equal(capture.premierEnregistrementLe,created[0].createdAt.toISOString());
 assert.equal(capture.dernierConstatEnregistreLe,fresh.updatedAt.toISOString());
 assert.deepEqual(capture.proof,{sample:"latest",amount:42});
 await new Promise(resolve=>setTimeout(resolve,10));
 assert((await owner.deciderDecouverte({id:ids[0],decision:"plus_tard"})).ok);
 const [postponed]=await db.select().from(akeDiscoveries).where(eq(akeDiscoveries.id,ids[0]));
 assert(postponed.updatedAt>fresh.updatedAt);
 assert.equal(archiveDiscoveryObservation(postponed).dernierConstatEnregistreLe,capture.dernierConstatEnregistreLe);

 const [first,second]=await Promise.all([owner.deciderDecouvertes({ids}),owner.deciderDecouverte({id:ids[0],decision:"oui"})]);
 assert(second.ok);const x=first.results.find(r=>r.id===ids[0]);assert(x?.ok);assert.equal(x.actionTaskId,second.actionTaskId);assert.equal(first.results.filter(r=>!r.ok).length,2);
 const tasks=await db.select().from(smartActionTasks).where(and(eq(smartActionTasks.source,"connaissance"),inArray(smartActionTasks.sourceId,ids)));assert.equal(tasks.length,1);const task=tasks[0];assert.equal(task.status,"manuel_requis");assert.equal(task.verifiedAt,null);assert.equal(task.params.autorisation,"licence");assert.equal(task.params.reference,"fixture:reference-v2");assert.deepEqual(task.params.preuve,{sample:"latest",amount:42});assert.equal(task.params.premierEnregistrementLe,capture.premierEnregistrementLe);assert.equal(task.params.dernierConstatEnregistreLe,capture.dernierConstatEnregistreLe);assert.equal(task.params.miseAJourRegistreAvantDecisionLe,postponed.updatedAt.toISOString());
 const [saved]=await db.select().from(akeDiscoveries).where(eq(akeDiscoveries.id,ids[0]));assert.equal(saved.actionTaskId,task.id);assert.equal(saved.decision,"oui");
 await recordDiscovery({title:created[0].title,domain:"modele",countryCode:"GN",sourceCode:source.code,sourceRef:"fixture:late",evidence:{sample:"late"}});
 const [unchanged]=await db.select().from(akeDiscoveries).where(eq(akeDiscoveries.id,ids[0]));
 assert.deepEqual(unchanged.evidence,saved.evidence);assert.equal(unchanged.sourceRef,saved.sourceRef);
 const steps=await db.select().from(smartActionSteps).where(eq(smartActionSteps.taskId,task.id));assert.deepEqual(steps.map(s=>s.step).sort(),["planifie","propose","valide"]);
 await assert.rejects(closeActionTask(task.id,"termine",pdg.id,"Réalisée manuellement par la direction."));
 await closeActionTask(task.id,"termine",pdg.id,"Fixture only: human reviewed synthetic reference A.");
 const [closed]=await db.select().from(smartActionTasks).where(eq(smartActionTasks.id,task.id));assert.equal(closed.status,"termine");assert.equal(closed.verifiedAt,null);
 console.log("PASS PDG-only, sourced eligible, foreign jurisdiction/source blocked, atomic manual task, concurrent idempotence, no verification invented");
}finally{
 const tasks=await db.select({id:smartActionTasks.id}).from(smartActionTasks).where(and(eq(smartActionTasks.source,"connaissance"),inArray(smartActionTasks.sourceId,ids)));
 if(tasks.length){const actionIds=tasks.map(t=>t.id);await db.delete(smartActivityLog).where(and(eq(smartActivityLog.targetType,"smart_action_task"),inArray(smartActivityLog.targetId,actionIds)));await db.delete(smartActionSteps).where(inArray(smartActionSteps.taskId,actionIds));await db.delete(smartActionTasks).where(inArray(smartActionTasks.id,actionIds));}
 await db.delete(akeDiscoveries).where(inArray(akeDiscoveries.id,ids));await db.delete(akeSources).where(eq(akeSources.id,source.id));await db.delete(users).where(inArray(users.id,[pdg.id,admin.id]));
}
process.exit(0);
