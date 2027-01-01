/** Search service navigation QA, synthetic API, no production writes. */
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const declaredRoutes=new Set([...readFileSync(new URL("../server/data/client-routes.ts",import.meta.url),"utf8").matchAll(/"(\/[^"\n]*)"/g)].map(m=>m[1]));
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
for(const [name,engine,settings] of [["chromium-mobile",chromium,{viewport:{width:390,height:844},isMobile:true,hasTouch:true}],["chromium-desktop",chromium,{viewport:{width:1440,height:900}}],["webkit-mobile",webkit,{viewport:{width:390,height:844},isMobile:true,hasTouch:true}],["chromium-app",chromium,{viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:"Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 MKAPMSApp/1.7.32 (grandpublic)"}],["webkit-app",webkit,{viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:"Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1"}]]){
 if(process.env.QA_ENGINE&&process.env.QA_ENGINE!==name)continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
 try{
 const page=await browser.newPage({...settings,locale:"fr-FR"});
 await page.addInitScript(pwa=>{sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1");if(pwa)Object.defineProperty(navigator,"standalone",{value:true,configurable:true});},name==="webkit-app");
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
 const byProfile={};
 for(const profile of ["Particuliers","Accès pro"]){
 await page.getByRole("button",{name:profile,exact:true}).click();
 await page.getByRole("button",{name:"Tous les services",exact:true}).click();
 const tiles=await page.locator(".ms-tile").evaluateAll(els=>els.map(e=>({label:e.textContent.trim(),href:e.getAttribute("href")})));
 byProfile[profile]=tiles;assert(tiles.length>20);
 for(const tile of tiles)assert(declaredRoutes.has(tile.href.split(/[?#]/)[0]),"Registered direct destination: "+JSON.stringify(tile));
 if(name.endsWith("-app")){
  const expected=profile==="Particuliers"?["Acheter un véhicule","Vendre ma voiture","Louer un véhicule"]:["Espace pro","Déposer une annonce pro","Mes annonces pro"];
  assert.deepEqual(tiles.slice(0,3).map(x=>x.label),expected,profile+" service order");
 }else if(profile==="Particuliers")assert.equal(tiles[0].label,"Motos","ordinary website order preserved");
 assert.equal(new Set(tiles.map(x=>x.href)).size,tiles.length,profile+" duplicate destination");
 assert.equal(new Set(tiles.map(x=>x.label)).size,tiles.length,profile+" duplicate label");
 assert(!tiles.some(x=>["/services","/pres-de-moi"].includes(x.href.split("?")[0])));
 console.log(name,profile,tiles.length,"unique direct links");
 }
 if(name.endsWith("-app")){
 const individual=byProfile["Particuliers"],business=byProfile["Accès pro"];
 const proPaths=new Set(business.map(t=>t.href));
 assert(!individual.some(t=>proPaths.has(t.href)),"the installed audiences have no shared destinations");
 assert(!individual.some(t=>/\/louer\/pro|\/louer\/vtc-taxi|\/acheter\/encheres|\/comptables|\/atelier-pro|\/vente\/|\/partenaires/.test(t.href)),"professional-only services are absent from consumer navigation");
 assert(business.some(t=>t.href==="/atelier-pro?onglet=devis")&&business.some(t=>t.href==="/partenaires/inscription-partenaire?profil=mecanicien-domicile"));
 await openSearch();
 await page.getByRole("button",{name:"Particuliers",exact:true}).click();
 await page.getByLabel("Rechercher dans toute la plateforme").fill("enchères");
 assert.equal(await page.locator('.ms-body a[href="/acheter/encheres"]').count(),0);
 await page.getByRole("button",{name:"Accès pro",exact:true}).click();
 await page.locator('.ms-body a[href="/acheter/encheres"]').waitFor();
 await page.getByLabel("Rechercher dans toute la plateforme").fill("garage");
 assert.equal(await page.locator('.ms-body a[href="/garages?proximite=1"]').count(),0);
 assert.equal(await page.locator('.ms-body a[href="/garage/demande-devis"]').count(),0);
 await page.getByLabel("Rechercher dans toute la plateforme").fill("");
 await page.getByRole("button",{name:"Tous les services",exact:true}).click();
 await page.locator('.ms-tile[href="/depot-annonce?audience=professionnel"]').click();
 await page.getByRole("heading",{name:"Déposer une annonce professionnelle",exact:true}).waitFor();
 assert.equal(await page.getByRole("link",{name:"Connexion professionnelle",exact:true}).count(),1);
 assert.equal(await page.getByRole("link",{name:"Commencer mon annonce",exact:true}).count(),0);
 await page.getByRole("link",{name:"Retour aux services pro",exact:true}).click();
 await page.getByRole("button",{name:"Accès pro",exact:true}).waitFor();assert.equal(await page.getByRole("button",{name:"Accès pro",exact:true}).getAttribute("aria-pressed"),"true");
 }
 for(const [label,dest,selector] of [
 ["Garage près de moi","/garages?proximite=1",'[data-testid="local-directory-garage"]'],
 ["Contrôle technique","/garage/controle-technique#ct-annuaire","#ct-annuaire"],
 [name.endsWith("-app")?"Cabinets pour entreprises":"Comptables","/comptables#annuaire-comptable","#annuaire-comptable"],
 ["Historique","/historique",null],
 ["Carte grise","/demarches/carte-grise-demarche",null],
 ["Pneus",name.endsWith("-app")?"/devis?estimation=1&service=pneus":"/garage/demande-devis?service=pneus",name.endsWith("-app")?"[data-testid=installed-price-simulator]":null],
 ["Lavage et esthétique",name.endsWith("-app")?"/devis?estimation=1&service=lavage-esthetique":"/garage/demande-devis?service=lavage-esthetique",name.endsWith("-app")?"[data-testid=installed-price-simulator]":null],
 ]){
 await openSearch();await page.getByRole("button",{name:label==="Cabinets pour entreprises"?"Accès pro":"Particuliers",exact:true}).click();await page.getByRole("button",{name:"Tous les services",exact:true}).click();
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
