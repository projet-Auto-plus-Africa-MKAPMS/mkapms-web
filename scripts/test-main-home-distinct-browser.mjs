/** Browser QA for MAIN only. Local fixture, no real account or data writes. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186", origin=new URL(base).origin;
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const expected=["/acheter","/vendre","/louer","/garages","https://shop.mkapms.site/"];
const historicServices=["/acheter","/louer","/garages","/depannage","/garage/controle-technique","/carte-grise","/livraison","/livraison-vehicule","/finance","/historique","/pieces","/demarches","/louer/vtc-taxi"];
const webExtras=["/mecanicien-domicile","/devis","/garage/carrosserie-garage","/garage/diagnostic-garage","/garage/pneumatiques","/acheter/encheres"];
const engines=[["chromium",chromium,process.env.CHROMIUM_PATH||undefined]];
if(process.env.QA_WEBKIT==="1")engines.push(["webkit",webkit,process.env.WEBKIT_PATH||undefined]);
for(const [name,engine,exe] of engines){
  const browser=await engine.launch({headless:true,executablePath:exe,...name==="chromium"?{args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]}:{}});
  try {
    for(const mode of ["application","site","pwa"]){
      if(process.env.QA_MODE&&process.env.QA_MODE!==mode)continue;
      const installed=mode!=="site";
      for(const width of (mode==="pwa"?[390,1440]:[320,390,768,1440])){
        if(process.env.QA_WIDTH&&Number(process.env.QA_WIDTH)!==width)continue;
        const ua=mode==="pwa"?(width<1024?"Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36"):mode==="application"?"Mozilla/5.0 (Android 13; Mobile) AppleWebKit/537.36 Mobile Safari/537.36 MKAPMSApp/1.7.17 (grandpublic)":undefined;
        const page=await browser.newPage({viewport:{width,height:844},reducedMotion:"reduce",locale:"fr-FR",...(ua?{userAgent:ua}:{}),hasTouch:width<1024});
        await page.context().addCookies(["mkapms_audience_v1","mkapms_search_metrics_v2"].map(name=>({name,value:"no",url:origin})));
        await page.addInitScript(pwa=>{sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1");if(pwa)Object.defineProperty(navigator,"standalone",{value:true,configurable:true});},mode==="pwa");
        await page.route("**/*",route=>route.request().url().startsWith(origin+"/")?route.continue():route.abort());
        await page.route("**/api/trpc/**",async route=>{
          const u=new URL(route.request().url()),names=u.pathname.split("/api/trpc/")[1].split(",");
          const res=names.map(method=>{
            let json;
            if(method==="annonces.list")json={items:[],total:0};
            else if(method==="annonces.facettes")json={pays:[],villes:[],couleurs:[],marques:[],categories:[]};
            else if(method==="auth.me"||method==="meta.legal")json=null;
            else if(method==="currency.rates")json={rates:{EUR:1},live:false};
            else if(method==="resilience.acces")json={open:true};
            else if(method==="buttonEngine.resoudre")json={genre:"formulaire",cible:null,cibleCassee:false};
            else if(method.toLowerCase().includes("list")||method.includes("notifications"))json=[];
            else return {error:{json:{message:"fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:method}}}};
            return {result:{data:{json}}};
          });
          await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?res:res[0])});
        });
        await page.goto(base,{waitUntil:"domcontentloaded",timeout:90000});
        const root=page.locator("[data-home-presentation]");
        await root.waitFor({timeout:90000});
        assert.equal(await root.getAttribute("data-home-presentation"),installed?"application":"site");
        assert.equal(await page.getByTestId("home-intelligent-search").count(),1);
        assert.equal(await page.getByTestId("main-app-workspace").count(),0,"unwanted duplicate workspace not mounted");
        assert.equal(await page.getByRole("heading",{name:"Que souhaitez-vous faire ?",exact:true}).count(),0);
        assert.equal(await page.getByRole("heading",{name:"Mes activités",exact:true}).count(),0);
        assert.equal(await page.getByTestId("main-web-home-intro").count(),mode==="site"?1:0);
        const actions=page.getByTestId("home-main-univers-actions");
        const hero=page.getByTestId("home-video-hero");
        assert.equal(await hero.getByRole("heading",{name:"Achetez, vendez, louez, réparez",exact:true}).count(),1);
        assert.equal(await hero.getByText("Votre univers automobile, partout dans le monde.",{exact:true}).count(),1);
        assert.deepEqual(await hero.locator("video").evaluateAll(vs=>vs.map(v=>v.getAttribute("src"))),["acheter","vendre","louer","reparer","finance","services"].map(n=>"/videos/home/home_"+n+".mp4"));
        if(process.env.QA_CAPTURE_DIR)await page.screenshot({path:process.env.QA_CAPTURE_DIR+"/"+mode+"-"+width+".png"});
        const metrics=await page.evaluate(()=>{
          const get=el=>el.getBoundingClientRect();
          const search=document.querySelector('[data-testid="home-intelligent-search"]');
          const hero=document.querySelector('[data-testid="home-video-hero"]');
          const actions=document.querySelector('[data-testid="home-main-univers-actions"]');
          const links=[...actions.querySelectorAll("a")];
          return {searchY:get(search).top,heroY:get(hero).top,heroBottom:get(hero).bottom,heroHeight:get(hero).height,
            actionsY:get(actions).top,actionsBottom:get(actions).bottom,docWidth:document.documentElement.scrollWidth,
            links:links.map(e=>({href:e.getAttribute("href"),width:get(e).width,height:get(e).height,left:get(e).left,right:get(e).right,top:get(e).top}))};
        });
        assert(metrics.docWidth<=width+1,JSON.stringify(metrics));
        assert(metrics.heroBottom<=metrics.actionsY+1&&metrics.actionsBottom<=metrics.searchY+1,JSON.stringify(metrics));
        assert.deepEqual(metrics.links.map(l=>l.href),expected);
        for(const l of metrics.links)assert(l.height>=44&&l.width>0&&l.left>=-1&&l.right<=width+1,JSON.stringify(l));
        if(installed){
          assert(metrics.links.every(l=>Math.abs(l.top-metrics.links[0].top)<=1),"historic five actions on one row");
          const minHeight=width>=1920?570:width>=1440?500:width>=1024?356:width>=768?286:184;
          const oldHeight=width>=1920?680:width>=1440?600:width>=1024?420:width>=768?340:220;
          assert(metrics.heroHeight>=minHeight-1&&metrics.heroHeight<oldHeight,"shorter installed hero with readable content: "+JSON.stringify(metrics));
          assert.equal(await hero.locator("button").count(),0);
          assert.equal(await page.getByTestId("assistant-public-bulle").count(),0,"No floating overlay on the five app shortcuts");
          await page.locator(".mka-home-assistant-launcher").waitFor();
          assert.deepEqual(await actions.locator("[data-app-shortcut]").evaluateAll(es=>es.map(e=>e.getAttribute("data-app-shortcut"))),["purchase","sale","rental","repair","shop"]);
          assert.equal(await actions.locator('[data-app-shortcut="purchase"] svg.lucide-car-front').count(),1);
          assert.equal(await actions.locator('[data-app-shortcut="sale"] svg.lucide-hand-coins').count(),1);
          assert.equal(await actions.locator("a .truncate").count(),0);
          assert(await actions.locator("[data-app-shortcut]").evaluateAll(es=>es.every(e=>e.querySelectorAll(":scope > span").length===1&&getComputedStyle(e.querySelector(":scope > div")).borderRadius==="50%")),"one uppercase title and a round inset icon");
          assert(metrics.links.every(l=>l.height<=(width>=768?80:70)&&l.width<=(width>=768?86:62)),"compact five frames");
          assert.equal(await page.locator(".mka-home-search-panel").evaluate(e=>getComputedStyle(e).animationName),"none");
          assert.equal(await page.locator(".mka-home-search-panel").evaluate(e=>getComputedStyle(e).outlineStyle),"solid");
          assert((await actions.locator(":scope > div").getAttribute("class")).includes("grid-cols-5 gap-1.5"));
        }else{
          // The repository deliberately defines Tailwind sm at 320px, not 640px.
          assert.equal(await actions.locator("[data-app-shortcut]").count(),0);assert.equal(await actions.locator("svg.lucide-search").count(),1);assert.equal(await actions.getByText("Un véhicule",{exact:true}).count(),2);
          assert((await actions.locator(":scope > div").getAttribute("class")).includes("grid-cols-3 sm:grid-cols-5 gap-2"),"website's existing responsive class retained");
          assert(metrics.links.every(l=>Math.abs(l.top-metrics.links[0].top)<=1),"site's original sm=320 five-action row");
        }
        for(const id of ["home-univers-rail","home-services-rail","home-premium-services","home-listings-sale","home-listings-rental","home-listings-moto","home-discovery-vehicles","home-discovery-services","home-pro-rail","home-rewards-banner","ad_accueil_haut","ad_accueil_milieu","ad_accueil_bas"]){
          assert.equal(await page.getByTestId(id).count(),1,id+" preserved");
        }
        const rail=page.getByTestId("home-services-rail");
        const serviceLinks=await rail.locator("a").evaluateAll(els=>els.map(e=>e.getAttribute("href")));
        assert.deepEqual(serviceLinks,installed?historicServices:[...historicServices.slice(0,-1),...webExtras,historicServices.at(-1)]);
        // The added services belong to their own sections. Navigate via the restored original repair action.
        if(installed){
          const repair=actions.locator('a[href="/garages"]');
          await repair.evaluate(e=>e.scrollIntoView({block:"center"}));await repair.click();
          await page.waitForURL(/\/garages(?:\?|$)/);
          const mechanic=page.locator('a[href="/mecanicien-domicile"]').first();
          await mechanic.waitFor();
          await mechanic.evaluate(e=>e.scrollIntoView({block:"center"}));await mechanic.click();
          await page.waitForURL(/\/mecanicien-domicile(?:\?|$)/);
        }
        console.log(name,mode,width,"PASS shorter installed hero/5 shortcuts, independent website, all original sections and real links");
        await page.close();
      }
    }
  }finally{await browser.close();}
}
