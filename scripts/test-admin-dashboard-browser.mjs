/** Synthetic local-only administration dashboard QA: never queries production or mutates a record. */
import assert from "node:assert/strict";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
const stats={users:12,annonces:8,garages:3,subscriptions:2,payments:7,devis:5};
const finance={caJour:1234.56,caSemaine:2000,caMois:3000,caAnnee:4000,commissionsMois:20,remboursementsMois:6,abonnementsActifs:2,nouveauxComptes:4,nouveauxParticuliers:3,nouveauxPros:1,vehiculesVendus:2,reservations:4,paiementsEnAttente:1,paiementsEchoues:0,litigesOuverts:0,kycEnAttente:1,annoncesEnAttente:1};
const kpis={vente:{vendus:2,total:8,tauxConversion:25,panierMoyen:1200},garage:{devisCrees:5,devisAcceptes:1,tauxAcceptation:20},location:{reservations:3},pieces:{commandes:0,boutiques:0,produits:0},livraison:{missions:2},afrique:{importations:0,paysActifs:[]}};
async function setup(viewport,role,investorShape="current"){
 const page=await browser.newPage({viewport,locale:"fr-FR"});
 const requests=[],mutations=[]; const account={id:99,name:"Compte fixture",email:"fixture@example.invalid",role,accountType:"particulier",country:"FR"};
 await page.route("**/*",route=>new URL(route.request().url()).origin===new URL(base).origin?route.continue():route.abort());
 await page.route("**/api/**",route=>route.fulfill({status:200,contentType:"application/json",body:"{}"}));
 await page.route("**/api/trpc/**",async route=>{
  const u=new URL(route.request().url()),names=u.pathname.split("/api/trpc/")[1].split(",");
  if(route.request().method()!=="GET")mutations.push(...names);
  const responses=names.map(p=>{requests.push(p);let json=[];
   if(p==="auth.me")json=account;
   else if(p==="currency.rates")json={rates:{EUR:1},live:false};
   else if(p==="resilience.acces")json={open:true};
   else if(p==="admin.stats")json=role==="employee"?{...stats,subscriptions:null,payments:null}:stats;
   else if(p==="admin.dashboard")json=finance;
   else if(p==="admin.kpiRegister")json={total:1,rows:[{id:19,label:"Dossier fixture",status:"ouvert",country:"FR",date:"2026-12-27T09:00:00Z"}]};
   else if(p==="admin.annoncesAll")json={items:[],total:0};
   else if(p==="admin.kpis")json=kpis;
   else if(p==="platform.status")json={maintenance:false};
   else if(p==="platform.monitoring")json={criticalOpen:0,events:[]};
   else if(p==="investor.overview"){
     if(investorShape==="legacy")json={annonces:8,utilisateurs:12,revenuTotal:999,valorisationIndicative:12345,croissance:[]};
     else if(investorShape==="malformed-month")json={annonces:8,utilisateurs:12,paiementsParDevise:[{currency:"EUR",amount:"12.34",count:2}],croissance:[{mois:"2026-12",nouveauxComptes:4,paiementsParDevise:null}]};
     else if(investorShape==="malformed-rows")json={annonces:8,utilisateurs:12,paiementsParDevise:[null],croissance:[]};
     else json={annonces:8,utilisateurs:12,paiementsParDevise:[{currency:"EUR",amount:"12.34",count:2},{currency:"GNF",amount:"9000.00",count:1}],croissance:[{mois:"2026-12",paiementsParDevise:[{currency:"EUR",amount:"12.34",count:2},{currency:"GNF",amount:"9000.00",count:1}],nouveauxComptes:4}]};
   }
   return {result:{data:{json}}};
  });
  await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?responses:responses[0])});
 });
 await page.addInitScript(()=>localStorage.setItem("mkapms_token","fixture-not-a-token"));
 return {page,requests,mutations};
}
async function overflow(page){assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false);}
try{
 for(const viewport of [{width:320,height:740},{width:390,height:844},{width:1440,height:900}]){
  const {page,requests,mutations}=await setup(viewport,"super_admin");
  await page.goto(base+"/admin",{waitUntil:"domcontentloaded"});
  await page.getByRole("heading",{name:"Back-office",exact:true}).waitFor({timeout:30000});
  await page.locator(".admin-metric").first().getByText("12",{exact:true}).waitFor();
  assert.equal(await page.locator(".admin-metric-grid").first().locator(".admin-metric").count(),6);
  assert.equal(await page.locator(".admin-metric").filter({hasText:"Annonces"}).first().getAttribute("href"),"/admin?annonces=toutes#gestion-annonces");
  await page.locator(".admin-metric").filter({hasText:"Annonces"}).first().click();await page.waitForURL(/#gestion-annonces/);
  await page.locator("#gestion-annonces").waitFor();await overflow(page);
  await page.getByRole("button",{name:"Super Admin",exact:true}).click();
  await page.getByRole("heading",{name:/Centre de contrôle des modules/}).waitFor();await overflow(page);
  const jump=page.getByLabel("Accès direct à une rubrique");await jump.locator('option[value="admin-gestion-publicites"]').waitFor({state:"attached"});
  await jump.selectOption("admin-gestion-publicites");await page.waitForTimeout(200);
  assert(await page.locator("#admin-gestion-publicites").evaluate(e=>e.getBoundingClientRect().top<innerHeight));
  // The actual investor overview contract is now grouped by recorded currency.
  // Never sum, convert or label these local recorded payments as a valuation.
  await jump.locator('option[value="admin-mode-investisseurs"]').waitFor({state:"attached"});
  await jump.selectOption("admin-mode-investisseurs");
  const investor=page.locator("#admin-mode-investisseurs");
  await investor.getByText("Paiements enregistrés comme payés, par devise",{exact:true}).waitFor();
  await investor.getByText("12.34 EUR · 2 paiement(s)",{exact:false}).waitFor();
  await investor.getByText("9000.00 GNF · 1 paiement(s)",{exact:false}).waitFor();
  const monthly=investor.getByRole("row").filter({hasText:"2026-12"});
  await monthly.getByText("12.34 EUR",{exact:true}).waitFor();
  await monthly.getByText("9000.00 GNF",{exact:true}).waitFor();
  assert.equal(await investor.getByText("Valorisation indicative",{exact:true}).count(),0);
  assert.equal(await investor.getByText("Revenu total",{exact:true}).count(),0);
  await overflow(page);

  await page.getByRole("button",{name:"Administrateur / Directeur",exact:true}).click();
  await page.getByRole("heading",{name:"Centre de commandement",exact:true}).waitFor();
  assert.equal(await page.locator(".admin-metric-grid-finance .admin-metric").count(),16);
  await page.locator(".admin-metric-grid-finance .admin-metric").filter({hasText:"Paiements EUR du jour"}).getByText(/1\s?234,56/).waitFor();
  await overflow(page);
  await page.locator(".admin-metric").filter({hasText:"Demandes de devis"}).first().click();
  await page.waitForURL(/#admin-registre-devis/);await page.locator("#admin-registre-devis").getByText("Dossier fixture · #19").waitFor();
  await page.goto(base+"/admin#admin-devis-kpi");await page.locator("#admin-devis-kpi").waitFor();
  await page.goto(base+"/superadmin",{waitUntil:"domcontentloaded"});
  await page.getByRole("heading",{name:"Super Admin",exact:true}).waitFor();
  assert.equal(await page.locator(".admin-metric-grid .admin-metric").count(),6);
  const search=page.getByLabel("Rechercher un accès");await search.fill("Google Business");
  await page.getByRole("link",{name:/Connecteur Google Business/}).waitFor();
  assert.equal(await page.locator(".admin-link-tile").count(),1);
  assert.equal(await page.locator(".admin-link-tile").first().getAttribute("href"),"/superadmin/admin-google-business");
  await search.fill("");await page.getByRole("heading",{name:"Gestion",exact:true}).waitFor();
  await overflow(page);
  assert(requests.includes("admin.stats")&&requests.includes("admin.dashboard"));
  assert(!mutations.some(p=>/^(admin|rentalApplications|rentalContracts|modules|disputes|partners)\./.test(p)));
  console.log("PASS PDG dashboard",viewport.width);await page.close();
 }
 for(const investorShape of ["legacy","malformed-month","malformed-rows"]){
  const {page,requests,mutations}=await setup({width:390,height:844},"super_admin",investorShape);
  await page.goto(base+"/admin",{waitUntil:"domcontentloaded"});
  await page.getByRole("heading",{name:"Back-office",exact:true}).waitFor({timeout:30000});
  await page.getByRole("button",{name:"Super Admin",exact:true}).click();
  await page.getByRole("heading",{name:/Centre de contrôle des modules/}).waitFor();
  const jump=page.getByLabel("Accès direct à une rubrique");
  await jump.locator('option[value="admin-mode-investisseurs"]').waitFor({state:"attached"});
  await jump.selectOption("admin-mode-investisseurs");
  const investor=page.locator("#admin-mode-investisseurs");
  await investor.getByText("Projection financière indisponible : les données du registre ne sont pas confirmées. Aucun montant ni total ne peut être affiché.",{exact:true}).waitFor();
  assert.equal(await investor.getByText("Aucun paiement enregistré comme payé.",{exact:true}).count(),0);
  assert.equal(await investor.getByText("Valorisation indicative",{exact:true}).count(),0);
  assert.equal(await investor.getByText("Revenu total",{exact:true}).count(),0);
  assert.equal(await investor.getByText(/999|12345|12\.34 EUR/).count(),0);
  assert(requests.includes("investor.overview"));assert(!mutations.some(p=>/^(admin|investor)\./.test(p)));
  await overflow(page);console.log("PASS investor unavailable",investorShape);await page.close();
 }
 for(const role of ["employee","admin","user"]){
  const {page,requests}=await setup({width:390,height:844},role);
  await page.goto(base+"/admin",{waitUntil:"domcontentloaded"});
  if(role==="user"){
   await page.getByText("Accès réservé au back-office.").waitFor();
   assert(!requests.includes("admin.stats")&&!requests.includes("admin.dashboard"));
   await page.goto(base+"/superadmin",{waitUntil:"domcontentloaded"});await page.getByRole("heading",{name:"Espace professionnel"}).waitFor();
  }else{
   await page.getByRole("heading",{name:"Back-office",exact:true}).waitFor();
   if(role==="employee"){
    assert.equal(await page.getByRole("button",{name:"Super Admin",exact:true}).count(),0);
    assert.equal(await page.locator(".admin-metric").filter({hasText:"Paiements"}).count(),0);
    assert(!requests.includes("admin.dashboard"));
   }else await page.getByRole("button",{name:"Administrateur / Directeur",exact:true}).waitFor();
   await page.goto(base+"/superadmin",{waitUntil:"domcontentloaded"});
   await page.getByRole("heading",{name:"Super Admin",exact:true}).waitFor();
   assert.equal(await page.locator('a[href="/superadmin/moteur-boutons"]').count(),0);
   if(role==="employee"){
    assert.equal(await page.locator('a[href="/superadmin/admin-garage"]').count(),0);
    assert.equal(await page.locator('a[href="/superadmin/admin-paiements"]').count(),0);
    assert.equal(await page.locator('a[href="/superadmin/admin-utilisateurs"]').count()>=1,true);
   }
  }
  console.log("PASS role",role);await page.close();
 }
}finally{await browser.close();}
