/** Real MAIN header routes; delayed synthetic auth, original local PNG, zero production requests. */
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5310";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const engines=[["chromium",chromium,process.env.CHROMIUM_PATH||undefined]];
if(process.env.QA_WEBKIT==="1")engines.push(["webkit",webkit,process.env.WEBKIT_PATH||undefined]);
const me={id:88,name:"Client Test",email:"fixture@example.invalid",role:"user",accountType:"particulier",country:"GN",city:"Conakry",emailVerified:true};
if(process.env.QA_CAPTURE_DIR)mkdirSync(process.env.QA_CAPTURE_DIR,{recursive:true});
for(const [engine,browserType,executablePath] of engines){
 const browser=await browserType.launch({headless:true,executablePath,...engine==="chromium"?{args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]}:{}});
 try{
  for(const width of (process.env.QA_WIDTHS||"320,390,768,1440").split(",").map(Number)){
   async function session(member=false){
    const ctx=await browser.newContext({viewport:{width,height:844},locale:"fr-FR",reducedMotion:"reduce",deviceScaleFactor:2}),page=await ctx.newPage();
 await page.addInitScript(()=>sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1"));
    await page.addInitScript(()=>localStorage.setItem("mkapms_install_dismissed",String(Date.now())));
    let release,loggedOut=false;const maliciousKeys=new Set();
    const pending=member?new Promise(r=>release=r):Promise.resolve();
    if(member)await page.addInitScript(()=>{
     // Seed the synthetic authenticated session once. Reinjecting the token
     // after Logout on every navigation masked a new auth hydration.
     if(window.top===window&&!sessionStorage.getItem("mka-header-fixture-seeded")){
      sessionStorage.setItem("mka-header-fixture-seeded","1");
      localStorage.setItem("mkapms_token","fixture-not-a-token");
     }
    });
    await page.route("**/*",route=>new URL(route.request().url()).origin===new URL(base).origin?route.continue():route.abort());
    await page.route("**/api/**",route=>route.fulfill({json:{}}));
    await page.route("**/api/trpc/**",async route=>{
     const u=new URL(route.request().url()),ns=u.pathname.split("/api/trpc/")[1].split(",");
     const inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
     if(ns.includes("auth.me"))await pending;
     const results=ns.map((method,i)=>{
      let json=[];
      if(method==="auth.me")json=member&&!loggedOut?me:null;
      else if(method==="auth.logout"){loggedOut=true;json={ok:true};}
      else if(method==="currency.rates")json={rates:{EUR:1,GNF:9000},live:false};
      else if(method==="resilience.acces")json={open:true};
      else if(method==="annonces.list"||method==="garages.list")json={items:[],total:0};
      else if(method==="annonces.facettes")json={pays:[],villes:[],couleurs:[],marques:[],categories:[]};
      else if(method==="notifications.unreadCount")json=0;
      else if(method==="meta.legal")json=null;
      else if(method==="platform.status")json={maintenance:false};
      else if(method==="redirectionEngine.peek"){const key=(inputs[i]?.json??inputs.json??{}).key;if(["bouton_compte","bouton_messagerie","bouton_favoris","bouton_portefeuille","bouton_connexion","bouton_deposer_annonce"].includes(key)){maliciousKeys.add(key);json={matched:true,target:"/admin",external:false};}else json={matched:false};}
      return {result:{data:{json}}};
     });
     await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?results:results[0])});
    });
    return {ctx,page,release,maliciousKeys};
   }
   const activeHeader=page=>page.locator(width>=1024?".mka-home-desktop-header":".mka-shared-header");
   const brand=header=>header.locator(".mka-header-brand");
   async function readyBrand(header,state){
    // The page may legitimately render a loading slot during hydration.
    // Wait for the exact target state, not just the first visible wordmark.
    // For the loading assertion the synthetic auth response remains held.
    const b=header.locator('.mka-header-brand[data-brand-state="'+state+'"]');
    await b.waitFor({state:"visible",timeout:30000});await b.locator(".mka-header-brand-wordmark").waitFor();
    await b.evaluate(async e=>{const imgs=[...e.querySelectorAll("img")];await Promise.all(imgs.map(img=>img.decode()));});
    assert.equal(await b.getAttribute("data-brand-state"),state);
    assert.equal(await b.getAttribute("aria-busy"),String(state==="loading"));
    const wordmark=await b.locator(".mka-header-brand-wordmark").evaluate(e=>({src:e.getAttribute("src"),w:e.naturalWidth,h:e.naturalHeight,filter:getComputedStyle(e).filter,boxW:e.getBoundingClientRect().width,boxH:e.getBoundingClientRect().height}));
    assert.equal(wordmark.src,"/brand/wordmark.png");
    assert.deepEqual([wordmark.w,wordmark.h],[2560,607]);assert.equal(wordmark.filter,"none");
    assert(Math.abs(wordmark.boxW/wordmark.boxH-2560/607)<.04,"No stretched wordmark");
    if(state==="loading"){assert.equal(await b.locator(".mka-header-brand-emblem-slot img").count(),0);return b;}
    assert.equal(await b.locator(".mka-header-brand-emblem-slot img").count(),1);
    const emblem=await b.locator(".mka-header-brand-emblem-slot img").evaluate(e=>({src:e.getAttribute("src"),w:e.naturalWidth,h:e.naturalHeight,boxW:e.getBoundingClientRect().width,boxH:e.getBoundingClientRect().height}));
    assert.equal(emblem.src,state==="open"?"/logo-open.png":"/logo-closed.png");
    assert.deepEqual([emblem.w,emblem.h],state==="open"?[891,260]:[905,268]);
    assert(Math.abs(emblem.boxW/emblem.boxH-emblem.w/emblem.h)<.05,"No stretched emblem");
    return b;
   }
   async function bounds(page,header){
    const m=await header.evaluate(h=>{
     const rect=e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
     const b=h.querySelector(".mka-header-brand"),row=h.querySelector(".mka-shared-header-row")||b.closest(".flex.h-\\[64px\\]")||b.parentElement.parentElement;
     const mobileActions=[...h.querySelectorAll(".mka-shared-header-actions button")].filter(e=>e.getClientRects().length);
     const visibleControls=[...h.querySelectorAll("button,a")].filter(e=>e.getClientRects().length&&!e.closest("nav")&&!e.closest(".mka-shared-desktop-nav"));
     return {header:rect(h),brand:rect(b),row:rect(row),scroll:h.scrollWidth,client:h.clientWidth,viewport:innerWidth,controls:mobileActions.map(rect),visible:visibleControls.map(rect)};
    });
    assert(m.scroll<=m.client+1,JSON.stringify(m));
    assert(m.brand.left>=m.header.left-1&&m.brand.right<=m.header.right+1&&m.brand.top>=m.header.top-1&&m.brand.bottom<=m.row.bottom+1,JSON.stringify(m));
    assert(m.brand.width>=120&&m.brand.height<=72,JSON.stringify(m));
    if(width<1024){assert.equal(m.controls.length,4);for(const r of m.controls)assert(r.left>=m.brand.right-1&&r.right<=width+1&&r.width>=(width>=360?44:40)&&r.height>=(width>=360?44:40),JSON.stringify(m));}
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   }
   const guest=await session(false);await guest.page.goto(base,{waitUntil:"domcontentloaded"});
   const guestHeader=activeHeader(guest.page);await readyBrand(guestHeader,"open");await bounds(guest.page,guestHeader);
   if(process.env.QA_CAPTURE_DIR)await guestHeader.screenshot({path:process.env.QA_CAPTURE_DIR+"/guest-"+engine+"-"+width+".png"});
   await guestHeader.getByRole("button",{name:"Changer de domaine"}).click();
   await guest.page.getByRole("region",{name:"Choisir un portail"}).waitFor();
   await guest.page.getByRole("button",{name:"Fermer les portails"}).click();
   if(width<1024){
    await guestHeader.getByRole("button",{name:"Contacter la plateforme"}).click();
    const support=guest.page.getByText("Contacter MKA.P-MS",{exact:true});await support.waitFor();await support.locator("xpath=../../..").getByRole("button",{name:"Fermer",exact:true}).click();
    await guestHeader.getByRole("button",{name:"Menu",exact:true}).click();
    const menu=guest.page.getByTestId("global-account-menu");await menu.waitFor();
    assert.equal(await menu.getByRole("link",{name:"Connexion",exact:true}).getAttribute("href"),"/connexion");
    await guest.page.keyboard.press("Escape");assert.equal(await menu.count(),0);
   }else{
    for(const key of ["bouton_messagerie","bouton_favoris","bouton_portefeuille","bouton_connexion","bouton_deposer_annonce"])assert(guest.maliciousKeys.has(key),"Malicious rule served: "+key);
    assert.equal(await guestHeader.getByRole("link",{name:"Messages",exact:true}).getAttribute("href"),"/messagerie");
    for(const [name,path] of [["Favoris","/favoris"],["Portefeuille","/compte"],["Connexion","/connexion"],["+ Déposer une annonce","/vendre"]])assert.equal(await guestHeader.getByRole("link",{name,exact:true}).getAttribute("href"),path);
    const nav=guestHeader.locator("nav");await nav.getByRole("link",{name:"Réparer",exact:true}).hover();
    await guestHeader.getByRole("link",{name:"Carrosserie / Peinture",exact:true}).waitFor();
   }
   await guestHeader.getByRole("button",{name:"Notifications",exact:true}).click();
   await guest.page.waitForURL(u=>u.pathname==="/connexion");
   await guest.ctx.close();

   const member=await session(true);await member.page.goto(base,{waitUntil:"domcontentloaded"});
   const header=activeHeader(member.page);const loading=await readyBrand(header,"loading"),before=await loading.boundingBox();
   assert.equal(await header.locator('[data-testid$="-open"]').count(),0);
   member.release();await header.locator('[data-brand-state="closed"]').waitFor();await readyBrand(header,"closed");
   const after=await brand(header).boundingBox();assert(Math.abs(before.width-after.width)<=1&&Math.abs(before.height-after.height)<=1&&Math.abs(before.y-after.y)<=1,"No displacement on auth hydration");
   await bounds(member.page,header);
   if(width>=1024){for(let i=0;i<30&&!member.maliciousKeys.has("bouton_compte");i++)await member.page.waitForTimeout(100);assert(member.maliciousKeys.has("bouton_compte"),"Malicious account rule served");assert.equal(await header.getByRole("link",{name:"Mon compte",exact:true}).getAttribute("href"),"/compte");}
   if(process.env.QA_CAPTURE_DIR)await header.screenshot({path:process.env.QA_CAPTURE_DIR+"/member-"+engine+"-"+width+".png"});
   await header.getByRole("button",{name:"Notifications",exact:true}).click();
   await member.page.getByTestId("notifications-bell-panel").waitFor();await member.page.getByRole("button",{name:"Fermer les notifications"}).click();
   if(width<1024){await header.getByRole("button",{name:"Menu",exact:true}).click();const menu=member.page.getByTestId("global-account-menu");await menu.waitFor();assert.equal(await menu.getByRole("link",{name:"Messagerie",exact:true}).getAttribute("href"),"/messagerie");await member.page.keyboard.press("Escape");}
   // On the shared desktop header this is the existing real logout action;
   // switch viewport only for the test (same authenticated context), then
   // return to the original viewport and verify its guest artwork.
   await member.page.setViewportSize({width:1440,height:844});
   await member.page.goto(base+"/acheter",{waitUntil:"domcontentloaded"});
   const shared=member.page.locator(".mka-shared-header");await shared.locator('[data-brand-state="closed"]').waitFor();await readyBrand(shared,"closed");
   assert(await shared.evaluate(h=>h.scrollWidth<=h.clientWidth+1),"Shared desktop header must keep navigation/actions within the viewport");
   await shared.getByRole("button",{name:"Quitter",exact:true}).click();await shared.locator('[data-brand-state="open"]').waitFor();
   assert.equal(await member.page.evaluate(()=>localStorage.getItem("mkapms_token")),null);
   await member.page.setViewportSize({width,height:844});await member.page.goto(base,{waitUntil:"domcontentloaded"});
   await readyBrand(activeHeader(member.page),"open");await bounds(member.page,activeHeader(member.page));
   assert.equal(await member.page.evaluate(()=>localStorage.getItem("mkapms_token")),null,"Logout survives full navigation");
   await member.ctx.close();
   console.log(engine,width,"PASS original PNG dimensions, sharp display, no auth flash/shift, authenticated and guest, logout, navigation and no overflow");
  }
 }finally{await browser.close();}
}
