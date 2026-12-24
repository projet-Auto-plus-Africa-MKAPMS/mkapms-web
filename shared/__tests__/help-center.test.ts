import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {HELP_ARTICLES, HELP_TOPICS, searchHelp} from "../help-center.js";
test("catalogue unique et liens réels",()=>{
 const routes=readFileSync(new URL("../../client/src/App.tsx",import.meta.url),"utf8");
 assert.equal(new Set(HELP_ARTICLES.map(a=>a.id)).size,HELP_ARTICLES.length);
 assert.ok(HELP_ARTICLES.length>=50);
 for(const target of [...HELP_TOPICS.map(t=>t.route),...HELP_ARTICLES.map(a=>a.link)].filter(Boolean)){
  if(target!.startsWith("https://"))continue;
  assert.ok(routes.includes(`path="${target}"`)||routes.includes(`path="${target}/*"`),target);
 }
});
test("recherche avec accents, mots-clés et catégorie",()=>{
 assert.ok(searchHelp("depannage").some(a=>a.id==="urgence"));
 assert.equal(searchHelp("duplicata").find(a=>a.id==="duplicata")?.link,"/demarches/duplicata-demarche");
 assert.equal(searchHelp("fraud").find(a=>a.id==="arnaque")?.topic,"securite");
 assert.ok(searchHelp("mot de passe").some(a=>a.id==="connexion"));
 assert.ok(searchHelp("", "demarches").every(a=>a.topic==="demarches"));
 assert.equal(searchHelp("zzxxyyqq").length,0);
});
