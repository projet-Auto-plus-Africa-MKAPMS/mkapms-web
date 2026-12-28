/** Real MAIN homepage with synthetic read-only fixtures, no real data or transactions. */
import assert from "node:assert/strict";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5284";
const origin=new URL(base).origin;
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const rows=[
 ...Array.from({length:32},(_,i)=>({id:1000+i,titre:`Fixture vente ${i+1}`,type:"vente",famille:"auto",prix:7500+i,boosted:i===0,selectionMka:i===0,categorieAnnonce:i===0?"officielle":i%2===0?"professionnelle":"particulier"})),
 ...Array.from({length:18},(_,i)=>({id:2000+i,titre:`Fixture location ${i+1}`,type:"location",famille:"auto",prixJour:35+i,categorieAnnonce:"professionnelle"})),
 ...Array.from({length:14},(_,i)=>({id:3000+i,titre:`Fixture moto ${i+1}`,type:"vente",famille:"moto",prix:1000+i,categorieAnnonce:"particulier"})),
].map(r=>({...r,pays:"GN",ville:"Conakry",codePostal:"101"}));
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
try{
 for(const [width,populated] of [[320,false],[320,true],[390,true],[768,true],[1440,true]]){
   const page=await browser.newPage({viewport:{width,height:844},reducedMotion:"reduce"});
 await page.addInitScript(()=>sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1"));
   try{
    await page.addInitScript(()=>{localStorage.setItem("mkapms_country","GN");localStorage.setItem("mkapms_country_origin","manual");Object.defineProperty(navigator,"permissions",{value:{query:async()=>({state:"prompt"})}});});
    await page.route("**/*",route=>route.request().url().startsWith(origin+"/")?route.continue():route.abort());
    const queries=[];
    await page.route("**/api/trpc/**",async route=>{
      const u=new URL(route.request().url()),names=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
      const results=names.map((method,i)=>{
        const a=inputs[i]?.json??inputs.json??{};
        if(method==="annonces.list")queries.push(a);
        const matches=method==="annonces.list"&&populated?rows.filter(r=>(!a.pays||r.pays===a.pays)&&(!a.type||r.type===a.type)&&(!a.famille||r.famille===a.famille)&&(!a.categorieAnnonce||r.categorieAnnonce===a.categorieAnnonce)&&(!a.boosted||r.boosted)&&(!a.selectionMka||r.selectionMka)):[]; 
        const items=matches.slice(0,a.limit||10);
        if(items.length&&a.pays==="GN")items.push({...rows[0],id:99,pays:"FR",ville:"Paris"}); // defensive no cross-market result
        const json=method==="annonces.list"?{items,total:matches.length}:method==="annonces.facettes"?{pays:[],villes:[],couleurs:[]}:method==="currency.rates"?{rates:{EUR:1,GNF:10000},live:false}:method==="auth.me"?null:method==="resilience.acces"?{open:true}:[];
        return {result:{data:{json}}};
      });
      await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?results:results[0])});
    });
    await page.goto(base,{waitUntil:"domcontentloaded",timeout:90000});
    const sale=page.getByTestId("home-listings-sale");await sale.waitFor({timeout:90000});
    if(!populated){
      await sale.getByText("Aucune annonce dans cette zone",{exact:true}).waitFor();
      assert.equal(await page.locator("[data-home-annonce]").count(),0);
      assert.equal(await page.locator('[data-testid^="home-listings-extra-"]').count(),0);
    }else{
      await page.waitForFunction(()=>document.querySelectorAll("[data-home-annonce]").length===64,{},{timeout:20000});
      const ids=await page.locator("[data-home-annonce]").evaluateAll(els=>els.map(e=>Number(e.dataset.homeAnnonce)));
      assert.equal(new Set(ids).size,64);
      assert.deepEqual([...ids].sort((a,b)=>a-b),rows.map(r=>r.id).sort((a,b)=>a-b));
      assert.equal(await sale.locator("[data-home-annonce]").count(),8);
      assert.equal(await page.getByTestId("home-listings-more").locator("[data-home-annonce]").count(),8);
      assert.equal(await page.getByTestId("home-listings-rental").locator("[data-home-annonce]").count(),8);
      assert.equal(await page.getByTestId("home-listings-moto").locator("[data-home-annonce]").count(),8);
      assert((await page.locator('[data-testid^="home-listings-extra-"]').count())>=4);
      const grids=await page.locator(".mka-home-listings-grid").evaluateAll(gs=>gs.map(g=>({cols:getComputedStyle(g).gridTemplateColumns.split(" ").length,width:g.clientWidth,scroll:g.scrollWidth,n:g.children.length})));
      assert(grids.every(g=>g.cols===(width>=1024?4:width>=640?3:2)&&g.scroll<=g.width+1&&g.n>0&&g.n<=8));
      assert(queries.some(a=>a.type==="vente"&&a.limit===32&&a.pays==="GN"));
      assert(queries.some(a=>a.type==="location"&&a.limit===24&&a.pays==="GN"));
      assert.equal(await page.locator('[data-home-annonce="99"]').count(),0);
      assert.equal(await page.locator('[data-home-annonce="1000"]').getAttribute("href"),"/acheter/mkapms-officiel/vehicule/1000");
    }
    assert.equal(await page.getByTestId("home-video-hero").count(),1);
    assert.equal(await page.getByTestId("home-univers-rail").count(),1);
    assert.equal(await page.getByTestId("home-rewards-banner").count(),1);
    console.log(width,"PASS",populated?"64 unique fixtures, multirow 8 cards max, strict zone, direct detail":"no fictitious cards or empty extra sections");
   }finally{await page.close();}
 }
}finally{await browser.close();}
