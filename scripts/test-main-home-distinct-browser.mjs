/** Browser QA for MAIN only. Local fixture, no real account or data writes. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186", origin=new URL(base).origin;
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const expected=["/acheter","/vendre","/louer","/garages","/devis","/mecanicien-domicile","/pieces","https://shop.mkapms.site/","/favoris","/comparateur","/messagerie","/compte"];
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
        assert.equal(await page.getByTestId("main-app-workspace").count(),mode==="application"?1:0);
        assert.equal(await page.getByTestId("main-web-home-intro").count(),mode==="site"?1:0);
        const metrics=await page.evaluate(()=>{
          const get=el=>el.getBoundingClientRect();
          const search=document.querySelector('[data-testid="home-intelligent-search"]');
          const hero=document.querySelector('[data-testid="home-video-hero"]');
          const board=document.querySelector('[data-testid="main-app-workspace"]');
          const links=board?[...board.querySelectorAll("a")]:[];
          return {searchY:get(search).top,heroY:get(hero).top,docWidth:document.documentElement.scrollWidth,
            links:links.map(e=>({href:e.getAttribute("href"),width:get(e).width,height:get(e).height,left:get(e).left,right:get(e).right,scroll:e.scrollWidth,client:e.clientWidth}))};
        });
        assert(metrics.docWidth<=width+1,JSON.stringify(metrics));
        assert(mode==="application"?metrics.searchY<metrics.heroY:metrics.heroY<metrics.searchY);
        if(mode==="application"){
          assert.deepEqual(metrics.links.map(l=>l.href),expected);
          for(const l of metrics.links)assert(l.height>=44&&l.width>0&&l.left>=-1&&l.right<=width+1&&l.scroll<=l.client+1,JSON.stringify(l));
          // Existing section is not lost after the workspace or promotional media.
          assert.equal(await page.getByTestId("home-services-rail").count(),1);
          assert.equal(await page.getByTestId("home-premium-services").count(),1);
          const link=page.getByTestId("main-app-workspace").locator('a[href="/mecanicien-domicile"]');
          await link.evaluate(e=>e.scrollIntoView({block:"center"}));await link.click();
          await page.waitForURL(/\/mecanicien-domicile(?:\?|$)/);
        }
        console.log(name,mode,width,"PASS exclusive surface, single search, all real links, responsive");
        await page.close();
      }
    }
  }finally{await browser.close();}
}
