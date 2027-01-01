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
    for(const mode of ["application","site"]){
      for(const width of [320,390,768,1440]){
        const ua=mode==="application"?"Mozilla/5.0 (Android 13; Mobile) AppleWebKit/537.36 Mobile Safari/537.36 MKAPMSApp/1.7.17 (grandpublic)":undefined;
        const page=await browser.newPage({viewport:{width,height:844},reducedMotion:"reduce",locale:"fr-FR",...(ua?{userAgent:ua}:{}),hasTouch:width<1024});
        await page.context().addCookies(["mkapms_audience_v1","mkapms_search_metrics_v2"].map(name=>({name,value:"no",url:origin})));
        await page.addInitScript(()=>sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1"));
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
        assert.equal(await root.getAttribute("data-home-presentation"),mode);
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
        if(mode==="application"){
          assert(metrics.links.every(l=>Math.abs(l.top-metrics.links[0].top)<=1),"historic five actions on one row");
          const minHeight=width>=1920?680:width>=1440?600:width>=1024?420:width>=768?340:220;
          assert(metrics.heroHeight>=minHeight-1,"historic hero dimensions restored");
          assert((await actions.locator(":scope > div").getAttribute("class")).includes("grid-cols-5 gap-1.5"));
        }else{
          // The repository deliberately defines Tailwind sm at 320px, not 640px.
          assert((await actions.locator(":scope > div").getAttribute("class")).includes("grid-cols-3 sm:grid-cols-5 gap-2"),"website's existing responsive class retained");
          assert(metrics.links.every(l=>Math.abs(l.top-metrics.links[0].top)<=1),"site's original sm=320 five-action row");
        }
        for(const id of ["home-univers-rail","home-services-rail","home-premium-services","home-listings-sale","home-listings-rental","home-listings-moto","home-discovery-vehicles","home-discovery-services","home-pro-rail","home-rewards-banner","ad_accueil_haut","ad_accueil_milieu","ad_accueil_bas"]){
          assert.equal(await page.getByTestId(id).count(),1,id+" preserved");
        }
        const rail=page.getByTestId("home-services-rail");
        const serviceLinks=await rail.locator("a").evaluateAll(els=>els.map(e=>e.getAttribute("href")));
        assert.deepEqual(serviceLinks,mode==="application"?historicServices:[...historicServices.slice(0,-1),...webExtras,historicServices.at(-1)]);
        // The added services belong to their own sections. Navigate via the restored original repair action.
        if(mode==="application"){
          const repair=actions.locator('a[href="/garages"]');
          await repair.evaluate(e=>e.scrollIntoView({block:"center"}));await repair.click();
          await page.waitForURL(/\/garages(?:\?|$)/);
          const mechanic=page.locator('a[href="/mecanicien-domicile"]').first();
          await mechanic.waitFor();
          await mechanic.evaluate(e=>e.scrollIntoView({block:"center"}));await mechanic.click();
          await page.waitForURL(/\/mecanicien-domicile(?:\?|$)/);
        }
        console.log(name,mode,width,"PASS historic application home, independent website, all original sections and real links");
        await page.close();
      }
    }
  }finally{await browser.close();}
}
