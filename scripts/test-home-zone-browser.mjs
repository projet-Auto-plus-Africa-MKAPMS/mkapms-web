/** Local mocked tRPC; no real user data, paid rank changes, or transactions. */
import assert from "node:assert/strict";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5196";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const rows=[
 {id:100,titre:"Fixture Conakry officiel",categorieAnnonce:"officielle",vendeurType:"professionnel",pays:"GN",ville:"Conakry",codePostal:"101",latitude:"9.54",longitude:"-13.68",type:"vente",famille:"auto",prix:7500},
 {id:101,titre:"Fixture Conakry prioritaire",boosted:true,categorieAnnonce:"professionnelle",pays:"GN",ville:"Conakry",codePostal:"101",latitude:"9.55",longitude:"-13.67",type:"vente",famille:"auto",prix:8000},
 {id:102,titre:"Fixture Conakry sélection",selectionMka:true,categorieAnnonce:"particulier",pays:"GN",ville:"Conakry",codePostal:"102",type:"vente",famille:"auto",prix:9000},
 {id:103,titre:"Fixture Kankan",categorieAnnonce:"particulier",pays:"GN",ville:"Kankan",codePostal:"201",latitude:"10.38",longitude:"-9.31",type:"vente",famille:"auto",prix:2500},
 {id:104,titre:"Fixture Paris",categorieAnnonce:"particulier",pays:"FR",ville:"Paris",codePostal:"75001",latitude:"48.85",longitude:"2.35",type:"vente",famille:"auto",prix:5000},
 {id:105,titre:"Fixture location Conakry",categorieAnnonce:"professionnelle",pays:"GN",ville:"Conakry",codePostal:"101",latitude:"9.54",longitude:"-13.65",type:"location",famille:"auto",prixJour:35},
 {id:106,titre:"Fixture moto Conakry",categorieAnnonce:"particulier",pays:"GN",ville:"Conakry",codePostal:"101",latitude:"9.52",longitude:"-13.66",type:"vente",famille:"moto",prix:350},
];
let browser;
const queries=[];
async function launch(){return chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});}
async function setup(width, profile=null, chosen=null, geo="prompt", origin="manual") {
 const ctx=await browser.newContext({viewport:{width,height:844},locale:"fr-FR"});
 await ctx.addInitScript(({profile,chosen,geo,origin})=>{
   if(profile)localStorage.setItem("mkapms_token","fixture-token");if(chosen){localStorage.setItem("mkapms_country",chosen);localStorage.setItem("mkapms_country_origin",origin)}
   let calls=0;Object.defineProperty(window,"fixtureGeoCalls",{get:()=>calls});
   Object.defineProperty(navigator,"permissions",{value:{query:async()=>({state:geo})}});
   Object.defineProperty(navigator,"geolocation",{value:{getCurrentPosition:(ok,fail)=>{calls++;if(geo==="denied")fail({code:1});else ok({coords:{latitude:9.53721,longitude:-13.67729,accuracy:40}});}}});
 }, {profile,chosen,geo,origin});
 const p=await ctx.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));
 await p.addInitScript(()=>sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1"));
 await p.route("**/*",route=>route.request().url().startsWith(base+"/")?route.continue():route.abort());
 await p.route("**/api/trpc/**",async route=>{
  const u=new URL(route.request().url()),ns=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
  const results=ns.map((m,i)=>{
   const a=inputs[i]?.json??inputs.json??{};queries.push([m,a]);let json;
   if(m==="auth.me")json=profile;
   else if(m==="currency.rates")json={rates:{EUR:1,GNF:10000},live:false};
   else if(m==="resilience.acces")json={open:true};
   else if(m==="annonces.list") {
     // Intentionally append a foreign and another town result: the homepage
     // must fail closed even if an old response or malformed data is received.
     const items=rows.filter(r=>(!a.pays||r.pays===a.pays)&&(!a.ville||r.ville===a.ville)&&(!a.codePostal||(r.codePostal||"").startsWith(a.codePostal))&&(!a.type||r.type===a.type)&&(!a.famille||r.famille===a.famille)&&(!a.categorieAnnonce||r.categorieAnnonce===a.categorieAnnonce)&&(!a.boosted||r.boosted)&&(!a.selectionMka||r.selectionMka));
     json={items:a.proximite?[...items,rows[2],rows[3],rows[4]]:a.pays==="GN"&&a.ville==="Conakry"&&!a.codePostal?[...items,rows[3],rows[4]]:items,total:items.length};
   }
   else if(m==="annonces.facettes")json={pays:[{valeur:"GN",n:6},{valeur:"FR",n:1}],villes:[...new Set(rows.filter(r=>!a.pays||r.pays===a.pays).map(r=>r.ville))].map(valeur=>({valeur,n:1})),couleurs:[],marques:[],categories:[]};
   else if(m==="meta.legal")json=null;
   else return {error:{json:{message:"fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:m}}}};
   return {result:{data:{json}}};
  });
  await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?results:results[0])});
 });
 await p.goto(base,{waitUntil:"domcontentloaded"});
 await p.getByTestId("home-market-zone").waitFor({timeout:90000});
 return {ctx,p,errors};
}
try{
 for(const width of (process.env.QA_WIDTHS||"320,390,768,1440").split(",").map(Number)){
  browser=await launch();
  const {ctx,p,errors}=await setup(width);
  const scope=p.getByTestId("home-market-zone");
  const badge=scope.getByRole("button",{name:/Zone d’annonces :/});
  const open=()=>badge.click();
  const apply=async()=>{await scope.getByRole("button",{name:"Afficher les annonces"}).click();assert.equal(await badge.getAttribute("aria-expanded"),"false");};
  assert.equal(await badge.getAttribute("aria-expanded"),"false");
  assert.equal(await badge.textContent(),"Ville");
  assert.equal(await scope.getByRole("dialog").count(),0);
  assert((await scope.boundingBox()).height<=32);
  assert.equal(await p.getByTestId("home-intelligent-search").getByTestId("home-market-zone").count(),1);
  await open();assert.equal(await scope.getByRole("dialog").count(),1);await p.keyboard.press("Escape");
  assert.equal(await badge.getAttribute("aria-expanded"),"false");assert(await badge.evaluate(e=>document.activeElement===e));
  await open();await scope.getByRole("button",{name:"Fermer la zone d’annonces"}).click();
  assert.equal(await badge.getAttribute("aria-expanded"),"false");
  await open();
  await p.locator('[data-home-annonce="104"]').waitFor(); // world explicitly shown on guest, not guessed FR
  assert.equal(await scope.getByLabel("Pays des annonces").inputValue(),"");
  assert.equal(await scope.getByLabel("Ville des annonces").inputValue(),"");
  assert.equal(await scope.getByLabel("Ville des annonces").getAttribute("placeholder"),"Ville");
  assert(await scope.getByLabel("Ville des annonces").isEnabled());assert(await scope.getByLabel("Code postal des annonces").isEnabled());
  await scope.getByLabel("Ville des annonces").fill("Paris");await apply();
  await p.waitForFunction(()=>document.querySelectorAll("[data-home-annonce]").length===1);
  assert(queries.some(([m,a])=>m==="annonces.list"&&!a.pays&&a.ville==="Paris"&&a.villeExacte));
  await open();await scope.getByLabel("Ville des annonces").fill("");await apply();await p.waitForFunction(()=>document.querySelectorAll("[data-home-annonce]").length===7);await open();
  assert.equal(await p.evaluate(()=>window.fixtureGeoCalls),0);
  assert.equal(await p.locator("[data-home-annonce]").count(),7);
  assert.equal(await p.locator("[data-home-annonce='100']").getAttribute("href"),"/acheter/mkapms-officiel/vehicule/100");
  assert.equal(await p.locator("[data-home-annonce='101']").getAttribute("href"),"/acheter/professionnel/vehicule/101");
  assert.equal(await p.locator("[data-home-annonce='105']").getAttribute("href"),"/louer/pro/vehicule/105");
  assert(!/STOCK OFFICIEL|ANNONCES BOOSTÉES|ANNONCES PREMIUM|DEMO \/ TEST/i.test(await p.locator(".mka-marketplace-home").innerText()));
  assert(queries.some(([m,a])=>m==="annonces.list"&&a.boosted===true&&!a.pays));
  await scope.getByLabel("Pays des annonces").selectOption("GN");
  assert.equal(await p.locator("[data-home-annonce]").count(),7); // draft does not change current results
  await apply();
  await p.waitForFunction(()=>document.querySelectorAll("[data-home-annonce]").length===6);
  assert.equal(await badge.textContent(),"Ville"); // country stays applied but isn't repeated on the chip
  await open();await scope.getByLabel("Villes des annonces").selectOption("Conakry");assert.equal(await scope.getByLabel("Code postal des annonces").inputValue(),"");await apply();
  await p.waitForFunction(()=>document.querySelectorAll("[data-home-annonce]").length===5);
  assert.equal(await badge.textContent(),"Conakry");
  assert.equal(await p.locator('[data-home-annonce="104"], [data-home-annonce="103"]').count(),0);
  assert(queries.some(([m,a])=>m==="annonces.list"&&a.pays==="GN"&&a.ville==="Conakry"&&a.villeExacte===true&&a.selectionMka===true));
  const link=p.getByTestId("home-listings-sale").getByRole("link",{name:"Catalogue"});
  assert.equal(await link.getAttribute("href"),"/acheter?resultats=1&type=vente&pays=GN&ville=Conakry&villeExacte=1");
  await open();await scope.getByLabel("Ville des annonces").fill("Dabola");await apply();
  await p.getByTestId("home-listings-sale").getByText("Aucune annonce dans cette zone",{exact:true}).waitFor();
  assert.equal(await p.locator("[data-home-annonce]").count(),0);
  assert.equal(await p.locator(".mka-home-demo").count(),0);
  await p.getByTestId("home-listings-sale").getByRole("button",{name:"Tout le pays : Guinée"}).click();
  await p.waitForFunction(()=>document.querySelectorAll("[data-home-annonce]").length===6);
  await open();await scope.getByLabel("Code postal des annonces").fill("101");await apply();
  await p.waitForFunction(()=>document.querySelectorAll("[data-home-annonce]").length===4);
  assert(queries.some(([m,a])=>m==="annonces.list"&&a.pays==="GN"&&a.codePostal==="101"));
  assert.equal(await badge.textContent(),"101");
  await open();await scope.getByRole("button",{name:"Me localiser"}).click();
  await scope.getByText("Position approximative (coordonnées arrondies)",{exact:false}).waitFor();
  await p.waitForFunction(()=>document.querySelectorAll("[data-home-annonce]").length===4);
  assert.equal(await p.locator('[data-home-annonce="102"], [data-home-annonce="103"], [data-home-annonce="104"]').count(),0);
  assert(queries.some(([m,a])=>m==="annonces.list"&&a.pays==="GN"&&a.proximite?.latitude===9.54&&a.proximite?.longitude===-13.68&&a.proximite?.radiusKm===50));
  assert.equal(await badge.textContent(),"Autour de moi");
  assert.equal(await p.evaluate(()=>window.fixtureGeoCalls),1);
  assert(!JSON.stringify(await p.evaluate(()=>({...localStorage}))).includes("-13.68"));
  await scope.getByRole("button",{name:"Revenir au filtre manuel"}).click();
  await p.waitForFunction(()=>document.querySelectorAll("[data-home-annonce]").length===6);
  await scope.getByLabel("Pays des annonces").selectOption("");await apply();
  await p.waitForFunction(()=>document.querySelectorAll("[data-home-annonce]").length===7);
  assert.equal(await badge.textContent(),"Ville");
  assert.equal(await badge.getAttribute("aria-label"),"Zone d’annonces : Toutes les destinations");
  assert(!(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2)),width+"px overflow");
  assert.deepEqual(errors,[]);
  await ctx.close();await browser.close();browser=undefined;
  console.log(width+"px PASS world, country, exact city, code postal, voluntary GPS, defensive no fallback, paid sources, real route, empty");
 }
 browser=await launch();const profileStart=queries.length;
 const {ctx,p}=await setup(390,{id:808,name:"Profile fixture",email:"test@fixture.invalid",role:"user",accountType:"particulier",country:"GN",city:"Kankan",emailVerified:true});
 await p.locator('[data-home-annonce="103"]').waitFor();await p.waitForFunction(()=>document.querySelectorAll("[data-home-annonce]").length===7);
 const profileScope=p.getByTestId("home-market-zone"),profileBadge=profileScope.getByRole("button",{name:/Zone d’annonces :/});
 assert.equal(await profileBadge.textContent(),"Ville");
 await profileBadge.click();assert.equal(await profileScope.getByLabel("Pays des annonces").inputValue(),"");await profileScope.getByLabel("Pays des annonces").selectOption("GN");
 assert.equal(await profileScope.getByLabel("Ville des annonces").inputValue(),"");
 assert(!queries.slice(profileStart).some(([m,a])=>m==="annonces.list"&&a.ville==="Kankan"),"profile town must not scope the homepage automatically");
 await profileScope.getByRole("button",{name:"Utiliser la ville de mon profil"}).click();
 assert.equal(await profileScope.getByLabel("Ville des annonces").inputValue(),"Kankan");
 assert.equal(await p.locator("[data-home-annonce]").count(),7);
 await profileScope.getByRole("button",{name:"Afficher les annonces"}).click();await p.waitForFunction(()=>document.querySelectorAll("[data-home-annonce]").length===1);
 assert.equal(await profileBadge.textContent(),"Kankan");
 await ctx.close();console.log("PASS account country and town only after explicit selection");
 const belloyStart=queries.length;
 const belloy=await setup(390,{id:809,name:"Belloy fixture",email:"test@fixture.invalid",role:"user",accountType:"particulier",country:"FR",city:"Belloy-en-France"});
 await belloy.p.locator('[data-home-annonce="104"]').waitFor();
 const belloyScope=belloy.p.getByTestId("home-market-zone"),belloyBadge=belloyScope.getByRole("button",{name:/Zone d’annonces :/});
 assert.equal(await belloyBadge.textContent(),"Ville");
 await belloyBadge.click();assert.equal(await belloyScope.getByLabel("Pays des annonces").inputValue(),"");await belloyScope.getByLabel("Pays des annonces").selectOption("FR");
 assert.equal(await belloyScope.getByLabel("Ville des annonces").inputValue(),"");
 assert(!queries.slice(belloyStart).some(([m,a])=>m==="annonces.list"&&a.ville==="Belloy-en-France"));
 await belloyScope.getByRole("button",{name:"Utiliser la ville de mon profil"}).click();
 assert.equal(await belloyScope.getByLabel("Ville des annonces").inputValue(),"Belloy-en-France");
 await belloyScope.getByRole("button",{name:"Afficher les annonces"}).click();
 await belloy.p.getByTestId("home-listings-sale").getByText("Aucune annonce dans cette zone",{exact:true}).waitFor();
 assert.equal(await belloyBadge.textContent(),"Belloy-en-France");
 await belloy.ctx.close();console.log("PASS Belloy and profile country only if explicitly chosen");
 const granted=await setup(390,null,null,"granted");
 assert.equal(await granted.p.getByTestId("home-market-zone").getByRole("dialog").count(),0);
 assert.equal(await granted.p.evaluate(()=>window.fixtureGeoCalls),0,"even previously granted GPS must be explicitly requested");
 const firstHint=granted.p.getByTestId("destination-first-visit");await firstHint.waitFor();
 await firstHint.getByRole("button",{name:"Utiliser ma position"}).click();
 assert.equal(await firstHint.count(),0,"invitation dismissed after affirmative tap");
 await granted.p.getByTestId("home-market-zone").getByText("Position approximative (coordonnées arrondies)",{exact:false}).waitFor();
 await granted.p.waitForFunction(()=>document.querySelectorAll("[data-home-annonce]").length===4);
 assert.equal(await granted.p.evaluate(()=>window.fixtureGeoCalls),1);
 await granted.p.reload();await granted.p.getByTestId("home-market-zone").waitFor();
 assert.equal(await granted.p.getByTestId("destination-first-visit").count(),0,"device preference persists across reload");
 assert.equal(await granted.p.evaluate(()=>window.fixtureGeoCalls),0,"reload does not read GPS");
 await granted.ctx.close();console.log("PASS previously granted GPS still requires an affirmative tap; first-entry invitation remains dismissed");
 const draftGps=await setup(390,null,"FR","prompt","manual");
 const draftScope=draftGps.p.getByTestId("home-market-zone");
 await draftGps.p.locator('[data-home-annonce="104"]').waitFor();
 await draftScope.getByRole("button",{name:/Zone d’annonces :/}).click();
 assert.equal(await draftScope.getByLabel("Pays des annonces").inputValue(),"FR");
 await draftScope.getByLabel("Pays des annonces").selectOption("GN");
 assert(await draftGps.p.locator('[data-home-annonce="104"]').isVisible());
 const queryStart=queries.length;
 await draftScope.getByRole("button",{name:"Me localiser"}).click();
 await draftScope.getByText("Position approximative (coordonnées arrondies)",{exact:false}).waitFor();
 await draftGps.p.locator('[data-home-annonce="100"]').waitFor();
 assert(queries.slice(queryStart).some(([m,a])=>m==="annonces.list"&&a.pays==="GN"&&a.proximite?.latitude===9.54&&a.proximite?.longitude===-13.68));
 assert.equal(await draftScope.getByLabel("Pays des annonces").inputValue(),"GN");
 assert.equal(await draftGps.p.locator('[data-home-annonce="104"]').count(),0);
 await draftGps.ctx.close();console.log("PASS FR applied -> GN draft -> GPS scopes GN, does not use former country");
 const draftDenied=await setup(390,null,"FR","denied","manual");
 const deniedScope=draftDenied.p.getByTestId("home-market-zone");
 await draftDenied.p.locator('[data-home-annonce="104"]').waitFor();
 await deniedScope.getByRole("button",{name:/Zone d’annonces :/}).click();
 await deniedScope.getByLabel("Pays des annonces").selectOption("GN");
 await deniedScope.getByRole("button",{name:"Me localiser"}).click();
 await deniedScope.getByText("Position refusée ou indisponible.",{exact:false}).waitFor();
 assert(await deniedScope.getByRole("button",{name:/Zone d’annonces : France/}).isVisible());
 assert(await draftDenied.p.locator('[data-home-annonce="104"]').isVisible());
 await draftDenied.ctx.close();console.log("PASS FR applied -> GN draft -> denied GPS leaves applied France");
 const denied=await setup(390,null,"FR","denied","automatic");
 await denied.p.locator('[data-home-annonce="100"]').waitFor();
 await denied.p.getByTestId("home-market-zone").getByRole("button",{name:/Zone d’annonces :/}).click();
 assert.equal(await denied.p.getByTestId("home-market-zone").getByLabel("Pays des annonces").inputValue(),"");
 assert.equal(await denied.p.evaluate(()=>window.fixtureGeoCalls),0);
 await denied.p.getByTestId("home-market-zone").getByRole("button",{name:"Me localiser"}).click();
 await denied.p.getByText("Position refusée ou indisponible.",{exact:false}).waitFor();
 assert.equal(await denied.p.getByTestId("home-market-zone").getByLabel("Pays des annonces").inputValue(),"");
 await denied.ctx.close();console.log("PASS automatic guessed language/device country ignored, denied GPS retains manual/world");
} finally{await browser?.close();}
