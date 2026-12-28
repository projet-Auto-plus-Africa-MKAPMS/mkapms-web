/** Browser QA with local fixtures; no real records, payments or support submission. */
import assert from "node:assert/strict";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5203";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const rows=[
 {id:901,categorie:"berline",carburant:"hybride",boite:"automatique",places:7,prix:"1000"},
 {id:902,categorie:"citadine",carburant:"electrique",boite:"manuelle",places:4,prix:"2000"},
 {id:903,categorie:"suv",carburant:"hybride_rechargeable",boite:"semi_automatique",places:5,prix:"3000"}
].map(v=>({...v,titre:"Fixture "+v.id,marque:"Fixture",modele:v.categorie,type:"vente",pays:"GN",ville:"Conakry",devise:"EUR",famille:"auto"}));
let browser;const calls=[];
try {
 for(const width of [320,390,1440]){
   browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
   const ctx=await browser.newContext({viewport:{width,height:844},locale:"fr-FR",reducedMotion:"reduce"});
   const p=await ctx.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));
 await p.addInitScript(()=>sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1"));
   await p.route("**/*",route=>route.request().url().startsWith(base+"/")?route.continue():route.abort());
   await p.route("**/api/trpc/**",async route=>{
     const u=new URL(route.request().url()),ns=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
     const res=ns.map((m,i)=>{
       const a=inputs[i]?.json??inputs.json??{};calls.push([m,a]);let json;
       if(m==="auth.me")json=null;
       else if(m==="currency.rates")json={rates:{EUR:1},live:false};
       else if(m==="resilience.acces")json={open:true};
       else if(m==="annonces.list"){
         const seller=a.categorieAnnonce;
         const items=rows.filter(v=>(!a.categorie||v.categorie===a.categorie)&&(!a.carburant||v.carburant===a.carburant)&&(!a.carburants?.length||a.carburants.includes(v.carburant))&&(!a.places||a.places===v.places)&&(!a.pays||v.pays===a.pays)&&(!a.ville||v.ville===a.ville)).map(v=>({...v,categorieAnnonce:seller,vendeurType:seller==="particulier"?"particulier":"professionnel"}));
         json={items,total:items.length};
       }else if(m==="meta.legal")json=null;
       else return {error:{json:{message:"fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:m}}}};
       return {result:{data:{json}}};
     });
     await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?res:res[0])});
   });
   for(const [path,seller] of [["particulier","particulier"],["professionnel","professionnelle"],["mkapms-officiel","officielle"]]){
    await p.goto(base+"/acheter/"+path+"?pays=GN&ville=Conakry",{waitUntil:"domcontentloaded"});
    const q=p.getByTestId("seller-quick-filters");await q.waitFor({timeout:30000});
    const card=p.getByTestId("achat-vehicle-card");
    await card.first().waitFor();assert.equal(await card.count(),3);
    assert(await card.filter({hasText:"Fixture 902"}).getByText("Manuelle",{exact:true}).isVisible());
    assert(await card.filter({hasText:"Fixture 903"}).getByText("Semi-automatique",{exact:true}).isVisible());
    // On load and while editing a draft, no automatic result scroll occurs.
    await p.evaluate(()=>{window.fixtureResultScrolls=0;const native=Element.prototype.scrollIntoView;Element.prototype.scrollIntoView=function(...args){if(this.id==="achat-results")window.fixtureResultScrolls++;return native.apply(this,args);};});
    const toggle=p.getByTestId("achat-search").getByRole("button",{name:/Rechercher un véhicule/});
    assert.equal(await toggle.getAttribute("aria-expanded"),"false");await toggle.click();
    await p.getByLabel("Marque, modèle ou référence").fill("draft");assert.equal(await p.evaluate(()=>window.fixtureResultScrolls),0);
    await q.getByRole("button",{name:"Citadines"}).click();
    await p.waitForFunction(()=>document.querySelectorAll('[data-testid="achat-vehicle-card"]').length===1);assert.equal(await card.first().getAttribute("data-annonce-id"),"902");
    await p.waitForFunction(()=>window.fixtureResultScrolls>=1);
    assert(calls.some(([m,a])=>m==="annonces.list"&&a.categorieAnnonce===seller&&a.categorie==="citadine"&&a.pays==="GN"&&a.ville==="Conakry"));
    await q.getByRole("button",{name:"Citadines"}).click();await p.waitForFunction(()=>document.querySelectorAll('[data-testid="achat-vehicle-card"]').length===3);
    await q.getByRole("button",{name:"Hybrides"}).click();await p.waitForFunction(()=>document.querySelectorAll('[data-testid="achat-vehicle-card"]').length===2);
    assert(calls.some(([m,a])=>m==="annonces.list"&&a.categorieAnnonce===seller&&a.carburants?.includes("hybride_rechargeable")&&a.carburants.includes("hybride")));
    await q.getByRole("button",{name:"Électriques"}).click();await p.waitForFunction(()=>document.querySelectorAll('[data-testid="achat-vehicle-card"]').length===1);
    assert.equal(await card.first().getAttribute("data-annonce-id"),"902");
    assert(calls.some(([m,a])=>m==="annonces.list"&&a.categorieAnnonce===seller&&a.carburant==="electrique"&&!a.carburants));
    await q.getByRole("button",{name:"Électriques"}).click();
    await p.waitForFunction(()=>document.querySelectorAll('[data-testid="achat-vehicle-card"]').length===3);
    await q.getByRole("button",{name:"7 places"}).click();
    await p.waitForFunction(()=>document.querySelectorAll('[data-testid="achat-vehicle-card"]').length===1);
    assert.equal(await card.first().getAttribute("data-annonce-id"),"901");
    assert(!(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2)),width+" overflow");
    assert.deepEqual(errors,[]);
   }
   await p.goto(base+"/acheter/camions-engins",{waitUntil:"domcontentloaded"});
   const aid=p.getByRole("link",{name:"Signaler une catégorie au centre d’aide"});
   await aid.waitFor();assert.equal(await aid.getAttribute("href"),"/aide?topic=achat&motif=question#contact");
   await ctx.close();await browser.close();browser=undefined;
   console.log(width+"px PASS all three seller portals, actual transmission, category/energy/place quick filters, click-only scroll, aid link");
 }
} finally{await browser?.close();}
