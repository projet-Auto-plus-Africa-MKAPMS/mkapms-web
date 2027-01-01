/** Exact original artwork, no production auth or traffic. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186",origin=new URL(base).origin;
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const cases=[["android-small",chromium,320,"android"],["ios",webkit,390,"pwa"],["pwa-chromium",chromium,390,"pwa"],["tablet",chromium,768,"android"],["desktop",chromium,1440,"android"],["site",chromium,390,"site"]];
for(const [name,engine,width,mode] of cases){
 if(process.env.QA_CASE&&!process.env.QA_CASE.split(",").includes(name))continue;
 const browser=await engine.launch({headless:true,...engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{}});
 try{
 const page=await browser.newPage({viewport:{width,height:844},locale:"fr-FR",...(mode==="android"?{userAgent:"Mozilla/5.0 MKAPMSApp/1.7.33 (grandpublic)"}:{})});
 let auth=false;let release;let gate=null;
 await page.addInitScript(mode=>{if(mode==="pwa")Object.defineProperty(navigator,"standalone",{value:true,configurable:true});sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1");localStorage.setItem("mkapms_install_dismissed",String(Date.now()));},mode);
 await page.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 await page.route("**/api/**",r=>r.fulfill({json:{}}));
 await page.route("**/api/trpc/**",async r=>{const u=new URL(r.request().url()),ns=u.pathname.split("/api/trpc/")[1].split(",");if(ns.includes("auth.me")&&gate)await gate;
 const result=ns.map(m=>({result:{data:{json:m==="auth.me"?auth?{id:42,name:"Compte fixture",email:"fixture@example.invalid",role:"user",accountType:"particulier",country:"GN"}:null:m==="auth.logout"?(auth=false,{ok:true}):m==="annonces.list"||m==="garages.list"?{items:[],total:0}:m==="currency.rates"?{rates:{EUR:1},live:false}:m==="resilience.acces"?{open:true}:m==="platform.status"?{maintenance:false}:m==="notifications.unreadCount"?0:m==="redirectionEngine.peek"?{matched:false}:[]}}}));await r.fulfill({json:u.searchParams.get("batch")==="1"?result:result[0]});});
 const header=()=>page.locator(width>=1024?".mka-home-desktop-header":".mka-shared-header");
 const brand=()=>header().locator(".mka-header-brand");
 const state=async kind=>{await brand().locator(`[data-testid$="-${kind}"]`).waitFor();assert.equal(await brand().getAttribute("data-brand-state"),kind);};
 const check=async clear=>{
  const b=brand();assert.equal(await b.getAttribute("data-main-brand"),clear?"clear":null);
  const g=await b.evaluate(el=>{const wm=el.querySelector(".mka-header-brand-wordmark"),slot=el.querySelector(".mka-header-app-wordmark-slot"),emblem=el.querySelector(".mka-header-brand-emblem-slot"),r=wm.getBoundingClientRect(),s=slot?.getBoundingClientRect(),e=emblem.getBoundingClientRect(),b=el.getBoundingClientRect();return {w:wm.naturalWidth,h:wm.naturalHeight,src:wm.getAttribute("src"),ratio:r.width/r.height,cutTop:s?(s.top-r.top)*607/r.height:null,cutBottom:s?(s.bottom-r.top)*607/r.height:null,emblemBottom:e.bottom,wordmarkTop:s?.top??r.top,displayHeight:b.height,filter:getComputedStyle(wm).filter,width:b.width};});
  assert.equal(g.src,"/brand/wordmark.png");assert.deepEqual([g.w,g.h],[2560,607]);assert(Math.abs(g.ratio-2560/607)<.05);
  if(clear){assert(g.cutTop>=140&&g.cutTop<=155,JSON.stringify(g));assert(g.cutBottom>=420&&g.cutBottom<=450,JSON.stringify(g));assert(g.wordmarkTop>=g.emblemBottom+1,JSON.stringify(g));assert.notEqual(g.filter,"none");assert(g.displayHeight<=72,JSON.stringify(g));}
  else assert.equal(g.filter,"none");
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false);
 };
 await page.goto(base);await state("open");await brand().locator("img").evaluateAll(async imgs=>Promise.all(imgs.map(i=>i.decode())));await check(mode!=="site");
 if(process.env.QA_CAPTURE_DIR)await header().screenshot({path:process.env.QA_CAPTURE_DIR+"/brand-"+name+"-guest.png"});
 if(mode!=="site"){
  await page.goto(base+"/?brand=classic");await state("open");await brand().locator("img").evaluateAll(async imgs=>Promise.all(imgs.map(i=>i.decode())));await check(false);
  await page.goto(base);await state("open");auth=true;gate=new Promise(r=>release=r);await page.evaluate(()=>localStorage.setItem("mkapms_token","fixture-owner"));await page.reload({waitUntil:"domcontentloaded"});
  await header().locator('[data-brand-state="loading"]').waitFor();const before=await brand().boundingBox();assert.equal(await brand().locator(".mka-header-brand-emblem-slot img").count(),0);
  release();gate=null;await state("closed");await brand().locator("img").evaluateAll(async imgs=>Promise.all(imgs.map(i=>i.decode())));await check(true);const after=await brand().boundingBox();assert(Math.abs(before.height-after.height)<=1&&Math.abs(before.y-after.y)<=1);
  if(process.env.QA_CAPTURE_DIR)await header().screenshot({path:process.env.QA_CAPTURE_DIR+"/brand-"+name+"-member.png"});
  await page.goto(base+"/compte?tab=profil");await page.getByRole("button",{name:"Déconnexion",exact:true}).click();await page.waitForURL(u=>u.pathname==="/");await state("open");assert.equal(await page.evaluate(()=>localStorage.getItem("mkapms_token")),null);
 }
 console.log(name,"PASS original PNG, guest/member/loading/logout, visible artwork, no crossed border, classic reversible");
 }finally{await browser.close();}
}
