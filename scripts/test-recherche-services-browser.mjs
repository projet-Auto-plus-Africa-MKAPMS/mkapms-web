/** Search service navigation QA, synthetic API, no production writes. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
for(const [name,engine,settings] of [["chromium-mobile",chromium,{viewport:{width:390,height:844},isMobile:true,hasTouch:true}],["chromium-desktop",chromium,{viewport:{width:1440,height:900}}],["webkit-mobile",webkit,{viewport:{width:390,height:844},isMobile:true,hasTouch:true}]]){
 if(process.env.QA_ENGINE&&process.env.QA_ENGINE!==name)continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
 try{
 const page=await browser.newPage({...settings,locale:"fr-FR"});
 await page.addInitScript(()=>sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1"));
 let localQuery;
 await page.route("**/api/trpc/**",async route=>{
 const u=new URL(route.request().url()),names=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
 const result=names.map((n,i)=>{
 const arg=inputs[i]?.json??inputs.json??{};let json;
 if(n==="buttonEngine.resoudre")json={genre:"navigation",cible:"/services",cibleCassee:false};
 else if(n==="buttonEngine.signaler")json={ok:true};
 else if(n==="proximity.nearby"){localQuery=arg;json={service:"garage",label:"Garage",path:"/garages?proximite=1",mode:"ville",explication:"Résultats de test, Lyon",classement:"ville",results:[{id:999, name:"Garage test Lyon",city:"Lyon",country:"FR",address:"Adresse test",distanceKm:null,phone:null}]};}
 else if(n==="auth.me")json=null;
 else if(n==="resilience.acces")json={open:true};
 else if(n==="currency.rates")json={rates:{EUR:1},live:false};
 else return {error:{json:{message:"fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:n}}}};
 return {result:{data:{json}}};
 });await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?result:result[0])});
 });
 const openSearch=async()=>{await page.goto(base+"/recherche-universelle",{waitUntil:"domcontentloaded"});await page.locator(".ms-tile").first().waitFor({timeout:30000});};
 await openSearch();
 for(const profile of ["Particuliers","Accès pro"]){
 await page.getByRole("button",{name:profile,exact:true}).click();
 await page.getByRole("button",{name:"Tous les services",exact:true}).click();
 const tiles=await page.locator(".ms-tile").evaluateAll(els=>els.map(e=>({label:e.textContent.trim(),href:e.getAttribute("href")})));
 assert(tiles.length>20);
 assert.equal(new Set(tiles.map(x=>x.href)).size,tiles.length,profile+" duplicate destination");
 assert.equal(new Set(tiles.map(x=>x.label)).size,tiles.length,profile+" duplicate label");
 assert(!tiles.some(x=>["/services","/pres-de-moi"].includes(x.href.split("?")[0])));
 console.log(name,profile,tiles.length,"unique direct links");
 }
 for(const [label,dest,selector] of [
 ["Garage près de moi","/garages?proximite=1",'[data-testid="local-directory-garage"]'],
 ["Contrôle technique","/garage/controle-technique#ct-annuaire","#ct-annuaire"],
 ["Comptables","/comptables#annuaire-comptable","#annuaire-comptable"],
 ["Historique","/historique",null],
 ["Carte grise","/demarches/carte-grise-demarche",null],
 ["Pneus","/garage/demande-devis?service=pneus",null],
 ["Lavage et esthétique","/garage/demande-devis?service=lavage-esthetique",null],
 ]){
 await openSearch();await page.getByRole("button",{name:"Particuliers",exact:true}).click();await page.getByRole("button",{name:"Tous les services",exact:true}).click();
 const tile=page.locator(".ms-tile").filter({hasText:new RegExp("^"+label+"$")});assert.equal(await tile.getAttribute("href"),dest);
 await tile.click();await page.waitForURL(base+dest,{timeout:15000});
 if(selector)await page.locator(selector).waitFor({state:"attached",timeout:30000});
 if(label==="Garage près de moi"){
 await page.getByLabel("Pays de recherche locale").selectOption("FR");await page.getByLabel("Ville de recherche locale").fill("Lyon");await page.locator('[data-testid="local-directory-garage"]').getByRole("button",{name:"Rechercher",exact:true}).click();
 await page.getByRole("heading",{name:"Garage test Lyon"}).waitFor({timeout:15000});assert.equal(localQuery.city,"Lyon");assert.equal(localQuery.countryCode,"FR");
 }
 console.log(name,label,"→",dest);
 }
 await openSearch();await page.getByLabel("Rechercher dans toute la plateforme").fill("garage près de moi");
 const result=page.locator('.ms-body a[href="/garages?proximite=1"]');await result.waitFor();assert.equal(await result.count(),1);await result.click();await page.waitForURL(base+"/garages?proximite=1");
 await page.goto(base+"/pres-de-moi?service=garage",{waitUntil:"domcontentloaded"});await page.waitForURL(base+"/garages?proximite=1");
 console.log(name,"PASS direct intent and old link");
 }finally{await browser.close();}
}
