import assert from "node:assert/strict";
import { ALL_PLANS, PLAN_CATEGORY_LABELS, AD_PLACEMENTS } from "../plans.js";
import { PLAN_GROUPS, defaultPlanCategory, planHref, planSection, planSearchMatches, resolvePlanSelection } from "../plan-navigation.js";
import { resumeService } from "../serviceNavigation.js";
const categories=PLAN_GROUPS.flatMap(g=>g.categories);
assert.equal(new Set(categories).size,categories.length);
assert.deepEqual(new Set(categories),new Set(Object.keys(PLAN_CATEGORY_LABELS)));
assert.equal(new Set(ALL_PLANS.map(p=>p.code)).size,ALL_PLANS.length);
for(const p of ALL_PLANS){
 assert.equal(resolvePlanSelection(p.category,p.code).plan?.code,p.code);
 assert.equal(resumeService(planHref(p.category,p.code)),planHref(p.category,p.code));
}
assert.equal(resolvePlanSelection("garage","loc_start").plan,undefined);
assert.equal(defaultPlanCategory({role:"pro",proCategory:"fournisseur_pieces"}),"pieces");
assert.equal(defaultPlanCategory({role:"society",proCategory:"loueur"}),"location");
assert.equal(defaultPlanCategory({role:"garage"}),"garage");
assert.equal(defaultPlanCategory({role:"user"}),"particulier");
assert.equal(defaultPlanCategory({role:"garage",proCategory:"depanneur"}),"depannage");
assert.equal(planSection(ALL_PLANS.find(p=>p.code==="vo_mod_cg")!),"Modules complémentaires");
assert.equal(planSection(ALL_PLANS.find(p=>p.code==="livraison_moto_elite")!),"Moto et scooter");
assert.equal(ALL_PLANS.find(p=>p.code==="garage_start")?.priceEur,29);
assert.equal(ALL_PLANS.find(p=>p.code==="livraison_moto_elite")?.priceEur,39.99);
assert.equal(AD_PLACEMENTS.find(p=>p.code==="ad_produit")?.priceEur,39);
assert(planSearchMatches(ALL_PLANS.find(p=>p.code==="vo_mod_historique")!,"historique"));
for(const bogus of ["https://evil.example/abonnements","//evil.example","/abonnements?categorie=garage&offre=loc_start","/louer/pro/vehicule/1?next=evil","/louer/pro/vehicule/0"]) assert.equal(resumeService(bogus),undefined);
assert.equal(resumeService("/louer/pro/vehicule/123"),"/louer/pro/vehicule/123");
console.log("PASS",ALL_PLANS.length,"codes uniques, catégories, prix inchangés, recherche et routes autorisées");
