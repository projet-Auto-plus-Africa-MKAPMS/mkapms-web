import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluateReadinessGraph, type ReadinessRow } from "../readiness-evaluation.js";
import { MOTEURS } from "../../data/moteurs.js";
import { isTechnicalIntegration } from "../technical-integrations.js";

const NOW=Date.parse("2026-01-02T00:00:00Z");
const row=(name:string,dependencies:string[]=[],patch:Partial<ReadinessRow>={}):ReadinessRow=>({
  name,label:name,category:"service",version:"1",state:"active",health:"ok",lastHeartbeat:new Date(NOW),dependencies,...patch
});
const evaluate=(rows:ReadinessRow[],technical=(a:string,b:string)=>false)=>evaluateReadinessGraph(new Map(rows.map(r=>[r.name,r])),technical,NOW);

test("transitive missing, down and stale dependencies block downstream, including reversed order",()=>{
 for(const bad of [null,row("C",[],{health:"down"}),row("C",[],{lastHeartbeat:new Date(0)}),row("C",[],{state:"disabled"})]){
  const rows=[row("A",["B"]),row("B",["C"]),...(bad?[bad]:[])];
  const r=evaluate(rows);const reversed=evaluate([...rows].reverse());
  assert.equal(r.get("A")?.operational,"partiel");
  assert.deepEqual(r.get("A")?.unhealthyDependencies,["B"]);
  assert.notEqual(r.get("B")?.operational,"ok");
  assert.deepEqual(reversed.get("A"),r.get("A"));
 }
});
test("healthy acyclic chain and recovered dependency regain coverage",()=>{
 const r=evaluate([row("A",["B"]),row("B",["C"]),row("C")]);
 for(const name of ["A","B","C"]) assert.equal(r.get(name)?.operational,"ok");
});
test("healthy business cycle warns without fabricated degradation; real failure propagates",()=>{
 const r=evaluate([row("A",["B"]),row("B",["C"]),row("C",["B"]),row("Self",["Self"])]);
 for(const name of ["A","B","C","Self"]) assert.equal(r.get(name)?.operational,"ok");
 assert.match(r.get("B")!.reason,/Cycle de dépendances métier/);
 assert.match(r.get("Self")!.reason,/Cycle/);
 const broken=evaluate([row("A",["B"]),row("B",["A"],{health:"down"})]);
 assert.equal(broken.get("A")?.operational,"partiel");
 assert.equal(broken.get("B")?.operational,"hors_service");
 const inherited=evaluate([row("A",["B"]),row("B",["A","C"]),row("C",[],{health:"down"})]);
 assert.equal(inherited.get("A")?.operational,"partiel");assert.equal(inherited.get("B")?.operational,"partiel");
});
test("technical cycle healthy; no transitive dependency fabricated, but direct outage remains visible",()=>{
 const technical=(a:string,b:string)=>a==="A"&&b==="B";
 const r=evaluate([row("A",["B"]),row("B",["A"])],technical);
 assert.equal(r.get("A")?.operational,"ok");assert.equal(r.get("B")?.operational,"ok");
 const partial=evaluate([row("A",["B"]),row("B",["C"])],technical);
 assert.equal(partial.get("A")?.operational,"ok");assert.equal(partial.get("B")?.operational,"non_configure");
 const down=evaluate([row("A",["B"]),row("B",[],{health:"down"})],technical);
 assert.equal(down.get("A")?.operational,"partiel");
});
test("invalid heartbeat fails closed without an invalid timestamp",()=>{
 const r=evaluate([row("invalid",[],{lastHeartbeat:"malformed"})]).get("invalid")!;
 assert.equal(r.operational,"non_configure");assert.equal(r.heartbeatStale,true);assert.equal(r.lastHeartbeat,null);
});
test("real graph with 99 healthy synthetic rows does not invent unhealthy engines",()=>{
 const rows=MOTEURS.map(m=>row(m.moteur,[...m.dependances]));
 const r=evaluate(rows,isTechnicalIntegration);
 assert.equal(r.size,MOTEURS.length);
 for(const item of r.values()) assert.equal(item.operational,"ok",item.name);
 assert.ok([...r.values()].some(item=>item.reason.includes("Cycle de dépendances métier")));
});
test("generated Frontier manifest is not evidence of runtime dependency",()=>{
 const f=MOTEURS.find(m=>m.moteur==="frontier_os")!;
 assert.ok(f);
 for(const proofs of Object.values(f.preuvesDependances)) {
  assert.ok(proofs.every(p=>!p.includes("frontier-os/inventaire/plateforme.generated.ts")&&!p.includes("frontier-os/inventaire/boutique.generated.ts")));
 }
});

test("explicit optional delivery reads remain real graph edges without blocking marketplace when logistics stages or is absent",()=>{
 for(const source of ["achat","pieces"]){
  for(const target of [null,row("logistics_engine",[],{state:"staging"}),row("logistics_engine",[],{health:"down"})]){
   const rows=[row(source,["logistics_engine"]),...(target?[target]:[])];
   const result=evaluate(rows).get(source)!;
   assert.equal(result.operational,"ok");
   assert.deepEqual(result.dependencies,["logistics_engine"]);
   assert.deepEqual(result.unavailableOptionalReads,["logistics_engine"]);
   assert.deepEqual(result.missingDependencies,[]);
   assert.deepEqual(result.unhealthyDependencies,[]);
  }
 }
 const missingParts=evaluate([row("logistics_engine",["parts_engine"])]).get("logistics_engine")!;
 assert.equal(missingParts.operational,"ok");
 assert.deepEqual(missingParts.unavailableOptionalReads,["parts_engine"]);
 for(const [from,to] of [["achat","logistics_engine"],["pieces","logistics_engine"],["logistics_engine","parts_engine"]]){
  const manifest=MOTEURS.find(m=>m.moteur===from)!;
  assert.ok(manifest.dependancesLecturesOptionnelles?.includes(to));
  assert.ok(manifest.dependancesDetectees.includes(to));
  assert.ok(!manifest.dependancesDeclarees.includes(to));
 }
});
