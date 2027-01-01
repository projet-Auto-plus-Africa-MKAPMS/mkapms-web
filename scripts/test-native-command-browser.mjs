/** Actual compiled COMMAND shell; all credentials and tRPC responses are
 * synthetic and local only. Never navigate to production or call providers. */
import assert from "node:assert/strict";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186",origin=new URL(base).origin;
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
const ua="Mozilla/5.0 (Linux; Android 15; wv) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36";
async function fixture({role,variant="command",width=390,height=844,demo=false}){
  const context=await browser.newContext({viewport:{width,height},userAgent:ua+(variant?" MKAPMSApp/1.7.15 ("+variant+")":""),locale:"fr-FR",reducedMotion:"reduce"});
  const page=await context.newPage();page.setDefaultTimeout(30000);
  const calls=[],writes=[];
  await context.addCookies(["mkapms_audience_v1","mkapms_search_metrics_v2"].map(name=>({name,value:"no",url:origin})));
  await page.addInitScript(signed=>{sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1");localStorage.setItem("mkapms_install_dismissed",String(Date.now()));if(signed)localStorage.setItem("mkapms_token","command-test-local-token");},!!role);
  await page.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await page.route("**/api/**",r=>r.fulfill({contentType:"application/json",body:"{}"}));
  await page.route("**/api/trpc/**",r=>{
    const url=new URL(r.request().url()),ns=url.pathname.split("/api/trpc/")[1].split(",");
    if(r.request().method()!=="GET")writes.push(...ns);
    const rs=ns.map(proc=>{calls.push(proc);let json=[];
      if(proc==="auth.me")json=role?{id:42,uid:42,name:"Compte fixture COMMAND",email:"fixture@example.invalid",role,accountType:"particulier",country:"FR",isReviewDemoAccount:demo}:null;
      else if(proc==="auth.googleConfig")json={clientId:null};
      else if(proc==="currency.rates")json={rates:{EUR:1},live:false};
      else if(proc==="resilience.acces")json={open:true};
      else if(proc==="platform.status")json={maintenance:false};
      else if(proc==="meta.legal")json=null;
      else if(proc==="notifications.unreadCount")json=0;
      else if(proc==="admin.stats")json={users:12,annonces:8,garages:3,subscriptions:2,payments:7,devis:5};
      else if(proc==="admin.dashboard")json={caJour:1234,caSemaine:2000,caMois:3000,caAnnee:4000,commissionsMois:20,remboursementsMois:6,abonnementsActifs:2,nouveauxComptes:4,nouveauxParticuliers:3,nouveauxPros:1,vehiculesVendus:2,reservations:4,paiementsEnAttente:1,paiementsEchoues:0,litigesOuverts:0,kycEnAttente:1,annoncesEnAttente:1};
      else if(proc==="admin.kpis")json={vente:{vendus:2,total:8,tauxConversion:25,panierMoyen:1200},garage:{devisCrees:5,devisAcceptes:1,tauxAcceptation:20},location:{reservations:3},pieces:{commandes:0,boutiques:0,produits:0},livraison:{missions:2},afrique:{importations:0,paysActifs:[]}};
      else if(proc==="admin.annoncesAll"||proc==="admin.kpiRegister")json={items:[],total:0,rows:[]};
      else if(proc==="annonces.list")json={items:[],total:0};
      return {result:{data:{json}}};
    });
    return r.fulfill({contentType:"application/json",body:JSON.stringify(url.searchParams.get("batch")==="1"?rs:rs[0])});
  });
  return {context,page,calls,writes};
}
async function dockBounds(page,nav){
  const dimensions=await page.evaluate(()=>({w:innerWidth,h:innerHeight,totalW:document.documentElement.scrollWidth}));
  const box=await nav.boundingBox();assert(box&&box.x>=-1&&box.width<=dimensions.w+2&&Math.abs(box.y+box.height-dimensions.h)<=2);
  assert(dimensions.totalW<=dimensions.w+2,"Overflow horizontal");
  return box;
}
try{
  for(const [role,width,height,labels] of [
    ["employee",390,844,["Accueil COMMAND","Rubriques","Dossiers","Réglages"]],
    ["admin",390,844,["Accueil COMMAND","Rubriques","Dossiers","Pilotage","Réglages"]],
    ["super_admin",320,740,["Accueil COMMAND","Rubriques","Dossiers","Pilotage","Système","Réglages"]],
    ["super_admin",768,1024,["Accueil COMMAND","Rubriques","Dossiers","Pilotage","Système","Réglages"]],
    ["super_admin",1024,768,["Accueil COMMAND","Rubriques","Dossiers","Pilotage","Système","Réglages"]],
  ]){
    const {context,page,calls,writes}=await fixture({role,width,height});
    try{
      await page.goto(base+"/admin",{waitUntil:"domcontentloaded"});
      await page.getByRole("heading",{name:"Back-office",exact:true}).waitFor();
      const nav=page.getByTestId("command-navigation");await nav.waitFor();
      assert.equal(await nav.getByRole("link").count(),labels.length);
      for(const label of labels)await nav.getByRole("link",{name:label,exact:true}).waitFor();
      assert.equal(await page.locator(".mka-shared-layout").count(),0);
      assert.equal(await nav.getByRole("link",{name:"Accueil COMMAND",exact:true}).getAttribute("aria-current"),"page");
      const first=await dockBounds(page,nav);
      await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));await page.waitForTimeout(100);
      const last=await dockBounds(page,nav);assert(Math.abs(first.y-last.y)<=2,"Dock moved with content");
      await nav.getByRole("link",{name:"Dossiers",exact:true}).click();
      await page.waitForURL(/#admin-documents-a-verifier-siret-kbis-rib-identite$/);
      await page.locator("#admin-documents-a-verifier-siret-kbis-rib-identite").waitFor();
      assert.equal(await nav.getByRole("link",{name:"Dossiers",exact:true}).getAttribute("aria-current"),"page");
      await nav.getByRole("link",{name:"Rubriques",exact:true}).click();
      await page.waitForURL(base+"/superadmin");await page.getByRole("heading",{name:"Super Admin",exact:true}).waitFor();
      assert.equal(await nav.getByRole("link",{name:"Rubriques",exact:true}).getAttribute("aria-current"),"page");
      await nav.getByRole("link",{name:"Accueil COMMAND",exact:true}).click();await page.waitForURL(base+"/admin");
      if(role==="employee")assert(!calls.includes("admin.dashboard")&&!calls.some(p=>p.startsWith("intelligences.")));
      assert(!writes.some(p=>/^(admin|intelligences|investment|payment|modules)\./.test(p)));
      console.log("PASS COMMAND native",role,width,height);
    }finally{await context.close();}
  }
  for(const role of [null,"user"]){
    const {context,page,calls}=await fixture({role});
    try{await page.goto(base+"/admin");await page.getByRole("heading",{name:"MKA.P-MS COMMAND",exact:true}).waitFor();assert.equal(await page.getByTestId("command-navigation").count(),0);assert(!calls.some(p=>p.startsWith("admin.")||p.startsWith("intelligences.")));}finally{await context.close();}
  }
  const ordinary=await fixture({role:"admin",variant:""});
  try{await ordinary.page.goto(base+"/admin");await ordinary.page.getByRole("heading",{name:"Back-office",exact:true}).waitFor();assert.equal(await ordinary.page.getByTestId("command-navigation").count(),0);}finally{await ordinary.context.close();}
}finally{await browser.close();}
