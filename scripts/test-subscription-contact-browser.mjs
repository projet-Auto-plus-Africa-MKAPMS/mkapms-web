import assert from "node:assert/strict";
import { ALL_PLANS } from "../shared/plans.ts";
import {chromium} from "playwright";
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5202";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
const calls=[];
try {
 const page=await browser.newPage({viewport:{width:320,height:820},isMobile:true,hasTouch:true,locale:"fr-FR"});
 // Null price is only a fixture variation of an existing plan; no catalogue changes.
 const testPlans=ALL_PLANS.map(p=>p.code==="garage_start"?{...p,priceEur:null}:p);
 await page.route("**/api/trpc/**",async route=>{
  const u=new URL(route.request().url()),names=u.pathname.split("/api/trpc/")[1].split(",");
  const response=names.map(n=>{
   calls.push(n);let json;
   if(n==="abonnements.listPlans")json=testPlans;
   else if(n==="auth.me")json=null;
   else if(n==="modules.list")json=[];
   else if(n==="resilience.acces")json={open:true};
   else if(n==="currency.rates")json={rates:{EUR:1},live:false};
   else return {error:{json:{message:"fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:n}}}};
   return {result:{data:{json}}};
  });
  await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?response:response[0])});
 });
 async function check(subject){
   await page.waitForURL(/\/aide\?topic=paiement/);
   assert.equal(new URL(page.url()).hash,"#contact");
   await page.getByLabel("Sujet",{exact:true}).waitFor({timeout:30000});
   assert.equal(await page.getByLabel("Sujet",{exact:true}).inputValue(),subject);
   assert.equal(await page.locator("#contact select").nth(1).inputValue(),"paiement");
   assert.equal(await page.locator("#contact select").nth(0).inputValue(),"question");
   assert.equal(await page.locator("#contact textarea").inputValue(),"");
   assert(!calls.includes("support.submit")&&!calls.includes("abonnements.createCheckout"));
 }
 await page.goto(base+"/abonnements?categorie=garage");
 const card=page.getByTestId("plan-card-garage_start");
 await card.waitFor({timeout:30000});
 assert.match(await card.innerText(),/Sur demande/);
 await page.getByRole("link",{name:"Contacter l’équipe",exact:true}).click();
 await check("Conseil abonnement");
 await page.getByLabel("Sujet",{exact:true}).fill("Texte modifié");
 assert.equal(await page.getByLabel("Sujet",{exact:true}).inputValue(),"Texte modifié");
 await page.goto(base+"/abonnements?categorie=garage&offre=garage_start");
 await page.getByTestId("subscribe-btn-garage_start").click();
 await check("Demande d’offre : Garage Start");
 await page.goto(base+"/aide?topic=paiement&motif=question&sujet="+encodeURIComponent("A\n"+"Z".repeat(300))+"#contact");
 await page.getByLabel("Sujet",{exact:true}).waitFor();
 const clipped=await page.getByLabel("Sujet",{exact:true}).inputValue();
 assert.equal(clipped.length,160);assert(!clipped.includes("\n"));
 assert(!calls.includes("support.submit")&&!calls.includes("abonnements.createCheckout"));
 console.log("PASS guest subscription advice and null-price CTA direct to aid payment form, subject editable and bounded, no support submission or checkout.");
}finally{await browser.close();}
