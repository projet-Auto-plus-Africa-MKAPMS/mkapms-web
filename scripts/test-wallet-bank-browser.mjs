import assert from "node:assert/strict";
import {chromium} from "playwright";
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5273";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
const calls=[];
try {
 const page=await browser.newPage({viewport:{width:320,height:820},isMobile:true,hasTouch:true,locale:"fr-FR"});
 await page.addInitScript(()=>localStorage.setItem("mkapms_token","fixture-owner"));
 let demandes=[],balance=100;
 const bank=[{id:12,bankAccountId:12,userId:1,walletId:3,titulaire:"Fixture bancaire",banque:"Banque Fixture",iban:"GB82WEST12345698765432",isDefault:true,verified:false}];
 await page.route("**/api/trpc/**",async route=>{
  const u=new URL(route.request().url()),names=u.pathname.split("/api/trpc/")[1].split(",");
  const response=names.map((n,i)=>{
   calls.push(n);let json;
   const body=JSON.parse(route.request().postData()||"{}"); const input=(body[String(i)]??body)?.json;
   if(n==="auth.me")json={id:1,name:"Fixture",role:"user",accountType:"particulier",email:"fixture@example.invalid"};
   else if(n==="modules.list")json=[];
   else if(n==="resilience.acces")json={open:true};
   else if(n==="currency.rates")json={rates:{EUR:1},live:false};
   else if(n==="wallet.me")json={id:3,userId:1,currency:"GNF",soldeDisponible:String(balance),soldeAttente:"0",soldeBloque:"0",totalVire:"0",totalEncaisse:"100.00",payoutFrequency:"manuel"};
   else if(n==="wallet.bankAccounts")json=bank;
   else if(n==="wallet.transactions")json=[];
   else if(n==="wallet.payouts")json=demandes;
   else if(n==="wallet.requestPayout"){
    assert.equal(input.montant,60);assert.equal(input.bankAccountId,12);assert.match(input.requestId,/^[\da-f-]{36}$/);
    balance-=60;json={id:4,montant:"60.00",status:"demande",bankAccountId:12,currency:"GNF",createdAt:new Date().toISOString()};demandes=[json];
   } else return {error:{json:{message:"fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:n}}}};
   return {result:{data:{json}}};
  });
  await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?response:response[0])});
 });
 await page.goto(base+"/wallet");
 await page.getByText("Portefeuille MKA.P-MS",{exact:true}).waitFor({timeout:30000});
 await page.getByText("100,00 GNF",{exact:true}).waitFor();
 await page.getByRole("button",{name:"Comptes bancaires",exact:true}).click();
 await page.getByText("Déclaré, non vérifié · Par défaut",{exact:true}).waitFor();
 assert.equal(await page.getByText("GB82WEST12345698765432",{exact:true}).count(),0);
 await page.getByRole("button",{name:"Vue d'ensemble",exact:true}).click();
 await page.getByLabel("Montant du retrait").fill("60");
 await page.getByRole("button",{name:"Préparer la demande",exact:true}).click();
 assert(!calls.includes("wallet.requestPayout"));
 await page.getByText(/Confirmer une demande de/).waitFor();
 await page.getByRole("button",{name:"Confirmer la demande",exact:true}).click();
 await page.getByText("Demande enregistrée. Aucun virement n'a été exécuté.",{exact:true}).waitFor();
 await page.getByText("40,00 GNF",{exact:true}).waitFor();
 assert.equal(calls.filter(n=>n==="wallet.requestPayout").length,1);
 await page.getByRole("button",{name:"Préférences",exact:true}).click();
 await page.getByText(/aucun moteur de virement automatique/).waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
 await page.goto(base+"/compte?tab=wallet");
 await page.getByText("Portefeuille MKA.P-MS",{exact:true}).waitFor({timeout:30000});
 await page.getByText("40,00 GNF",{exact:true}).waitFor();
 assert.equal(calls.filter(n=>n==="wallet.requestPayout").length,1);
 console.log("PASS actual 320px wallet and account routes, currency, private masked IBAN, nonverified label, confirm before request, fake receipt, no automatic transfer or real payment.");
}finally{await browser.close();}
