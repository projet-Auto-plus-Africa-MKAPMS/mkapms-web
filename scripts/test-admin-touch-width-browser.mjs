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
 const touch=viewport.width<1024; const page=await browser.newPage({viewport,locale:"fr-FR",isMobile:touch,hasTouch:touch,deviceScaleFactor:touch?2:1});
 const requests=[],mutations=[];
 await page.route("**/*",route=>new URL(route.request().url()).origin===new URL(base).origin?route.continue():route.abort());
 await page.route("**/api/**",route=>route.fulfill({status:200,contentType:"application/json",body:"{}"}));
 await page.route("**/api/trpc/**",async route=>{
  const u=new URL(route.request().url()),names=u.pathname.split("/api/trpc/")[1].split(",");
  if(route.request().method()!=="GET")mutations.push(...names);
  const responses=names.map(p=>{requests.push(p);let json=[];
   if(p==="auth.me")json=role==="guest"?null:{id:99,name:"CompteFixtureNomInternationalTresLongSansEspacePourTesterLaMiseEnPage",email:"compte.fixture.tres.long.sans.espace@example.invalid",role,accountType:"particulier",country:"FR"};
   else if(p==="pieces.catalog"||p==="garages.list")json={items:[],total:0};
   else if(p==="meta.homeStats")json={membres:1200,vehicules:143};
   else if(p==="intelligences.fonctions")json={resume:{actives:1,eteintes:2,impossibles:3}};
   else if(p==="notifications.unreadCount")json=0;
   else if(p==="reputationEngine.avisDeMesCibles")json={avis:[]};
   else if(p==="buttonEngine.resoudre")json={genre:"navigation",cible:"/",cibleCassee:false};
   else if(p==="annonces.list")json={items:[{id:999001,titre:"Véhicule fixture – Peugeot 208",marque:"Peugeot",modele:"208",categorie:"citadine",categorieAnnonce:"officielle",vendeurType:"professionnel",type:"vente",annee:2021,kilometrage:38000,carburant:"essence",prix:9500,ville:"Paris",photoPrincipale:"/categories/citadine.jpg"}],total:1};
   else if(p==="annonces.facettes")json={pays:[{valeur:"FR",n:1}],villes:[{valeur:"Paris",n:1}],couleurs:[{valeur:"Noir",n:1}]};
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
 if(role!=="guest")await page.addInitScript(()=>localStorage.setItem("mkapms_token","fixture-not-a-token"));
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
 const pane=await menu(page,mobile);
 const dom=await page.locator("#admin-dashboard-content [data-admin-section][id],#admin-dashboard-content [data-admin-menu-alias][id]").evaluateAll(es=>es.map(e=>e.id));
 const entries=await pane.locator("button[data-admin-section-choice]").evaluateAll(es=>es.map(e=>e.dataset.adminSectionChoice).filter(Boolean));
 assert.deepEqual(entries,dom,role+" "+tab+" menu exactly mounted");
 if(role==="super_admin")assert.deepEqual(new Set(entries),new Set(mapping.filter(x=>x.tab===tab).map(x=>x.id)));
 if(mobile)await pane.getByRole("button",{name:"Fermer le menu"}).click();
 return entries;
}


const roleNames=["user","pro","garage","employee","admin","super_admin"];
async function bounds(page,label,{touch=true}={}){
 const result=await page.evaluate(()=>{const w=document.documentElement.clientWidth;const inputs=[...document.querySelectorAll('input,textarea,select')].filter(e=>e.getClientRects().length&&!['checkbox','radio','range','color','file','button','submit','reset','hidden'].includes(e.type));return {w,inner:innerWidth,html:document.documentElement.scrollWidth,body:document.body.scrollWidth,scale:visualViewport?.scale,vw:visualViewport?.width,touchAction:getComputedStyle(document.body).touchAction,fonts:inputs.map(e=>({label:e.getAttribute('aria-label')||e.placeholder||e.tagName,size:parseFloat(getComputedStyle(e).fontSize)})),viewport:document.querySelector('meta[name=viewport]')?.content};});
 assert(result.html<=result.w+2&&result.body<=result.w+2,JSON.stringify({label,...result}));assert.equal(result.w,result.inner,label);assert(!/user-scalable=no|maximum-scale=1(?:[,\s]|$)/.test(result.viewport),label);assert(/pinch-zoom|manipulation|auto/.test(result.touchAction),label);
 if(touch){assert(result.fonts.every(x=>x.size>=16),JSON.stringify({label,fonts:result.fonts}));assert(Math.abs(result.scale-1)<.01&&Math.abs(result.vw-result.w)<2,JSON.stringify({label,...result}));}
}
const phase=process.env.QA_PHASE||"all";
try{if(phase==="all"||phase==="pdg")for(const width of [320,360,390,768,1440]){const touch=width<1024;const {page,requests,mutations}=await setup({width,height:844},"super_admin");
 await page.goto(base+"/admin",{waitUntil:"domcontentloaded"});await page.getByRole("heading",{name:"Back-office",exact:true}).waitFor();await bounds(page,width+" back-office",{touch});
 for(const tab of ["backoffice","superadmin","direction"]){await page.getByRole("button",{name:tabNames[tab],exact:true}).click();await page.waitForTimeout(100);await bounds(page,width+" "+tab,{touch});
  const pane=await menu(page,touch);if(touch){await pane.getByRole("button",{name:"Fermer le menu"}).waitFor();await page.waitForFunction(()=>document.activeElement?.getAttribute("aria-label")==="Fermer le menu");const box=await pane.boundingBox();assert(box.x>=0&&box.x+box.width<=width+1&&box.y>=0&&box.y+box.height<=844+1);await bounds(page,width+" drawer "+tab,{touch});
   const search=pane.getByLabel("Rechercher une rubrique");await search.focus();await bounds(page,width+" drawer search focus",{touch});await search.fill("mot sans correspondance");await pane.getByText("Aucune rubrique trouvée.").waitFor();await search.fill("");
   const last=pane.locator("button[data-admin-section-choice]").last();await last.scrollIntoViewIfNeeded();assert(await last.isVisible());const nav=pane.locator(".admin-workspace-nav");assert(await nav.evaluate(e=>e.scrollWidth<=e.clientWidth+2));await page.keyboard.press("Escape");await pane.waitFor({state:"hidden"});await page.waitForFunction(()=>document.activeElement?.id==="admin-section-menu-toggle");
  }
  if(width===320||width===390||width===1440){for(const id of await page.getByLabel("Accès direct à une rubrique").locator("option").evaluateAll(es=>es.map(e=>e.value).filter(Boolean))){await page.getByLabel("Accès direct à une rubrique").selectOption(id);await page.waitForURL(new RegExp("#"+id+"$"));await bounds(page,width+" "+id,{touch});}}
 }
 await page.goto(base+"/superadmin",{waitUntil:"domcontentloaded"});await page.getByRole("heading",{name:"Super Admin",exact:true}).waitFor();await bounds(page,width+" Super Admin",{touch});
 await page.goto(base+"/compte",{waitUntil:"domcontentloaded"});await page.getByTestId("account-hub").waitFor();await bounds(page,width+" compte PDG",{touch});
 if(touch){await page.getByRole("button",{name:"Menu",exact:true}).first().click();const menu=page.getByTestId("global-account-menu");await menu.waitFor();await bounds(page,width+" menu global",{touch});await menu.getByRole("textbox",{name:"Rechercher dans le menu"}).focus();await bounds(page,width+" menu global focus",{touch});await page.keyboard.press("Escape");await menu.waitFor({state:"detached"});}
 assert(!mutations.some(p=>/^(admin|support|modules|hr|partners|countries|rentalApplications|rentalContracts)\./.test(p)));await page.close();console.log("PASS PDG width",width,"administration, drawer, compte and zoom");}
 if(phase==="all"||phase==="roles")for(const role of roleNames){const {page,requests,mutations}=await setup({width:390,height:844},role);await page.goto(base+"/compte",{waitUntil:"domcontentloaded"});await page.getByTestId("account-hub").waitFor();await bounds(page,role+" compte");await page.getByRole("button",{name:"Menu",exact:true}).first().click();await page.getByTestId("global-account-menu").waitFor();await bounds(page,role+" menu");await page.keyboard.press("Escape");await page.getByTestId("global-account-menu").waitFor({state:"detached"});if(role==="user"){await page.goto(base+"/admin");await page.getByText("Accès réservé au back-office.").waitFor();assert(!requests.includes("admin.stats"));}assert(!mutations.some(p=>/^(admin|support|modules|hr|partners|countries)\./.test(p)));await page.close();console.log("PASS role",role);}
 if(phase==="all"||phase==="public")for(const width of [320,390]){
  const {page,requests,mutations}=await setup({width,height:844},"guest");
  const paths=["/","/acheter","/louer","/vendre","/garages","/pieces","/univers","/connexion"];
  for(const path of paths){const errors=[];const record=e=>errors.push(e.message);page.on("pageerror",record);await page.goto(base+path,{waitUntil:"domcontentloaded"});await page.locator("h1").first().waitFor();await page.waitForTimeout(500);await bounds(page,width+" public "+path);assert.equal(await page.locator(".admin-workspace-menu-toggle").count(),0);page.off("pageerror",record);assert.deepEqual(errors,[],path);console.log("PASS public width",width,path);}
  await page.goto(base+"/compte",{waitUntil:"domcontentloaded"});await page.getByText("Connectez-vous pour accéder à votre compte.").waitFor();await bounds(page,width+" guest compte");await page.goto(base+"/admin",{waitUntil:"domcontentloaded"});await page.getByText("Accès réservé au back-office.").waitFor();assert(!requests.includes("admin.stats"));assert(!mutations.some(p=>/^(admin|support|modules|hr|partners|countries)\./.test(p)));await page.close();console.log("PASS guest no admin",width);
 }
}finally{await browser.close();}
