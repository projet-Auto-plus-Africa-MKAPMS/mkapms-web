/** World landing QA through intercepted production URL origins. Only local Vite assets and mocked tRPC. */
import assert from "node:assert/strict";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const local=process.env.QA_BASE_URL||"http://127.0.0.1:5201";
assert(["localhost","127.0.0.1"].includes(new URL(local).hostname));
const domains=["www.mkapms.site","www.mkapms.fr","www.mkapms.pro"];
const rows=[
 {id:700,titre:"Fixture Guinée Conakry",pays:"GN",ville:"Conakry",codePostal:"101",latitude:"9.54",longitude:"-13.68",type:"vente",categorieAnnonce:"officielle",prix:"1000",devise:"EUR",marque:"Fixture",modele:"Auto"},
 {id:701,titre:"Fixture Guinée Kankan",pays:"GN",ville:"Kankan",codePostal:"201",latitude:"10.38",longitude:"-9.31",type:"vente",categorieAnnonce:"particulier",prix:"1000000",devise:"GNF",marque:"Fixture",modele:"Auto"},
 {id:702,titre:"Fixture location Conakry",pays:"GN",ville:"Conakry",codePostal:"101",latitude:"9.56",longitude:"-13.66",type:"location",categorieAnnonce:"professionnelle",prixJour:"35",devise:"EUR",marque:"Fixture",modele:"Auto"},
 {id:703,titre:"Fixture France Paris",pays:"FR",ville:"Paris",codePostal:"75001",latitude:"48.85",longitude:"2.35",type:"vente",categorieAnnonce:"particulier",prix:"2000",devise:"EUR",marque:"Fixture",modele:"Auto"},
];
const countries=[{code:"GN",nameFr:"Guinée",defaultCurrency:"GNF",defaultLanguage:"fr"},{code:"FR",nameFr:"France",defaultCurrency:"EUR",defaultLanguage:"fr"},{code:"CI",nameFr:"Côte d’Ivoire",defaultCurrency:"XOF",defaultLanguage:"fr"}];
const calls=[];
let failRegistry=false;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
async function pageFor(width,{geo="prompt",manual=false,profile=null}={}){
 const ctx=await browser.newContext({viewport:{width,height:844},locale:"fr-FR",timezoneId:"Europe/Paris"});
 await ctx.addInitScript(({geo,manual,profile})=>{
  if(manual){localStorage.setItem("mkapms_country","GN");localStorage.setItem("mkapms_country_origin","manual");}
  if(profile)localStorage.setItem("mkapms_token","fixture");
  let calls=0;Object.defineProperty(window,"fixtureGeoCalls",{get:()=>calls});
  Object.defineProperty(navigator,"permissions",{value:{query:async()=>({state:geo})}});
  Object.defineProperty(navigator,"geolocation",{value:{getCurrentPosition:(ok,fail)=>{calls++;if(geo==="denied")fail({code:1});else ok({coords:{latitude:9.53721,longitude:-13.67729,accuracy:40}});}}});
 },{geo,manual,profile});
 const p=await ctx.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));
 await p.addInitScript(()=>sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1"));
 await p.route("**/*",async route=>{
  const u=new URL(route.request().url());
  if(!domains.includes(u.hostname))return route.abort();
  if(!u.pathname.startsWith("/api/trpc/")) {
   try{const response=await route.fetch({url:local+u.pathname+u.search});return await route.fulfill({response});}catch{await route.abort().catch(()=>{});return;}
  }
  const ns=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
  const results=ns.map((m,i)=>{
   const a=inputs[i]?.json??inputs.json??{};calls.push([m,a]);let json;
   if(m==="auth.me")json=profile;
   else if(m==="country.list"&&!failRegistry)json=countries;
   else if(m==="currency.rates")json={rates:{EUR:1,GNF:10000},live:false};
   else if(m==="resilience.acces")json={open:true};
   else if(m==="annonces.list"){
    const items=rows.filter(r=>(!a.pays||r.pays===a.pays)&&(!a.ville||r.ville===a.ville)&&(!a.codePostal||r.codePostal.startsWith(a.codePostal))&&(!a.type||r.type===a.type));
    // Include stale/cross-country entries as a hostile fixture to verify defensive filter.
    json={items:a.proximite?rows:(a.pays==="GN"&&a.ville==="Conakry"&&!a.codePostal?[...items,rows[1],rows[3]]:items),total:items.length};
   }
   else if(m==="annonces.facettes")json={villes:[...new Set(rows.filter(r=>!a.pays||r.pays===a.pays).map(r=>r.ville))].map(valeur=>({valeur,n:1})),pays:[],marques:[],couleurs:[],categories:[]};
   else if(m==="meta.legal")json=null;
   else return {error:{json:{message:"fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:m}}}};
   return {result:{data:{json}}};
  });
  return route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?results:results[0])});
 });
 return {ctx,p,errors};
}
try{
 for(const width of [1100,1440]){
  const {ctx,p,errors}=await pageFor(width);
  await p.goto("https://www.mkapms.site/",{waitUntil:"domcontentloaded"});
  const zone=p.getByTestId("world-market-zone");await zone.waitFor({timeout:90000});
  await p.locator('[data-world-annonce="703"]').waitFor();assert.equal(await p.locator("[data-world-annonce]").count(),4);
  assert(await zone.getByText("Toutes les destinations",{exact:true}).first().isVisible());
  assert.equal(await p.evaluate(()=>window.fixtureGeoCalls),0);
  assert(await zone.getByLabel("Ville des annonces").isEnabled());assert(await zone.getByLabel("Code postal des annonces").isEnabled());
  assert.equal(await zone.getByLabel("Pays des annonces").inputValue(),"");
  await zone.getByLabel("Ville des annonces").fill("Conakry");await zone.getByRole("button",{name:"Afficher les annonces"}).click();await p.waitForFunction(()=>document.querySelectorAll("[data-world-annonce]").length===2);
  assert(calls.some(([m,a])=>m==="annonces.list"&&!a.pays&&a.ville==="Conakry"&&a.villeExacte));
  await zone.getByRole("button",{name:"Toutes les destinations",exact:true}).click();await p.waitForFunction(()=>document.querySelectorAll("[data-world-annonce]").length===4);
  assert(!/\+120 000|47 pays|18 devises|6 langues|100% Sécurisé/.test(await p.locator("body").innerText()));
  assert.equal(await p.locator('[data-world-annonce="702"]').getAttribute("href"),"/louer/pro/vehicule/702");
  assert.equal(await p.locator('[data-world-annonce="700"]').getAttribute("href"),"/acheter/mkapms-officiel/vehicule/700");
  await zone.getByLabel("Pays des annonces").selectOption("GN");
  await p.waitForFunction(()=>document.querySelectorAll("[data-world-annonce]").length===3);
  assert.equal(await zone.getByRole("link",{name:"Catalogue de la sélection"}).getAttribute("href"),"/acheter?resultats=1&type=vente&pays=GN");
  await zone.getByLabel("Villes des annonces").selectOption("Conakry");await zone.getByRole("button",{name:"Afficher les annonces"}).click();
  await p.waitForFunction(()=>document.querySelectorAll("[data-world-annonce]").length===2);
  assert.equal(await p.locator('[data-world-annonce="701"],[data-world-annonce="703"]').count(),0);
  assert(calls.some(([m,a])=>m==="annonces.list"&&a.pays==="GN"&&a.ville==="Conakry"&&a.villeExacte));
  await zone.getByRole("button",{name:"Me localiser"}).click();
  await zone.getByText("Position approximative (coordonnées arrondies)",{exact:false}).waitFor();
  assert.equal(await p.evaluate(()=>window.fixtureGeoCalls),1);
  await zone.getByRole("button",{name:"Revenir au filtre manuel"}).click();
  await p.waitForFunction(()=>document.querySelectorAll("[data-world-annonce]").length===3);
  await zone.getByRole("button",{name:"Toutes les destinations",exact:true}).click();
  await p.waitForFunction(()=>document.querySelectorAll("[data-world-annonce]").length===4);
  assert(!(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2)),width+" overflow");
  assert.deepEqual(errors,[]);
  await ctx.close();console.log(width+" desktop WORLD PASS real registry, stock, zone, GPS voluntary, world reset, card routes");
 }
 const profileStart=calls.length;
 let t=await pageFor(1440,{profile:{id:809,name:"Fixture",email:"test@fixture.invalid",role:"user",accountType:"particulier",country:"FR",city:"Belloy-en-France"}});
 await t.p.goto("https://www.mkapms.site/",{waitUntil:"domcontentloaded"});
 const profileZone=t.p.getByTestId("world-market-zone");
 await t.p.locator('[data-world-annonce="703"]').waitFor();await t.p.waitForFunction(()=>document.querySelectorAll("[data-world-annonce]").length===4);
 await profileZone.getByLabel("Pays des annonces").selectOption("FR");await t.p.waitForFunction(()=>document.querySelectorAll("[data-world-annonce]").length===1);
 assert.equal(await profileZone.getByLabel("Ville des annonces").inputValue(),"");
 assert.equal(await profileZone.getByLabel("Ville des annonces").getAttribute("placeholder"),"Ville");
 assert(!calls.slice(profileStart).some(([m,a])=>m==="annonces.list"&&a.ville==="Belloy-en-France"));
 await profileZone.getByRole("button",{name:"Utiliser la ville de mon profil"}).click();
 assert.equal(await profileZone.getByLabel("Ville des annonces").inputValue(),"Belloy-en-France");
 assert.equal(await t.p.locator("[data-world-annonce]").count(),1);
 await profileZone.getByRole("button",{name:"Afficher les annonces"}).click();
 await t.p.getByTestId("world-listings").getByText("Aucune annonce pour cette destination",{exact:true}).waitFor();
 assert(calls.slice(profileStart).some(([m,a])=>m==="annonces.list"&&a.pays==="FR"&&a.ville==="Belloy-en-France"&&a.villeExacte));
 await t.ctx.close();console.log("WORLD profile country and town only after explicit application PASS");
 t=await pageFor(1440,{geo:"granted"});await t.p.goto("https://www.mkapms.site/",{waitUntil:"domcontentloaded"});await t.p.getByTestId("world-market-zone").waitFor();assert.equal(await t.p.evaluate(()=>window.fixtureGeoCalls),0);await t.p.getByTestId("world-market-zone").getByRole("button",{name:"Me localiser"}).click();await t.p.getByTestId("world-market-zone").getByText("Position approximative (coordonnées arrondies)",{exact:false}).waitFor();await t.p.waitForFunction(()=>document.querySelectorAll("[data-world-annonce]").length===2);assert.equal(await t.p.evaluate(()=>window.fixtureGeoCalls),1);await t.ctx.close();console.log("WORLD existing GPS permission still requires affirmative tap PASS");
 failRegistry=true;
 t=await pageFor(1440,{geo:"denied"});await t.p.goto("https://www.mkapms.site/",{waitUntil:"domcontentloaded"});const zone=t.p.getByTestId("world-market-zone");await zone.getByText("Registre des pays momentanément indisponible",{exact:false}).waitFor();await zone.getByLabel("Rechercher un pays").fill("Japon");await zone.getByRole("button",{name:"Japon Destination"}).click();await t.p.getByTestId("world-listings").getByText("Aucune annonce pour cette destination",{exact:true}).waitFor();assert.equal(await t.p.locator("[data-world-annonce]").count(),0);await zone.getByRole("button",{name:"Me localiser"}).click();await zone.getByText("Position refusée ou indisponible.",{exact:false}).waitFor();await t.ctx.close();console.log("WORLD registry unavailable and permission denied: usable manual filter, no fake countries/stock PASS");
 failRegistry=false;
 // Verify domain dispatch remains the existing home on mobile and France,
 // and the B2B portal for .pro desktop. No production request made.
 t=await pageFor(390);await t.p.goto("https://www.mkapms.site/",{waitUntil:"domcontentloaded"});await t.p.getByTestId("home-market-zone").waitFor();assert.equal(await t.p.getByTestId("world-market-zone").count(),0);await t.ctx.close();
 t=await pageFor(1440);await t.p.goto("https://www.mkapms.fr/",{waitUntil:"domcontentloaded"});await t.p.getByTestId("home-market-zone").waitFor();assert.equal(await t.p.getByTestId("world-market-zone").count(),0);await t.ctx.close();
 t=await pageFor(1440);await t.p.goto("https://www.mkapms.pro/",{waitUntil:"domcontentloaded"});await t.p.locator(".bpSite").waitFor();assert.equal(await t.p.getByTestId("world-market-zone").count(),0);await t.ctx.close();console.log("Existing mobile .site, desktop .fr and PRO home preserved PASS");
}finally{await browser.close();}
