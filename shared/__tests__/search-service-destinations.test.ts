import { test } from "node:test";
import assert from "node:assert/strict";
import { canonicalSearchDestination, localServiceDestination, LOCAL_SERVICE_DESTINATIONS, uniqueSearchTargets } from "../search-service-destinations";
import { serviceNavigation } from "../serviceNavigation";
import { LOCAL_SERVICES } from "../../server/proximity-engine/sources";

test("local services open their dedicated service, not a generic catalogue", () => {
  for (const [code, target] of Object.entries(LOCAL_SERVICE_DESTINATIONS)) {
    assert.equal(localServiceDestination(code), target);
    assert.equal(canonicalSearchDestination("/pres-de-moi?service=" + code), target);
    assert.equal(LOCAL_SERVICES.find(s => s.code === code)?.path, target);
    assert.ok(!target.startsWith("/pres-de-moi"));
  }
  assert.equal(localServiceDestination("constructor"), undefined);
});
test("duplicate aliases collapse while distinct service workflows stay separate", () => {
  const values = ["/garages","/pres-de-moi?service=garage","/garage/assistance-routiere","/depannage","/garage/centre-lavage","/garage/esthetique-auto","/garage/pneumatiques","/garage/demande-devis","/livraison","/livraison-vehicule","/demarches","/carte-grise"];
  assert.equal(uniqueSearchTargets(values, value => value).length, 9);
  assert.equal(canonicalSearchDestination("/carte-grise"), "/demarches/carte-grise-demarche");
  assert.notEqual(canonicalSearchDestination("/pieces"), canonicalSearchDestination("/pres-de-moi?service=pieces"));
  assert.equal(canonicalSearchDestination("/garage/pneumatiques"), "/garage/demande-devis?service=pneus");
  assert.equal(canonicalSearchDestination("/acheter/historique-vehicule"), "/historique");
});
test("every distinct canonical search destination has a registered button", () => {
  for (const [,screen,path] of serviceNavigation.filter(row => row[0].startsWith("recherche_") && row[0].endsWith("_direct"))) {
    assert.equal(screen,"/recherche-universelle");
    assert.equal(canonicalSearchDestination(path),path);
  }
});
