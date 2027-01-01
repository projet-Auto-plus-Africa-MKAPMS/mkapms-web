import {test} from "node:test";
import assert from "node:assert/strict";
import {hasHomeMechanicService,HOME_MECHANIC_QUOTE_PATH} from "../garage-services";
import {resumeService} from "../serviceNavigation";
test("home mechanic selection requires explicit positive capability token",()=>{
  assert.equal(hasHomeMechanicService("Diagnostic, Mécanicien à domicile"),true);
  assert.equal(hasHomeMechanicService("mecanicien-domicile;Réparation"),true);
  for(const s of ["Garage", "Diagnostic", "Pas de mécanicien à domicile", "dépannage à domicile", "", null]) assert.equal(hasHomeMechanicService(s),false);
});
test("auth resumes exact at-home quote rather than exposing arbitrary route values",()=>{
  assert.equal(resumeService(HOME_MECHANIC_QUOTE_PATH),HOME_MECHANIC_QUOTE_PATH);
  assert.equal(resumeService(HOME_MECHANIC_QUOTE_PATH+"&owner=12"),undefined);
});

import {ESTIMATION_SERVICE_CATALOG,GARAGE_SERVICE_OPTIONS} from "../garage-services";
import {HOME_MECHANIC_PRICE_EXAMPLES,HOME_MECHANIC_PRICE_KEYS,homeMechanicEditorialGroups} from "../home-mechanic-editorial";
test("home mechanic footer covers every existing service once, excluding its own entry route",()=>{
  const grouped=homeMechanicEditorialGroups().flatMap(g=>g.services);
  const expected=ESTIMATION_SERVICE_CATALOG.filter(s=>s.id!=="mecanicien-domicile").map(s=>s.id);
  assert.deepEqual(grouped.map(s=>s.id).sort(),[...expected].sort());
  assert.equal(new Set(grouped.map(s=>s.id)).size,expected.length);
  for(const s of grouped)for(const option of s.options){
    assert.ok(option.key.startsWith(s.id+"::"));
    assert.ok(GARAGE_SERVICE_OPTIONS.some(o=>o.key===option.key));
  }
  for(const s of grouped.filter(s=>!s.manual))assert.ok(s.options.length>0,s.id);
  assert.ok(grouped.some(s=>s.id==="nouveau"&&s.manual));
  assert.ok(grouped.some(s=>s.id==="rdv-autre"&&s.manual));
});
test("representative cards select exact registered subtypes, without any numeric benchmark",()=>{
  assert.equal(HOME_MECHANIC_PRICE_KEYS.length,6);
  assert.equal(new Set(HOME_MECHANIC_PRICE_KEYS).size,6);
  for(const card of HOME_MECHANIC_PRICE_EXAMPLES){
    assert.ok(GARAGE_SERVICE_OPTIONS.some(o=>o.key===card.key),card.key);
    assert.deepEqual(Object.keys(card).sort(),["detail","key","title"]);
  }
});
