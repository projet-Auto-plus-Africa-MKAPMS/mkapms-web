import test from "node:test";
import assert from "node:assert/strict";
import { MANUAL_DIAGNOSTIC_EVENT, manualDiagnosticIssue, diagnosticSubscribers, manualDiagnosticReplayFilter, isManualDiagnosticReplay } from "../manual-diagnostic.js";
import { PgDialect } from "drizzle-orm/pg-core";
import { EVENT_TYPES } from "../catalog.js";
import { eventBusRouter } from "../index.js";
import { engineRegistryRouter } from "../../engine-registry/router.js";

const ctx=(role:string|null)=>({req:{headers:{}} as never,res:{} as never,user:role ? {uid:1,email:"fixture@example.invalid",role}:null} as never);
const denied=(e:any)=>e.code==="FORBIDDEN";
const bad=(e:any)=>e.code==="BAD_REQUEST";

test("the sole manual diagnostic is empty and audit-only; internal producers remain intact",()=>{
 assert.equal(manualDiagnosticIssue("pdg",MANUAL_DIAGNOSTIC_EVENT,{}),null);
 assert.equal(manualDiagnosticIssue("continuous_test",MANUAL_DIAGNOSTIC_EVENT,{}),null);
 assert.ok(manualDiagnosticIssue("pdg","moteur.retabli",{moteur:"test"}));
 assert.ok(manualDiagnosticIssue("continuous_test","moteur.retabli",{moteur:"continuous_test"}));
 assert.ok(manualDiagnosticIssue("pdg","vehicule.vendu",{}));
 assert.ok(manualDiagnosticIssue("pdg",MANUAL_DIAGNOSTIC_EVENT,{email:"fixture@example.invalid"}));
 assert.ok(manualDiagnosticIssue("payment",MANUAL_DIAGNOSTIC_EVENT,{}));
 assert.equal(manualDiagnosticIssue("engine_registry","moteur.retabli",{moteur:"core"}),null);
 assert.equal(manualDiagnosticIssue("payment","paiement.reussi",{reference:"fixture"}),null);
 const targets=[{engine:"audit_os",handler:"audit_trace"},{engine:"intelligences",handler:"intelligences_memoire"},{engine:"payout_engine",handler:"payout_vehicule_vendu"}];
 assert.deepEqual(diagnosticSubscribers(MANUAL_DIAGNOSTIC_EVENT,targets),[targets[0]]);
 assert.deepEqual(diagnosticSubscribers("paiement.reussi",targets),targets);
 assert.ok(EVENT_TYPES.find(t=>t.code===MANUAL_DIAGNOSTIC_EVENT)?.champs.length===0);
});

test("non-PDG callers cannot publish, spoof registry publisher, forge heartbeat or control bus", async()=>{
 for(const role of [null,"user","pro","employee","admin","supplier","carrier"]){
   const b=eventBusRouter.createCaller(ctx(role)),r=engineRegistryRouter.createCaller(ctx(role));
   await assert.rejects(b.publier({type:MANUAL_DIAGNOSTIC_EVENT}),denied);
   await assert.rejects(r.publishEvent({source:"pdg",type:MANUAL_DIAGNOSTIC_EVENT}),denied);
   await assert.rejects(r.heartbeat({name:"core",status:"ok"}),denied);
   await assert.rejects(b.distribuer({limit:1}),denied);
   await assert.rejects(b.basculerAbonnement({id:1,actif:false}),denied);
   await assert.rejects(b.remises({limit:1}),denied);
   await assert.rejects(r.events({limit:1}),denied);
   await assert.rejects(r.memorySummary(),denied);
   await assert.rejects(r.memory({engine:"core",limit:1}),denied);
 }
});

test("PDG cannot use manual endpoints to publish business/health events or send private data",async()=>{
 const b=eventBusRouter.createCaller(ctx("super_admin")),r=engineRegistryRouter.createCaller(ctx("super_admin"));
 for(const type of ["moteur.retabli","paiement.reussi","vehicule.vendu","engine.probe_failed","unknown"]){
  await assert.rejects(b.publier({type} as never),bad);
  await assert.rejects(r.publishEvent({source:"pdg",type} as never),bad);
 }
 await assert.rejects(b.publier({type:MANUAL_DIAGNOSTIC_EVENT,payload:{text:"test"}} as never),bad);
 await assert.rejects(r.publishEvent({source:"engine_registry",type:MANUAL_DIAGNOSTIC_EVENT} as never),bad);
 await assert.rejects(r.publishEvent({source:"pdg",type:MANUAL_DIAGNOSTIC_EVENT,targets:["payout_engine"]} as never),bad);
 await assert.rejects(r.heartbeat({name:"core",status:"ok"}),denied);
});

test("historical manual replay filter is SELECT-only and rejects spoof/old recovery/extra payload",()=>{
 const q = new PgDialect().sqlToQuery(manualDiagnosticReplayFilter());
 assert.match(q.sql,/NOT .*"engine_events"\."source" = 'pdg'/s);
 assert.match(q.sql,/"engine_events"\."source" = 'continuous_test'.*moteur.retabli/s);
 assert.match(q.sql,/coalesce\("engine_events"\."payload", '\{\}'::jsonb\) <> '\{\}'::jsonb/);
 assert.deepEqual(q.params,[MANUAL_DIAGNOSTIC_EVENT,MANUAL_DIAGNOSTIC_EVENT]);
 assert.doesNotMatch(q.sql,/update |delete |insert /i);
});

test("human replay SQL is explicitly diagnostic-only; the automated scheduler stays unchanged", ()=>{
 const dialect=new PgDialect();
 const auto=dialect.sqlToQuery(manualDiagnosticReplayFilter("auto"));
 const implicit=dialect.sqlToQuery(manualDiagnosticReplayFilter());
 assert.deepEqual(auto,implicit);
 assert.equal(isManualDiagnosticReplay("auto"),false);
 assert.equal(isManualDiagnosticReplay("test"),false);
 for(const trigger of ["manuel","manuel_diagnostic","manual"]) {
   const scoped=dialect.sqlToQuery(manualDiagnosticReplayFilter(trigger));
   assert.equal(isManualDiagnosticReplay(trigger),true);
   assert.match(scoped.sql,/AND "engine_events"\."type" = \$\d+\s*$/);
   assert.deepEqual(scoped.params,[...auto.params,MANUAL_DIAGNOSTIC_EVENT]);
 }
});
