/** Browser QA, local synthetic records only; no external navigations or real data writes. */
import assert from "node:assert/strict";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186";
const origin=new URL(base).origin;
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
const calls=[];
async function setup(context){
 const page=await context.newPage();
 await page.addInitScript(()=>sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1"));
 await page.route("**/*",route=>route.request().url().startsWith(origin+"/")?route.continue():route.abort());
 await page.route("**/api/trpc/**",async route=>{
  const u=new URL(route.request().url()),names=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
  const results=names.map((method,i)=>{
   const arg=inputs[i]?.json??inputs.json??{};calls.push([method,arg]);let json;
   if(method==="annonces.list"){
    const fixture=(id,titre,latitude,longitude)=>({id,titre,marque:"TEST",modele:"QA",prix:"1000",prixJour:"20",type:arg.type,ville:arg.ville||"Lyon",pays:arg.pays||"FR",latitude,longitude,status:"publiee",vendeurType:"particulier"});
    const items=arg.ville ? [fixture(90001,"Fixture ville",null,null)] : [fixture(90002,"Fixture proche",45.765,4.840),fixture(90003,"Fixture lointaine",48.8566,2.3522),fixture(90004,"Fixture inconnue",null,null)];
    json={items,total:items.length};
   } else if(method==="annonces.facettes")json={villes:arg.pays==="GN"?[{valeur:"Conakry",n:1}]:arg.pays==="FR"?[{valeur:"Lyon",n:1}]:[]};
   else if(method==="auth.me")json=null;
   else if(method==="resilience.acces")json={open:true};
   else if(method==="currency.rates")json={rates:{EUR:1},live:false};
   else if(method==="buttonEngine.resoudre")json={genre:"navigation",cible:"/services",cibleCassee:false};
   else if(method==="buttonEngine.signaler")json={ok:true};
   else if(method==="searchOs.suggest")json=[];
   else if(method.toLowerCase().includes("stats"))json={membres:0,vehicules:0};
   else return {error:{json:{message:"fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:method}}}};
   return {result:{data:{json}}};
  });
  await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?results:results[0])});
 });
 return page;
}
try{
 const denied=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:"fr-FR"});
 await denied.addInitScript(()=>Object.defineProperty(navigator,"geolocation",{configurable:true,value:{getCurrentPosition:(_success,error)=>error({code:1,message:"Denied fixture"})}}));
 const page=await setup(denied);
 for(const [profile,q,type,label] of [["Particuliers","véhicule à acheter autour de moi","vente","Véhicule à acheter autour de moi"],["Accès pro","location véhicule près de moi","location","Véhicule à louer autour de moi"]]){
  await page.goto(base+"/recherche-universelle",{waitUntil:"domcontentloaded"});
  await page.getByRole("button",{name:profile,exact:true}).click();
  await page.getByLabel("Rechercher dans toute la plateforme").fill(q);
  const target=page.locator('.ms-body a[href="/recherche?type='+type+'"]');
  await target.waitFor({timeout:30000});
  assert.equal(await target.count(),1);
  assert.equal(await page.locator('.ms-body a[href="/recherche?type='+(type==="vente"?"location":"vente")+'"]').count(),0);
  const before=calls.filter(([m])=>m==="annonces.list").length;
  await target.click();await page.waitForURL(base+"/recherche?type="+type);
  await page.getByRole("heading",{name:label,exact:true}).waitFor();
  await page.getByText("Où souhaitez-vous rechercher ?",{exact:true}).waitFor();
  assert.equal(calls.filter(([m])=>m==="annonces.list").length,before,"no unfiltered query");
  await page.getByRole("button",{name:"Utiliser ma position",exact:true}).click();
  await page.getByText(/Position refusée ou indisponible/).waitFor();
  assert.equal(calls.filter(([m])=>m==="annonces.list").length,before,"no query after denial");
  await page.getByPlaceholder("Ville",{exact:true}).fill("Lyon");
  await page.getByLabel("Pays des annonces").selectOption("FR");
  await page.getByRole("button",{name:"Rechercher",exact:true}).click();
  await page.getByText("Fixture ville",{exact:true}).waitFor();
  assert(calls.some(([m,a])=>m==="annonces.list"&&a.ville==="Lyon"&&a.villeExacte===true&&a.pays==="FR"&&a.type===type),"filtered query");
  assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"),origin+"/recherche");
  console.log(profile,type,"PASS direct destination, denial, exact city/country and canonical");
 }
 await page.goto(base+"/vendre",{waitUntil:"domcontentloaded"});
 for(const [name,href] of [["leboncoin","https://www.leboncoin.fr/"],["La Centrale","https://www.lacentrale.fr/vendre"],["AutoScout24","https://www.autoscout24.fr/vendre-voiture/"],["Autotrader (États-Unis)","https://www.autotrader.com/sell-my-car"]]){
  const link=page.getByRole("link",{name,exact:true});await link.waitFor({timeout:30000});assert.equal(await link.getAttribute("href"),href);
 }
 assert.equal(await page.getByRole("heading",{name:/Vendre ma voiture/}).count(),1);
 console.log("Public seller guide PASS 4 distinct official informational links");
 await denied.close();
 const gps=await browser.newContext({viewport:{width:390,height:844},locale:"fr-FR",geolocation:{latitude:45.764,longitude:4.8357},permissions:["geolocation"]});
 const g=await setup(gps);
 await g.goto(base+"/recherche?type=vente",{waitUntil:"domcontentloaded"});
 await g.getByRole("button",{name:"Utiliser ma position",exact:true}).click();
 await g.getByText("Fixture proche",{exact:true}).waitFor();
 assert.equal(await g.getByText("Fixture lointaine",{exact:true}).count(),0);
 assert.equal(await g.getByText("Fixture inconnue",{exact:true}).count(),0);
 await g.getByText(/Seules les annonces localisées dans le rayon choisi/).waitFor();
 await g.getByRole("button",{name:"Passer à la recherche par ville"}).click();
 await g.getByPlaceholder("Ville",{exact:true}).fill("Lyon");
 await g.getByLabel("Pays des annonces").selectOption("FR");
 await g.getByRole("button",{name:"Rechercher",exact:true}).click();
 await g.getByText("Fixture ville",{exact:true}).waitFor();
 assert.equal(await g.getByText("Fixture proche",{exact:true}).count(),0);
 assert(calls.some(([m,a])=>m==="annonces.list"&&a.ville==="Lyon"&&a.villeExacte===true));
 await g.goto(base+"/b2b?metier=transport",{waitUntil:"domcontentloaded"});
 await g.waitForFunction(()=>document.querySelector('link[rel="canonical"]')?.getAttribute("href")?.endsWith("/b2b?metier=transport"));
 assert.equal(await g.locator('link[rel="canonical"]').getAttribute("href"),origin+"/b2b?metier=transport");
 console.log("GPS + city-only listings & B2B canonical PASS");
 await gps.close();
 // Actual proximity page on phone, tablet and desktop: no inferred/default country,
 // real country-specific published city options, strict filters, useful footer routes.
 for(const width of [320,390,768,1440]){
  const context=await browser.newContext({viewport:{width,height:width<600?750:900},locale:"fr-FR"});
  const local=await setup(context);
  await local.goto(base+"/recherche?type=vente",{waitUntil:"domcontentloaded"});
  const country=local.getByLabel("Pays des annonces");
  await country.waitFor();assert.equal(await country.inputValue(),"","neutral country despite device language");
  const form=local.getByRole("region",{name:"Recherche locale internationale"});
  await local.getByTestId("nearby-hero").waitFor();
  const geometry=await local.getByTestId("nearby-hero").evaluate(e=>({height:e.getBoundingClientRect().height,viewport:innerWidth,title:getComputedStyle(e.querySelector("h1")).fontSize,subtitle:getComputedStyle(e.querySelector("p")).fontSize,padding:getComputedStyle(e).padding,titleHeight:e.querySelector("h1").getBoundingClientRect().height}));\n  assert(geometry.height<330,"compact hero at "+width+" "+JSON.stringify(geometry));
  assert.equal(await form.getByLabel("Villes des annonces").count(),0,"no country has no inferred cities");
  const footer=local.getByTestId("nearby-services-footer");
  for(const [name,href] of [["Acheter","/acheter"],["Louer","/louer"],["Garages","/garages"],["Pièces automobiles","/pieces"],["Carte mondiale","/carte"],["Tous les services","/services"]]) assert.equal(await footer.getByRole("link",{name,exact:true}).getAttribute("href"),href);
  await country.selectOption("FR");await form.getByLabel("Villes des annonces").selectOption("Lyon");
  await form.getByRole("button",{name:"Rechercher",exact:true}).click();await local.getByText("Fixture ville",{exact:true}).waitFor();
  assert(calls.some(([m,a])=>m==="annonces.list"&&a.ville==="Lyon"&&a.pays==="FR"&&a.villeExacte));
  await country.selectOption("GN");assert.equal(await form.getByLabel("Ville des annonces",{exact:true}).inputValue(),"");
  await form.getByLabel("Villes des annonces").selectOption("Conakry");
  const start=calls.length;await form.getByRole("button",{name:"Rechercher",exact:true}).click();
  await local.getByText("Fixture ville",{exact:true}).waitFor();
  const deadline=Date.now()+10000;while(!calls.slice(start).some(([m,a])=>m==="annonces.list"&&a.ville==="Conakry"&&a.pays==="GN")&&Date.now()<deadline)await new Promise(r=>setTimeout(r,50));
  assert(calls.slice(start).some(([m,a])=>m==="annonces.list"&&a.ville==="Conakry"&&a.pays==="GN"&&a.villeExacte));
  assert(!(await local.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2)),"horizontal overflow "+width);
  console.log(width,"PASS neutral country, real city selection, scoped search, compact hero, no overflow and useful footer");await context.close();
 }
}finally{await browser.close();}
