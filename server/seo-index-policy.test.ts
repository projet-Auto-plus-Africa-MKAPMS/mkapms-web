import test from "node:test";
import assert from "node:assert/strict";
import { excludedHtml, indexKind, NOINDEX_META, validProgrammaticPage, isPublicListingReference } from "./seo-index-policy.js";

test("internal and unknown routes are excluded without changing access", () => {
  for (const p of ["/reset-password","/espace-pro","/investissement","/admin","/superadmin/admin-pieces","/wallet","/wallet/pro","/labs","/labs/data-cloud-auto","/notifications","/vente/dossier-vehicule/17","/location/mes-candidatures","/verifier-document/FACTURE","/ville/paris","/region/ile-de-france","/pays/fr/paris","/fr/paris","/service/garage/paris","/blog/news","/anything","/acheter/moto"]) {
    assert.equal(indexKind(p,"site"), "excluded", p);
  }
  assert.equal(indexKind("/acheter/particulier","pro"), "excluded");
  assert.equal(indexKind("/comptables","site","mon-cabinet=1"), "excluded");
  assert.equal(indexKind("/suppression-compte","site","jeton=x"), "excluded");
});
test("public services and data-backed pages remain eligible", () => {
  for (const p of ["/","/investisseurs/espace-investisseurs","/investisseurs/objectif-global","/investissement/devenir-investisseur","/garage-plus","/univers","/aide"]) assert.equal(indexKind(p,"site"),"static",p);
  assert.equal(indexKind("/demarches","site","pays=GN&v=123"),"static");
  assert.equal(indexKind("/acheter/particulier/vehicule/33","site"),"listing");
  assert.equal(indexKind("/pieces/produit/25","site"),"part");
  assert.equal(indexKind("/garages/auto","site"),"garage");
  assert.equal(indexKind("/avis/garage","site"),"review");
  assert.equal(indexKind("/service/reparation","site"),"programmatic");
});
test("missing and thin programmatic pages cannot be advertised", () => {
  const page = { slug:"service/garage",title:"Garage",metaDescription:"Réparation",h1:"Garage",content:"x".repeat(120) };
  assert.equal(validProgrammaticPage(page),true);
  assert.equal(validProgrammaticPage({...page,content:"<b>vide</b>"}),false);
  assert.equal(validProgrammaticPage({...page,slug:"ville/paris"}),false);
  assert.equal(validProgrammaticPage({...page,slug:"wallet"}),false);
});
test("noindex is delivered in initial HTML", () => {
  assert.equal(excludedHtml('<head><meta name="robots" content="index" /><!--SEO--></head>'),'<head>'+NOINDEX_META+'</head>');
  assert.equal(excludedHtml('<head></head>'),'<head>'+NOINDEX_META+'</head>');
});

test("explicitly demo listings are not eligible for indexation", () => {
  for (const ref of ["DEMO-9093", "demo-9074", "TEST-1", "FIXTURE-2"]) assert.equal(isPublicListingReference(ref),false);
  for (const ref of [null,"MKA-A-000123","VO-339"]) assert.equal(isPublicListingReference(ref),true);
});
