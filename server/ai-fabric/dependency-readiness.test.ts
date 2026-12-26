import assert from "node:assert/strict";
import { test } from "node:test";
import { assessDependency, type DependencyCandidate } from "./dependency-readiness.js";

const candidate = (patch: Partial<DependencyCandidate> = {}): DependencyCandidate => ({
  code: "openai", label: "OpenAI", capability: "ia_texte", status: "configure",
  missingEnv: [], wireStatus: "CONNECTED_AND_TESTED",
  confidentialityMax: "interne", switchingNote: null, ...patch,
});
test("clé Anthropic présente ne donne pas une alternative routable", () => {
  const report = assessDependency("ia_texte", [candidate(),candidate({code:"anthropic",label:"Anthropic",wireStatus:"REGISTERED"})]);
  assert.equal(report.verdict,"fournisseur_unique");
  assert.deepEqual(report.disponibles,["OpenAI"]);
  assert.deepEqual(report.configurables,["Anthropic"]);
});
test("les services non câblés, suspendus, non configurés ou incomplets n'entrent jamais dans la couverture", () => {
  const reject = [
    {code:"anthropic",wireStatus:"REGISTERED"},
    {code:"mistral",wireStatus:"CONNECTED_NOT_TESTED"},
    {code:"local",wireStatus:"IMPLEMENTED_NOT_CONNECTED"},
    {code:"unknown",wireStatus:undefined},
    {code:"suspended",status:"suspendu"},
    {code:"unconfigured",status:"non_configure"},
    {code:"missing",missingEnv:["fixture"]},
  ].map(p => candidate({...p,label:p.code}));
  const r = assessDependency("ia_texte",reject);
  assert.equal(r.verdict,"aucun_fournisseur");
  assert.equal(r.disponibles.length,0);
  assert.equal(r.configurables.length,7);
});
test("deux adaptateurs réellement routables à même plafond, sans doublons", () => {
  const r = assessDependency("ia_texte",[candidate(),candidate(),candidate({code:"second",label:"Second"})]);
  assert.equal(r.verdict,"remplacable");
  assert.equal(r.disponibles.length,2);
  assert.match(r.detail,/ni disponibilité instantanée/);
});
test("plafond de confidentialité distinct : pas de remplacement intégral", () => {
  const r = assessDependency("ia_texte",[candidate(),candidate({code:"local",label:"Local",confidentialityMax:"confidentielle"})]);
  assert.equal(r.verdict,"couverture_partielle");
  assert.match(r.detail,/interne/);
  const low = candidate({code:"second",label:"Second"});
  const unavailable = candidate({code:"local",label:"Local",confidentialityMax:"confidentielle",status:"non_configure",missingEnv:["LOCAL_LLM_URL"]});
  assert.equal(assessDependency("ia_texte",[candidate(),low,unavailable]).verdict,"couverture_partielle");
});
test("SMTP et HTTPS dédiés : seule la configuration du transport sélectionné compte", () => {
  const smtp = candidate({code:"smtp_prive",label:"SMTP",capability:"email",wireStatus:undefined});
  const resend = candidate({code:"resend",label:"Resend",capability:"email",wireStatus:undefined});
  const notSelected={status:"non_configure",missingEnv:["TRANSACTIONAL_EMAIL_TRANSPORT"]};
  assert.deepEqual(assessDependency("email",[smtp,{...resend,...notSelected}]).disponibles,["SMTP"]);
  assert.deepEqual(assessDependency("email",[{...smtp,...notSelected},resend]).disponibles,["Resend"]);
  assert.equal(assessDependency("email",[{...smtp,...notSelected},{...resend,missingEnv:["TRANSACTIONAL_RESEND_TRACKING_DISABLED"]}]).verdict,"aucun_fournisseur");
  assert.notEqual(assessDependency("email",[smtp,resend]).verdict,"remplacable");
});
test("webhook absent, voix à portée spécifique et capacité différente ne prouvent pas de couverture", () => {
  const stripe = candidate({code:"stripe",capability:"paiement",wireStatus:undefined,missingEnv:["STRIPE_WEBHOOK_SECRET"]});
  const voice = candidate({code:"voix_ecoute_serveur",capability:"voix_ecoute",wireStatus:undefined});
  assert.equal(assessDependency("paiement",[stripe]).verdict,"aucun_fournisseur");
  assert.equal(assessDependency("voix_ecoute",[voice]).verdict,"aucun_fournisseur");
  assert.equal(assessDependency("ia_vision",[candidate()]).verdict,"aucun_fournisseur");
});
