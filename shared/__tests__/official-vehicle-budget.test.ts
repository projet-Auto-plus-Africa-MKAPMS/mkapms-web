import { test } from "node:test";
import assert from "node:assert/strict";
import { officialVehicleBudget, officialInstallmentParts, officialSellerMapQuery } from "../official-vehicle-budget.js";
test("fractionné : prix réel, durée et limites métier", () => {
  assert.deepEqual(officialVehicleBudget("1800.00", "paiement", 5), { monthly:360, option:0, total:1800, months:5 });
  assert.equal(officialVehicleBudget(3200,"paiement",10)?.monthly,320);
  assert.equal(officialVehicleBudget(1800,"paiement",60),null);
  assert.equal(officialVehicleBudget(1800,"paiement",10,true),null);
  assert.deepEqual(officialInstallmentParts(true),[2,3,4,5]);
});
test("LOA : repère de budget et rachat hypothétique, pas mensualité contractuelle", () => {
  assert.deepEqual(officialVehicleBudget(1800,"loa",48),{monthly:31.875,option:270,total:1800,months:48});
  assert.equal(officialVehicleBudget(3200,"loa",24)?.monthly,2720/24);
  assert.equal(officialVehicleBudget(1800,"loa",12),null);
});
test("prix indisponible : aucune fausse estimation", () => {
  for (const p of [null,undefined,"",0,-1,"NaN",Infinity]) assert.equal(officialVehicleBudget(p,"loa",48),null);
});
test("localisation : pays et ville publiés, aucun Paris par défaut", () => {
  assert.equal(officialSellerMapQuery("Belloy-en-France","95270","FR"),"Belloy-en-France 95270 FR");
  assert.equal(officialSellerMapQuery("Conakry",null,"GN"),"Conakry GN");
  assert.equal(officialSellerMapQuery(null,null,"FR"),null);
});
