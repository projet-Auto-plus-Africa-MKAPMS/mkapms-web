import test from "node:test";
import assert from "node:assert/strict";
import { redirectTargetIssue } from "../target-policy.js";
import { DEFAULT_REDIRECT_RULES, PATH_ALIASES } from "../catalog.js";
test("all shipped default destinations and aliases are valid without duplicate keys",()=>{
  assert.equal(new Set(DEFAULT_REDIRECT_RULES.map(r=>r.key)).size,DEFAULT_REDIRECT_RULES.length);
  for(const rule of DEFAULT_REDIRECT_RULES)assert.equal(redirectTargetIssue(rule.target,false,rule.key),null,rule.key);
  for(const alias of PATH_ALIASES)assert.equal(redirectTargetIssue(alias.to,false,"path:"+alias.from),null,alias.from);
});
test("valid internal dynamic paths, query and fragment remain navigable",()=>{
  for(const target of ["/","/acheter?resultats=1","/acheter/professionnel/vehicule/42","/compte?section=profile","/aide#contact"])assert.equal(redirectTargetIssue(target,false),null,target);
});
test("internal targets cannot be unknown, external, traversal or encoded separators",()=>{
  for(const target of ["/introuvable-fixture-xyz","compte","//outside.invalid/a","https://outside.invalid/a","/compte/../../outside","/compte/%2e%2e/outside","/compte/%2foutside","/compte/%5coutside","/\\outside.invalid","/compte\n/abc"])assert.notEqual(redirectTargetIssue(target,false),null,target);
});
test("external navigation requires explicit HTTPS and never credentials or automatic 404 external alias",()=>{
  assert.equal(redirectTargetIssue("https://outside.invalid/a?q=1",true),null);
  for(const target of ["javascript:alert(1)","data:text/html,test","http://outside.invalid","//outside.invalid","https://user:pass@outside.invalid","/compte"])assert.notEqual(redirectTargetIssue(target,true),null,target);
  assert.notEqual(redirectTargetIssue("https://outside.invalid",true,"path:/old"),null);
  assert.notEqual(redirectTargetIssue("/compte?q=1",false,"path:/compte"),null);
  assert.equal(redirectTargetIssue("/compte",false,"path:/ancien"),null);
});
