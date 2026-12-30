import assert from "node:assert/strict";
import { test } from "node:test";
import { causeDecision, descriptionEchecEchange, etatConfigurationPublique } from "../diagnostic-echange.js";

test("les causes de route sont structurées et distinctes", () => {
  assert.equal(causeDecision("aucun_fournisseur"), "route_indisponible");
  for (const verdict of ["refus_confidentialite","refus_capacite","refus_pays"])
    assert.equal(causeDecision(verdict), "politique");
  assert.equal(causeDecision("route"), "non_verifie");
});
test("les alertes legacy et les charges inconnues ne racontent jamais de cause inventée", () => {
  for (const valeur of [undefined, null, "", "secret-client", "constructor", "__proto__"])
    assert.match(descriptionEchecEchange(valeur), /Cause non vérifiée/);
  const causes = ["configuration","politique","route_indisponible","fournisseur_refuse","reponse_inutilisable","non_verifie"];
  assert.equal(new Set(causes.map(descriptionEchecEchange)).size, causes.length);
  for (const cause of causes)
    assert.doesNotMatch(descriptionEchecEchange(cause), /secret-client|Côté direction, la génération de code/);
});
test("une clé texte et sa capacité vision ne prouvent jamais deux routes ou un succès actuel", () => {
  const texte = {code:"openai",capability:"ia_texte",status:"configure",wireStatus:"CONNECTED_AND_TESTED"};
  const vision = {...texte, code:"openai_vision",capability:"ia_vision"};
  const mistral = {...texte,code:"mistral",status:"actif"};
  assert.equal(etatConfigurationPublique([]), "unavailable");
  assert.equal(etatConfigurationPublique([vision]), "unavailable");
  assert.equal(etatConfigurationPublique([texte, vision]), "degraded");
  assert.equal(etatConfigurationPublique([texte, mistral]), "degraded");
  assert.equal(etatConfigurationPublique([{...texte,status:"suspendu"}]), "unavailable");
  assert.equal(etatConfigurationPublique([{...texte,wireStatus:"REGISTERED"}]), "unavailable");
});
