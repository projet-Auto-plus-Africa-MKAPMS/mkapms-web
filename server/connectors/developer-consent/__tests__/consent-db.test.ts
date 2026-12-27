import assert from "node:assert/strict";
import express from "express";
import cookieParser from "cookie-parser";
import {eq,inArray} from "drizzle-orm";
import {once} from "node:events";
import {env} from "../../../env.js";
import {db,pool} from "../../../db.js";
import {sessionActive,signToken} from "../../../auth.js";
import {router,pdgProcedure} from "../../../trpc.js";
import {executerSuppression} from "../../../account-deletion/service.js";
import {appliquerConservation} from "../../../account-deletion/conservation.js";
import {subscriptions,users,auditLogs,payments} from "../../../schema.js";
import {paymentProducts} from "../../../payment-engine/schema.js";
import {iaCreditLedger,iaCreditWallets} from "../../../ia-commerce/schema.js";
import {developerConsentRouter,developerConsentCallback,planTier} from "../index.js";
import {developerConsentAttempts as attempts,developerGithubConnections as connections} from "../schema.js";
const ids=[901820,901821,901822];
const local=globalThis.fetch;
let server:ReturnType<express.Express["listen"]>|undefined;
let cookie="",providerCalls=0,revocations=0,identityCalls=0,repositoryCalls=0,failRevocation=false;
let pauseExchange:Promise<void>|null=null,exchangeEntered:(()=>void)|null=null;
let pauseSnapshot:Promise<void>|null=null,snapshotEntered:(()=>void)|null=null;
let pauseInstallations:Promise<void>|null=null,installationsEntered:(()=>void)|null=null;
const origin="https://www.mkapms.site";
function caller(uid:number,bearer:string,requestOrigin=origin,role="user"){
 return developerConsentRouter.createCaller({user:{uid,role,email:"fixture@example.invalid"},req:{headers:{authorization:"Bearer "+bearer,origin:requestOrigin}} as never,res:{cookie:(n:string,v:string)=>{cookie=n+"="+v},clearCookie:()=>{}} as never});
}
async function clean(){
 await db.delete(iaCreditLedger).where(inArray(iaCreditLedger.userId,ids));await db.delete(iaCreditWallets).where(inArray(iaCreditWallets.userId,ids));await db.delete(payments).where(inArray(payments.userId,ids));
 await db.delete(attempts).where(inArray(attempts.ownerId,ids));await db.delete(connections).where(inArray(connections.ownerId,ids));
 await db.delete(subscriptions).where(inArray(subscriptions.userId,ids));await db.delete(auditLogs).where(inArray(auditLogs.actorId,ids));await db.delete(users).where(inArray(users.id,ids));
}
async function main(){
 const url=new URL(env.DATABASE_URL);
 assert(["postgres:","postgresql:"].includes(url.protocol)&&["localhost","127.0.0.1","[::1]"].includes(url.hostname)&&url.pathname==="/test_developer_consent","Base PostgreSQL loopback jetable /test_developer_consent obligatoire.");
 assert(!process.env.SMTP_USER&&!process.env.SMTP_PASS,"Fixture sans SMTP obligatoire.");
 Object.assign(process.env,{DEVELOPER_GITHUB_OAUTH_ENABLED:"true",DEVELOPER_GITHUB_APP_CLIENT_ID:"Iv1.fixture",DEVELOPER_GITHUB_APP_CLIENT_SECRET:"fixture",DEVELOPER_GITHUB_APP_ID:"123",DEVELOPER_GITHUB_APP_SLUG:"mkapms-fixture",DEVELOPER_GITHUB_CALLBACK_URL:origin+"/api/developer-consent/github/callback",COFFRE_CLE_MAITRE:"a".repeat(64)});
 const app=express();app.use(cookieParser());app.use("/api/developer-consent",developerConsentCallback);server=app.listen(0,"127.0.0.1");await once(server,"listening");
 const address=server.address();assert(address&&typeof address!=="string");
 const base="http://127.0.0.1:"+address.port+"/api/developer-consent/github/callback";
 globalThis.fetch=async (input,init)=>{
  const u=String(input);providerCalls++;
  if(u==="https://github.com/login/oauth/access_token"){exchangeEntered?.();if(pauseExchange)await pauseExchange;return Response.json({access_token:"ghu_fixture",expires_in:3600,token_type:"bearer",scope:""});}
  if(u==="https://api.github.com/apps/mkapms-fixture")return Response.json({id:123,slug:"mkapms-fixture",client_id:"Iv1.fixture",permissions:{metadata:"read",actions:"read"}});
  if(u==="https://api.github.com/user"){identityCalls++;return Response.json({id:42,login:"fixture-dev"});}
  if(u.includes("/user/installations?")){installationsEntered?.();if(pauseInstallations)await pauseInstallations;return Response.json({total_count:1,installations:[{id:52,app_id:123,repository_selection:"selected",permissions:{metadata:"read",actions:"read"},suspended_at:null}]});}
  if(u.includes("/user/installations/52/repositories?")){repositoryCalls++;return Response.json({total_count:1,repositories:[{full_name:"fixture/main",permissions:{pull:true}}]});}
  if(u.endsWith("/repos/fixture/main")){snapshotEntered?.();if(pauseSnapshot)await pauseSnapshot;return Response.json({full_name:"fixture/main",permissions:{pull:true},default_branch:"main",secret:"fixture-secret"});}
  if(u.includes("/repos/fixture/main/actions/runs?"))return Response.json({workflow_runs:[]});
  if(u==="https://api.github.com/applications/Iv1.fixture/token"&&init?.method==="DELETE"){revocations++;return new Response(null,{status:failRevocation?503:204});}
  throw Error("Unexpected provider call (blocked).");
 };
 await clean();
 await db.insert(users).values(ids.map(id=>({id,email:"developer-fixture-"+id+"@example.invalid",name:"Fixture",role:"user" as const})));
 await db.insert(subscriptions).values(ids.slice(0,2).map((id,i)=>({userId:id,planCode:i?"ia_dev_solo_mensuel":"ia_dev_pro_mensuel",category:"ia_abonnement" as const,status:"active" as const,currentPeriodEnd:new Date(Date.now()+3600000)})));
 const a=caller(ids[0],"session-a"),b=caller(ids[1],"session-b"),wrong=caller(ids[0],"session-other"),noPlan=caller(ids[2],"session-c");
 assert.equal(planTier(["ia_dev_solo_mensuel"],"user"),"solo");
 assert.equal(planTier(["ia_dev_fake_mensuel"],"user"),null);
 await assert.rejects(()=>caller(ids[0],"session-a","https://evil.example").beginGithub());await assert.rejects(()=>noPlan.beginGithub());await assert.rejects(()=>caller(ids[2],"stale-pdg-jwt",origin,"super_admin").beginGithub());
 await assert.rejects(()=>a.beginGithub());await assert.rejects(()=>b.beginGithub());
 assert.equal(providerCalls,0);
 for(const [i,plan] of ["ia_dev_pro_mensuel","ia_dev_solo_mensuel"].entries()){
  await db.insert(paymentProducts).values({code:plan,name:"Dev fixture",univers:"ia",paymentCase:"ia_abonnement",price:"39",metadata:{kind:"abonnement",audience:"developpeur"}}).onConflictDoNothing();
  const [payment]=await db.insert(payments).values({userId:ids[i],type:"pro_subscription",amount:"39",currency:"EUR",status:"paid",stripeSessionId:"cs_test_connect_fixture_"+i,stripePaymentIntentId:"pi_test_connect_fixture_"+i}).returning();
  await db.insert(iaCreditLedger).values({userId:ids[i],type:"abonnement",unites:"300",soldeApres:"300",paymentId:payment.id,note:`Période ${plan}`});
  await db.insert(iaCreditWallets).values({userId:ids[i],balanceUnites:"300"});
 }
 await db.insert(subscriptions).values({userId:ids[1],planCode:"ia_dev_studio_mensuel",category:"ia_abonnement",status:"active",currentPeriodEnd:new Date(Date.now()+3600000),amount:"129"});
 assert.equal((await a.status()).tier,"pro");assert.equal((await b.status()).tier,"solo","Un plan Studio non payé ne doit pas élargir le droit Solo.");
 const start=await a.beginGithub(),state=new URL(start.url).searchParams.get("state");assert(state);
 const callback=(c:string,s:string)=>local(base+"?state="+encodeURIComponent(s)+"&code=fixture-code",{headers:{Cookie:c},redirect:"manual"});
 assert.equal((await callback("bad=bad",state)).status,400);
 assert.equal((await callback(cookie,"x".repeat(43))).status,400);
 assert.equal((await callback(cookie,state)).status,303);
 assert.equal((await callback(cookie,state)).status,400);
 assert.equal((await a.status()).pendingReady,true);assert.equal((await b.status()).pendingReady,false);
 const callsBeforeFinish=providerCalls;await assert.rejects(()=>b.finishGithub());await assert.rejects(()=>wrong.finishGithub());assert.equal(providerCalls,callsBeforeFinish);
 const [first,second]=await Promise.allSettled([a.finishGithub(),a.finishGithub()]);
 assert.equal([first,second].filter(x=>x.status==="fulfilled").length,1);
 assert.equal((await a.status()).connection?.login,"fixture-dev");assert.equal((await b.status()).connection,null);
 const [stored]=await db.select().from(connections).where(eq(connections.ownerId,ids[0]));
 assert(!JSON.stringify(stored).includes("ghu_fixture"));assert(!JSON.stringify(await a.status()).includes("ghu_fixture"));
 assert.deepEqual(await a.repositories(),["fixture/main"]);await assert.rejects(()=>a.selectRepository({repository:"fixture/denied"}));
 await a.selectRepository({repository:"fixture/main"});assert.deepEqual((await a.workflowRuns()).runs,[]);
 await db.update(iaCreditWallets).set({balanceUnites:"0"}).where(eq(iaCreditWallets.userId,ids[0]));
 const creditBefore=providerCalls;await assert.rejects(()=>a.repositorySnapshot({repository:"fixture/main"}));assert.equal(providerCalls,creditBefore);
 await db.update(iaCreditWallets).set({balanceUnites:"300"}).where(eq(iaCreditWallets.userId,ids[0]));
 const snap=await a.repositorySnapshot({repository:"fixture/main"});assert.equal(snap.repository,"fixture/main");assert.equal(snap.branches,null);assert.equal(snap.pullRequests,null);assert(!JSON.stringify(snap).includes("fixture-secret"));
 const noGrantBefore=providerCalls;await assert.rejects(()=>a.repositorySnapshot({repository:"fixture/other"}));await assert.rejects(()=>b.repositorySnapshot({repository:"fixture/main"}));await assert.rejects(()=>noPlan.repositorySnapshot({repository:"fixture/main"}));assert.equal(providerCalls,noGrantBefore);
 let releaseSnapshot!:()=>void;pauseSnapshot=new Promise<void>(r=>{releaseSnapshot=r});const snapshotStarted=new Promise<void>(r=>{snapshotEntered=r});
 const pendingSnapshot=a.repositorySnapshot({repository:"fixture/main"}),rejectedSnapshot=assert.rejects(()=>pendingSnapshot);
 await snapshotStarted;await db.update(connections).set({selectedRepository:null}).where(eq(connections.ownerId,ids[0]));
 releaseSnapshot();await rejectedSnapshot;pauseSnapshot=null;snapshotEntered=null;
 await a.selectRepository({repository:"fixture/main"});
 await assert.rejects(()=>b.repositories());
 await db.update(subscriptions).set({currentPeriodEnd:new Date(Date.now()-1000)}).where(eq(subscriptions.userId,ids[0]));
 const expiredPlanBefore=providerCalls;await assert.rejects(()=>a.repositories());await assert.rejects(()=>a.repositorySnapshot({repository:"fixture/main"}));assert.equal(providerCalls,expiredPlanBefore);
 await db.update(subscriptions).set({currentPeriodEnd:new Date(Date.now()+3600000)}).where(eq(subscriptions.userId,ids[0]));
 await db.update(connections).set({expiresAt:new Date(Date.now()-1000)}).where(eq(connections.ownerId,ids[0]));
 const before=providerCalls;await assert.rejects(()=>a.repositories());assert.equal(providerCalls,before);
 assert.equal((await a.disconnectGithub()).remoteRevoked,true);assert.equal(revocations,1);assert.equal((await a.status()).connection,null);
 await a.disconnectGithub();assert.equal(revocations,1);
 // Expiry state is rejected before exchange.
 const expired=await b.beginGithub();const expiredState=new URL(expired.url).searchParams.get("state");assert(expiredState);
 await db.update(attempts).set({expiresAt:new Date(Date.now()-1000)}).where(eq(attempts.ownerId,ids[1]));
 assert.equal((await callback(cookie,expiredState)).status,400);await assert.rejects(()=>b.finishGithub());
 await appliquerConservation({piecesJours:null,journauxJours:null});assert.equal((await db.select().from(attempts).where(eq(attempts.ownerId,ids[1]))).length,0);
 // Cancellation during exchange: token is revoked, never used for identity or stored.
 const fresh=await b.beginGithub();const freshState=new URL(fresh.url).searchParams.get("state");assert(freshState);
 assert.equal((await callback(cookie,freshState)).status,303);
 let releaseExchange!:()=>void;pauseExchange=new Promise<void>(r=>{releaseExchange=r});
 const exchangeStarted=new Promise<void>(r=>{exchangeEntered=r});
 const priorIdentity=identityCalls,priorRevocations=revocations;
 const interrupted=b.finishGithub();const interruption=assert.rejects(()=>interrupted);
 await exchangeStarted;await b.disconnectGithub();releaseExchange();await interruption;pauseExchange=null;exchangeEntered=null;
 assert.equal(identityCalls,priorIdentity);assert.equal(revocations,priorRevocations+1);assert.equal((await b.status()).connection,null);
 // Revocation during an installation fetch discards the response and stops before repo list.
 const again=await b.beginGithub();const againState=new URL(again.url).searchParams.get("state");assert(againState);
 assert.equal((await callback(cookie,againState)).status,303);await b.finishGithub();
 await assert.rejects(()=>b.workflowRuns());
 let releaseInstallations!:()=>void;pauseInstallations=new Promise<void>(r=>{releaseInstallations=r});
 const installsStarted=new Promise<void>(r=>{installationsEntered=r});
 const beforeRepo=repositoryCalls;
 const inFlight=b.repositories();const stopped=assert.rejects(()=>inFlight);
 await installsStarted;await b.disconnectGithub();releaseInstallations();await stopped;pauseInstallations=null;installationsEntered=null;
 assert.equal(repositoryCalls,beforeRepo);assert.equal((await b.status()).connection,null);
 // JWT role is the current DB role, not the signed 30-day snapshot.
 const stale=signToken({uid:ids[2],role:"super_admin",email:"old@example.invalid"});
 const regular=signToken({uid:ids[2],role:"user",email:"old@example.invalid"});
 const gate=router({pdgOnly:pdgProcedure.query(()=>true)});
 const gateCaller=async (token:string)=>gate.createCaller({req:{} as never,res:{} as never,user:await sessionActive(token)});
 assert.equal((await sessionActive(stale))?.role,"user");
 assert.equal((await sessionActive(stale))?.email,"developer-fixture-"+ids[2]+"@example.invalid");
 await assert.rejects(async()=> (await gateCaller(stale)).pdgOnly());
 await db.update(users).set({role:"super_admin"}).where(eq(users.id,ids[2]));
 assert.equal(await (await gateCaller(regular)).pdgOnly(),true);
 await db.update(users).set({role:"user"}).where(eq(users.id,ids[2]));
 await assert.rejects(async()=> (await gateCaller(stale)).pdgOnly());
 await db.update(users).set({status:"suspended"}).where(eq(users.id,ids[2]));
 assert.equal(await sessionActive(stale),null);assert.equal(await sessionActive(null),null);
 // Soft deletion purges local access even when remote revocation is refused.
 const last=await b.beginGithub();const lastState=new URL(last.url).searchParams.get("state");assert(lastState);
 assert.equal((await callback(cookie,lastState)).status,303);await b.finishGithub();
 await db.delete(subscriptions).where(eq(subscriptions.userId,ids[1]));
 failRevocation=true;const deletion=await executerSuppression(ids[1],ids[1],null);failRevocation=false;
 assert.equal(deletion?.connecteurGithubRevoque,false);
 assert.equal((await db.select().from(connections).where(eq(connections.ownerId,ids[1]))).length,0);
 assert.equal((await db.select().from(attempts).where(eq(attempts.ownerId,ids[1]))).length,0);
 assert.equal((await db.select({status:users.status}).from(users).where(eq(users.id,ids[1])))[0]?.status,"deleted");
 await clean();console.log("PASS OAuth DB fixture: origin, browser/state, single use, session/owner isolation, paid plan, encrypted token, expiry, remote revocation, provider mocked.");
}
main().finally(async()=>{globalThis.fetch=local;server?.close();await pool.end()}).catch(e=>{console.error(e);process.exitCode=1;});
