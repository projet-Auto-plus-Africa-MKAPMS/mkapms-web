import test from "node:test";
import assert from "node:assert/strict";
import { excludedHtml, excludedPageHtml, indexKind, NOINDEX_META, validProgrammaticPage, isPublicListingReference } from "./seo-index-policy.js";

test("internal and unknown routes are excluded without changing access", () => {
  for (const p of ["/reset-password","/espace-pro","/investissement","/admin","/superadmin/admin-pieces","/wallet","/wallet/pro","/labs","/labs/data-cloud-auto","/notifications","/vente/dossier-vehicule/17","/location/mes-candidatures","/verifier-document/FACTURE","/ville/paris","/region/ile-de-france","/pays/fr/paris","/fr/paris","/service/garage/paris","/blog/news","/anything","/compte","/messagerie","/louer/historique"]) {
    assert.equal(indexKind(p,"site"), "excluded", p);
  }
  assert.equal(indexKind("/acheter/particulier","pro"), "excluded");
  assert.equal(indexKind("/comptables","site","mon-cabinet=1"), "excluded");
  assert.equal(indexKind("/suppression-compte","site","jeton=x"), "excluded");
});
test("public services and data-backed pages remain eligible", () => {
  for (const p of ["/","/investisseurs/espace-investisseurs","/investisseurs/objectif-global","/investissement/devenir-investisseur","/garage-plus","/univers","/aide","/acheter/moto","/acheter/reprise","/recherche-universelle"]) assert.equal(indexKind(p,"site"),"static",p);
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

test("legacy IA directory receives truthful nonindexable metadata, without touching direct public services", () => {
  const template = '<html><head><title>MKA.P-MS — Auto Plus Africa</title><meta name="description" content="50 000 véhicules" /><meta property="og:title" content="ancienne page" /><meta name="twitter:title" content="ancienne page" /><!--SEO--></head><body><div id="root"></div></body></html>';
  for (const domain of ["fr", "pro", "site"]) {
    assert.equal(indexKind("/ia", domain), "excluded");
    assert.equal(indexKind("/intelligences", domain), "static");
    assert.equal(indexKind("/ia/abonnements", domain), "static");
    assert.equal(indexKind("/livraison-vehicule", domain), "static");
    assert.equal(indexKind("/", domain), "static");
  }
  const output = excludedPageHtml(template, "/ia/");
  assert.match(output, /<title>AL-HUDHUD·M — Outils et services IA MKA.P-MS<\/title>/);
  assert.match(output, /Découvrez les parcours d’assistance IA/);
  assert.equal((output.match(/<title>/g) ?? []).length, 1);
  assert.equal((output.match(/<meta name="description"/g) ?? []).length, 1);
  assert.equal((output.match(/<meta name="robots" content="noindex"/g) ?? []).length, 1);
  assert.doesNotMatch(output, /50 000|ancienne page|Auto Plus Africa/);
  assert.match(output, /<div id="root"><\/div>/);
  assert.equal(excludedPageHtml(template, "/compte"), excludedHtml(template));
});

test("public discovery landings only: query/filter/transaction state stays unindexed", () => {
  for (const domain of ["site","fr","pro"]) {
    for (const path of ["/acheter/moto","/recherche-universelle","/acheter/reprise"]) {
      assert.equal(indexKind(path,domain), "static");
      assert.equal(indexKind(path+"/",domain,"pays=GN&lang=fr&v=807&utm_source=google"),"static");
      for (const params of ["q=garage","resultats=1","marque=Yamaha","type=moto","budget=1000","ville=Paris","page=2","filtre=1","step=2","reference=x","token=x","email=x","plaque=123","mode=pro"]) {
        assert.equal(indexKind(path,domain,params),"excluded",path+"?"+params);
      }
    }
    for (const path of ["/wallet","/compte","/messagerie","/louer/historique","/recherche"]) assert.equal(indexKind(path,domain),"excluded");
    // A data-backed old listing is considered by the existing listing engine, not by the static allowlist.
    assert.equal(indexKind("/louer/mkapms/vehicule/8002",domain),"listing");
  }
});
