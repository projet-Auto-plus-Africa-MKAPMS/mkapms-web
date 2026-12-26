import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {chromium} from "playwright";
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5198";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
const calls=[];
try {
 async function fixture(role){
  const page=await browser.newPage({viewport:{width:320,height:820},isMobile:true,hasTouch:true,acceptDownloads:true});
  await page.addInitScript(role=>localStorage.setItem("mkapms_token","fixture-"+role),role);
  await page.route("**/api/trpc/**",async route=>{
   const u=new URL(route.request().url()),names=u.pathname.split("/api/trpc/")[1].split(",");
   const rs=names.map(n=>{
    calls.push({role,n});let json;
    if(n==="auth.me")json={id:1,name:"Fixture",role,accountType:"professionnel",email:"fixture@example.invalid"};
    else if(n==="modules.list")json=[];
    else if(n==="resilience.acces")json={open:true};
    else if(n==="currency.rates")json={rates:{EUR:1},live:false};
    else if(n==="admin.dashboard")json={caMois:100,abonnementsActifs:2,annoncesEnAttente:1,kycEnAttente:1};
    else if(n==="auctionEngine.businessStats")json={enCours:2,vendus:3,parDevise:[{currency:"EUR",lots:1,prixMoyen:500,montantAdjuge:500,meilleursAcheteurs:[{acheteurId:2,nom:"FIXTURE EUR",lots:1,montantTotal:500}]},{currency:"GNF",lots:2,prixMoyen:1000000,montantAdjuge:2000000,meilleursAcheteurs:[{acheteurId:3,nom:"FIXTURE GNF",lots:2,montantTotal:2000000}]}]};
    else if(n==="comptabilite.documents")json=[{id:42,nom:"=FIXTURE-DOCUMENT",type:"recu",url:"/fixture.pdf",createdAt:"2026-01-01",ecritureId:7}];
    else if(n==="comptabilite.ecritures")json=[{id:7,label:"FIXTURE-JOURNAL",reference:"TEST-7",type:"tva",statut:"valide",sens:"credit",montantHT:"100",tvaMontant:"15",montantTTC:"115",dateEcriture:"2026-01-01"}];
    else if(n==="comptabilite.rapports")json=[{id:8,type:"mensuel",periode:"FIXTURE-PERIODE",dateDebut:"2026-01-01",dateFin:"2026-01-31",totalAchats:"50",totalVentes:"100",totalDepenses:"10",totalCommissions:"20",totalAbonnements:"30",totalTVA:"15",beneficeNet:"90"}];
    else return {error:{json:{message:"fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:n}}}};
    return {result:{data:{json}}};
   });
   await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?rs:rs[0])});
  });
  return page;
 }
 async function exportCsv(page,name,expected){const dl=page.waitForEvent("download");await page.getByRole("button",{name}).click();const file=await dl;assert.match(await readFile(await file.path(),"utf8"),expected);}
 const p=await fixture("super_admin");
 await p.goto(base+"/comptabilite/centre-pilotage");await p.getByRole("button",{name:"Consulter les statistiques d’enchères"}).waitFor({timeout:30000});assert(!calls.some(c=>c.n==="auctionEngine.businessStats"));
 await p.getByRole("button",{name:"Consulter les statistiques d’enchères"}).click();await p.getByText("FIXTURE EUR",{exact:false}).waitFor();await p.getByText("FIXTURE GNF",{exact:false}).waitFor();assert(await p.getByText(/Montant adjugé : 500 EUR/).isVisible());assert(await p.getByText(/Montant adjugé : 2.000.000 GNF/).isVisible());
 await p.goto(base+"/comptabilite/tva");await p.getByLabel("Montant HT (EUR)").fill("1000,25");await p.getByLabel("Taux de TVA à appliquer (%)").fill("15");assert.match(await p.getByTestId("simulation-tva").innerText(),/150,04 EUR/);assert.match(await p.getByTestId("simulation-ttc").innerText(),/1.150,29 EUR/);
 await p.goto(base+"/comptabilite/facturation");await p.getByText("=FIXTURE-DOCUMENT",{exact:true}).waitFor();await exportCsv(p,"Exporter le registre CSV",/'=FIXTURE-DOCUMENT/);
 await p.goto(base+"/comptabilite?tab=ecritures&type=tva");await p.getByText("FIXTURE-JOURNAL",{exact:true}).waitFor();await exportCsv(p,"Exporter les écritures affichées (CSV)",/FIXTURE-JOURNAL/);
 await p.goto(base+"/comptabilite?tab=rapports");await p.getByText(/FIXTURE-PERIODE/).waitFor();await exportCsv(p,"Exporter les rapports enregistrés (CSV)",/FIXTURE-PERIODE/);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await p.close();
 const staff=await fixture("employee");await staff.goto(base+"/comptabilite/centre-pilotage");await staff.waitForTimeout(1000);assert(!calls.some(c=>c.role==="employee"&&c.n==="auctionEngine.businessStats"));await staff.close();
 console.log("PASS restored auction metrics lazy/direction only, EUR/GNF distinct; TVA neutral simulation; real fixture documents, journal and saved report CSV downloaded; no transaction.");
}finally{await browser.close();}
