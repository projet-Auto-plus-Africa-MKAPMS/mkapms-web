import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { PARTNER_JOURNEYS, ALL_PARTNER_JOURNEYS, partnerJourney, partnerApplicationPath, HOME_MECHANIC_PROVIDER_PATH } from "../../../shared/partner-journeys.js";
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

test("catalogue complet : les 19 parcours existants et cinq métiers supplémentaires",()=>{
 assert.equal(ALL_PARTNER_JOURNEYS.length,24);
 assert.equal(new Set(ALL_PARTNER_JOURNEYS.map(j=>j.code)).size,24);
 for(const p of PROFESSION_CATALOG)assert.ok(ALL_PARTNER_JOURNEYS.some(j=>j.code===p.code),p.code);
 for(const j of ALL_PARTNER_JOURNEYS){assert.ok(existsSync("client/public"+j.photo),j.photo);assert.equal(partnerJourney(j.profile),j);}
 const vtc=partnerJourney("vtc-taxi")!;assert.match(vtc.desc,/Location de voitures/);assert.equal(PROFESSION_CATALOG.find(p=>p.code==="vtc_taxi")?.family,"vehicule");assert(!vtc.activities.some(a=>/transfert aéroport|transport professionnel/i.test(a)));assert.match(partnerJourney("location-mobilite")!.desc,/Location de véhicules/);
 assert.equal(PARTNER_SERVICES.find(s=>s.code==="vtc_taxi")?.label,"Location de véhicules VTC / Taxi");
});

test("Chaque métier dispose d’un lien distinct, et le prestataire mobile a son service propre",()=>{
 const links=ALL_PARTNER_JOURNEYS.map(j=>partnerApplicationPath(j.profile));
 assert.equal(new Set(links).size,ALL_PARTNER_JOURNEYS.length);
 assert.equal(partnerApplicationPath("mecanicien_domicile"),HOME_MECHANIC_PROVIDER_PATH);
 for(const c of ["mecanicien_domicile","pneumatiques","diagnostic_auto","fabricant","comptable_independant"]){
  const j=partnerJourney(c)!;assert.ok(j&&j.activities.length>=4&&j.questions.length===3);
  assert.ok(PARTNER_SERVICES.some(s=>s.professions.includes(c)),c);
 }
 assert.equal(partnerApplicationPath(),"/partenaires/inscription-partenaire");
 assert.equal(partnerApplicationPath("https://evil.invalid"),"/partenaires/inscription-partenaire");
});
