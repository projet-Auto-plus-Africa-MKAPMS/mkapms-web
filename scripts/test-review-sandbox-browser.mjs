import assert from "node:assert/strict";
import superjson from "superjson";
import {EXAMPLES} from "../shared/review-examples.ts";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5285";assert(["127.0.0.1","localhost"].includes(new URL(base).hostname));
const scopes={pro:{id:901,entry:"/espace-pro",title:"MKA.P-MS PRO",tabs:["profil","documents","devis","catalogue","abonnements"]},intelligence:{id:902,entry:"/intelligence",title:"AL-HUDHUD·M — MKA.P-MS AI",tabs:["conversation","documents","explorer","abonnements"]},investor:{id:903,entry:"/investissement",title:"MKA.P-MS Investisseur",tabs:["dashboard","investissements","ledger","versements","assistant","kyc"]},command:{id:904,entry:"/admin",title:"MKA.P-MS COMMAND",tabs:["moteurs","alertes","paiements"]}};
const userFor=(scope)=>({...scopes[scope],email:`fixture-${scope}@example.test`,name:`Fixture ${scope}`,role:"user",accountType:"particulier",reviewScope:scope,isReviewDemoAccount:scope==="command",emailVerified:true});
async function setup(browser,width,variant){
 const ua=`Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Mobile Safari/537.36 MKAPMSApp/1.7.10 (${variant})`;const ctx=await browser.newContext({viewport:{width,height:844},userAgent:ua,locale:"fr-FR"});const p=await ctx.newPage(),calls=[],errors=[];p.on("pageerror",e=>errors.push(e.message));
 await p.addInitScript(()=>{localStorage.setItem("mkapms_install_dismissed",String(Date.now()));});await p.route("**/*",route=>route.request().url().startsWith(base+"/")?route.continue():route.abort());
 await p.route("**/api/trpc/**",async route=>{const u=new URL(route.request().url()),ns=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");const token=route.request().headers().authorization?.match(/fixture-(pro|intelligence|investor|command)/)?.[1];const user=token?userFor(token):null;
 const results=ns.map((m,i)=>{const envelope=inputs[i]??inputs;const a=envelope?.json!==undefined?superjson.deserialize(envelope):{};calls.push({m,a,token});let json;
  if(m==="auth.me")json=user;
  else if(m==="auth.login"){const scope=Object.keys(scopes).find(s=>a.email===userFor(s).email);assert(scope);json={token:`fixture-${scope}`,user:userFor(scope)};}
  else if(m==="auth.logout")json={ok:true};
  else if(m==="review.overview"&&user&&a.scope===token&&a.sessionUserId===user.id)json={scope:token,synthetic:true,sections:EXAMPLES[token].map(({result,...section})=>section)};
  else if(m==="review.preview"&&user&&a.scope===token&&a.sessionUserId===user.id&&user.tabs.includes(a.action))json={scope:token,action:a.action,synthetic:true,result:EXAMPLES[token].find(e=>e.id===a.action).result};
  else if(token)return {error:{json:{message:"Accès de démonstration isolé.",code:-32003,data:{code:"FORBIDDEN",httpStatus:403,path:m}}}};
  else if(m==="currency.rates")json={rates:{EUR:1},live:false};
  else if(m==="resilience.acces")json={open:true};
  else if(m==="auth.googleConfig")json={clientId:null,application:false,site:false};
  else if(m==="meta.legal")json=null;
  else if(m==="redirectionEngine.peek")json={matched:false};
  else return {error:{json:{message:"Fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:m}}}};
  return {result:{data:superjson.serialize(json)}};
 });await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?results:results[0])});});return {ctx,p,calls,errors};
}
const launch=(engine)=>engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
for(const [engineName,engine,width] of [["chromium",chromium,320],["chromium",chromium,390],["chromium",chromium,768],["chromium",chromium,1440],["webkit",webkit,390]]){
 if(process.env.QA_ENGINE&&process.env.QA_ENGINE!==engineName||process.env.QA_WIDTH&&Number(process.env.QA_WIDTH)!==width)continue;
 const browser=await launch(engine);try{for(const scope of Object.keys(scopes)){
 const {ctx,p,calls,errors}=await setup(browser,width,scope);const spec=scopes[scope];await p.goto(base+"/connexion",{waitUntil:"domcontentloaded"});await p.getByPlaceholder("votre@email.com").fill(userFor(scope).email);await p.locator('input[type="password"]').fill("local-fixture-password");await p.getByRole("button",{name:"Se connecter",exact:true}).click();await p.waitForURL(base+spec.entry);const sandbox=p.getByTestId("review-sandbox");await sandbox.waitFor();await sandbox.getByText("Démonstration uniquement",{exact:true}).waitFor();await sandbox.getByRole("button",{name:EXAMPLES[scope][0].title,exact:true}).waitFor();assert.equal(await sandbox.getAttribute("data-review-scope"),scope);
 assert.equal(await p.getByTestId("global-account-menu").count(),0);assert.equal(await p.getByRole("button",{name:"Demandes de reprise des clients"}).count(),0);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));assert.equal(await sandbox.getByTestId("review-facts").evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(" ").length),width<768?1:2);
 for(const id of spec.tabs){const example=EXAMPLES[scope].find(e=>e.id===id);await sandbox.getByRole("button",{name:example.title,exact:true}).click();await sandbox.getByRole("button",{name:example.action,exact:true}).click();await sandbox.getByRole("status").filter({hasText:example.result}).waitFor();assert(calls.some(x=>x.m==="review.preview"&&x.token===scope&&x.a.scope===scope&&x.a.action===id));}
 if(process.env.QA_CAPTURE_DIR)await p.screenshot({path:`${process.env.QA_CAPTURE_DIR}/review-${scope}-${engineName}-${width}.png`,fullPage:true});
 const startCalls=calls.length;await p.goto(base+"/admin/moteurs",{waitUntil:"domcontentloaded"});await p.waitForURL(base+spec.entry);await sandbox.waitFor();assert.equal(await p.getByTestId("review-sandbox").count(),1);await sandbox.getByRole("button",{name:EXAMPLES[scope][0].title,exact:true}).waitFor();assert(!calls.slice(startCalls).some(c=>c.token===scope&&(/^admin\.|^engineRegistry\.|^wallet\./.test(c.m))));
 await p.goto(base+"/finance/paiement-fractionne",{waitUntil:"domcontentloaded"});await p.waitForURL(base+spec.entry);await sandbox.waitFor();await sandbox.getByRole("button",{name:"Déconnexion",exact:true}).click();await p.waitForURL(base+"/connexion");assert.equal(await p.evaluate(()=>localStorage.getItem("mkapms_token")),null);assert.deepEqual(errors,[]);await ctx.close();
 }console.log(`${engineName} ${width}px PASS 4 native UA review journeys, synthetic controls, route scope, logout and no real admin/private fetch`);}finally{await browser.close();}
}
if(!process.env.QA_ENGINE||process.env.QA_ENGINE==="chromium"){
 const browser=await launch(chromium);try{const {ctx,p,calls}=await setup(browser,390,"command");await p.goto(base+"/connexion");await p.getByPlaceholder("votre@email.com").fill(userFor("pro").email);await p.locator('input[type="password"]').fill("local-fixture-password");await p.getByRole("button",{name:"Se connecter",exact:true}).click();await p.getByTestId("review-scope-blocked").waitFor();assert.equal(await p.getByTestId("review-sandbox").count(),0);assert(!calls.some(c=>c.token==="pro"&&c.m==="review.overview"));await p.getByRole("button",{name:"Changer de compte"}).click();assert.equal(await p.evaluate(()=>localStorage.getItem("mkapms_token")),null);await ctx.close();console.log("PASS mismatched native variant denied, no fixture or real route access");}finally{await browser.close();}
}
