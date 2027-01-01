/** Browser layout fixture: standalone / insets simulated, no physical iPhone test. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5216",origin=new URL(base).origin;
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const engines=[["chromium",chromium,process.env.CHROMIUM_PATH||undefined]];
if(process.env.QA_WEBKIT==="1")engines.push(["webkit",webkit,process.env.WEBKIT_PATH||undefined]);
const rows=[1,2,3,4].map(id=>({id,titre:"Fixture "+id+" — modèle automobile international",type:"vente",famille:"auto",prix:123456789,idSeller:11,categorieAnnonce:"particulier",pays:"GN",ville:"Conakry",kilometrage:123456789,carburant:"hybride_rechargeable"}));
for(const [engine,browserType,executablePath] of engines){
  const browser=await browserType.launch({headless:true,executablePath,...engine==="chromium"?{args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]}:{}});
  try{
    for(const width of (process.env.QA_WIDTHS||"320,375,390").split(",").map(Number)){
      const ctx=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,reducedMotion:"reduce",locale:"fr-FR",userAgent:"Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1"});
      await ctx.addInitScript(()=>{Object.defineProperty(navigator,"standalone",{value:true,configurable:true});localStorage.setItem("mkapms_country","GN");localStorage.setItem("mkapms_country_origin","manual");Object.defineProperty(navigator,"permissions",{value:{query:async()=>({state:"prompt"})}});});
      const p=await ctx.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));
 await p.addInitScript(()=>sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1"));
      if(engine==="chromium"){
        const cdp=await ctx.newCDPSession(p);
        await cdp.send("Emulation.setEmulatedMedia",{features:[{name:"display-mode",value:"standalone"}]}).catch(()=>{});
      }
      await p.route("**/*",route=>route.request().url().startsWith(origin+"/")?route.continue():route.abort());
      await p.route("**/api/trpc/**",async route=>{
        const u=new URL(route.request().url()),ns=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
        const res=ns.map((m,i)=>{
          const a=inputs[i]?.json??inputs.json??{};let json;
          if(m==="auth.me")json=null;
          else if(m==="currency.rates")json={rates:{EUR:1,GNF:10000},live:false};
          else if(m==="resilience.acces")json={open:true};
          else if(m==="annonces.list"){const items=rows.filter(r=>(!a.type||r.type===a.type)&&(!a.famille||r.famille===a.famille)&&(!a.pays||r.pays===a.pays)&&(!a.categorieAnnonce||r.categorieAnnonce===a.categorieAnnonce));json={items,total:items.length};}
          else if(m==="annonces.facettes")json={pays:[],villes:[],couleurs:[],marques:[],categories:[]};
          else if(m==="buttonEngine.resoudre")json={genre:"formulaire",cible:"assistant",cibleCassee:false};
          else if(m==="buttonEngine.signaler")json={ok:true};
          else if(m==="intelligences.domainesPublics")json=[{code:"automobile",libelle:"Automobile",description:"Fixture",actif:true}];
          else if(m==="meta.legal")json=null;
          else return {error:{json:{message:"fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:m}}}};
          return {result:{data:{json}}};
        });
        await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?res:res[0])});
      });
      await p.goto(base,{waitUntil:"domcontentloaded",timeout:90000});
      await p.locator("[data-home-annonce]").first().waitFor({timeout:90000});
      await p.evaluate(()=>document.fonts?.ready);
      await p.getByTestId("assistant-public-bulle").waitFor();
      // Disable the site's pre-existing root overflow masking during assertions.
      // Emulate larger text and safe areas via CSS custom properties, not device claims.
      await p.addStyleTag({content:"html,body{overflow-x:visible!important;max-width:none!important}html{font-size:20px!important;-webkit-text-size-adjust:150%!important;text-size-adjust:150%!important}"});
      const shell=p.locator(".mka-shared-layout");
      for(const inset of [0,59]){
        const bottom=inset?34:0;
        await shell.evaluate((el,{inset,bottom})=>{el.style.setProperty("--mka-layout-safe-top",inset+"px");el.style.setProperty("--mka-layout-safe-bottom",bottom+"px");},{inset,bottom});
        const header=p.locator(".mka-shared-header");
        const expectedHeader=73+inset;
        await p.waitForFunction(({expectedHeader})=>Math.abs(document.querySelector(".mka-shared-header").getBoundingClientRect().height-expectedHeader)<=1,{expectedHeader});
        const metrics=await p.evaluate(()=>{
          const rect=e=>e.getBoundingClientRect();
          const within=e=>{const r=rect(e);return r.left>=-1&&r.right<=innerWidth+1&&r.width>0;};
          const head=document.querySelector(".mka-shared-header"),row=head.querySelector(".mka-shared-header-row"),logo=head.querySelector(".mka-shared-header-logo"),spacer=document.querySelector(".mka-shared-header-spacer");
          const actions=[...head.querySelectorAll(".mka-shared-header-actions button")].filter(e=>e.getClientRects().length);
          const nav=document.querySelector(".mka-shared-bottom-nav"),navLinks=[...nav.querySelectorAll("a")],navSpacer=document.querySelector(".mka-shared-nav-spacer");
          const search=document.querySelector(".mka-home-search-panel"),searchControls=[search.querySelector(":scope > a"),...search.querySelectorAll(":scope > span > button,.mka-home-assistant-launcher > button")];
          const cards=[...document.querySelectorAll(".mka-home-listings-grid > a")],grids=[...document.querySelectorAll(".mka-home-listings-grid")];
          return { viewport:innerWidth, scroll:document.documentElement.scrollWidth,
            headHeight:rect(head).height,rowTop:rect(row).top,logoTop:rect(logo).top,headScroll:head.scrollWidth,headWidth:head.clientWidth,headerSpacer:rect(spacer).height,
            actions:actions.length,allHeader:actions.every(within)&&within(logo)&&[...logo.querySelectorAll("img")].every(within),
            navCount:navLinks.length,navBounds:navLinks.every(within),navCellContent:navLinks.every(a=>a.scrollWidth<=a.clientWidth+1),
            navLabels:navLinks.every(a=>a.querySelector("span").scrollWidth<=a.querySelector("span").clientWidth+1),
            navTouchable:navLinks.every(a=>{const r=rect(a),e=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return e?.closest("a")===a&&r.height>=44;}),
            navBottom:innerHeight-Math.max(...navLinks.map(a=>rect(a).bottom)),navHeight:rect(nav).height,navSpacer:rect(navSpacer).height,
            searchCount:searchControls.length,searchBounds:searchControls.every(e=>e&&within(e)),searchScroll:search.scrollWidth,searchWidth:search.clientWidth,
            cardBounds:cards.every(within),gridFits:grids.every(g=>g.scrollWidth<=g.clientWidth+1),cards:cards.length };
        });
        assert.equal(metrics.viewport,width,JSON.stringify(metrics));
        assert(metrics.scroll<=width+1,JSON.stringify(metrics));
        // Installed MAIN intentionally groups both actions in one envelope (three header controls).
        assert(metrics.allHeader&&metrics.actions===3&&metrics.headScroll<=metrics.headWidth+1,JSON.stringify(metrics));
        assert.equal(await header.getByRole("button",{name:"Contacter la plateforme",exact:true}).count(),1);
        assert.equal(await header.getByRole("button",{name:"Notifications",exact:true}).count(),0);
        assert(metrics.rowTop>=inset-1&&metrics.logoTop>=inset-1&&Math.abs(metrics.headerSpacer-metrics.headHeight)<=1,JSON.stringify(metrics));
        assert(metrics.navCount===6&&metrics.navBounds&&metrics.navCellContent&&metrics.navLabels&&metrics.navTouchable,JSON.stringify(metrics));
        assert(metrics.navBottom>=bottom-1,JSON.stringify(metrics));
        await p.waitForFunction(()=>Math.abs(document.querySelector(".mka-shared-nav-spacer").getBoundingClientRect().height-document.querySelector(".mka-shared-bottom-nav").getBoundingClientRect().height)<=1);
        assert(metrics.searchCount===2&&metrics.searchBounds&&metrics.searchScroll<=metrics.searchWidth+1,JSON.stringify(metrics));
        assert(metrics.cards>=4&&metrics.cardBounds&&metrics.gridFits,JSON.stringify(metrics));
        console.log(engine+" "+width+"px safe "+inset+"/"+bottom+" PASS header, all 6 nav links, search, listing grid; root width "+metrics.scroll);
      }
      // Real open/close of the existing single assistant; no duplicate idle column.
      const launcher=p.locator(".mka-home-assistant-launcher > button");
      const searchPanel=p.locator(".mka-home-search-panel");
      assert.equal(await launcher.count(),0);
      assert.equal(await searchPanel.evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(" ").length),2);
      await p.getByTestId("assistant-public-bulle").getByRole("button",{name:"Masquer la bulle AL-HUDHUD·M"}).click();
      await launcher.waitFor();
      assert.equal(await searchPanel.evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(" ").length),3);
      await launcher.click();
      const assistant=p.getByTestId("assistant-public-panel");
      await assistant.waitFor();
      assert.equal(await launcher.count(),0);
      assert.equal(await searchPanel.evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(" ").length),2);
      await assistant.getByRole("button",{name:"Fermer la discussion"}).click();
      await launcher.waitFor();
      assert.equal(await searchPanel.evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(" ").length),3);
      // The sticky bar follows the same top inset after scrolling.
      await p.evaluate(()=>window.scrollTo(0,document.querySelector("[data-testid=home-listings-sale]").offsetTop+400));
      await p.waitForFunction(()=>document.querySelector(".mka-home-search-sticky").getBoundingClientRect().top<=document.querySelector(".mka-shared-header").getBoundingClientRect().bottom+1);
      assert(Math.abs((await p.locator(".mka-home-search-sticky").boundingBox()).y-(await p.locator(".mka-shared-header").boundingBox()).height)<=1);
      assert.deepEqual(errors,[]);
      await ctx.close();
    }
  }finally{await browser.close();}
}
