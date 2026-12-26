import assert from "node:assert/strict";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5191";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const launch=()=>chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
let browser=await launch();
const calls=[];
async function setup(width,role){
 const ctx=await browser.newContext({viewport:{width,height:844},locale:"fr-FR"});
 await ctx.addInitScript(()=>{localStorage.setItem("mkapms_token","fixture-token");localStorage.setItem("mkapms_country","GN")});
 const page=await ctx.newPage();
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.route("**/*",route=>route.request().url().startsWith(base+"/")?route.continue():route.abort());
 await page.route("**/api/trpc/**",async route=>{
  const u=new URL(route.request().url()),names=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
  if(names.includes("auth.me"))await new Promise(r=>setTimeout(r,150));
  const results=names.map((method,i)=>{
   const arg=inputs[i]?.json??inputs.json??{};calls.push([role,method,arg]);let json;
   if(method==="auth.me")json={id:123,email:"fixture@example.invalid",name:"Compte fixture",role,accountType:role==="user"?"particulier":"professionnel",emailVerified:true,country:"GN"};
   else if(method==="resilience.acces")json={open:true};
   else if(method==="currency.rates")json={rates:{EUR:1,GNF:10000},live:false};
   else if(method==="meta.homeStats")json={membres:0,vehicules:0,garages:0};
   else if(method==="annonces.lookupPlate")json={marque:"Peugeot",modele:"308",annee:2020,carburant:"diesel",boite:"manuelle",categorie:"berline"};
   else if(method==="supplierEngine.liste")json=[];
   else if(method==="meta.legal")json=null;
   else if(method==="annonces.create"||method==="annonces.update")throw Error("Interdit: publication fixture");
   else return {error:{json:{message:"fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:method}}}};
   return {result:{data:{json}}};
  });
  await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?results:results[0])});
 });
 return {ctx,page,errors};
}
try{
 for(const width of (process.env.QA_WIDTHS||"320,390,768,1440").split(",").map(Number)){
  const {ctx,page,errors}=await setup(width,"user");
  await page.goto(base+"/vendre?depot=1&vehiculeSurCommande=1",{waitUntil:"domcontentloaded"});
  const progress=page.locator("#depot-progress");
  await progress.waitFor({timeout:30000});
  assert.equal(await progress.locator("li").count(),4);
  assert(await progress.evaluate(el=>[...el.querySelectorAll("li")].every(x=>x.scrollWidth<=x.clientWidth+1&&x.getBoundingClientRect().right<=innerWidth)));
  assert.equal(await page.getByText("Véhicule sur commande (fournisseur) →").count(),0);
  assert.equal(await page.getByRole("button",{name:"Location",exact:true}).count(),0);
  await page.getByText("Pays d’immatriculation").waitFor();
  await page.getByPlaceholder("Ex : AB-123-CD").fill("AB-123-CD");
  assert(await page.getByRole("button",{name:"Rechercher mon véhicule"}).isDisabled());
  await page.getByRole("button",{name:"NUMÉRO VIN"}).click();
  await page.getByPlaceholder("Ex : VF1XXXXXXXXXX").fill("VF1TEST1234567890");
  await page.getByRole("button",{name:"Rechercher mon véhicule"}).click();
  await page.getByRole("heading",{name:"Informations du véhicule"}).waitFor();
  assert.equal(await progress.locator('[aria-current="step"]').innerText(),"2\nInformations");
  await page.getByRole("button",{name:"Continuer vers les détails"}).click();
  await page.getByRole("heading",{name:"DÉTAILS & PHOTOS"}).waitFor();
  await page.getByRole("button",{name:"Continuer",exact:true}).click();
  await page.getByRole("heading",{name:"RÉCAPITULATIF & PUBLICATION"}).waitFor();
  assert(await page.getByText("Pays de localisation du véhicule").locator("select").inputValue()==="GN");
  assert(await page.getByRole("button",{name:"Publier l'annonce"}).isDisabled());
  const over=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2);
  assert(!over,"Overflow final step: "+width);
  assert.deepEqual(errors,[]);
  await page.goto(base+"/acheter/estimation",{waitUntil:"domcontentloaded"});
  await page.getByText("Commencer mon estimation",{exact:true}).waitFor();
  assert(await page.getByText("Recherche par plaque non disponible pour ce pays.",{exact:false}).isVisible());
  assert(!(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2)));
  await ctx.close(); await browser.close(); browser=await launch(); console.log(width+"px private 4 steps, genuine VIN fixture, no publication, estimate PASS");
 }
 const {ctx,page}=await setup(390,"pro");
 await page.goto(base+"/depot-annonce",{waitUntil:"domcontentloaded"});await page.locator("main").getByRole("link",{name:"Location VTC / Taxi",exact:true}).click();await page.locator("#depot-progress").waitFor().catch(async e=>{console.log("PRO route",page.url(),(await page.locator("body").innerText()).slice(0,2000));throw e;});
 assert(await page.getByRole("button",{name:"Location",exact:true}).isVisible());
 assert.equal(await page.getByText("Véhicule sur commande (fournisseur) →").count(),0);
 await ctx.close();
 const staff=await setup(390,"super_admin");
 await staff.page.goto(base+"/vendre?vehiculeSurCommande=1",{waitUntil:"domcontentloaded"});
 await staff.page.locator("#depot-progress").waitFor();
 assert.equal(await staff.page.locator("#depot-progress li").count(),5);
 await staff.ctx.close();
 assert(!calls.some(([role,m])=>role!=="super_admin"&&m==="supplierEngine.liste"));
 assert(!calls.some(([,m])=>m==="annonces.create"||m==="annonces.update"));
 console.log("Role gates and supplier permissions PASS");
}finally{await browser.close();}
