/** Real router/middleware against an in-memory Drizzle-shaped fixture; never a DB connection. */
import assert from "node:assert/strict";
import { build } from "esbuild";
import { createRequire } from "node:module";
import { resolve } from "node:path";
const require=createRequire(import.meta.url);
const fixture={
 name:"home-banner-router-fixture",
 setup(b){
  b.onResolve({filter:/^@shared\//},a=>({path:resolve(process.cwd(),"shared",a.path.slice(8).replace(/\.js$/,".ts"))}));
  b.onResolve({filter:/^(\.\.\/db\.js|\.\.\/schema\.js|\.\/auth\.js|\.\.\/services\/(?:campaign-engine|newsletter-consent|marketing-consent-policy)\.js|drizzle-orm)$/},a=>({path:a.path,namespace:"fixture"}));
  b.onLoad({filter:/.*/,namespace:"fixture"},a=>{
    if(a.path.endsWith("schema.js"))return {contents:'export const banners={id:"id",titre:"titre",active:"active",emplacement:"emplacement",ordre:"ordre",createdAt:"createdAt"}; export const qrCodes={},referralCodes={},newsletterSubscribers={},pubRequests={};'};
    if(a.path.endsWith("auth.js"))return {contents:'export const sessionActive=async()=>null; export const inspectSession=async()=>({user:null,reviewBlocked:false});'};
    if(a.path.endsWith("campaign-engine.js"))return {contents:'export const prepareCampaign=async()=>{}, createCampaign=async()=>{}, listCampaigns=async()=>{}, confirmSend=async()=>{}, refreshAudience=async()=>{}, resumeCampaign=async()=>{};'};
    if(a.path.endsWith("newsletter-consent.js"))return {contents:'export const requestNewsletter=async()=>{}, confirmNewsletter=async()=>{}, unsubscribeByToken=async()=>{};'};
    if(a.path.endsWith("marketing-consent-policy.js"))return {contents:'export const AUDIENCE_ROLES=["particulier","pro","fabricant","partenaire"];'};
    if(a.path==="drizzle-orm")return {contents:'export const eq=(col,val)=>row=>row[col]===val, and=(...conds)=>row=>conds.every(fn=>fn(row)), inArray=(col,vals)=>row=>vals.includes(row[col]), desc=()=>null, sql=(strings,...conds)=>row=>conds.every(fn=>fn(row));'};
    return {contents:`
      const rows=globalThis.fixtureRows=[];
      export const db={
       select(){let condition=()=>true;const selector={from(){return selector},where(c){condition=c;return selector},orderBy(){return selector},limit(){return selector},then(ok,err){return Promise.resolve(rows.filter(condition).map(r=>({...r}))).then(ok,err)}};return selector},
       insert(){let v;return {values(input){v=input;return this},returning(){const row={id:rows.length+1,active:true,createdAt:new Date(),...v};rows.push(row);return Promise.resolve([{...row}])}}},
       update(){let patch,condition;return {set(v){patch=v;return this},where(c){condition=c;return this},returning(){const target=rows.filter(condition);target.forEach(r=>Object.assign(r,patch));return Promise.resolve(target.map(r=>({...r})))}}}
      };
    `};
  });
 }
};
const built=await build({stdin:{contents:'export { marketingRouter } from "./server/routers/marketing";',resolveDir:process.cwd()},bundle:true,platform:"node",format:"cjs",packages:"external",write:false,plugins:[fixture]});
const exportsObj={};
const mod={exports:exportsObj};
new Function("require","module","exports",built.outputFiles[0].text)(require,mod,exportsObj);
const {marketingRouter}=mod.exports;
const caller=role=>marketingRouter.createCaller({req:{headers:{}},res:{},user:role?{uid:1,email:"fixture@example.invalid",role}:null});
const admin=caller("admin"), pdg=caller("super_admin"), pub=caller(null);
const input={titre:"Création fixture",imageUrl:"/videos/home/home_acheter.jpg",targetUrl:"/acheter",emplacement:"ad_accueil_haut",ordre:0};
for(const role of [null,"user","pro","employee","admin"]){
 const c=caller(role);
 await assert.rejects(()=>c.createHomeBanner(input),e=>e.code==="FORBIDDEN");
 await assert.rejects(()=>c.homeBannerList(),e=>e.code==="FORBIDDEN");
 await assert.rejects(()=>c.setHomeBannerActive({id:1,active:true,expectedActive:false}),e=>e.code==="FORBIDDEN");
}
for(const emplacement of ["ad_accueil_haut","ad_accueil_milieu","ad_accueil_bas","accueil-1","accueil-services","accueil-2"])await assert.rejects(()=>admin.createBanner({...input,emplacement}),e=>e.code==="FORBIDDEN");
const legacy=await admin.createBanner({...input,emplacement:"ad_produit"});
assert.equal(legacy.active,true);
for(const value of ["javascript:alert(1)","data:text/html,test","//other.test/x","https://user:pass@other.test/x","http://other.test/x","/\\outside.test/x"]){
 await assert.rejects(()=>pdg.createHomeBanner({...input,targetUrl:value}),e=>e.code==="BAD_REQUEST");
 await assert.rejects(()=>pdg.createHomeBanner({...input,imageUrl:value}),e=>e.code==="BAD_REQUEST");
}
await assert.rejects(()=>pdg.createHomeBanner({...input,emplacement:"ad_produit"}),e=>e.code==="BAD_REQUEST");
await assert.rejects(()=>pdg.createHomeBanner({...input,active:true}),e=>e.code==="BAD_REQUEST");
const draft=await pdg.createHomeBanner(input);
assert.equal(draft.active,false);
assert.equal((await pdg.homeBannerList()).length,1);
assert.equal((await pub.banners({emplacement:input.emplacement})).length,0);
await assert.rejects(()=>pdg.setHomeBannerActive({id:legacy.id,active:false,expectedActive:true}),e=>e.code==="NOT_FOUND");
const active=await pdg.setHomeBannerActive({id:draft.id,active:true,expectedActive:false});
assert.equal(active.active,true);
assert.equal((await pub.banners({emplacement:input.emplacement})).length,1);
await assert.rejects(()=>pdg.setHomeBannerActive({id:draft.id,active:true,expectedActive:false}),e=>e.code==="CONFLICT");
const paused=await pdg.setHomeBannerActive({id:draft.id,active:false,expectedActive:true});
assert.equal(paused.active,false);
assert.equal((await pub.banners({emplacement:input.emplacement})).length,0);
assert.equal((await pdg.homeBannerList()).length,1);
globalThis.fixtureRows.push({id:99,active:false,titre:"ancien",imageUrl:"javascript:alert(1)",targetUrl:"/acheter",emplacement:"accueil-1",ordre:0});
await assert.rejects(()=>pdg.setHomeBannerActive({id:99,active:true,expectedActive:false}),e=>e.code==="BAD_REQUEST");
console.log("PASS PDG role isolation, six legacy home keys blocked, legacy products retained, unsafe URLs rejected, draft invisible, explicit activation/deactivation, conflict and malformed legacy rejected; no database connection.");
