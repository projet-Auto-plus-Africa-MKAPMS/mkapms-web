/** Local fixture: all network intercepted; test navigation only, no mutations. */
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5287";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
const source=readFileSync(new URL("../client/src/pages/Admin.tsx",import.meta.url),"utf8");
const mapping=[...source.slice(source.indexOf("const SECTION_TABS"),source.indexOf("const RECENT_SECTION_IDS")).matchAll(/'([^']+)': '(backoffice|superadmin|direction)'/g)].map(([,id,tab])=>({id,tab}));
assert.equal(mapping.length,73);assert.equal(new Set(mapping.map(x=>x.id)).size,73);
const stats={users:999,annonces:8,garages:3,subscriptions:2,payments:777,devis:5};
const finance={caJour:1234.56,caSemaine:2000,caMois:3000,caAnnee:4000,commissionsMois:20,remboursementsMois:6,abonnementsActifs:2,nouveauxComptes:4,nouveauxParticuliers:3,nouveauxPros:1,vehiculesVendus:2,reservations:4,paiementsEnAttente:1,paiementsEchoues:0,litigesOuverts:0,kycEnAttente:1,annoncesEnAttente:1};
const kpis={vente:{vendus:2,total:8,tauxConversion:25,panierMoyen:1200},garage:{devisCrees:5,devisAcceptes:1,tauxAcceptation:20},location:{reservations:3},pieces:{commandes:0,boutiques:0,produits:0},livraison:{missions:2},afrique:{importations:0,paysActifs:[]}};
const modules=[{code:"fixture_module_long",nom:"Module de contrôle opérationnel international — nom complet",status:"maintenance",visiblePublic:true}];
const countries=[{code:"GN",name:"Guinée — nom du pays intégral",active:true,users:112,annonces:363}];
async function setup(viewport,role){
 const page=await browser.newPage({viewport,locale:"fr-FR"});
 const requests=[],mutations=[];
 await page.route("**/*",route=>new URL(route.request().url()).origin===new URL(base).origin?route.continue():route.abort());
 await page.route("**/api/**",route=>route.fulfill({status:200,contentType:"application/json",body:"{}"}));
 await page.route("**/api/trpc/**",async route=>{
  const u=new URL(route.request().url()),names=u.pathname.split("/api/trpc/")[1].split(",");
  if(route.request().method()!=="GET")mutations.push(...names);
  const responses=names.map(p=>{requests.push(p);let json=[];
   if(p==="auth.me")json={id:99,name:"Compte fixture",email:"fixture@example.invalid",role,accountType:"particulier",country:"FR"};
   else if(p==="currency.rates")json={rates:{EUR:1},live:false};
   else if(p==="resilience.acces")json={open:true};
   else if(p==="admin.stats")json=role==="employee"?{...stats,subscriptions:null,payments:null}:stats;
   else if(p==="admin.dashboard")json=finance;
   else if(p==="admin.annoncesAll")json={items:[],total:0};
   else if(p==="admin.kpis")json=kpis;
   else if(p==="admin.kpiRegister")json={total:0,rows:[]};
   else if(p==="platform.status")json={maintenance:false};
   else if(p==="platform.monitoring")json={criticalOpen:0,events:[]};
   else if(p==="investor.overview")json={annonces:8,utilisateurs:12,revenuTotal:0,valorisationIndicative:0,croissance:[]};
   else if(p==="admin.usersList")json=[{id:12,name:"Fixture compte",email:"fixture@example.invalid",role:"user"}];
   else if(p==="admin.paymentsList")json=[{id:18,type:"vehicle_purchase",amount:"1234.50",currency:"GNF",status:"pending"}];
   else if(p==="admin.reservationsList")json=[{id:23,type:"purchase_visit",status:"pending"}];
   else if(p==="admin.ticketsList")json=[{id:27,sujet:"Fixture support",contactNom:"Fixture client",contactEmail:"fixture-support@example.invalid",status:"ouvert",message:"Message fixture sans envoi"}];
   else if(p==="modules.list")json=modules;
   else if(p==="countries.stats")json=countries;
   else if(p==="countries.listAll")json=[{id:1,code:"GN",name:"Guinée",currency:"GNF",active:true}];
   return {result:{data:{json}}};
  });
  await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?responses:responses[0])});
 });
 await page.addInitScript(()=>localStorage.setItem("mkapms_token","fixture-not-a-token"));
 return {page,requests,mutations};
}
const tabNames={backoffice:"Back-office",superadmin:"Super Admin",direction:"Administrateur / Directeur"};
const aliases={"admin-devis-kpi":"admin-centre-de-performance","demandes-publicitaires":"admin-gestion-publicites"};
const trigger=(page)=>page.locator("#admin-section-menu-toggle");
const visibleSections=page=>page.locator("#admin-dashboard-content [data-admin-section]:visible");
async function overflow(page){assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false);}
async function menu(page,mobile){
 if(mobile&&!await page.locator("#admin-section-drawer").isVisible())await trigger(page).click();
 const pane=page.locator(mobile?"#admin-section-drawer":".admin-workspace-sidebar");
 await pane.waitFor();return pane;
}
async function choose(page,mobile,id){
 const pane=await menu(page,mobile);
 const btn=pane.locator('button[data-admin-section-choice="'+id+'"]');
 await btn.waitFor();await btn.click();
 if(id){
  await page.waitForURL(new RegExp("#"+id+"$"));
  await page.locator("#"+(aliases[id]??id)).waitFor();
  assert.equal(await visibleSections(page).count(),1,id);
  assert.equal(await page.locator("#"+(aliases[id]??id)).isVisible(),true,id);
 }
 if(mobile)assert.equal(await page.locator("#admin-section-drawer").isVisible(),false);
}
async function verifyMenu(page,mobile,role,tab){
 // The sidebar is mounted before useAdminSectionItems has collected the new
 // scope's sections in its effect (and a MutationObserver/animation frame
 // can update it again). Wait for the actual authorized DOM and the populated
 // sidebar, including on mobile before opening the drawer. Do not compare
 // fabricated or previous-tab entries; the strict ordered equality below
 // still catches incorrect, duplicated or unauthorized anchors.
 const expectedCount=role==="super_admin"?mapping.filter(x=>x.tab===tab).length:null;
 try{
  await page.waitForFunction(expected=>{
   const content=document.querySelector("#admin-dashboard-content"),sidebar=document.querySelector(".admin-workspace-sidebar");
   if(!content||!sidebar)return false;
   const dom=content.querySelectorAll("[data-admin-section][id],[data-admin-menu-alias][id]");
   const choices=sidebar.querySelectorAll('button[data-admin-section-choice]:not([data-admin-section-choice=""])');
   return dom.length>0&&choices.length===dom.length&&(expected===null||dom.length===expected);
  },expectedCount,{timeout:30000});
 }catch(error){
  const diagnostic=await page.evaluate(()=>({
   mounted:[...document.querySelectorAll("#admin-dashboard-content [data-admin-section][id],#admin-dashboard-content [data-admin-menu-alias][id]")].map(e=>e.id),
   menu:[...document.querySelectorAll(".admin-workspace-sidebar button[data-admin-section-choice]")].map(e=>e.dataset.adminSectionChoice).filter(Boolean)
  }));
  throw new Error(role+" "+tab+" menu did not finish collecting sections: "+JSON.stringify(diagnostic),{cause:error});
 }
 const pane=await menu(page,mobile);
 const dom=await page.locator("#admin-dashboard-content [data-admin-section][id],#admin-dashboard-content [data-admin-menu-alias][id]").evaluateAll(es=>es.map(e=>e.id));
 const entries=await pane.locator("button[data-admin-section-choice]").evaluateAll(es=>es.map(e=>e.dataset.adminSectionChoice).filter(Boolean));
 assert.deepEqual(entries,dom,role+" "+tab+" menu exactly mounted");
 if(role==="super_admin")assert.deepEqual(new Set(entries),new Set(mapping.filter(x=>x.tab===tab).map(x=>x.id)));
 if(mobile)await pane.getByRole("button",{name:"Fermer le menu"}).click();
 return entries;
}
try{
 for(const viewport of [{width:320,height:740},{width:390,height:844},{width:1440,height:900}]){
  const mobile=viewport.width<1024;
  const {page,requests,mutations}=await setup(viewport,"super_admin");
  await page.goto(base+"/admin",{waitUntil:"domcontentloaded"});
  await page.getByRole("heading",{name:"Back-office",exact:true}).waitFor({timeout:30000});
  await page.locator("#admin-comptes [data-admin-count]").getByText("1",{exact:true}).waitFor();
  assert.equal(await visibleSections(page).count(),4);
  for(const id of ["admin-comptes","admin-derniers-paiements","admin-dernieres-reservations","admin-messages-support"])assert.equal(await page.locator("#"+id+" button[data-admin-disclosure-toggle]").getAttribute("aria-expanded"),"false");
  await verifyMenu(page,mobile,"super_admin","backoffice");
  if(mobile){
   await trigger(page).click();const drawer=page.locator("#admin-section-drawer");await drawer.waitFor();
   await page.waitForFunction(()=>document.activeElement===document.querySelector("#admin-section-drawer input"));
   assert.equal(await drawer.getByLabel("Rechercher une rubrique").evaluate(e=>document.activeElement===e),true);
   await page.keyboard.press("Escape");await drawer.waitFor({state:"hidden"});assert.equal(await drawer.isVisible(),false);
   await page.waitForFunction(()=>document.activeElement===document.getElementById("admin-section-menu-toggle"));
   assert.equal(await trigger(page).evaluate(e=>document.activeElement===e),true);
   await trigger(page).click();await drawer.waitFor();await drawer.getByRole("button",{name:"Fermer le menu"}).focus();await page.keyboard.press("Shift+Tab");
   await page.waitForFunction(()=>document.querySelector("#admin-section-drawer")?.contains(document.activeElement));
   assert.equal(await drawer.evaluate(e=>e.contains(document.activeElement)),true);await page.keyboard.press("Escape");
   await drawer.waitFor({state:"hidden"});await page.waitForFunction(()=>document.activeElement===document.getElementById("admin-section-menu-toggle"));
  }
  await choose(page,mobile,"admin-dernieres-reservations");await page.locator("#admin-dernieres-reservations").getByText(/Visite d’achat/).waitFor();
  await choose(page,mobile,"admin-messages-support");await page.locator("#admin-messages-support").getByText("Fixture support",{exact:true}).waitFor();
  await choose(page,mobile,"");assert.equal(await visibleSections(page).count(),4);
  await page.getByRole("button",{name:tabNames.superadmin,exact:true}).click();
  await page.locator("#admin-centre-de-controle-des-modules").waitFor();
  const superIds=await verifyMenu(page,mobile,"super_admin","superadmin");
  const section=page.locator("#admin-centre-de-controle-des-modules");
  await section.getByText(modules[0].nom,{exact:true}).waitFor();await section.getByRole("combobox",{name:/État du module/}).waitFor();await section.getByRole("button",{name:/Visibilité publique du module/}).waitFor();
  await overflow(page);
  await choose(page,mobile,"admin-stats-par-pays");await page.locator("#admin-stats-par-pays").getByText("112",{exact:true}).waitFor();await page.locator("#admin-stats-par-pays").getByText("363",{exact:true}).waitFor();await overflow(page);
  await choose(page,mobile,"admin-partenaires");const partner=page.locator("#admin-partenaires").getByPlaceholder("Nom du partenaire");await partner.fill("Brouillon fixture conservé");
  await choose(page,mobile,"admin-centre-rh");await page.locator("#admin-centre-rh").getByRole("button",{name:"Enregistrer fiche"}).waitFor();await overflow(page);
  await choose(page,mobile,"admin-partenaires");assert.equal(await partner.inputValue(),"Brouillon fixture conservé");
  await choose(page,mobile,"demandes-publicitaires");await page.locator("#demandes-publicitaires").waitFor();await overflow(page);
  // Every entry is selectable on desktop; each mobile has verified exact menu coverage.
  if(!mobile)for(const id of superIds)await choose(page,mobile,id);
  await page.getByRole("button",{name:tabNames.direction,exact:true}).click();await page.locator("#admin-centre-de-commandement-pdg").waitFor();
  const directionIds=await verifyMenu(page,mobile,"super_admin","direction");
  await choose(page,mobile,"admin-devis-kpi");await page.locator("#admin-devis-kpi").getByText("5",{exact:true}).waitFor();await overflow(page);
  if(!mobile)for(const id of directionIds)await choose(page,mobile,id);
  await page.getByRole("button",{name:tabNames.backoffice,exact:true}).click();await page.locator("#admin-comptes").waitFor();
  const backIds=await verifyMenu(page,mobile,"super_admin","backoffice");
  if(!mobile)for(const id of backIds)await choose(page,mobile,id);
  await page.getByLabel("Accès direct à une rubrique").selectOption("admin-comptes");await page.waitForURL(/#admin-comptes$/);assert.equal(await visibleSections(page).count(),1);await page.locator("#admin-comptes").getByText("Fixture compte",{exact:true}).waitFor();
  await page.goto(base+"/admin#admin-centre-rh",{waitUntil:"domcontentloaded"});await page.locator("#admin-centre-rh").waitFor();assert.equal(await visibleSections(page).count(),1);
  assert(!mutations.some(p=>/^(admin|support|modules|hr|partners|countries|rentalApplications|rentalContracts)\./.test(p)));
  await page.close();console.log("PASS full menu, anchors, preserved forms, no mutation",viewport.width,superIds.length+directionIds.length+backIds.length,"accesses");
 }
 for(const role of ["employee","admin","user"]){
  const {page,requests,mutations}=await setup({width:390,height:844},role);
  await page.goto(base+"/admin",{waitUntil:"domcontentloaded"});
  if(role==="user"){
   await page.getByText("Accès réservé au back-office.").waitFor();assert.equal(await trigger(page).count(),0);
   assert(!requests.includes("admin.paymentsList"));
  }else if(role==="employee"){
   await page.locator("#admin-comptes").waitFor();const entries=await verifyMenu(page,true,role,"backoffice");assert(!entries.includes("admin-derniers-paiements"));
   await page.goto(base+"/admin#admin-centre-rh",{waitUntil:"domcontentloaded"});await page.getByText("Cette rubrique n’est pas accessible à votre compte.",{exact:true}).waitFor();assert.equal(await page.locator("#admin-centre-rh").count(),0);
   assert(!requests.includes("admin.paymentsList"));
  }else{
   await page.locator("#admin-comptes").waitFor();await page.getByRole("button",{name:tabNames.superadmin,exact:true}).click();await page.locator("#admin-centre-de-controle-des-modules").waitFor();
   const entries=await verifyMenu(page,true,role,"superadmin");assert(!entries.includes("admin-systeme-intelligent-acces-rapide"));
   await page.getByRole("button",{name:tabNames.direction,exact:true}).click();await page.locator("#admin-centre-de-commandement-pdg").waitFor();
   const directionEntries=await verifyMenu(page,true,role,"direction");assert(!directionEntries.includes("admin-revue-google-play-compte-de-demonstration-command"));
  }
  assert(!mutations.some(p=>/^(admin|support|modules|hr|partners|countries)\./.test(p)));await page.close();console.log("PASS permissions role",role);
 }
}finally{await browser.close();}
