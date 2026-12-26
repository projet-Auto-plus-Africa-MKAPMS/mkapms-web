/** Real redirect service and repair implementation on an isolated in-memory DB. */
import assert from "node:assert/strict";
import { build } from "esbuild";
import { createRequire } from "node:module";
const require=createRequire(import.meta.url);
const fixture={name:"redirect-db-fixture",setup(b){
 b.onResolve({filter:/^(\.\.\/db\.js|\.\.\/\.\.\/db\.js)$/},()=>({path:"db",namespace:"fixture"}));
 b.onResolve({filter:/^(\.\/schema\.js|\.\.\/schema\.js|\.\.\/\.\.\/redirection-engine\/schema\.js)$/},()=>({path:"schema",namespace:"fixture"}));
 b.onResolve({filter:/activity-log\.js$/},()=>({path:"activity",namespace:"fixture"}));
 b.onResolve({filter:/^drizzle-orm$/},()=>({path:"orm",namespace:"fixture"}));
 b.onLoad({filter:/.*/,namespace:"fixture"},a=>{
 if(a.path==="orm")return {contents:'export const eq=(c,v)=>r=>r[c]===v, and=(...f)=>r=>f.every(g=>g(r)),desc=()=>null,gte=()=>()=>true,inArray=(c,v)=>r=>v.includes(r[c]),sql=()=>null;'};
 if(a.path==="schema")return {contents:'const table=name=>new Proxy({name},{get:(t,p)=>p==="name"?t.name:p}); export const redirRules=table("rules"),redirLogs=table("logs"),smartAutoFixes=table("recipes");'};
 if(a.path==="activity")return {contents:'export async function logActivity(){}'};
 return {contents:`
 const rows=globalThis.fixtureRows={rules:[],logs:[],recipes:[]};
 const select=(fields)=>{let table,condition=()=>true,max=Infinity;const q={from(t){table=t;return q},where(c){condition=c;return q},orderBy(){return q},limit(n){max=n;return q},then(ok,err){return Promise.resolve(rows[table.name].filter(condition).slice(0,max).map(r=>fields?Object.fromEntries(Object.entries(fields).map(([k,c])=>[k,r[c]])):{...r})).then(ok,err)}};return q};
 export const db={select,insert(t){let data;const insert=()=>{const r={id:rows[t.name].length+1,autoApply:true,...data};rows[t.name].push(r);return [{...r}]};return {values(v){data=v;return this},returning(){return Promise.resolve(insert())},then(ok,err){return Promise.resolve(insert()).then(ok,err)},onConflictDoUpdate(){return Promise.resolve(insert())}}},update(t){let data,cond;const apply=()=>rows[t.name].filter(cond).map(r=>({...Object.assign(r,data)}));return {set(v){data=v;return this},where(c){cond=c;return this},returning(){return Promise.resolve(apply())},then(ok,err){return Promise.resolve(apply()).then(ok,err)}}}};
 `};
 });
}};
const built=await build({stdin:{contents:'export {resolveKey,resolvePath,createRule,updateRule} from "./server/redirection-engine/service"; export {applyRedirectionFix,healSinglePath,replayLearnedFixes} from "./server/smart-engine/services/auto-fix";',resolveDir:process.cwd()},bundle:true,format:"cjs",platform:"node",packages:"external",write:false,plugins:[fixture]});
const mod={exports:{}};new Function("require","module","exports",built.outputFiles[0].text)(require,mod,mod.exports);
const {resolveKey,resolvePath,createRule,updateRule,applyRedirectionFix,healSinglePath,replayLearnedFixes}=mod.exports;
const rows=globalThis.fixtureRows;
const create=(key,target,other={})=>createRule({key,target,label:key,...other},5);
await assert.rejects(()=>create("bad","/page-absente-fixture"),e=>e.code==="BAD_REQUEST");
await assert.rejects(()=>create("bad","javascript:alert(1)",{external:true}),e=>e.code==="BAD_REQUEST");
const saved=await create("custom","/compte");
await assert.rejects(()=>updateRule(saved.id,{external:true},5),e=>e.code==="BAD_REQUEST");
assert.equal(rows.rules[0].external,false);
assert.equal((await resolveKey("custom")).target,"/compte");
await updateRule(saved.id,{target:"/notifications"},5);
assert.equal((await resolveKey("custom")).target,"/notifications");
rows.rules.push({id:99,key:"legacy_invalid",target:"//other.test/",external:false,active:true});
assert.equal((await resolveKey("legacy_invalid")).matched,false);
assert.equal(rows.logs.at(-1).outcome,"error");
await updateRule(99,{active:false},5);
await assert.rejects(()=>updateRule(99,{active:true},5),e=>e.code==="BAD_REQUEST");
assert.equal(rows.rules.at(-1).active,false);
const disabled=await create("bouton_pieces","/pieces",{active:false});
assert.equal((await resolveKey("bouton_pieces")).matched,false);
assert.equal((await applyRedirectionFix("bouton_pieces")).fixed,false);
assert.equal(rows.rules.find(r=>r.id===disabled.id).active,false);
await create("path:/favori","/favoris",{active:false});
assert.equal((await resolvePath("/favori")).healed,false);
assert.equal((await healSinglePath("/favori")).healed,false);
assert.equal(rows.rules.find(r=>r.key==="path:/favori").active,false);
rows.recipes.push(
 {autoApply:true,action:"create_redirect_rule",matchKey:"bouton_pieces",params:{target:"/pieces"}},
 {autoApply:true,action:"create_path_alias",matchKey:"path:/favori",params:{to:"/favoris"}},
 {autoApply:true,action:"create_redirect_rule",matchKey:"bad_recipe",params:{target:"//other.test/"}},
 {autoApply:true,action:"create_redirect_rule",matchKey:"learned_valid",params:{target:"/compte"}}
);
assert.equal((await replayLearnedFixes()).reapplied,1);
assert.equal(rows.rules.find(r=>r.key==="bouton_pieces").active,false);
assert.equal(rows.rules.find(r=>r.key==="path:/favori").active,false);
assert.equal(rows.rules.some(r=>r.key==="bad_recipe"),false);
assert.equal((await resolveKey("learned_valid")).target,"/compte");
assert.equal((await resolveKey("bouton_favoris")).target,"/favoris");
assert.equal(rows.rules.find(r=>r.key==="bouton_favoris").active,true);
assert.equal(rows.recipes.some(r=>r.matchKey==="bouton_favoris"),true);
console.log("PASS real redirect service + repair: create/update validation, legacy invalid fallback, three repair paths preserve disabled, safe replay/creation still works, no DB connection.");
