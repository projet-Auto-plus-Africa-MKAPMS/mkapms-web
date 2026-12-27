import test from "node:test";
import assert from "node:assert/strict";
import {githubConfig,authorizationUrl,randomState,sha256,exchangeGithub,githubIdentity,repositories,workflowRuns,repositorySnapshot,revokeGithub,readOnlyInstallation,guardedProviderFetch,verifyAppRegistration} from "../github.js";
import {canObserve,canBind,matchExactDeployment} from "../../../intelligences/deploiement/verification.js";
const vars={DEVELOPER_GITHUB_OAUTH_ENABLED:"true",DEVELOPER_GITHUB_APP_CLIENT_ID:"Iv1.fixture",DEVELOPER_GITHUB_APP_CLIENT_SECRET:"fixture-app-secret",DEVELOPER_GITHUB_APP_ID:"123",DEVELOPER_GITHUB_APP_SLUG:"mkapms-fixture",DEVELOPER_GITHUB_CALLBACK_URL:"https://www.mkapms.site/api/developer-consent/github/callback"};
const c=githubConfig(vars)!;
const fixture={id:52,app_id:123,repository_selection:"selected",permissions:{metadata:"read",actions:"read",contents:"read"},suspended_at:null};
test("disabled by default, exact HTTPS callback, random state and S256 PKCE without secrets",()=>{
 assert.equal(githubConfig({}),null);assert.equal(githubConfig({...vars,DEVELOPER_GITHUB_OAUTH_ENABLED:"false"}),null);
 assert.equal(githubConfig({...vars,DEVELOPER_GITHUB_CALLBACK_URL:"https://www.mkapms.site.evil.test/api/developer-consent/github/callback"}),null);
 assert.equal(githubConfig({...vars,DEVELOPER_GITHUB_CALLBACK_URL:"https://www.mkapms.site/api/developer-consent/github/callback?x=1"}),null);
 const state=randomState(),verifier=randomState(),url=new URL(authorizationUrl(c,state,verifier));
 assert.notEqual(state,verifier);assert.notEqual(state,randomState());assert.equal(state.length,43);assert.equal(sha256(state).length,64);
 assert.equal(url.origin,"https://github.com");assert.equal(url.searchParams.get("state"),state);
 assert.equal(url.searchParams.get("code_challenge_method"),"S256");assert.notEqual(url.searchParams.get("code_challenge"),verifier);
 assert.equal(url.searchParams.get("scope"),"offline_access");assert(!url.href.includes(c.clientSecret));assert(!url.href.includes(verifier));assert(!url.href.includes("repo%"));
});
test("reject writable, all-repo, suspended, wrong-app and unproved installations",()=>{
 assert(readOnlyInstallation(fixture,123));assert(!readOnlyInstallation({...fixture,permissions:{...fixture.permissions,contents:"write"}},123));
 assert(!readOnlyInstallation({...fixture,permissions:{...fixture.permissions,members:"read"}},123));
 assert(!readOnlyInstallation({...fixture,repository_selection:"all"},123));
 assert(!readOnlyInstallation({...fixture,suspended_at:"2026-01-01"},123));
 assert(!readOnlyInstallation(fixture,124));assert(!readOnlyInstallation({...fixture,permissions:null},123));
});
test("mock provider only: exchange expiring user token; identity and repo revalidated; no mutation except revocation",async()=>{
 const seen:{url:string;method:string;body:unknown}[]=[];
 const fake=async (input:RequestInfo|URL,init?:RequestInit)=>{
  const url=String(input);seen.push({url,method:init?.method??"GET",body:init?.body});
  if(url==="https://github.com/login/oauth/access_token")return Response.json({access_token:"ghu_fixture",token_type:"bearer",expires_in:3600,scope:"",refresh_token:"fixture_refresh_never_stored"});
  if(url==="https://api.github.com/apps/mkapms-fixture")return Response.json({id:123,slug:"mkapms-fixture",client_id:"Iv1.fixture",permissions:{metadata:"read",actions:"read",contents:"read"}});
  if(url==="https://api.github.com/user")return Response.json({id:12,login:"fixture-dev"});
  if(url.includes("/user/installations?"))return Response.json({total_count:1,installations:[fixture]});
  if(url.includes("/user/installations/52/repositories?"))return Response.json({total_count:2,repositories:[{full_name:"fixture/main",permissions:{pull:true}},{full_name:"fixture/denied",permissions:{pull:false}}]});
  if(url.includes("/repos/fixture/main/actions/runs?"))return Response.json({workflow_runs:[{id:2,name:"Build",status:"completed",conclusion:"success",created_at:"2026-12-26",head_sha:"a".repeat(40),secret:"not returned"}]});
  if(url.endsWith("/token")&&init?.method==="DELETE")return new Response(null,{status:204});
  throw Error("Unexpected request");
 };
 const r=await exchangeGithub(c,"fixture-code","fixture-verifier",fake as typeof fetch);
 assert.equal(r.token,"ghu_fixture");assert(!JSON.stringify(r).includes("fixture_refresh"));assert(r.expiresAt.getTime()>Date.now());
 assert.equal((await githubIdentity(c,r.token,fake as typeof fetch)).login,"fixture-dev");
 assert.deepEqual(await repositories(c,r.token,fake as typeof fetch),["fixture/main"]);
 await assert.rejects(()=>workflowRuns(c,r.token,"fixture/denied",fake as typeof fetch));
 const runs=await workflowRuns(c,r.token,"fixture/main",fake as typeof fetch);
 assert.equal(runs[0].conclusion,"success");assert(!JSON.stringify(runs).includes("not returned"));
 assert(await revokeGithub(c,r.token,fake as typeof fetch));
 assert(seen.every(x=>x.method==="GET"||x.url==="https://github.com/login/oauth/access_token"||x.url.endsWith("/token")&&x.method==="DELETE"));
 assert(!seen.some(x=>x.url.includes("ghu_fixture")||x.url.includes("fixture-app-secret")));
 for(const data of [{access_token:"gho_bad",token_type:"bearer",expires_in:3600},{access_token:"ghu_bad",token_type:"bearer"},{access_token:"ghu_bad",token_type:"bearer",expires_in:3600,scope:"repo"}])await assert.rejects(()=>exchangeGithub(c,"code","verifier",async()=>Response.json(data)));
});
test("Railway owner/PDG/approver plus exact post-approval ID, no latest fallback",()=>{
 const row={demandeParId:13,approuveParId:17};
 assert(canObserve(row,{id:13,role:"user",approver:false}));assert(canObserve(row,{id:17,role:"employee",approver:false}));
 assert(!canObserve(row,{id:99,role:"user",approver:false}));assert(canObserve(row,{id:99,role:"super_admin",approver:false}));
 assert(!canBind({role:"user",approver:false}));assert(canBind({role:"super_admin",approver:false}));assert(canBind({role:"employee",approver:true}));
 const exact="11111111-2222-3333-4444-555555555555",other="aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
 const rows=[{id:other,createdAt:"2026-12-26T14:00:00Z",status:"SUCCESS"},{id:exact,createdAt:"2026-12-26T13:00:00Z",status:"FAILED"}];
 assert.equal(matchExactDeployment(rows,exact,new Date("2026-12-26T12:00:00Z"))?.status,"FAILED");
 assert.equal(matchExactDeployment(rows,exact,new Date("2026-12-26T13:01:00Z")),null);
 assert.equal(matchExactDeployment(rows,"missing",new Date()),null);
 assert.equal(matchExactDeployment([rows[1],rows[1]],exact,new Date("2026-12-26T12:00:00Z")),null);
});

test("app registration metadata exact and no broad account permission",async()=>{
 const good={id:123,slug:"mkapms-fixture",client_id:"Iv1.fixture",permissions:{metadata:"read",actions:"read"}};
 await verifyAppRegistration(c,async()=>Response.json(good));
 for(const bad of [{...good,id:999},{...good,slug:"other"},{...good,client_id:"Iv1.wrong"},{...good,permissions:{...good.permissions,email_addresses:"read"}},{...good,permissions:{...good.permissions,administration:"write"}}])await assert.rejects(()=>verifyAppRegistration(c,async()=>Response.json(bad)));
 await assert.rejects(()=>verifyAppRegistration(c,async()=>new Response(null,{status:404})));
});
test("revocation guard blocks next provider request and discards an in-flight read after revoke",async()=>{
 let active=true,calls=0,release!:()=>void,entered!:()=>void;
 const started=new Promise<void>(r=>{entered=r}),gate=new Promise<void>(r=>{release=r});
 const fake=async()=>{calls++;entered();await gate;return Response.json({fixture:true})};
 const read=guardedProviderFetch(async()=>active,fake as typeof fetch);
 const inFlight=read("https://api.github.com/user");
 await started;active=false;release();
 await assert.rejects(()=>inFlight);await assert.rejects(()=>read("https://api.github.com/user"));
 assert.equal(calls,1);
 active=true;
 const exchange=guardedProviderFetch(async()=>active,async()=>{active=false;return Response.json({access_token:"ghu_fixture"})},false);
 assert.equal((await (await exchange("https://github.com/login/oauth/access_token")).json()).access_token,"ghu_fixture");
 await assert.rejects(()=>exchange("https://github.com/login/oauth/access_token"));
});

test("selected repository snapshot: bounded metadata, real permission intersection, no file/log/token/PR body or writes",async()=>{
 const seen:string[]=[];
 let appPerm:Record<string,string>={metadata:"read",actions:"read",contents:"read",pull_requests:"read"};
 let installationPerm={...appPerm},selected=true,repoMismatch=false;
 const fake:typeof fetch=async(input,init)=>{
  const u=String(input);seen.push(u);assert.equal(init?.method??"GET","GET");assert(!u.includes("ghu_fixture"));
  if(u.includes("/apps/"))return Response.json({id:123,slug:"mkapms-fixture",client_id:"Iv1.fixture",permissions:appPerm});
  if(u.includes("/user/installations?"))return Response.json({total_count:1,installations:[{...fixture,permissions:installationPerm}]});
  if(u.includes("/user/installations/52/repositories?"))return Response.json({total_count:1,repositories:[{full_name:"fixture/main",permissions:{pull:selected}}]});
  if(u.endsWith("/repos/fixture/main"))return Response.json({full_name:repoMismatch?"fixture/other":"fixture/main",permissions:{pull:true},default_branch:"main",private:true,secret:"not-delivered"});
  if(u.endsWith("branches?per_page=10"))return Response.json([{name:"feature/test",commit:{sha:"b".repeat(40)},protected:false}]);
  if(u.endsWith("/branches/main"))return Response.json({name:"main",commit:{sha:"a".repeat(40)}});
  if(u.endsWith("pulls?state=open&per_page=10"))return Response.json([{number:17,title:"Fixture",state:"open",draft:true,head:{sha:"c".repeat(40)},body:"PR-private-body",user:{login:"actor-private"},updated_at:"2026-12-27"}]);
  throw Error("Unexpected provider call");
 };
 const r=await repositorySnapshot(c,"ghu_fixture","fixture/main",fake);
 assert.equal(r.repository,"fixture/main");assert.equal(r.defaultCommit,"a".repeat(40));assert.equal(r.branches?.[0]?.name,"feature/test");assert.equal(r.pullRequests?.[0]?.number,17);
 assert(!JSON.stringify(r).match(/not-delivered|PR-private-body|actor-private|ghu_fixture/));assert(!seen.some(u=>/\/contents\/|\/logs|\/git\//.test(u)));
 installationPerm={metadata:"read",actions:"read"};seen.length=0;
 const restricted=await repositorySnapshot(c,"ghu_fixture","fixture/main",fake);
 assert.equal(restricted.branches,null);assert.equal(restricted.defaultCommit,null);assert.equal(restricted.pullRequests,null);assert(!seen.some(u=>/\/branches|\/pulls/.test(u)));
 appPerm={metadata:"read",actions:"read"};installationPerm={...fixture.permissions,pull_requests:"read"};seen.length=0;
 const restrictedApp=await repositorySnapshot(c,"ghu_fixture","fixture/main",fake);assert.equal(restrictedApp.branches,null);assert.equal(restrictedApp.pullRequests,null);
 selected=false;seen.length=0;await assert.rejects(()=>repositorySnapshot(c,"ghu_fixture","fixture/main",fake));assert(!seen.some(u=>u.includes("/repos/")));
 selected=true;repoMismatch=true;await assert.rejects(()=>repositorySnapshot(c,"ghu_fixture","fixture/main",fake));
});
