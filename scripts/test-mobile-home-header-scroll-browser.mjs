/** Real Home/Layout navigation and sticky hand-off. APIs intercepted locally; safe insets simulated, no physical device claim. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186", origin=new URL(base).origin;
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const rows=[1,2,3,4].map(id=>({id,titre:"Fixture "+id,type:"vente",famille:"auto",prix:1200,categorieAnnonce:"particulier",pays:"GN",ville:"Conakry"}));
const engines=[["chromium",chromium,process.env.CHROMIUM_PATH||undefined]];
if(process.env.QA_WEBKIT==="1")engines.push(["webkit",webkit,process.env.WEBKIT_PATH||undefined]);
async function setup(browser,width,{reducedMotion="no-preference",classic=false,safe=0}={}){
 const ctx=await browser.newContext({viewport:{width,height:844},reducedMotion,locale:"fr-FR",hasTouch:width<1024,isMobile:width<1024});
 await ctx.addInitScript(()=>{localStorage.setItem("mkapms_country","GN");localStorage.setItem("mkapms_country_origin","manual");localStorage.setItem("mkapms_install_dismissed",String(Date.now()));Object.defineProperty(navigator,"permissions",{value:{query:async()=>({state:"prompt"})}});});
 const p=await ctx.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));
 await p.addInitScript(()=>localStorage.setItem("mkapms_public_welcome_seen_v1","1"));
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
 await p.goto(origin+(classic?"/?header=classic":"/"),{waitUntil:"domcontentloaded",timeout:90000});
 await p.getByTestId("home-intelligent-search").waitFor({timeout:90000});
 await p.evaluate(()=>document.fonts?.ready);
 await p.locator(".mka-shared-layout").evaluate((el,n)=>el.style.setProperty("--mka-layout-safe-top",n+"px"),safe);
 return {ctx,p,errors};
}
const measure=p=>p.evaluate(()=>{
 const h=document.querySelector(".mka-shared-header").getBoundingClientRect();
 const s=document.querySelector(".mka-home-search-sticky").getBoundingClientRect();
 const a=document.querySelector("[data-home-search-anchor]").getBoundingClientRect();
 const spacer=document.querySelector(".mka-shared-header-spacer").getBoundingClientRect();
 const buttons=[...document.querySelectorAll(".mka-shared-header-actions button")];
 return {headerTop:h.top,headerBottom:h.bottom,headerHeight:h.height,searchTop:s.top,anchor:a.top,documentY:a.top+scrollY,spacer:spacer.height,y:scrollY,docHeight:document.documentElement.scrollHeight,scrollWidth:document.documentElement.scrollWidth,width:innerWidth,buttons:buttons.length,nav:document.querySelectorAll(".mka-shared-bottom-nav a").length};
});
const near=(a,b,message)=>assert(Math.abs(a-b)<=2,message+" "+a+" vs "+b);
async function scroll(p,y){await p.evaluate(y=>window.scrollTo({top:y,behavior:"instant"}),y);await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));}
async function waitEdge(p){await p.waitForFunction(()=>Math.abs(document.querySelector(".mka-shared-header").getBoundingClientRect().bottom-document.querySelector(".mka-home-search-sticky").getBoundingClientRect().top)<=2);}
for(const [kind,browserType,executablePath] of engines){
 const browser=await browserType.launch({headless:true,executablePath,...kind==="chromium"?{args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]}:{}});
 try{
  for(const width of (process.env.QA_WIDTHS||"320,390,768,1440").split(",").map(Number)){
   const safe=width===390?59:0;
   const {ctx,p,errors}=await setup(browser,width,{safe});
   const initial=await measure(p);
   if(width>=1024){
    assert(await p.locator(".mka-home-desktop-header").isVisible());
    await scroll(p,initial.documentY+200);
    near((await measure(p)).searchTop,117,"desktop sticky unchanged");
    assert.equal(await p.locator(".mka-shared-layout").evaluate(e=>e.style.getPropertyValue("--mka-home-search-top")),"");
   }else{
    await p.waitForFunction(()=>document.querySelector(".mka-shared-layout").style.getPropertyValue("--mka-home-search-top")!=="");
    const start=await measure(p);
    near(start.headerTop,0,"initial header visible");
    near(start.spacer,start.headerHeight,"original spacer remains");
    assert.equal(start.buttons,4);assert.equal(start.nav,6);
    await scroll(p,start.documentY-start.headerHeight-12);
    near((await measure(p)).headerTop,0,"header visible before search meets it");
    await scroll(p,start.documentY-(safe+(start.headerHeight-safe)/2));
    await waitEdge(p);const mid=await measure(p);
    assert(mid.headerTop<-10&&mid.headerBottom>safe+10,"partial hand-off "+JSON.stringify(mid));
    near(mid.searchTop,mid.anchor,"search follows normal anchor before pin");
    near(mid.spacer,start.spacer,"spacer never shrinks");
    await scroll(p,start.documentY+220);await waitEdge(p);const deep=await measure(p);
    near(deep.searchTop,safe,"sticky search at safe top");
    near(deep.headerBottom,safe,"header moved out without overlap");
    near(deep.documentY,start.documentY,"natural anchor unchanged");
    near(deep.spacer,start.spacer,"no scroll jump");
    assert(deep.scrollWidth<=deep.width+2,"horizontal overflow");
    assert.equal(deep.buttons,start.buttons);assert.equal(deep.nav,6);
    const zone=p.getByTestId("home-market-zone").getByRole("button",{name:/Zone d’annonces :/});
    await zone.click();await p.getByTestId("home-market-zone").getByRole("dialog").waitFor();await p.keyboard.press("Escape");
    // Keyboard focus must reveal the menu without removing any header controls.
    await p.keyboard.press("Tab");
    const menu=p.locator(".mka-shared-header-actions").getByRole("button",{name:"Menu",exact:true});
    await menu.focus();await p.waitForFunction(()=>Math.abs(document.querySelector(".mka-shared-header").getBoundingClientRect().top)<=2);
    await menu.click();await p.getByTestId("global-account-menu").waitFor();
    await p.keyboard.press("Escape");await p.getByTestId("global-account-menu").waitFor({state:"detached"});
    await p.getByTestId("home-intelligent-search").getByRole("link",{name:/Recherche intelligente/}).click();
    await p.waitForURL(/recherche-universelle/);
    await p.waitForFunction(()=>!document.querySelector(".mka-shared-layout")?.hasAttribute("data-mobile-home-header"));
    near(await p.locator(".mka-shared-header").evaluate(e=>e.getBoundingClientRect().top),0,"header restored on different route");
    await p.locator(".mka-shared-bottom-nav").getByRole("link",{name:"Accueil"}).click();
    await p.getByTestId("home-intelligent-search").waitFor();await scroll(p,0);
    near((await measure(p)).headerTop,0,"header restored on return to home");
   }
   assert.deepEqual(errors,[]);await ctx.close();
   console.log(kind+" "+width+"px PASS real Home/Layout hand-off, stable spacer, focus/menu, nav and route restoration");
  }
  for(const options of [{reducedMotion:"reduce"},{classic:true}]){
   const {ctx,p,errors}=await setup(browser,390,options);const initial=await measure(p);await scroll(p,initial.documentY+200);
   const deep=await measure(p);near(deep.headerTop,0,"classic header visible");near(deep.searchTop,deep.headerHeight,"classic sticky restored");
   assert.equal(await p.locator(".mka-shared-layout").evaluate(e=>e.style.getPropertyValue("--mka-home-search-top")),"");
   assert.deepEqual(errors,[]);await ctx.close();console.log(kind+" classic/reduced-motion PASS",options);
  }
 }finally{await browser.close();}
}
