import test from "node:test";
import assert from "node:assert/strict";
import { comparaisonLocaleAttestee, modeleLocalAtteste, preuveTraficClient } from "../autonomie-preuves.js";

test("une URL déclarée ou usage ancien ne prouve pas une réponse récente", () => {
  assert.equal(modeleLocalAtteste("configure", 0), false);
  assert.equal(modeleLocalAtteste("configure", 2), false);
  assert.equal(modeleLocalAtteste("actif", 0), false);
  assert.equal(modeleLocalAtteste("suspendu", 3), false);
  assert.equal(modeleLocalAtteste(undefined, 3), false);
  assert.equal(modeleLocalAtteste("actif", 1), true);
});

test("une part 100 pour un tiers n'est pas une part interne", () => {
  const preuve = preuveTraficClient([{ candidat: "mistral", part: 100 }, { candidat: null, part: 100 }]);
  assert.equal(preuve.partLocaleConfiguree, 0);
  assert.equal(preuve.partClientMesuree, null);
  assert.equal(preuve.detachementAtteste, false);
});

test("une part locale 100 ne prouve ni le trafic client ni le détachement", () => {
  const preuve = preuveTraficClient([{ candidat: "modele_local", part: 100 }]);
  assert.equal(preuve.partLocaleConfiguree, 100);
  assert.equal(preuve.partClientMesuree, null);
  assert.equal(preuve.detachementAtteste, false);
});

test("30 observations ne constituent une preuve que si les 30 paires sont favorables", () => {
  assert.equal(comparaisonLocaleAttestee(29,29), false);
  assert.equal(comparaisonLocaleAttestee(30,0), false);
  assert.equal(comparaisonLocaleAttestee(30,29), false);
  assert.equal(comparaisonLocaleAttestee(30,30), true);
});
