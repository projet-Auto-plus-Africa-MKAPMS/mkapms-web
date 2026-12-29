/** Real compiled web entry routes. All API calls use fixture data: no real account, mail, payment or model call. */
import assert from "node:assert/strict";
const { chromium, webkit } = await import(process.env.PLAYWRIGHT_ENTRY || "playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186",origin=new URL(base).origin;
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const domains=[
 {code:"automobile",libelle:"Automobile & plateforme",effet:"Véhicules",limite:"Aucun diagnostic certain.",abonnementRequis:false},
 {code:"professionnel",libelle:"Travail & activité professionnelle",effet:"Devis",limite:"Ne remplace pas un comptable.",abonnementRequis:true}
];
const cases=[["chromium-mobile",chromium,{width:390,height:844}],["chromium-tablet",chromium,{width:768,height:1024}],["chromium-desktop",chromium,{width:1440,height:900}],["webkit-mobile",webkit,{width:390,height:844}]];
for(const [name,engine,viewport] of cases){
 if(process.env.QA_ENGINE&&process.env.QA_ENGINE!==name)continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
 async function fixture(mode="guest"){
  const context=await browser.newContext({viewport,locale:"fr-FR",reducedMotion:"reduce"}),page=await context.newPage(),calls=[],errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await context.addCookies(["mkapms_audience_v1","mkapms_search_metrics_v2"].map(n=>({name:n,value:"no",url:origin})));
  await page.addInitScript(()=>{localStorage.setItem("mkapms_install_dismissed",String(Date.now()));sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1");});
  if(mode!=="guest")await page.addInitScript(()=>localStorage.setItem("mkapms_token","fixture-credential"));
  await page.route("**/*",route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  await page.route("**/api/**",route=>route.fulfill({contentType:"application/json",body:"{}"}));
  await page.route("**/api/trpc/**",async route=>{
   const u=new URL(route.request().url()),names=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
   const result=names.map((p,i)=>{
    const arg=inputs[i]?.json??inputs.json??{};calls.push({p,arg,method:route.request().method()});
    const account=mode==="account",privateRead=/^(admin\.|intelligences\.(conversations|accesTravail|indicateursAccueil|fichier|projet|memoire|demander)|financeplus\.(mesContrats|contrat|mesNotifications|creerSimulation)|installments\.(mine|request)|support\.myTickets)/.test(p);
    if(privateRead)assert(account,"private call as "+mode+": "+p);
    if(p==="auth.me"&&mode==="network")return {error:{json:{message:"Fixture network",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:p}}}};
    let json=p==="auth.me"?(account?{id:42,uid:42,name:"Compte fixture",email:"fixture@example.invalid",role:"user",accountType:"particulier",country:"FR"}:null):
    p==="resilience.acces"?{open:true}:p==="currency.rates"?{rates:{EUR:1},live:false}:p==="notifications.unreadCount"?0:p==="meta.legal"?null:
    p==="annonces.list"?{items:[],total:0}:p==="annonces.facettes"?{}:p==="intelligences.configStatus"?{etat:"available",nom:"AL-HUDHUD·M"}:
    p==="intelligences.domainesPublics"?(arg.portee==="standalone"?[{code:"generaliste",libelle:"Discussion générale",effet:"Rédaction",limite:"Information uniquement.",abonnementRequis:false},...domains]:domains):p==="intelligences.accesTravail"?{disponible:false,coffreAutorise:false}:
    p==="intelligences.accesPublicPro"?{disponible:false,raison:"abonnement"}:p==="auth.googleConfig"?{clientId:null}:p==="buttonEngine.resoudre"?{genre:"navigation",cible:"/intelligences",cibleCassee:false}:[];
    if(p==="intelligences.assistant"){assert.equal(mode,"guest");if(arg.portee==="standalone"){assert.equal(arg.domaine,"generaliste");assert.match(arg.guestKey,/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);json={sessionId:42,reponse:"Réponse généraliste de contrôle fixture",ok:true,motif:"",motifPublic:""};}else {assert.equal(arg.domaine,"automobile");assert.equal(arg.portee??"plateforme","plateforme");assert.equal(arg.guestKey,undefined);json={sessionId:43,reponse:"Réponse automobile de contrôle fixture",ok:true,motif:"",motifPublic:""};}}
    assert(!["support.submit","installments.request","financeplus.creerSimulation"].includes(p),"unexpected submission");
    return {result:{data:{json}}};
   });
   await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?result:result[0])});
  });
  return {context,page,calls,errors};
 }
 try{
  const guest=await fixture(),p=guest.page;
  await p.goto(base+"/intelligence",{waitUntil:"domcontentloaded"});
  const general=p.getByTestId("assistant-native-conversation");await general.getByRole("heading",{name:"Comment puis-je vous aider ?"}).waitFor();
  await general.getByRole("textbox",{name:"Votre question"}).waitFor();await p.waitForFunction(()=>!document.querySelector("#question-assistant")?.disabled);
  assert.equal(new URL(p.url()).pathname,"/intelligence");assert.equal(await general.getAttribute("data-standalone-web"),"true");
  assert.equal(await p.locator(".mka-shared-layout,[data-assistant-flottant],#question-assistant-portail").count(),0);
  assert.equal(await p.getByRole("heading",{name:"Connexion requise"}).count(),0);
  assert.equal(await general.getByText(/Automobile|activité professionnelle/i).count(),0);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false);
  if(process.env.QA_CAPTURE_DIR&&["chromium-mobile","chromium-desktop"].includes(name))await p.screenshot({path:process.env.QA_CAPTURE_DIR+"/"+name+"-general.png"});
  const desktop=viewport.width>=1024;
  if(desktop){const rail=general.locator(".alhud-general-rail");await rail.waitFor();assert.equal(await general.getAttribute("data-desktop-rail"),"true");assert.equal(await rail.getByRole("link",{name:/Projets et documents/}).getAttribute("href"),"/connexion?next=%2Fintelligence");await general.getByRole("button",{name:"Réduire le menu"}).click();await rail.waitFor({state:"detached"});await general.getByRole("button",{name:"Ouvrir le menu"}).click();await rail.waitFor();}
  else {await general.getByRole("button",{name:"Ouvrir le menu"}).click();const menu=general.getByRole("dialog",{name:"Menu AL-HUDHUD·M"});await menu.waitFor();assert.equal(await menu.getByRole("link",{name:/Projets et documents/}).getAttribute("href"),"/connexion?next=%2Fintelligence");assert.equal(await menu.getByText(/Automobile|Travail professionnel/i).count(),0);await menu.getByRole("button",{name:"Fermer",exact:true}).click();}
  await general.locator("header").getByRole("button",{name:"Travail",exact:true}).click();
  await general.getByRole("heading",{name:"Espace Travail"}).waitFor();assert.equal(await general.getByRole("link",{name:"Créer un compte",exact:true}).last().getAttribute("href"),"/connexion?tab=register&next=%2Fintelligence");
  await general.getByRole("button",{name:"Revenir au Chat"}).click();
  await general.getByRole("textbox",{name:"Votre question"}).fill("Explique-moi les fractions et la poésie");
  await general.getByRole("button",{name:"Envoyer",exact:true}).click();await general.locator("article[data-role=moteur]").getByText("Réponse généraliste de contrôle fixture",{exact:true}).last().waitFor();
  const msgs=guest.calls.filter(c=>c.p==="intelligences.assistant");assert.equal(msgs.length,1);assert.equal(msgs[0].arg.domaine,"generaliste");
  assert(!await p.evaluate(k=>JSON.stringify({...localStorage,...sessionStorage}).includes(k),msgs[0].arg.guestKey));
  await p.goto(base+"/intelligence/?domaine=automobile",{waitUntil:"domcontentloaded"});await general.getByRole("heading",{name:"Comment puis-je vous aider ?"}).waitFor();assert.equal(await general.getByRole("group",{name:"Domaines de la discussion"}).count(),0);assert.equal(await p.locator(".mka-shared-layout,[data-assistant-flottant]").count(),0);await p.waitForFunction(()=>!document.querySelector("#question-assistant")?.disabled);
  await p.goto(base+"/intelligences",{waitUntil:"domcontentloaded"});
  await p.getByRole("button",{name:"Explorer Travail & activité professionnelle"}).click();
  await p.getByTestId("public-pro-access").waitFor();assert.equal(await p.locator("#question-assistant-portail").count(),0);
  await p.getByRole("button",{name:"Explorer Automobile & plateforme"}).click();
  await p.getByRole("button",{name:"Ouvrir la discussion",exact:true}).click();
  const panel=p.getByTestId("assistant-public-panel");await panel.waitFor();assert((await panel.boundingBox()).width<=440.5);assert.equal(await general.count(),0);
  await panel.getByRole("textbox",{name:"Votre question"}).fill("Comment préparer mon achat automobile ?");
  await panel.getByRole("button",{name:"Envoyer",exact:true}).click();await panel.getByText("Réponse automobile de contrôle fixture",{exact:true}).waitFor();
  assert.equal(guest.calls.filter(c=>c.p==="intelligences.assistant").length,2);
  await p.goto(base+"/admin/intelligences",{waitUntil:"domcontentloaded"});
  await p.getByRole("heading",{name:"Connexion requise"}).waitFor();assert.equal(new URL(p.url()).pathname,"/admin/intelligences");
  await p.goto(base+"/ia/abonnements",{waitUntil:"domcontentloaded"});
  await p.getByRole("link",{name:"Ouvrir la discussion publique sans abonnement"}).click();
  await p.waitForURL(base+"/intelligence");
  await general.getByRole("heading",{name:"Comment puis-je vous aider ?"}).waitFor();
  await p.waitForFunction(()=>!document.querySelector("#question-assistant")?.disabled);
  await p.goto(base+"/finance",{waitUntil:"domcontentloaded"});
  const aide=p.getByRole("link",{name:"Contacter l’assistance Finance+"});await aide.waitFor();
  const foot=p.locator("footer.market-footer").getByRole("link",{name:"AL-HUDHUD·M",exact:true});assert.equal(await foot.getAttribute("href"),"/intelligence");
  await foot.click();await p.waitForURL(base+"/intelligence");await general.getByRole("heading",{name:"Comment puis-je vous aider ?"}).waitFor();
  await p.waitForFunction(()=>!document.querySelector("#question-assistant")?.disabled);
  await p.goto(base+"/finance",{waitUntil:"domcontentloaded"});await aide.waitFor();
  await aide.click();await p.waitForURL(url=>url.pathname==="/aide"&&url.hash==="#contact");
  await p.getByRole("heading",{name:"Contacter notre équipe"}).waitFor();
  await p.waitForFunction(()=>{const selects=document.querySelectorAll("#contact form select");return selects[0]?.value==="question"&&selects[1]?.value==="paiement";});
  await p.waitForFunction(()=>[...document.querySelectorAll("#contact form input")].some(input=>input.value==="Question Finance+ sur mon projet"));
  assert.equal(await p.getByLabel("Votre e-mail",{exact:true}).count(),1);
  assert(await p.getByRole("button",{name:"Envoyer ma demande"}).isDisabled(),"no automatic support submission");
  await p.goto(base+"/finance/paiement-fractionne",{waitUntil:"domcontentloaded"});
  await p.getByRole("heading",{name:"Paiement en plusieurs fois"}).waitFor();
  assert.equal(await p.getByRole("link",{name:"Se connecter pour transmettre"}).getAttribute("href"),"/connexion?next=%2Ffinance%2Fpaiement-fractionne");
  assert.equal(await p.getByRole("button",{name:"Transmettre pour étude"}).count(),0);
  assert(!guest.calls.some(c=>c.p==="support.submit"||c.p==="installments.request"));assert.deepEqual(guest.errors,[]);
  await guest.context.close();
  const account=await fixture("account");await account.page.goto(base+"/intelligence",{waitUntil:"domcontentloaded"});
  await account.page.locator(".alhud-approved-shell").waitFor();
  assert.equal(new URL(account.page.url()).pathname,"/intelligence");
  await account.page.getByRole("textbox",{name:"Votre message"}).waitFor();
  assert(!account.calls.some(c=>c.p.startsWith("admin.")||c.p==="intelligences.indicateursAccueil"));
  await account.context.close();
  const fail=await fixture("network");await fail.page.goto(base+"/intelligence",{waitUntil:"domcontentloaded"});
  await fail.page.getByText("Impossible de vérifier votre session pour le moment.",{exact:true}).waitFor();
  assert.equal(new URL(fail.page.url()).pathname,"/intelligence");
  assert.equal(await fail.page.locator("#question-assistant-portail,.alhud-approved-shell").count(),0);
  await fail.context.close();
  console.log(name,"PASS: independent general conversation, restored integrated automobile, private and paid gates, real support route with prefill, no finance/write mutation, verified account and transient session isolated");
 }finally{await browser.close();}
}
