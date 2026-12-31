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
