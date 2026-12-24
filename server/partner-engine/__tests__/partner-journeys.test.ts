import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { PARTNER_JOURNEYS, partnerJourney } from "../../../shared/partner-journeys.js";
import { PARTNER_SERVICES } from "../services.js";
import { PROFESSION_CATALOG } from "../../pro-portal/catalog.js";

test("16 métiers : images locales, profils et formulaires distincts",()=>{
 assert.equal(PARTNER_JOURNEYS.length,16);
 assert.equal(new Set(PARTNER_JOURNEYS.map(j=>j.code)).size,16);
 assert.equal(new Set(PARTNER_JOURNEYS.map(j=>j.profile)).size,16);
 for(const j of PARTNER_JOURNEYS){
  assert.equal(partnerJourney(j.profile),j);
  assert.equal(partnerJourney(j.code),j);
  assert.ok(existsSync("client/public"+j.photo),j.photo);
  assert.ok(j.intro.length>100);
  assert.ok(j.activities.length>=4&&j.activities.length<=20);
  assert.equal(j.questions.length,3);
  assert.equal(new Set(j.questions.map(q=>q[0])).size,j.questions.length);
  assert.ok(j.questions.every(([k,l,p])=>k.length<=40&&l&&p));
  assert.equal(j.process.length,3);
  assert.ok(j.documents.length>=2);
  assert.equal(Boolean(j.manual),!PARTNER_SERVICES.some(s=>s.professions.includes(j.code)));
 }
});
test("liens précédents et métiers distincts préservés",()=>{
 for(const profile of ["service-automobile","vendeur-vehicules","location-mobilite","depannage","controle","transporteur","pieces-automobiles","fournisseur"])assert.ok(partnerJourney(profile));
 assert.equal(partnerJourney("concessionnaire")?.code,"concessionnaire");
 assert.equal(partnerJourney("lavage")?.code,"lavage");
 assert.equal(partnerJourney("preparateur")?.code,"preparateur");
 assert.ok(PARTNER_SERVICES.find(s=>s.code==="lavage")?.professions.includes("lavage"));
 assert.ok(PARTNER_SERVICES.find(s=>s.code==="lavage")?.professions.includes("preparateur"));
 assert.ok(PARTNER_SERVICES.find(s=>s.code==="catalogue_fournisseur")?.professions.includes("fournisseur"));
 // Les autres professions restent disponibles depuis la source Pro Portal.
 assert.ok(PROFESSION_CATALOG.some(j=>j.code==="comptabilite"));
});
