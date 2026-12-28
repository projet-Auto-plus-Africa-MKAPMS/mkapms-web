/** Local published announcement fixtures; never contacts production or mutates data. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5197";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const useWebkit=process.env.QA_ENGINE==="webkit";
const fixtures=[];
for(const [type,count,pays] of [["vente",4,"FR"],["location",4,"FR"],["vente",1,"DE"],["location",1,"DE"]]){
 for(let j=0;j<count;j++)fixtures.push({id:fixtures.length+1,titre:`Fixture ${type} ${pays} ${j+1}`,marque:"Fixture",modele:"Test",type,status:"publiee",prix:String(1000+j),prixJour:j===2?null:String(10+j),prixSemaine:String(50+j),pays,devise:j===3?"USD":"EUR",categorieAnnonce:"particulier",photoPrincipale:null,annee:2020,equipements:j===0?["GPS"]:[]});
}
const browser=await (useWebkit?webkit:chromium).launch(useWebkit?{headless:true}:{executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
async function setup(width,role=null){
 const ctx=await browser.newContext({viewport:{width,height:844},locale:"fr-FR"});
 await ctx.addInitScript(active=>{if(active)localStorage.setItem("mkapms_token","fixture-comparator");localStorage.setItem("mkapms_install_dismissed",String(Date.now()));},role!==null);
 const page=await ctx.newPage(),errors=[],calls=[];
 page.on("pageerror",e=>errors.push(e.message));
 await page.route("**/*",route=>route.request().url().startsWith(base+"/")?route.continue():route.abort());
 await page.route("**/api/trpc/**",async route=>{
  const u=new URL(route.request().url()),ns=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
  const results=ns.map((m,i)=>{
   const a=inputs[i]?.json??inputs.json??{};calls.push([m,a]);let json;
   if(m==="auth.me")json=role?{id:100,name:"Compte fixture",role,accountType:"professionnel",email:"fixture@example.invalid"}:null;
   else if(m==="voEspaces.acces")json={autorise:role==="pro",espace:role==="pro"?"pro":"particulier"};
   else if(m==="currency.rates")json={rates:{EUR:1},live:false};
   else if(m==="resilience.acces")json={open:true};
   else if(m==="annonces.list"){
    const rows=fixtures.filter(r=>(!a.type||r.type===a.type)&&(!a.pays||r.pays===a.pays)&&(!a.q||r.titre.toLowerCase().includes(a.q.toLowerCase())));
    const offset=a.offset||0;json={items:rows.slice(offset,offset+(a.limit||24)),total:rows.length};
   }else if(m==="meta.legal")json=null;
   else if(m.includes("notifications"))json=[];
   else return {error:{json:{message:"fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:m}}}};
   return {result:{data:{json}}};
  });
  await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?results:results[0])});
 });
 return {ctx,page,errors,calls};
}
try{
 for(const width of (process.env.QA_WIDTHS||(useWebkit?"390":"320,390,768,1440")).split(",").map(Number)){
  const {ctx,page,errors}=await setup(width);
  for(const [type,path] of [["vente","/comparateur"],["location","/louer/comparateur"]]){
   await page.goto(base+path,{waitUntil:"domcontentloaded"});
   const table=page.getByRole("region",{name:"Tableau comparatif"});
   await table.waitFor({timeout:90000});await page.getByText("Votre sélection (2/4)",{exact:true}).waitFor();
   await table.getByText(`Fixture ${type} FR 1`,{exact:true}).waitFor();
   assert((await table.getByRole("link",{name:"Voir la fiche"}).first().getAttribute("href")).startsWith(type==="vente"?"/acheter/":"/louer/"));
   const add=page.getByRole("button",{name:"Ajouter",exact:true});
   await add.click();
   for(const j of [3,4])await page.getByRole("button",{name:new RegExp(`Fixture ${type} FR ${j}`)}).click();
   await page.getByText("Votre sélection (4/4)",{exact:true}).waitFor();
   assert(await add.isDisabled());
   assert(!(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2)),width+" overflow");
   if(width<=390)assert(await table.evaluate(el=>el.scrollWidth>el.clientWidth));
   assert.equal(await table.locator(".text-emerald-800").count(),0,"mixed currencies cannot be ranked");
   await page.getByRole("button",{name:`Retirer Fixture ${type} FR 3`,exact:true}).click();
   await page.getByText("Votre sélection (3/4)",{exact:true}).waitFor();
   await page.getByLabel("Pays des annonces").selectOption("DE");
   await page.getByText("Votre sélection (1/4)",{exact:true}).waitFor();
   await page.getByLabel("Pays des annonces").selectOption("GN");
   await page.getByText(/Aucune annonce publiée trouvée/).waitFor();
   await page.getByText("Votre sélection (0/4)",{exact:true}).waitFor();
  }
  assert.deepEqual(errors,[]);
  await ctx.close();console.log((useWebkit?"WebKit":"Chromium")+" "+width+" PASS sale/rent 0/1/2/4, mobile overflow, canonical links and currency");
 }
 const guest=await setup(390);
 await guest.page.goto(base+"/vente/comparaison");await guest.page.getByRole("heading",{name:"Espace VO professionnel"}).waitFor();assert(!guest.calls.some(([m])=>m==="annonces.list"));
 await guest.ctx.close();
 const pro=await setup(390,"pro");
 await pro.page.goto(base+"/vente/comparaison");await pro.page.getByRole("region",{name:"Tableau comparatif"}).waitFor({timeout:90000});
 await pro.page.getByText("Votre sélection (2/4)",{exact:true}).waitFor();
 assert(await pro.page.getByRole("link",{name:"Voir la fiche"}).first().isVisible());
 assert(pro.calls.some(([m,a])=>m==="annonces.list"&&a.type==="vente"));
 await pro.ctx.close();
 console.log("PASS protected VO entry retains access gate and uses real sale comparator");
}finally{await browser.close();}

