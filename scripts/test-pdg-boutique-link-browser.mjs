/** Real PDG workspace with fixture-only tRPC and synthetic SHOP origin.
 * Never accesses a live account, provider, or catalogue. */
import assert from "node:assert/strict";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5231";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const shop="https://shop.fixture.invalid/";
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
try {
 for(const width of (process.env.QA_WIDTHS||"390,768,1440").split(",").map(Number)){
  for(const configured of [true,false]){
   const ctx=await browser.newContext({viewport:{width,height:844},locale:"fr-FR",reducedMotion:"reduce"}),page=await ctx.newPage(),errors=[],calls=[];
   page.on("pageerror",e=>errors.push(e.message));
   await ctx.addInitScript(()=>{if(!["localhost","127.0.0.1"].includes(location.hostname))return;localStorage.setItem("mkapms_token","fixture-pdg-only");localStorage.setItem("mkapms_install_dismissed",String(Date.now()));});
   // The popup is intercepted at context level; synthetic origin is never contacted.
   await ctx.route("**/*",route=>route.request().url()===shop?route.fulfill({contentType:"text/html",body:"<h1>SHOP fixture only</h1>"}):route.request().url().startsWith(base+"/")?route.continue():route.abort());
   await ctx.route("**/api/trpc/**",async route=>{
    const u=new URL(route.request().url()),ns=u.pathname.split("/api/trpc/")[1].split(",");
    const result=ns.map(proc=>{calls.push([proc,route.request().method()]);let json;
      if(proc==="auth.me")json={id:21,role:"super_admin",name:"PDG fixture",email:"fixture@example.invalid",accountType:"professionnel",country:"FR"};
      else if(proc==="resilience.acces")json={open:true};
      else if(proc==="currency.rates")json={rates:{EUR:1},live:false};
      else if(proc==="notifications.unreadCount")json=0;
      else if(proc==="intelligences.indicateursAccueil"){
       const ind={niveau:"ok",libelle:"Fixture",detail:"Synthétique"};
       json={ia:ind,documents:ind,moteurs:ind,securite:ind,boutique:configured?shop:null,observeLe:"2026-12-30T00:00:00Z"};
      } else if(proc==="meta.legal")json=null;
      else return {error:{json:{message:"fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:proc}}}};
      return {result:{data:{json}}};
    });
    await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?result:result[0])});
   });
   await page.goto(base+"/admin/intelligences",{waitUntil:"domcontentloaded"});
   await page.getByRole("button",{name:"Ouvrir le menu",exact:true}).click();
   let menu=page.locator(".alhud-menu-backdrop");
   if(configured){
    const link=menu.getByRole("link",{name:"Ouvrir la Boutique (nouvel onglet)",exact:true});
    await link.waitFor();
    assert.equal(await link.getAttribute("href"),shop);assert.equal(await link.getAttribute("target"),"_blank");assert.match(await link.getAttribute("rel"),/noopener/);
    const popupPromise=ctx.waitForEvent("page");await link.click();const popup=await popupPromise;await popup.getByRole("heading",{name:"SHOP fixture only"}).waitFor();assert.equal(await popup.evaluate(()=>window.opener),null);await popup.close();
   } else{
    const status=menu.getByRole("status",{name:"Boutique non reliée",exact:true});await status.waitFor();assert.equal(await status.getAttribute("tabindex"),null);
    assert.equal(await menu.getByRole("link",{name:"Ouvrir la Boutique (nouvel onglet)",exact:true}).count(),0);
    assert.equal(await menu.getByRole("button",{name:/Boutique/}).count(),0);
    await menu.getByRole("button",{name:"Fermer",exact:true}).click();
   }
   await page.getByRole("button",{name:"Ouvrir le menu",exact:true}).click();
   menu=page.locator(".alhud-menu-backdrop");
   await menu.getByRole("button",{name:"Plateforme principale",exact:true}).click();
   const home=page.getByRole("region",{name:"Accueil AL-HUDHUD·M",exact:true});
   await home.waitFor();
   if(configured){
    const card=home.getByRole("link",{name:"Ouvrir la Boutique (nouvel onglet)",exact:true});await card.waitFor();assert.equal(await card.getAttribute("href"),shop);
    const popupPromise=ctx.waitForEvent("page");await card.click();const popup=await popupPromise;await popup.getByRole("heading",{name:"SHOP fixture only"}).waitFor();await popup.close();
   }else{
    await home.getByRole("article",{name:"Boutique : adresse non configurée",exact:true}).waitFor();assert.equal(await home.getByRole("link",{name:/Boutique/}).count(),0);
   }
   assert(calls.some(([p,m])=>p==="intelligences.indicateursAccueil"&&m==="GET"));
   assert(!calls.some(([p,m])=>m==="POST"&&!["intelligences.conversations"].includes(p)),JSON.stringify(calls));
   assert.deepEqual(errors,[]);
   console.log("PASS",width,"PDG SHOP",configured?"configured links open isolated destination":"unconfigured status only");
   await ctx.close();
  }
 }
}finally{await browser.close();}
