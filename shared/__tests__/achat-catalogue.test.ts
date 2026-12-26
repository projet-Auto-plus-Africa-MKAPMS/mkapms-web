import test from "node:test";
import assert from "node:assert/strict";
import { ACHAT_CATEGORIES,achatGroupCategories,isAchatCategory,isAchatGroup } from "../achat-catalogue.js";
test("catalogue porte toutes les catégories et groupes réels",()=>{
 assert.equal(new Set(ACHAT_CATEGORIES).size,ACHAT_CATEGORIES.length);
 assert(isAchatCategory("camion"));assert(isAchatCategory("pelleteuse"));
 assert(isAchatCategory("camping-car"));assert(isAchatCategory("scooter 125"));
 assert(!isAchatCategory("voiture"));assert(isAchatGroup("voiture"));assert(!isAchatGroup("prototype"));
 assert(achatGroupCategories("engin")===undefined);
 assert(achatGroupCategories("engins")?.includes("pelleteuse"));
 assert(!achatGroupCategories("engins")?.includes("camion"));
 assert(achatGroupCategories("voiture")?.includes("suv / crossover"));
 assert(!achatGroupCategories("moto")?.includes("berline"));
});
