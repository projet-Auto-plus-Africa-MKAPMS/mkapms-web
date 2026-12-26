import assert from "node:assert/strict";
import {chromium} from "playwright";
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5196";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
const calls=[];
try{
 async function pageFor(role){
  const page=await browser.newPage({viewport:{width:320,height:820},isMobile:true,hasTouch:true,locale:"fr-FR"});
  await page.addInitScript(role=>localStorage.setItem("mkapms_token","fixture-"+role),role);
  await page.route("**/api/trpc/**",async route=>{
   const u=new URL(route.request().url()),names=u.pathname.split("/api/trpc/")[1].split(",");
   const rs=names.map(n=>{
    calls.push({role,n});let json;
    if(n==="auth.me")json={id:1,name:"Fixture",role,accountType:"professionnel",email:"fixture@example.invalid"};
    else if(n==="modules.list")json=[];
    else if(n==="resilience.acces")json={open:true};
    else if(n==="currency.rates")json={rates:{EUR:1},live:false};
    else if(n==="admin.paymentsList")json=[{id:31,userId:2,clientName:"FIXTURE-CLIENT",type:"pro_subscription",amount:"49",currency:"EUR",status:"paid",createdAt:"2026-01-01"},{id:32,userId:2,clientName:"FIXTURE-CLIENT",type:"pro_subscription",amount:"1000",currency:"GNF",status:"paid",createdAt:"2026-01-01"}];
    else if(n==="comptabilite.documents")json=[{id:42,nom:"JUSTIFICATIF-FIXTURE",type:"recu",url:"/fixture.pdf",createdAt:"2026-01-01",ecritureId:7}];
    else if(n==="admin.pubRequestsList")json=[{id:77,entreprise:"DEMANDE-FIXTURE",emplacement:"page produit",status:"en_attente",pays:"GN",budgetAmountEur:"100",createdAt:"2026-01-01"}];
    else if(n==="comptabilite.ecritures")json=[];
    else if(n==="wallet.adminAllWallets")json={total:60,wallets:[{id:1,userId:2,ownerType:"user",currency:"EUR",soldeDisponible:"10",soldeAttente:"4",soldeBloque:"1",totalVire:"5"},{id:2,userId:3,ownerType:"user",currency:"GNF",soldeDisponible:"1000",soldeAttente:"0",soldeBloque:"0",totalVire:"5"}]};
    else if(n==="wallet.adminAllPayouts")json=[{id:11,userId:2,walletId:1,status:"demande",montant:"10",currency:"EUR",createdAt:"2026-01-01"}];
    else if(n==="admin.annoncesPending"||n==="admin.kycPending"||n==="admin.garagesPending"||n==="admin.ticketsList")json=[];
    else return {error:{json:{message:"fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:n}}}};
    return {result:{data:{json}}};
   });
   await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?rs:rs[0])});
  });return page;
 }
 const admin=await pageFor("super_admin");
 await admin.goto(base+"/comptabilite/paiements");await admin.getByText("FIXTURE-CLIENT",{exact:false}).first().waitFor({timeout:30000});
 assert.match(await admin.getByText("Montants payés dans la sélection").locator("..").innerText(),/49,00 EUR.*1.?000,00 GNF/);
 await admin.goto(base+"/comptabilite/facturation");await admin.getByText("JUSTIFICATIF-FIXTURE",{exact:true}).waitFor();assert.equal(await admin.getByRole("link",{name:"Écriture #7"}).getAttribute("href"),"/comptabilite?tab=ecritures&id=7");
 await admin.goto(base+"/comptabilite/publicites");await admin.getByText(/DEMANDE-FIXTURE/).waitFor();assert.match(await admin.getByText(/budget ne constituent pas/i).innerText(),/recettes encaissées/);
 await admin.goto(base+"/comptabilite/wallets");await admin.getByText("Portefeuille #1",{exact:false}).waitFor();assert.match(await admin.getByText(/60 portefeuilles/).innerText(),/cette page/);
 await admin.getByRole("button",{name:"Demandes de virement"}).click();await admin.getByText(/Demande #11/).waitFor();await admin.getByRole("button",{name:"Suivre le dossier"}).click();assert.equal(await admin.getByRole("button",{name:"Enregistrer un virement déjà exécuté"}).isEnabled(),false);
 await admin.getByLabel("Référence bancaire externe").fill("fixture-only");assert.equal(await admin.getByRole("button",{name:"Enregistrer un virement déjà exécuté"}).isEnabled(),true);
 assert.equal(await admin.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await admin.close();
 for(const role of ["employee","user","garage"]){const p=await pageFor(role);await p.goto(base+"/comptabilite/wallets");await p.waitForTimeout(1500);assert.equal(await p.getByText("Portefeuille #1",{exact:false}).count(),0);assert(!calls.some(c=>c.role===role&&c.n.startsWith("wallet.admin")));await p.close();}
 assert(!calls.some(c=>c.n==="wallet.adminUpdatePayoutStatus"||c.n==="wallet.adminCreditWallet"||c.n==="admin.relancerPaiement"));
 console.log("PASS: real fixture payments by currency, documents with exact entry, ad requests not revenue, wallet page labels and reference guard, employee/client/garage denied, no financial mutations.");
} finally{await browser.close();}
