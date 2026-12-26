import assert from "node:assert/strict";
import {chromium} from "playwright";
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5204";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
const calls=[];
try {
 const page=await browser.newPage({viewport:{width:320,height:820},isMobile:true,hasTouch:true,locale:"fr-FR"});
 const now=Date.now();
 // Fake server rows; no actual plan/prices changed and no network/payment session.
 const codes=["ia_pro_essentiel_mensuel","ia_pro_avance_mensuel","ia_pro_illimite_plafonne_mensuel","fixture_expiring"];
 const products=codes.map((code,i)=>({code,name:"Fixture "+i,price:49,active:true,meta:{kind:"abonnement",audience:"professionnel",tier:"Fixture "+i,periodiciteLabel:"mensuel",creditsInclus:50,overageEurParUnite:null,features:["Fixture"]}}));
 const rows=[
  {userId:1,planCode:codes[0],status:"active",currentPeriodEnd:new Date(now-1).toISOString()},
  {userId:1,planCode:codes[1],status:"active",currentPeriodEnd:null},
  {userId:1,planCode:codes[2],status:"cancelled",currentPeriodEnd:new Date(now+3600000).toISOString()},
  {userId:1,planCode:codes[3],status:"active",currentPeriodEnd:new Date(now+60000).toISOString()},
  {userId:2,planCode:codes[0],status:"active",currentPeriodEnd:new Date(now+3600000).toISOString()},
 ];
 await page.clock.install({time:new Date(now)});
 await page.addInitScript(()=>localStorage.setItem("mkapms_token","fixture-owner"));
 await page.route("**/api/trpc/**",async route=>{
  const u=new URL(route.request().url()),names=u.pathname.split("/api/trpc/")[1].split(",");
  const response=names.map(n=>{
   calls.push(n);let json;
   if(n==="auth.me")json={id:1,name:"Fixture",role:"user",accountType:"particulier",email:"fixture@example.invalid"};
   else if(n==="modules.list")json=[];
   else if(n==="resilience.acces")json={open:true};
   else if(n==="currency.rates")json={rates:{EUR:1},live:false};
   else if(n==="iaCommerce.catalog")json=products;
   else if(n==="iaCommerce.mine")json=rows;
   else if(n==="iaCommerce.checkoutAbonnement")json={url:"/paiement/simulation?payment=999",configured:false,paymentId:999};
   else return {error:{json:{message:"fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:n}}}};
   return {result:{data:{json}}};
  });
  await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?response:response[0])});
 });
 await page.goto(base+"/ia/abonnements?audience=professionnel");
 const future=page.getByTestId("ia-choose-"+codes[3]);
 await future.filter({hasText:"Abonnement actif"}).waitFor({timeout:30000});
 assert.equal(await future.isEnabled(),false);
 for(const code of codes.slice(0,3)){const c=page.getByTestId("ia-choose-"+code);await c.filter({hasText:"Choisir cette formule"}).waitFor();assert(await c.isEnabled());}
 assert(!calls.includes("iaCommerce.checkoutAbonnement"));
 // Boundary while page stays open; timer must unblock without manual refresh.
 await page.clock.fastForward(61000);
 await future.filter({hasText:"Choisir cette formule"}).waitFor();
 assert(await future.isEnabled());
 assert(!calls.includes("iaCommerce.checkoutAbonnement"));
 await page.getByTestId("ia-choose-"+codes[0]).click();
 await page.getByText("Le paiement est momentanément indisponible. Aucun abonnement n’a été activé.",{exact:true}).waitFor();
 assert.equal(calls.filter(n=>n==="iaCommerce.checkoutAbonnement").length,1);
 assert(page.url().includes("/ia/abonnements")&&!page.url().includes("/paiement/simulation"));
 console.log("PASS expired/null/cancelled and other owner ignored; valid period disabled then automatically released at exact boundary; fake unconfigured checkout not redirected; no real checkout or renewal.");
}finally{await browser.close();}
