/** Real compiled workspace and marketplace assistant; all requests synthetic. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186", origin=new URL(base).origin;
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const scenarios=[
 ["pdg-mobile",chromium,390,"super_admin","",false],
 ["pdg-desktop",chromium,1440,"super_admin","",false],
 ["pdg-main-app",chromium,320,"super_admin","MKAPMSApp/1.7.23 (grandpublic)",false],
 ["particulier-app",chromium,390,"user","MKAPMSApp/1.7.23 (intelligence)",false],
 ["particulier-web",chromium,768,"user","",false],
 ["public-web",chromium,390,null,"",true],
 ["pdg-webkit",webkit,390,"super_admin","",false],
 ["public-webkit",webkit,390,null,"",true],
 ["standalone-guest-android",chromium,360,null,"MKAPMSApp/1.7.26 (intelligence)",false],
 ["standalone-guest-ios",webkit,390,null,"iPhone",false],
 ["standalone-guest-ipad",webkit,768,null,"iPad",false],
 ["standalone-guest-web",chromium,1440,null,"",false],
];
for(const [name,engine,width,role,ua,isPublic] of scenarios){
 if(process.env.QA_CASE&&process.env.QA_CASE!==name)continue;
 const guestStandalone=!role&&!isPublic;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
 try{
  const ctx=await browser.newContext({viewport:{width,height:844},locale:"fr-FR",reducedMotion:"reduce",...(ua==="iPhone"||ua==="iPad"?{userAgent:`Mozilla/5.0 (${ua}; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1`,isMobile:true,hasTouch:true}:ua?{userAgent:"Mozilla/5.0 (Linux; Android 15; wv) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 "+ua}:{})});
  const page=await ctx.newPage();page.setDefaultTimeout(20000);
  let provider="degraded",ok=true,sent=0;const calls=[],errs=[];
  page.on("pageerror",e=>errs.push(e.message));
  await page.addInitScript(({role,installed})=>{if(installed)Object.defineProperty(navigator,"standalone",{configurable:true,value:true});if(role)localStorage.setItem("mkapms_token","fixture-availability");localStorage.setItem("mkapms_install_dismissed",String(Date.now()));sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1");},{role,installed:ua==="iPhone"||ua==="iPad"});
  await page.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await page.route("**/api/trpc/**",async r=>{
   const url=new URL(r.request().url()),ns=url.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(url.searchParams.get("input")||r.request().postData()||"{}");
   const result=ns.map((proc,i)=>{const input=inputs[i]?.json??inputs.json??inputs[i]??inputs;calls.push(proc);let json=[];
    if(proc==="auth.me")json=role?{id:42,name:"Compte fixture",email:"fixture@example.invalid",role,accountType:"particulier"}:null;
    else if(proc==="resilience.acces")json={open:true};
    else if(proc==="currency.rates")json={rates:{EUR:1},live:false};
    else if(proc==="intelligences.accesTravail")json={disponible:false,coffreAutorise:false};
    else if(proc==="intelligences.configStatus")json={etat:provider,nom:"AL-HUDHUD·M",preuveRecente:false};
    else if(proc==="intelligences.configStatusCompte"){assert(role);assert.equal(input.sessionUserId,42);assert.equal(r.request().headers().authorization,"Bearer fixture-availability");json={etat:provider,nom:"AL-HUDHUD·M",preuveRecente:false};}
    else if(proc==="intelligences.indicateursAccueil")json={boutique:null};
    else if(proc==="intelligences.domainesPublics")json=input.portee==="standalone"?[{code:"generaliste",libelle:"Discussion générale",effet:"Fixture",limite:"Fixture"}]:[{code:"automobile",libelle:"Automobile & plateforme",effet:"Fixture",limite:"Fixture"}];
    else if(proc==="buttonEngine.resoudre")json={genre:"formulaire",cible:"assistant",cibleCassee:false};
    else if(proc==="buttonEngine.signaler")json={ok:true};
    else if(proc==="intelligences.demander"||proc==="intelligences.assistant"){assert.equal(proc,isPublic||guestStandalone?"intelligences.assistant":"intelligences.demander");if(role)assert.equal(input.sessionUserId,42);if(guestStandalone){assert.equal(input.portee,"standalone");assert.equal(input.domaine,"generaliste");assert.match(input.guestKey,/^[0-9a-f-]{36}$/);}sent++;const courtoisie=guestStandalone&&input.question==="Salut";json={sessionId:123,responseId:200+sent,reponse:ok?(courtoisie?"Bonjour ! Je suis AL-HUDHUD·M. Comment puis-je vous aider ?":"Réponse réelle simulée "+sent):"",ok,motifPublic:ok?"":"Échec simulé du fournisseur",motif:"",appelsOutils:[],modele:role==="super_admin"?"fixture":null,jetons:ok&&!courtoisie?12:0};}
    else if(proc==="annonces.list")json={items:[],total:0};
    else if(proc==="annonces.facettes")json={};
    else if(proc==="notifications.unreadCount")json=0;
    else if(proc==="meta.legal")json=null;
    return {result:{data:{json}}};});
   await r.fulfill({contentType:"application/json",body:JSON.stringify(url.searchParams.get("batch")==="1"?result:result[0])});
  });
  const path=isPublic?"/intelligences":"/intelligence";
  await page.goto(base+path,{waitUntil:"domcontentloaded"});
  let banner, question, send;
  if(isPublic){
   await page.getByRole("button",{name:"Ouvrir la discussion",exact:true}).click();
   const panel=page.getByTestId("assistant-public-panel");await panel.waitFor();
   banner=panel.getByTestId("etat-service-intelligence");question=panel.getByRole("textbox",{name:"Votre question"});send=panel.getByRole("button",{name:"Envoyer",exact:true});
   await banner.getByText(/disponibilité actuelle non confirmée/).waitFor();
   assert(!calls.includes("intelligences.configStatusCompte"),"public must not query private evidence");
  }else if(guestStandalone){
   const panel=page.getByTestId("assistant-native-conversation");await panel.waitFor();
   banner=panel.getByTestId("etat-service-intelligence");question=panel.getByRole("textbox",{name:"Votre question"});send=panel.getByRole("button",{name:"Envoyer",exact:true});
   await question.waitFor();
   // Wait for the status request to settle before asserting there is no advisory.
   for(let i=0;i<30&&!calls.includes("intelligences.configStatus");i++)await new Promise(r=>setTimeout(r,100));
   assert(calls.includes("intelligences.configStatus"));await banner.waitFor({state:"detached"});
   // Exact customer repro: local courtesy has zero tokens; it does not attest the provider.
   await question.fill("Salut");await send.click();
   await panel.locator('.alhud-progressive-reply[data-revealing=false] [aria-hidden=true]').filter({hasText:"Bonjour ! Je suis AL-HUDHUD·M. Comment puis-je vous aider ?"}).waitFor();
   await banner.waitFor({state:"detached"});
   assert.equal(sent,1);assert(calls.includes("intelligences.configStatus"));assert(!calls.includes("intelligences.configStatusCompte"));
   assert.equal(await page.locator(".mka-shared-layout").count(),0);
  }else{
   await page.locator(".alhud-approved-shell").waitFor();
   // This is the actual chat screen on the protected variants, not a component mock.
   const conversation=page.getByRole("button",{name:"Conversation",exact:true});
   if(await conversation.count())await conversation.click();
   question=page.getByRole("textbox",{name:"Votre message"});send=page.getByRole("button",{name:"Envoyer le message",exact:true});
   await question.waitFor();await page.waitForFunction(()=>document.querySelector(".alhud-approved-shell")!==null);
   for(let i=0;i<20&&!calls.includes("intelligences.configStatusCompte");i++)await new Promise(r=>setTimeout(r,100));
   assert(calls.includes("intelligences.configStatusCompte"));
   banner=page.getByTestId("etat-service-intelligence");
   await banner.waitFor({state:"detached"});
  }
  const offset=guestStandalone?1:0;
  await question.fill("Question de contrôle sans appel externe");await send.click();await page.getByText("Réponse réelle simulée "+(1+offset),{exact:false}).first().waitFor();
  await banner.waitFor({state:"detached"});assert.equal(sent,1+offset);
  // A later failure must stay visible; an earlier success cannot hide it.
  ok=false;await question.fill("Nouvelle demande qui échoue");await send.click();
  await banner.getByText(/Dernière demande non aboutie/).waitFor();assert.equal(sent,2+offset);
  ok=true;
  const extra=guestStandalone?1:0;
  if(guestStandalone){
   await question.fill("Salut");await send.click();
   await page.locator('.alhud-progressive-reply[data-revealing=false] [aria-hidden=true]').filter({hasText:"Bonjour ! Je suis AL-HUDHUD·M. Comment puis-je vous aider ?"}).first().waitFor();
   assert.equal(sent,3+offset);await banner.getByText(/Dernière demande non aboutie/).waitFor();
  }
  await question.fill("Réessayer la demande");await send.click();await page.getByText("Réponse réelle simulée "+(3+offset+extra),{exact:false}).first().waitFor();
  await banner.waitFor({state:"detached"});assert.equal(sent,3+offset+extra);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  provider="unavailable";await page.reload();
  if(isPublic){
   await page.getByRole("button",{name:"Ouvrir la discussion",exact:true}).click();
   await page.getByTestId("assistant-public-panel").getByTestId("etat-service-intelligence").getByText(/temporairement indisponible/).waitFor();
  }else await page.getByTestId("etat-service-intelligence").getByText(/temporairement indisponible|momentanément indisponibles/).waitFor();
  assert.equal(sent,3+offset+extra);
  assert.deepEqual(errs,[]);console.log(name,"PASS status scope, stale alert clears, actual failure visible, retry and unavailable");
 }finally{await browser.close();}
}
