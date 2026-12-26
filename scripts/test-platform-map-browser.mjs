/** Real map page with synthetic, public-projection fixture. All external traffic blocked. */
import assert from "node:assert/strict";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5285";
const origin=new URL(base).origin;
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const rows=[
 {category:"garage",id:1,name:"Garage fixture Conakry",countryCode:"GN",city:"Conakry",lat:9.54,lng:-13.68},
 {category:"boutique",id:2,name:"Pièces fixture Kankan",countryCode:"GN",city:"Kankan",lat:10.38,lng:-9.31},
 {category:"agence",id:3,name:"Agence fixture Paris",countryCode:"FR",city:"Paris",lat:48.85,lng:2.35},
 {category:"garage",id:4,name:"Coordonnées invalides",countryCode:"FR",city:null,lat:120,lng:3},
];
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
try{
 for(const [width,mode] of [[320,"denied"],[390,"granted"],[768,"imprecise"],[1440,"error"]]){
    const page=await browser.newPage({viewport:{width,height:844},reducedMotion:"reduce"});
    try {
      await page.addInitScript(mode=>{
        let calls=0;Object.defineProperty(window,"fixtureGeoCalls",{get:()=>calls});
        Object.defineProperty(navigator,"geolocation",{value:{getCurrentPosition:(ok,fail)=>{calls++;if(mode==="denied")fail({code:1});else ok({coords:{latitude:9.53721,longitude:-13.67729,accuracy:mode==="imprecise"?80_000:40}});}}});
      },mode);
      await page.route("**/*",route=>route.request().url().startsWith(origin+"/")?route.continue():route.abort());
      await page.route("**/api/trpc/**",async route=>{
        const url=new URL(route.request().url()),names=url.pathname.split("/api/trpc/")[1].split(",");
        const results=names.map(method=>method==="platformMap.publicMap"&&mode==="error"?{error:{json:{message:"fixture failure",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:method}}}}:{result:{data:{json:method==="platformMap.publicMap"?rows:method==="auth.me"?null:method==="currency.rates"?{rates:{EUR:1},live:false}:method==="resilience.acces"?{open:true}:[]}}});
        await route.fulfill({contentType:"application/json",body:JSON.stringify(url.searchParams.get("batch")==="1"?results:results[0])});
      });
      await page.goto(base+"/carte",{waitUntil:"domcontentloaded",timeout:90000});
      const map=page.getByTestId("platform-map");await map.waitFor({timeout:90000});
      assert.equal(await page.evaluate(()=>window.fixtureGeoCalls),0);
      assert(await map.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
      if(mode==="error"){await map.getByText("Impossible de charger les établissements.",{exact:false}).waitFor();assert.equal(await map.locator("[data-map-point]").count(),0);console.log(width,"PASS unavailable public map, no invented points");continue;}
      await map.locator('[data-map-point="garage-1"]').waitFor();
      assert.equal(await map.locator("[data-map-point]").count(),3);
      await map.getByText("Fond de carte partiellement ou totalement indisponible.",{exact:false}).waitFor();
      await map.getByLabel("Pays",{exact:true}).selectOption("GN");
      assert.equal(await map.locator("[data-map-point]").count(),2);
      await map.getByLabel("Nom ou ville").fill("kankan");
      assert.equal(await map.locator("[data-map-point]").count(),1);
      assert.equal(await map.getByRole("link",{name:"Rechercher des pièces"}).getAttribute("href"),"/pieces");
      await map.getByRole("button",{name:"Voir sur la carte"}).click();
      await map.getByRole("button",{name:"Réinitialiser"}).click();
      assert.equal(await map.locator("[data-map-point]").count(),3);
      await map.getByRole("button",{name:"Me localiser"}).click();
      if(mode==="granted"){
        await map.getByText("Position de l’appareil",{exact:false}).waitFor();
        assert.equal(await map.getByText("Environ 0 km à vol d’oiseau",{exact:true}).count(),1);
        assert.equal(await map.locator("[data-map-point]").first().getAttribute("data-map-point"),"garage-1");
        await map.getByRole("button",{name:"Retirer ma position"}).click();
        assert.equal(await map.getByText(/km à vol d’oiseau/).count(),0);
      }else if(mode==="denied") await map.getByText("Position refusée ou indisponible.",{exact:false}).waitFor();
      else await map.getByText("Position trop imprécise ou invalide.",{exact:false}).waitFor();
      assert.equal(await page.evaluate(()=>window.fixtureGeoCalls),1);
      assert(!JSON.stringify(await page.evaluate(()=>({...localStorage}))).includes("-13.67"));
      assert.equal(await map.getByRole("link",{name:"Trouver un garage"}).getAttribute("href"),"/garages");
      console.log(width,"PASS",mode,"manual worldwide filter, invalid coordinates omitted, tile failure fallback, no automatic GPS, direct services");
    }finally{await page.close();}
 }
}finally{await browser.close();}
