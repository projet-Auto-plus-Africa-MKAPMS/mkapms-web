/** Browser fixture only; no real records, actions or provider. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5208";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const dashboard={alerts:{openAlerts:4,criticalAlerts:2,totalAlerts:19},health:{ok:7,broken:0,slow:1,total:8},searches:{total:22,withoutResults:5},activity:{total:13,needsValidation:3},pulse:{pageVisits:31,uniqueUsers:10,searches:11,annonceViews:6,deposits:1,modifications:0},activeUsers:2};
const rapport={autonomie:"proposition",autonomieMotif:"Fixture preuves disponibles",total:2,parEtat:{active:1,partielle:1},generationCode:{detail:"Fixture code non vérifié"},capacites:[{code:"obs",ordre:1,label:"Observation technique",etat:"active",etatLabel:"Attestée",lignes:9,attendu:"Traces de contrôle",motif:"Preuve fixture",manquant:[],autonomie:"observation"},{code:"pro",ordre:2,label:"Proposition",etat:"partielle",etatLabel:"Partielle",lignes:0,attendu:"Traces de proposition",motif:"Incomplet",manquant:["Validation requise"],autonomie:"proposition"}]};
for(const [name,engine,viewport] of [["chromium-mobile",chromium,{width:390,height:844}],["chromium-small",chromium,{width:320,height:700}],["chromium-desktop",chromium,{width:1440,height:900}],["webkit-mobile",webkit,{width:390,height:844}]]){
 if(process.env.QA_ENGINE&&process.env.QA_ENGINE!==name)continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
 async function setup(role){
  const ctx=await browser.newContext({viewport,locale:"fr-FR",reducedMotion:"reduce"}),page=await ctx.newPage(),calls=[];let fail=false,auditFail=false;
  await page.addInitScript(role=>{if(role)localStorage.setItem("mkapms_token","fixture-smart");localStorage.setItem("mkapms_install_dismissed",String(Date.now()));},role);
  await page.route("**/*",route=>route.request().url().startsWith(base+"/")?route.continue():route.abort());
  await page.route("**/api/trpc/**",async route=>{
   const u=new URL(route.request().url()),names=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
   const result=names.map((proc,i)=>{
    const input=inputs[i]?.json??inputs.json??{};calls.push([proc,input,route.request().method()]);let json;
    if(proc==="auth.me")json=role?{id:21,role,name:"Direction fixture",email:"fixture@example.invalid",accountType:"professionnel",country:"FR"}:null;
    else if(proc==="resilience.acces")json={open:true};
    else if(proc==="currency.rates")json={rates:{EUR:1},live:false};
    else if(proc==="smartEngine.dashboard"&&!fail)json=dashboard;
    else if(proc==="smartEngine.alertLevelStats")json={critical:2,important:1,warning:1,info:0};
    else if(proc==="smartEngine.alerts")json=[];
    else if(proc==="smartEngine.activityLog")json=[{id:1,action:"Fixture en attente",result:"success",createdAt:"2026-12-25T00:00:00Z",proposedDecision:"Fixture proposition",humanValidation:null}];
    else if(proc==="smartEngine.activityStats")json={total:13,needsValidation:3};
    else if(proc==="smartAudit.latest"&&!auditFail)json=rapport;
    else if(proc==="smartAudit.cycles"&&!auditFail)json=[];
    else if(proc==="notifications.unreadCount")json=0;
    else if(proc==="meta.legal")json=null;
    else if(proc==="annonces.list")json={items:[],total:0};
    else if(proc==="smartEngine.dashboard"||proc.startsWith("smartAudit.")||proc.startsWith("smartEngine."))return {error:{json:{message:"Fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:proc}}}};
    else json=[];
    return {result:{data:{json}}};
   });
   await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?result:result[0])});
  });
  return {ctx,page,calls,setFail:()=>fail=true,setAuditFail:()=>auditFail=true};
 }
 try{
  const {ctx,page,calls,setFail,setAuditFail}=await setup("super_admin");
  const noOverflow=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"document horizontal overflow");
  await page.goto(base+"/superadmin/smart-engine",{waitUntil:"domcontentloaded"});
  await page.getByRole("heading",{name:"Système Intelligent MKA.P-MS",exact:true}).waitFor({timeout:60000});
  const metrics=page.getByRole("region",{name:"Surveillance & alertes"});
  await metrics.getByRole("button",{name:"Alertes ouvertes 4",exact:true}).waitFor();await noOverflow();
  const nav=page.getByRole("navigation",{name:"Modules du Système Intelligent"});
  await nav.waitFor();assert.equal(await nav.getByRole("button").count(),23);
  assert.deepEqual((await nav.getByRole("button").allTextContents()).slice(0,4),["Vue d'ensemble","Rapport quotidien","État plateforme","Qualité"]);
  assert(await nav.getByRole("button",{name:"Vue d'ensemble",exact:true}).isVisible());
  assert(await nav.evaluate(el=>el.scrollWidth>el.clientWidth&&el.scrollHeight<=el.clientHeight+1),"native horizontal rail");
  const railTop=await nav.evaluate(el=>el.getBoundingClientRect().bottom);
  const panelTop=await page.locator("#smart-control-panel").evaluate(el=>el.getBoundingClientRect().top);
  assert(panelTop>=railTop&&panelTop-railTop<65,"module content directly below rail");
  await page.getByRole("button",{name:"Modules suivants",exact:true}).click();
  await page.waitForFunction(()=>document.getElementById("smart-control-nav").scrollLeft>0);
  await page.getByRole("button",{name:"Modules précédents",exact:true}).click();
  await page.waitForFunction(()=>document.getElementById("smart-control-nav").scrollLeft<=1);
  await nav.getByRole("button",{name:"Rapport quotidien",exact:true}).click();
  await page.getByRole("region",{name:"Rapport quotidien",exact:true}).waitFor();
  assert.equal(await nav.getByRole("button",{name:"Rapport quotidien",exact:true}).getAttribute("aria-current"),"page");
  assert.equal(new URL(page.url()).searchParams.get("tab"),"rapport");
  await page.goBack();await page.getByRole("region",{name:"Vue d'ensemble",exact:true}).waitFor();
  await nav.getByRole("button",{name:"Journal",exact:true}).click();
  await page.getByRole("region",{name:"Journal",exact:true}).waitFor();
  assert(await nav.evaluate(el=>el.scrollLeft>0),"selected distant module remains in view");
  await nav.getByRole("button",{name:"Vue d'ensemble",exact:true}).click();
  await metrics.getByRole("button",{name:"Critiques ouvertes 2",exact:true}).waitFor();
  await page.getByLabel("Rechercher un module").fill("moteurs connectes");assert.equal(await nav.getByRole("button").count(),1);
  await page.getByLabel("Rechercher un module").fill("");await noOverflow();
  await metrics.getByRole("button",{name:"Critiques ouvertes 2",exact:true}).click();
  await page.getByText("Aucune alerte ouverte dans ce périmètre").waitFor();
  assert(calls.some(([p,a])=>p==="smartEngine.alerts"&&a.severity==="critical"));
  await nav.getByRole("button",{name:"Vue d'ensemble",exact:true}).click();
  // One first tab path uses canonical apostrophe: original tab is ASCII.
  await page.getByRole("button",{name:"À valider 3",exact:true}).click();
  await page.getByText("Fixture en attente").waitFor();
  assert(calls.some(([p,a])=>p==="smartEngine.activityLog"&&a.needsValidationOnly===true));
  await nav.getByRole("button",{name:"Vue d'ensemble",exact:true}).click();
  setFail();await page.getByRole("button",{name:"Actualiser",exact:true}).click();
  await page.getByText(/Impossible de vérifier les indicateurs/).waitFor({timeout:30000});
  assert.equal(await metrics.getByRole("button",{name:"Alertes ouvertes —",exact:true}).count(),1);
  await page.getByRole("link",{name:/Audit & capacités/}).click();
  await page.getByRole("heading",{name:"Audit & capacités du Système Intelligent"}).waitFor();
  await page.getByRole("button",{name:/Observation technique/}).click();
  await page.getByText("Preuve fixture",{exact:true}).waitFor();await noOverflow();
  await page.getByLabel("État de la capacité").selectOption("partielle");
  assert.equal(await page.getByRole("button",{name:/Observation technique/}).count(),0);
  await page.getByLabel("Rechercher une capacité").fill("absente");
  await page.getByText("Aucune capacité ne correspond à ces filtres.").waitFor();
  await page.getByRole("button",{name:"Exécuter le cycle complet"}).click();
  await page.getByRole("region",{name:"Confirmer le cycle complet"}).waitFor();
  await page.getByRole("button",{name:"Annuler",exact:true}).click();
  assert(!calls.some(([p])=>["smartAudit.executerCycle","smartAudit.auditer"].includes(p)));
  setAuditFail();await page.reload();await page.getByText(/rapport d’audit n’a pas pu être vérifié/).waitFor({timeout:30000});
  await page.getByText(/Historique des cycles indisponible/).waitFor();
  assert(!calls.some(([p,,method])=>method==="POST"&&(p.startsWith("smartEngine.")||p.startsWith("smartAudit."))),"read-only fixture");
  await ctx.close();
  if(name==="chromium-mobile"){
   const admin=await setup("admin");await admin.page.goto(base+"/superadmin/smart-engine?tab=apprentissage");await admin.page.getByRole("heading",{name:"Système Intelligent MKA.P-MS",exact:true}).waitFor();
   await admin.page.getByRole("region",{name:"Vue d'ensemble",exact:true}).waitFor();
   const n=admin.page.getByRole("navigation",{name:"Modules du Système Intelligent"});
   assert.equal(await n.getByRole("button").count(),21);
   assert.equal(await n.getByRole("button",{name:"Apprentissage privé"}).count(),0);
   assert.equal(await n.getByRole("button",{name:/IA — Visibilité/}).count(),0);
   assert.equal(await admin.page.locator(".smart-control-header-links").getByRole("link",{name:/AL-HUDHUD/}).count(),0);
   await n.getByRole("button",{name:"Alertes",exact:true}).click();
   assert(await admin.page.getByRole("button",{name:"Analyser maintenant"}).isDisabled());
   await admin.ctx.close();
   const guest=await setup(null);await guest.page.goto(base+"/superadmin/smart-engine");await guest.page.getByRole("heading",{name:"Espace professionnel"}).waitFor();
   assert(!guest.calls.some(([p])=>p.startsWith("smartAudit.")||p==="smartEngine.dashboard"));
   await guest.ctx.close();
  }
  console.log(name,"PASS écrans, navigation, filtres directs, erreurs, capacités, confirmation et rôles");
 }finally{await browser.close();}
}
