/** Local catalog and image QA with mocked listings; no reservation/payment. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5211";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const engines=[["chromium",chromium,process.env.CHROMIUM_PATH||undefined]];
if(process.env.QA_WEBKIT==="1")engines.push(["webkit",webkit,process.env.WEBKIT_PATH||undefined]);
const listing={id:12345,titre:"FIXTURE location Conakry",type:"location",status:"publiee",categorie:"berline",segmentLocation:"particulier",categorieAnnonce:"professionnelle",ville:"Conakry",pays:"GN",annee:2024,carburant:"hybride",boite:"automatique",places:5,prixJour:"530000",devise:"GNF",photoPrincipale:null};
const modes=["/louer","/louer/particulier","/louer/pro","/louer/vtc-taxi","/louer/utilitaires","/louer/camions","/louer/minibus","/louer/mkapms","/louer/certifies","/location-voiture"];
for(const [engine,browserType,executablePath] of engines){
 const browser=await browserType.launch({executablePath,headless:true,...engine==="chromium"?{args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]}:{}});
 try{
 for(const width of (process.env.QA_WIDTHS||"320,390,1440").split(",").map(Number)){
   const ctx=await browser.newContext({viewport:{width,height:844},locale:"fr-FR",reducedMotion:"reduce"});
   // Refuse optional analytics in this catalogue fixture so the consent panel cannot intercept navigation.
   await ctx.addCookies([{name:"mkapms_audience_v1",value:"no",url:base},{name:"mkapms_search_metrics_v2",value:"no",url:base}]);
   const p=await ctx.newPage(),errors=[],calls=[];
   p.on("pageerror",e=>errors.push(e.message));
   await p.route("**/*",route=>route.request().url().startsWith(base+"/")?route.continue():route.abort());
   await p.route("**/api/trpc/**",async route=>{
     const u=new URL(route.request().url()),ns=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
     const res=ns.map((m,i)=>{
       const a=inputs[i]?.json??inputs.json??{};calls.push([m,a]);let json;
       if(m==="auth.me")json=null;
       else if(m==="currency.rates")json={rates:{EUR:1},live:false};
       else if(m==="resilience.acces")json={open:true};
       else if(m==="annonces.list")json={items:[listing],total:1};
       else if(m==="meta.legal")json=null;
       else return {error:{json:{message:"fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:m}}}};
       return {result:{data:{json}}};
     });
     await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?res:res[0])});
   });
   await p.goto(base+"/louer?pays=GN&ville=Conakry",{waitUntil:"domcontentloaded"});
   const form=p.getByTestId("rental-search"),toggle=form.getByRole("button",{name:/Rechercher une location/});
   await toggle.waitFor({timeout:60000});
   assert.equal(await toggle.getAttribute("aria-expanded"),"false");
   assert.equal(await form.locator("input").count(),0);
   await p.evaluate(()=>document.fonts?.ready);
   const compact=await form.boundingBox();
   assert(compact.height<=81,`${engine} ${width}px collapsed rental search: ${compact.height}px (max 81)`);
   assert(await form.locator(".mka-rental-search-title").evaluate(e=>e.scrollWidth<=e.clientWidth+1&&e.scrollHeight<=e.clientHeight+1),"Search title clipped");
   console.log(engine+" "+width+"px compact search "+compact.height+"px");
   await toggle.click();assert.equal(await toggle.getAttribute("aria-expanded"),"true");
   const dateStart=form.getByLabel("Départ souhaité"),dateEnd=form.getByLabel("Retour souhaité");
   for(const date of [dateStart,dateEnd]){
     assert(await date.isVisible());
     assert(await date.evaluate(e=>{const r=e.getBoundingClientRect(),l=e.closest("label").getBoundingClientRect();return r.left>=l.left-1&&r.right<=l.right+1&&r.right<=innerWidth+1&&r.width>0;}),width+" date input overflow");
   }
   assert(!(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2)),width+" open form overflows screen");
   await dateStart.fill("2027-01-03");await dateEnd.fill("2027-01-03");
   await form.getByRole("button",{name:"Rechercher",exact:true}).click();
   await form.getByRole("alert").waitFor();assert(!p.url().includes("debut="));
   await dateEnd.fill("2027-01-05");await form.getByLabel("Transmission").selectOption("automatique");
   await form.getByLabel("Énergie").selectOption("hybride");await form.getByLabel("GPS",{exact:true}).check();
   await toggle.click();assert.equal(await form.locator("input").count(),0);assert(!p.url().includes("debut="));
   await toggle.click();assert.equal(await dateStart.inputValue(),"2027-01-03");assert.equal(await dateEnd.inputValue(),"2027-01-05");
   await form.getByRole("button",{name:"Rechercher",exact:true}).click();
   await p.waitForURL(/debut=2027-01-03.*fin=2027-01-05/);
   await p.waitForFunction(()=>document.querySelector("a[href*='/louer/particulier/vehicule/12345?debut=2027-01-03&fin=2027-01-05']"));
   assert(calls.some(([m,a])=>m==="annonces.list"&&a.ville==="Conakry"&&a.pays==="GN"&&a.boite==="automatique"&&a.carburant==="hybride"&&a.equipements?.includes("GPS")));
   const url=p.url();await toggle.click();assert.equal(await toggle.getAttribute("aria-expanded"),"false");assert.equal(p.url(),url);
   await toggle.click();assert.equal(await dateEnd.inputValue(),"2027-01-05");assert.equal(await form.getByLabel("Transmission").inputValue(),"automatique");await toggle.click();
   const universe=p.getByTestId("rental-universes");assert.equal(await universe.getByRole("link").count(),7);
   for(const link of await universe.getByRole("link").all()){
     await link.scrollIntoViewIfNeeded();
     const img=link.locator("img");await img.waitFor();
     await img.evaluate(e=>e.decode());assert(await img.evaluate(e=>e.naturalWidth>0));
     assert(await link.evaluate(e=>{const r=e.getBoundingClientRect();return [...e.querySelectorAll("h3,p,img")].every(c=>{const x=c.getBoundingClientRect();return x.left>=r.left-1&&x.right<=r.right+1&&c.scrollWidth<=c.clientWidth+1;});}),width+" universe text or photo clipped");
     assert((await link.getAttribute("href")).startsWith("/louer/"));
   }
   assert.equal(await p.locator("video[src^='/videos/location/loc_hero']").count(),5);
   for(const route of modes.slice(1)){
     await p.goto(base+route+"?pays=GN&ville=Conakry&debut=2027-01-03&fin=2027-01-05",{waitUntil:"domcontentloaded"});
     await toggle.waitFor({timeout:30000});assert.equal(await toggle.getAttribute("aria-expanded"),"false",route);
     await toggle.click();assert.equal(await dateStart.inputValue(),"2027-01-03");
     assert(!(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2)),route+" "+width+" overflow");
     assert(await dateEnd.evaluate(e=>e.getBoundingClientRect().right<=innerWidth+1),route+" date overflow");
     await toggle.click();
   }
   assert.deepEqual(errors,[]);
   assert(!calls.some(([m])=>m==="reservations.requestLocation"));
   await ctx.close();console.log(engine+" "+width+"px PASS all 10 catalog routes, compact toggle, dates, criteria retained, seven loaded illustrations, no clipped text");
 }
 }finally{await browser.close();}
}
