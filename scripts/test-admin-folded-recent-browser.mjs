/** Local synthetic QA: no production connections, no actual user/support/payment modification. */
import assert from "node:assert/strict";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5284";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
const ids=["admin-comptes","admin-derniers-paiements","admin-dernieres-reservations","admin-messages-support"];
const fixtureUsers=[{id:1,name:"Fixture compte",email:"long-adresse-fixture-compte@example.invalid",role:"user"},{id:2,name:"Fixture PDG",email:"fixture-pdg@example.invalid",role:"super_admin"}];
const fixturePayments=[{id:18,type:"vehicle_purchase",amount:"1234.50",currency:"GNF",status:"pending"},{id:19,type:"pro_subscription",amount:"39.00",currency:"EUR",status:"failed"}];
const fixtureReservations=[{id:23,type:"purchase_visit",status:"pending"}];
const fixtureTickets=[{id:27,sujet:"Fixture support ouvert",contactNom:"Fixture client",contactEmail:"fixture-support@example.invalid",status:"ouvert",message:"Message fixture sans envoi"},{id:28,sujet:"Fixture support résolu",contactNom:"Fixture client",contactEmail:"fixture-other@example.invalid",status:"resolu",message:"Message ancien",response:"Réponse existante fixture"}];
const stats={users:999,annonces:8,garages:3,subscriptions:2,payments:777,devis:5};
const finance={caJour:1234.56,caSemaine:2000,caMois:3000,caAnnee:4000,commissionsMois:20,remboursementsMois:6,abonnementsActifs:2,nouveauxComptes:4,nouveauxParticuliers:3,nouveauxPros:1,vehiculesVendus:2,reservations:4,paiementsEnAttente:1,paiementsEchoues:0,litigesOuverts:0,kycEnAttente:1,annoncesEnAttente:1};
const kpis={vente:{vendus:2,total:8,tauxConversion:25,panierMoyen:1200},garage:{devisCrees:5,devisAcceptes:1,tauxAcceptation:20},location:{reservations:3},pieces:{commandes:0,boutiques:0,produits:0},livraison:{missions:2},afrique:{importations:0,paysActifs:[]}};
async function setup(viewport,role,{reservationError=false,slow=false}={}){
 const page=await browser.newPage({viewport,locale:"fr-FR"});
 const requests=[],mutations=[];let failReservation=reservationError;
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
   else if(p==="platform.status")json={maintenance:false};
   else if(p==="platform.monitoring")json={criticalOpen:0,events:[]};
   else if(p==="investor.overview")json={annonces:8,utilisateurs:12,revenuTotal:0,valorisationIndicative:0,croissance:[]};
   else if(p==="admin.usersList")json=fixtureUsers;
   else if(p==="admin.paymentsList")json=fixturePayments;
   else if(p==="admin.reservationsList"){
     if(failReservation){return {error:{json:{message:"Fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:p}}}};}
     json=reservationError?[]:fixtureReservations;
   }
   else if(p==="admin.ticketsList")json=fixtureTickets;
   return {result:{data:{json}}};
  });
  if(slow&&names.includes("admin.reservationsList"))await new Promise(r=>setTimeout(r,1500));
  await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?responses:responses[0])});
 });
 await page.addInitScript(()=>localStorage.setItem("mkapms_token","fixture-not-a-token"));
 return {page,requests,mutations,clearReservationError:()=>{failReservation=false;}};
}
const trigger=(page,id)=>page.locator("#"+id+" button[data-admin-disclosure-toggle]");
const badge=(page,id)=>page.locator("#"+id+" [data-admin-count]");
const panel=(page,id)=>page.locator("#"+id+"-liste");
async function overflow(page){assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false);}
async function folded(page,id){assert.equal(await trigger(page,id).getAttribute("aria-expanded"),"false");assert.equal(await panel(page,id).isVisible(),false);assert.equal(await panel(page,id).locator("*").count(),0);}
async function opened(page,id){assert.equal(await trigger(page,id).getAttribute("aria-expanded"),"true");assert.equal(await panel(page,id).isVisible(),true);}
try{
 for(const viewport of [{width:320,height:740},{width:390,height:844},{width:1440,height:900}]){
  const {page,requests,mutations}=await setup(viewport,"super_admin");
  await page.goto(base+"/admin",{waitUntil:"domcontentloaded"});
  await page.getByRole("heading",{name:"Back-office",exact:true}).waitFor({timeout:30000});
  for(const [id,n] of ids.map((id,i)=>[id,["2","2","1","1"][i]])){
   await badge(page,id).getByText(n,{exact:true}).waitFor();
   await folded(page,id);
  }
  await trigger(page,ids[0]).focus();await page.keyboard.press("Space");await opened(page,ids[0]);
  await page.getByText("Fixture compte",{exact:true}).waitFor();
  assert.equal(await panel(page,ids[0]).getByRole("button",{name:"Supprimer",exact:true}).count(),1);
  page.once("dialog",d=>d.dismiss());await panel(page,ids[0]).getByRole("button",{name:"Supprimer",exact:true}).click();
  await trigger(page,ids[0]).click();await folded(page,ids[0]);
  await trigger(page,ids[1]).click();await opened(page,ids[1]);await panel(page,ids[1]).getByText("1234.50 GNF",{exact:true}).waitFor();await panel(page,ids[1]).getByText("En attente",{exact:true}).waitFor();
  await trigger(page,ids[1]).click();await folded(page,ids[1]);
  await trigger(page,ids[2]).click();await panel(page,ids[2]).getByText(/Visite d’achat/).waitFor();await panel(page,ids[2]).getByText("En attente",{exact:true}).waitFor();await trigger(page,ids[2]).click();
  await trigger(page,ids[3]).click();await panel(page,ids[3]).getByText("Fixture support résolu",{exact:true}).waitFor();await panel(page,ids[3]).getByText("Réponse existante fixture",{exact:true}).waitFor();
  assert.equal(await panel(page,ids[3]).getByRole("button",{name:"Répondre",exact:true}).count(),2);
  assert.equal(await panel(page,ids[3]).getByRole("button",{name:"Clôturer",exact:true}).count(),2);await overflow(page);
  await trigger(page,ids[3]).click();await folded(page,ids[3]);await overflow(page);
  // Existing selector shortcut must open, not only scroll.
  await page.getByLabel("Accès direct à une rubrique").selectOption(ids[0]);await opened(page,ids[0]);await trigger(page,ids[0]).click();
  await page.goto(base+"/admin#"+ids[2],{waitUntil:"domcontentloaded"});await page.locator("#"+ids[2]).waitFor();
  await page.waitForFunction(id=>document.querySelector("#"+id+" button[data-admin-disclosure-toggle]")?.getAttribute("aria-expanded")==="true",ids[2]);
  await opened(page,ids[2]);await folded(page,ids[0]);await trigger(page,ids[2]).click();await folded(page,ids[2]);
  assert(requests.includes("admin.paymentsList"));assert(!mutations.some(p=>/^(admin|support)\./.test(p)));
  await page.close();console.log("PASS folded four rubrics, real capped count labels, keyboard, hash/select, no writes",viewport.width);
 }
 for(const role of ["employee","admin","user"]){
  const {page,requests,mutations}=await setup({width:390,height:844},role);
  await page.goto(base+"/admin",{waitUntil:"domcontentloaded"});
  if(role==="user"){
   await page.getByText("Accès réservé au back-office.").waitFor();
   assert(!requests.some(p=>["admin.usersList","admin.paymentsList","admin.reservationsList","admin.ticketsList"].includes(p)));
  }else{
   await badge(page,ids[0]).getByText("2",{exact:true}).waitFor();await trigger(page,ids[0]).click();
   if(role==="employee"){
    assert.equal(await trigger(page,ids[1]).count(),0);assert(!requests.includes("admin.paymentsList"));
    assert.equal(await panel(page,ids[0]).getByRole("button",{name:"Demander suppression",exact:true}).count(),1);
    assert.equal(await panel(page,ids[0]).getByRole("button",{name:"Supprimer",exact:true}).count(),0);
   }else assert.equal(await panel(page,ids[0]).getByRole("button",{name:"Supprimer",exact:true}).count(),1);
  }
  assert(!mutations.some(p=>/^(admin|support)\./.test(p)));await page.close();console.log("PASS role",role);
 }
 const {page,mutations,clearReservationError}=await setup({width:320,height:740},"super_admin",{reservationError:true,slow:true});
 await page.goto(base+"/admin",{waitUntil:"domcontentloaded"});await trigger(page,ids[2]).waitFor();
 await trigger(page,ids[2]).click();
 await panel(page,ids[2]).getByRole("alert").waitFor();assert.equal(await badge(page,ids[2]).innerText(),"!");
 clearReservationError();await panel(page,ids[2]).getByRole("button",{name:"Réessayer"}).click();
 await panel(page,ids[2]).getByText("Chargement…",{exact:true}).waitFor();assert.equal(await badge(page,ids[2]).innerText(),"…");
 await panel(page,ids[2]).getByText("Aucune réservation.",{exact:true}).waitFor();assert.equal(await badge(page,ids[2]).innerText(),"0");
 assert(!mutations.some(p=>/^(admin|support)\./.test(p)));console.log("PASS error -> retry -> loading -> true empty");await page.close();
}finally{await browser.close();}
