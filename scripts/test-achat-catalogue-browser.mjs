import assert from "node:assert/strict";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5198";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const rows=[
 ["berline","auto","officielle","Voiture officielle fixture","GN","Conakry"],
 ["scooter","moto","particulier","Scooter fixture","GN","Conakry"],
 ["utilitaire","auto","professionnelle","Utilitaire fixture","GN","Kankan"],
 ["camion","auto","professionnelle","Camion fixture","FR","Paris"],
 ["minibus","auto","particulier","Minibus fixture","GN","Conakry"],
 ["pelleteuse","engin","professionnelle","Pelleteuse fixture","GN","Conakry"],
 ["camping-car","auto","particulier","Camping-car fixture","GN","Conakry"],
].map(([categorie,famille,categorieAnnonce,titre,pays,ville],i)=>({id:900+i,categorie,famille,categorieAnnonce,titre,pays,ville,etat:"occasion",type:"vente",prix:String(1000+i*100),devise:"EUR",marque:"Fixture",modele:categorie,photoPrincipale:null,vendeurType:categorieAnnonce==="particulier"?"particulier":"professionnel"}));
const calls=[];
let browser;
const launch=()=>chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
async function setup(width){
 const ctx=await browser.newContext({viewport:{width,height:844},locale:"fr-FR"});
 const p=await ctx.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));
 await p.route("**/*",route=>route.request().url().startsWith(base+"/")?route.continue():route.abort());
 await p.route("**/api/trpc/**",async route=>{
  const u=new URL(route.request().url()),ns=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
  const results=ns.map((m,i)=>{
   const a=inputs[i]?.json??inputs.json??{};calls.push([m,a]);let json;
   if(m==="auth.me")json=null;
   else if(m==="currency.rates")json={rates:{EUR:1},live:false};
   else if(m==="resilience.acces")json={open:true};
   else if(m==="annonces.list"){
     const source=a.q==="pagination"?Array.from({length:25},(_,j)=>({...rows[0],id:1000+j,titre:"Pagination "+j})):rows;
     let list=source.filter(r=>(!a.pays||r.pays===a.pays)&&(!a.ville||r.ville===a.ville)&&(!a.type||r.type===a.type)&&(!a.categories||a.categories.includes(r.categorie))&&(!a.categorie||r.categorie===a.categorie)&&(!a.famille||r.famille===a.famille)&&(!a.categorieAnnonce||r.categorieAnnonce===a.categorieAnnonce)&&(!a.etat||r.etat===a.etat)&&(!a.q||a.q==="pagination"||r.titre.toLowerCase().includes(a.q.toLowerCase())));
     json={items:list.slice(a.offset||0,(a.offset||0)+(a.limit||24)),total:list.length};
   } else if(m==="meta.legal")json=null;
   else return {error:{json:{message:"fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:m}}}};
   return {result:{data:{json}}};
  });
  await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?results:results[0])});
 });
 return {ctx,p,errors};
}
try{
 for(const width of (process.env.QA_WIDTHS||"320,390,768,1440").split(",").map(Number)){
  browser=await launch();const {ctx,p,errors}=await setup(width);
  await p.goto(base+"/acheter",{waitUntil:"domcontentloaded"});
  await p.getByTestId("achat-vehicle-card").first().waitFor({timeout:90000});
  assert.equal(await p.getByTestId("achat-vehicle-card").count(),7);
  assert(!/120 000|4,8\/5|remboursé sous 14 jours/.test(await p.locator("body").innerText()));
  assert.equal(await p.getByTestId("achat-vehicle-card").filter({hasText:"Voiture officielle fixture"}).getAttribute("href"),"/acheter/mkapms-officiel/vehicule/900");
  await p.getByRole("button",{name:"Engins et machines",exact:true}).click();
  await p.getByTestId("achat-vehicle-card").filter({hasText:"Pelleteuse fixture"}).waitFor();
  assert.equal(await p.getByTestId("achat-vehicle-card").count(),1);
  assert(calls.some(([m,a])=>m==="annonces.list"&&a.categories?.includes("pelleteuse")&&a.type==="vente"));
  await p.getByLabel("Pays",{exact:true}).selectOption("GN");
  await p.getByLabel("Ville",{exact:true}).fill("Kankan");
  await p.getByLabel("Ville exacte uniquement").check();
  await p.getByRole("button",{name:"Rechercher",exact:true}).click();
  await p.getByText("Aucun véhicule ne correspond à votre recherche.",{exact:true}).waitFor();
  assert.equal(await p.getByTestId("achat-vehicle-card").count(),0);
  assert(calls.some(([m,a])=>m==="annonces.list"&&a.pays==="GN"&&a.ville==="Kankan"&&a.villeExacte===true));
  assert(await p.getByRole("heading",{name:"Préparer votre achat"}).isVisible());
  assert(!(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2)),width+" overflow");
  assert.deepEqual(errors,[]);
  await ctx.close();await browser.close();browser=undefined;
  console.log(width+"px PASS catalogue, engins, local empty, guide/link");
 }
 browser=await launch();const {ctx,p}=await setup(390);
 for(const [route,title] of [
  ["particulier","Scooter fixture"],["professionnel","Pelleteuse fixture"],["mkapms-officiel","Voiture officielle fixture"],["moto","Scooter fixture"],["utilitaires","Utilitaire fixture"],["camions","Camion fixture"],["minibus","Minibus fixture"],["camions-engins","Pelleteuse fixture"],["vtc-taxi","Voiture officielle fixture"]
 ]){
  await p.goto(base+"/acheter/"+route,{waitUntil:"domcontentloaded"});
  await p.getByTestId("achat-vehicle-card").filter({hasText:title}).waitFor();
  assert(!/DEMO|TEST|91 100|59 900/.test(await p.locator("#achat-results").innerText()),route);
 }
 await p.goto(base+"/acheter/promotions",{waitUntil:"domcontentloaded"});await p.getByRole("heading",{name:"Offres promotionnelles vérifiées"}).waitFor();assert.equal(await p.getByTestId("achat-vehicle-card").count(),0);
 await p.goto(base+"/acheter?resultats=1&q=pagination&pays=monde",{waitUntil:"domcontentloaded"});
 await p.getByTestId("achat-vehicle-card").first().waitFor();assert.equal(await p.getByTestId("achat-vehicle-card").count(),24);
 await p.getByRole("button",{name:"Suivant",exact:true}).click();await p.getByText("Pagination 24",{exact:true}).waitFor();assert.equal(await p.getByTestId("achat-vehicle-card").count(),1);
 assert(calls.some(([m,a])=>m==="annonces.list"&&a.offset===24));
 await ctx.close();console.log("PASS all seller/category routes and pagination, promotions truthful");
}finally{await browser?.close();}
