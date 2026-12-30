import assert from "node:assert/strict";
import { test } from "node:test";
import { creerPreuveRecente, routesTexteConfigurees, FENETRE_PREUVE_MS } from "../diagnostic-recent.js";

test("configuration texte seule, aucune sonde et aucun SELECT sans domaine", async () => {
  const states=[{code:"fixture",capability:"ia_texte",status:"configure",wireStatus:"CONNECTED_AND_TESTED"},
  {code:"fixture_vision",capability:"ia_vision",status:"actif",wireStatus:"CONNECTED_AND_TESTED"},
  {code:"disabled",capability:"ia_texte",status:"suspendu",wireStatus:"CONNECTED_AND_TESTED"}];
  assert.deepEqual(routesTexteConfigurees(states),["fixture"]);
  const preuve=creerPreuveRecente(async()=>{throw Error("appel interdit");});
  assert.equal(await preuve(undefined,["fixture"]),false);
  assert.equal(await preuve("automobile",[]),false);
});
test("la portée, les routes et l'âge de la preuve sont bornés, aucun cache transversal",async()=>{
  let now=2_000_000;
  let appels=0;
  const preuve=creerPreuveRecente(async(scope,since,until,routes,limit)=>{
    appels++;
    assert.equal(until.getTime()-since.getTime(),FENETRE_PREUVE_MS);
    assert.equal(limit,129);
    return scope==="generaliste" && routes.includes("fixture") ? now-1000:null;
  },()=>now);
  const simultanes=await Promise.all([preuve("generaliste",["fixture"]),preuve("generaliste",["fixture"])]);
  assert.deepEqual(simultanes,[true,true]);assert.equal(appels,1);
  assert.equal(await preuve("automobile",["fixture"]),false);
  assert.equal(await preuve("generaliste",["autre"]),false);
  assert.equal(appels,3);
  now+=30_001;
  assert.equal(await preuve("generaliste",["fixture"]),true);
  assert.equal(appels,4);
});
test("aucune preuve périmée ou future, échec DB toléré, cache positif jamais prolongé",async()=>{
  let now=1_000_000;
  const observe=now-FENETRE_PREUVE_MS+10;
  const preuve=creerPreuveRecente(async()=>observe,()=>now);
  assert.equal(await preuve("generaliste",["fixture"]),true);
  now+=10;
  assert.equal(await preuve("generaliste",["fixture"]),false);
  const panne=creerPreuveRecente(async()=>{throw Error("fixture DB failure");},()=>now);
  assert.equal(await panne("generaliste",["fixture"]),false);
  const future=creerPreuveRecente(async()=>now+1,()=>now);
  assert.equal(await future("generaliste",["fixture"]),false);
});
