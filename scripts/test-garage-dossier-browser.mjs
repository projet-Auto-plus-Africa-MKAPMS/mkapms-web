/** Real compiled routes with entirely synthetic API fixtures; no real messages. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186",origin=new URL(base).origin;
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const date="2026-12-27T09:00:00Z";
const fixture={garage:{id:19,name:"Atelier fixture",slug:"atelier-fixture",country:"FR",city:"Fixture",status:"valide",ownerId:41,description:"Description fixture",email:"garage@example.invalid",createdAt:date,updatedAt:date},owner:{id:41,name:"Propriétaire fixture",email:"owner@example.invalid",status:"active"},kyc:[{id:7,status:"valide",validatedAt:date}],applications:[{id:8,reference:"FIX-001",profession:"garage",companyName:"Fixture",countryCode:"FR",status:"acceptee"}],tariffs:[{id:9,serviceKey:"fixture",mode:"horaire",amountHt:"40.00",currency:"EUR",active:true,scopeNote:"Périmètre",sourceNote:"Source réelle fixture",updatedAt:date}],quotes:[{id:10,type:"Réparation",status:"nouveau",createdAt:date,amount:null,currency:null}],appointments:[{id:11,type:"intervention",status:"planifiee",dateHeure:date}],audit:[],more:{tariffs:false,quotes:false,appointments:false,audit:false},threadId:null};
const modes=process.env.QA_WEBKIT==="1"?[["webkit",webkit,390]]:[["chromium",chromium,320],["chromium",chromium,390],["chromium",chromium,1440]];
for(const [name,engine,width] of modes){
 const browser=await engine.launch({headless:true,...engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{}});
 async function setup(role){
  const page=await browser.newPage({viewport:{width,height:844},locale:"fr-FR",reducedMotion:"reduce"}),calls=[],state=structuredClone(fixture);
  await page.addInitScript(()=>{if(!sessionStorage.getItem("garage-fixture-seeded")){localStorage.setItem("mkapms_token","garage-fixture-token");sessionStorage.setItem("garage-fixture-seeded","yes");}localStorage.setItem("mkapms_install_dismissed",String(Date.now()));});
  await page.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await page.route("**/api/**",r=>r.fulfill({contentType:"application/json",body:"{}"}));
  await page.route("**/api/trpc/**",async r=>{
   const u=new URL(r.request().url()),ns=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||r.request().postData()||"{}");
   const result=ns.map((n,i)=>{const input=inputs[i]?.json??inputs.json??inputs[i]??inputs;calls.push({n,input});let json=[];
    if(n==="auth.me")json={id:99,uid:99,name:"Fixture",email:"fixture@example.invalid",role,accountType:"professionnel",country:"FR"};
    else if(n==="resilience.acces")json={open:true};
    else if(n==="currency.rates")json={rates:{EUR:1},live:false};
    else if(n==="admin.stats")json={users:1,annonces:0,garages:1,subscriptions:0,payments:0,devis:0};
    else if(n==="admin.dashboard")json={caJour:0,caSemaine:0,caMois:0,caAnnee:0,commissionsMois:0,remboursementsMois:0,abonnementsActifs:0,nouveauxComptes:0,nouveauxParticuliers:0,nouveauxPros:0,vehiculesVendus:0,reservations:0,paiementsEnAttente:0,paiementsEchoues:0,litigesOuverts:0,kycEnAttente:0,annoncesEnAttente:0};
    else if(n==="admin.kpis")json={vente:{vendus:0,total:0,tauxConversion:0,panierMoyen:0},garage:{devisCrees:0,devisAcceptes:0,tauxAcceptation:0},location:{reservations:0},pieces:{commandes:0,boutiques:0,produits:0},livraison:{missions:0},afrique:{importations:0,paysActifs:[]}};
    else if(n==="admin.annoncesAll")json={total:0,items:[]};
    else if(n==="platform.status")json={maintenance:false};
    else if(n==="platform.monitoring")json={criticalOpen:0,events:[]};
    else if(n==="admin.kpiRegister")json={total:1,rows:[{id:19,label:"Atelier fixture",status:"valide",country:"FR",date}]};
    else if(n==="garages.adminDossier")json=state;
    else if(n==="garages.adminCorrectDossier"){state.garage.name=input.name;state.garage.updatedAt="2026-12-28T09:00:00Z";state.audit.push({id:1,actorId:99,action:"garage.dossier.correct",metadata:{reason:input.reason,fields:["name"]},createdAt:date});json={changed:true,updatedAt:state.garage.updatedAt};}
    else if(n==="garages.adminMessageOwner"){state.threadId=77;json={threadId:77,notificationSent:true};}
    return {result:{data:{json}}};
   });await r.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?result:result[0])});
  });
  return {page,calls};
 }
 try {
  const {page,calls}=await setup("super_admin");
  await page.goto(base+"/admin#admin-registre-garages");
  const link=page.getByRole("link",{name:"Ouvrir le dossier du garage #19"});await link.waitFor({timeout:30000}).catch(async e=>{console.error("fixture",await page.locator("body").innerText(),calls.map(c=>c.n));throw e;});await link.click();
  await page.waitForURL("**/superadmin/garages/19");await page.getByRole("heading",{name:"Atelier fixture",exact:true}).waitFor();await page.getByText("40.00 EUR HT",{exact:false}).waitFor();
  assert(calls.some(c=>c.n==="garages.adminDossier"&&c.input.id===19));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.getByRole("button",{name:"Corriger la fiche"}).click();await page.getByLabel("Nom",{exact:true}).fill("Atelier fixture corrigé");
  await page.getByLabel("Motif de correction").fill("Correction de test");await page.getByRole("button",{name:"Enregistrer la correction"}).click();await page.getByRole("heading",{name:"Atelier fixture corrigé",exact:true}).waitFor();
  assert(calls.some(c=>c.n==="garages.adminCorrectDossier"&&c.input.id===19&&c.input.expectedUpdatedAt===new Date(date).toISOString()));
  await page.getByLabel("Écrire au propriétaire").fill("Message fixture");await page.getByRole("button",{name:"Envoyer au propriétaire"}).click();await page.getByRole("link",{name:"Ouvrir la conversation avec ce compte"}).waitFor();
  assert(calls.some(c=>c.n==="garages.adminMessageOwner"&&c.input.expectedOwnerId===41));
  assert.equal(await page.getByRole("link",{name:"Ouvrir la conversation avec ce compte"}).getAttribute("href"),"/messagerie?thread=77");
  await page.close();
  const staff=await setup("employee");await staff.page.goto(base+"/admin#admin-registre-garages");await staff.page.getByText("Atelier fixture · #19").waitFor();assert.equal(await staff.page.getByRole("link",{name:"Ouvrir le dossier du garage #19"}).count(),0);
  await staff.page.goto(base+"/superadmin/garages/19");await staff.page.getByText("Accès Direction requis.",{exact:true}).waitFor();assert(!staff.calls.some(c=>c.n==="garages.adminDossier"));await staff.page.close();
  console.log("PASS garage dossier",name,width,"register→detail, data, CAS correction, owner message, employee denial");
 }finally{await browser.close();}
}
