/** Real Home/Layout navigation and sticky hand-off. APIs intercepted locally; safe insets simulated, no physical device claim. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186", origin=new URL(base).origin;
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const rows=[1,2,3,4].map(id=>({id,titre:"Fixture "+id,type:"vente",famille:"auto",prix:1200,categorieAnnonce:"particulier",pays:"GN",ville:"Conakry"}));
const engines=[["chromium",chromium,process.env.CHROMIUM_PATH||undefined]];
if(process.env.QA_WEBKIT==="1")engines.push(["webkit",webkit,process.env.WEBKIT_PATH||undefined]);
async function setup(browser,width,{reducedMotion="no-preference",classic=false,safe=0,native=false,installed=null,signed=false}={}){
 const ctx=await browser.newContext({viewport:{width,height:844},reducedMotion,locale:"fr-FR",hasTouch:width<1024,isMobile:width<1024,...(native?{userAgent:"Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 MKAPMSApp/1.7.11 (grandpublic)"}:{})});
 // Explicitly refuse optional analytics in these navigation fixtures; no consent overlay blocks the controls.
 await ctx.addCookies([{name:"mkapms_audience_v1",value:"no",url:origin},{name:"mkapms_search_metrics_v2",value:"no",url:origin}]);
 await ctx.addInitScript(()=>{localStorage.setItem("mkapms_country","GN");localStorage.setItem("mkapms_country_origin","manual");localStorage.setItem("mkapms_install_dismissed",String(Date.now()));Object.defineProperty(navigator,"permissions",{value:{query:async()=>({state:"prompt"})}});});

 // Browser API signals only: these are not physical Android/iPhone tests.
 if(signed)await ctx.addInitScript(()=>localStorage.setItem("mkapms_token","fixture-local-credentials"));
 if(installed==="ios")await ctx.addInitScript(()=>Object.defineProperty(navigator,"standalone",{value:true}));
 if(installed==="pwa")await ctx.addInitScript(()=>{
  const original=window.matchMedia.bind(window);
  window.matchMedia=query=>query==="(display-mode: standalone)"?{matches:true,media:query}:original(query);
 });
 const p=await ctx.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));
 await p.addInitScript(()=>sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1"));
 await p.route("**/*",route=>route.request().url().startsWith(origin+"/")?route.continue():route.abort());
 await p.route("**/api/trpc/**",async route=>{
  const u=new URL(route.request().url()),ns=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
  const res=ns.map((m,i)=>{
   const a=inputs[i]?.json??inputs.json??{};let json;
   if(m==="auth.me")json=signed?{id:42,uid:42,name:"Compte fixture",email:"fixture@example.invalid",role:"user",accountType:"particulier",country:"GN"}:null;
   else if(m==="notifications.unreadCount")json=0;
   else if(m==="notifications.list")json=[];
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
 const band=document.querySelector(".mka-shared-status-bar"),br=band.getBoundingClientRect(),bs=getComputedStyle(band);
 const controls=[document.querySelector(".mka-shared-header-logo"),...buttons].map(e=>e.getBoundingClientRect()).filter(r=>r.width>0&&r.height>0);
 return {band:{top:br.top,bottom:br.bottom,left:br.left,right:br.right,height:br.height,display:bs.display,position:bs.position,background:bs.backgroundColor,z:Number(bs.zIndex),pointerEvents:bs.pointerEvents,ariaHidden:band.getAttribute("aria-hidden")},headerZ:Number(getComputedStyle(document.querySelector(".mka-shared-header")).zIndex),searchZ:Number(getComputedStyle(document.querySelector(".mka-home-search-sticky")).zIndex),controlTops:controls.map(r=>r.top),headerTop:h.top,headerBottom:h.bottom,headerHeight:h.height,searchTop:s.top,anchor:a.top,documentY:a.top+scrollY,spacer:spacer.height,y:scrollY,docHeight:document.documentElement.scrollHeight,scrollWidth:document.documentElement.scrollWidth,width:innerWidth,buttons:buttons.length,nav:document.querySelectorAll(".mka-shared-bottom-nav a").length};
});
const near=(a,b,message)=>assert(Math.abs(a-b)<=2,message+" "+a+" vs "+b);
async function assertPresentation(p,width,application=false){
 const intro=p.getByTestId("main-web-home-intro");
 const hero=p.getByTestId("home-video-hero");
 assert(await hero.isVisible(),"retained video hero");
 for(const key of ["home-intelligent-search","home-univers-rail","ad_accueil_haut","ad_accueil_milieu","ad_accueil_bas","home-premium-services"]){
  assert.equal(await p.getByTestId(key).count(),1,key+" still mounts on every surface");
 }
 if(application){
  assert.equal(await intro.count(),0,"installed application has no duplicate web intro");
  assert.equal(await p.getByTestId("main-app-workspace").count(),0,"duplicate workspace removed");
  assert.equal(await hero.getByRole("heading",{name:"Achetez, vendez, louez, réparez",exact:true}).count(),1);
  assert.equal(await p.getByTestId("home-main-univers-actions").locator("a").count(),5);
  assert((await hero.boundingBox()).y<(await p.getByTestId("home-intelligent-search").boundingBox()).y,"historic video precedes search");
 }else{
  assert(await intro.isVisible(),"ordinary browser has its own compact website introduction");
  const rect=await intro.boundingBox(),heroRect=await hero.boundingBox();
  assert(rect.x>=-1&&rect.x+rect.width<=width+1&&rect.height>0,"responsive web panel");
  near(rect.y+rect.height,heroRect.y,"new presentation flows directly into existing hero");
  assert.equal(await intro.locator("a,button,[role=button],[role=link]").count(),0,"presentation is text only, no duplicate CTA");
  const label=intro.getByText("MKA.P-MS · Site internet",{exact:true});
  assert.equal(await intro.locator("p").count(),1,"compact approved site identity, no repetitive intro");
  assert(await label.isVisible(),"site identity retained");
  const identity=await label.evaluate(el=>({align:getComputedStyle(el).textAlign,rect:el.getBoundingClientRect().toJSON()}));
  assert.equal(identity.align,"center","site identity centered");
  near(identity.rect.x+identity.rect.width/2,rect.x+rect.width/2,"site identity centered horizontally");
  // The actual presentation now lives on the video, rather than duplicating
  // its explanation above it. Keep the four activities, global scope and CTA.
  const title=hero.getByRole("heading",{name:"Achetez, vendez, louez, réparez",exact:true});
  const scope=hero.getByText("Votre univers automobile, partout dans le monde.",{exact:true});
  assert(await title.isVisible()&&await scope.isVisible(),"site presentation retains automotive scope and worldwide coverage");
  for(const item of [title,scope]){
   const info=await item.evaluate(el=>({align:getComputedStyle(el).textAlign,rect:el.getBoundingClientRect().toJSON()}));
   assert.equal(info.align,"center","hero text centered");
   near(info.rect.x+info.rect.width/2,heroRect.x+heroRect.width/2,"hero text centered horizontally");
  }
  assert.equal(await hero.getByTestId("home-hero-service").count(),1,"single existing video service action");
  assert.equal(await p.getByTestId("main-app-workspace").count(),0,"website does not mount native workspace");
  assert(await p.getByTestId("home-market-zone").isVisible(),"destination filter retained");
 }
}
function assertStatusBand(m,safe,label,fullyVisible=false,installed=false){
 const b=m.band;
 assert.equal(b.ariaHidden,"true",label+" inert decoration");
 if(m.width>=1024){assert.equal(b.display,"none",label+" desktop unchanged");near(b.height,0,label+" desktop band absent");return;}
 assert.equal(b.position,"fixed",label+" fixed safe surface");assert.equal(b.pointerEvents,"none",label+" does not intercept clicks");
 assert.equal(b.background,"rgb(255, 255, 255)",label+" opaque white safe surface");
 assert(b.z>m.headerZ&&b.z>m.searchZ,label+" paints above header and sticky search");
 near(b.top,0,label+" starts at viewport top");near(b.bottom,safe,label+" ends at safe-area boundary");near(b.height,safe,label+" no extra inset");
 near(b.left,0,label+" left edge");near(b.right,m.width,label+" right edge");
 if(fullyVisible){assert.equal(m.controlTops.length,installed?4:5,label+" logo and all expected controls");assert(m.controlTops.every(y=>y>=safe-1),label+" fully restored controls clear of status bar: "+JSON.stringify(m.controlTops));}
}
async function scroll(p,y){await p.evaluate(y=>window.scrollTo({top:y,behavior:"instant"}),y);await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));}
async function waitEdge(p){await p.waitForFunction(()=>Math.abs(document.querySelector(".mka-shared-header").getBoundingClientRect().bottom-document.querySelector(".mka-home-search-sticky").getBoundingClientRect().top)<=2);}
for(const [kind,browserType,executablePath] of engines){
 const browser=await browserType.launch({headless:true,executablePath,...kind==="chromium"?{args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]}:{}});
 try{
  for(const width of (process.env.QA_WIDTHS||"320,390,768,1440").split(",").map(Number)){
   const safe=width===390?59:width<1024?24:0;
   const {ctx,p,errors}=await setup(browser,width,{safe});
   const initial=await measure(p);
   await assertPresentation(p,width);
   if(width>=1024){
    assert(await p.locator(".mka-home-desktop-header").isVisible());
    assertStatusBand(initial,0,"desktop initial");
    await scroll(p,initial.documentY+200);
    near((await measure(p)).searchTop,117,"desktop sticky unchanged");
    assertStatusBand(await measure(p),0,"desktop scrolled");
    assert.equal(await p.locator(".mka-shared-layout").evaluate(e=>e.style.getPropertyValue("--mka-home-search-top")),"");
   }else{
    await p.waitForFunction(()=>document.querySelector(".mka-shared-layout").style.getPropertyValue("--mka-home-search-top")!=="");
    const start=await measure(p);
    near(start.headerTop,0,"initial header visible");
    assertStatusBand(start,safe,"initial",true);
    near(start.spacer,start.headerHeight,"original spacer remains");
    assert.equal(start.buttons,4);assert.equal(start.nav,6);
    await scroll(p,start.documentY-start.headerHeight-12);
    near((await measure(p)).headerTop,0,"header visible before search meets it");
    assertStatusBand(await measure(p),safe,"before hand-off",true);
    await scroll(p,start.documentY-(safe+(start.headerHeight-safe)/2));
    await waitEdge(p);const mid=await measure(p);
    assert(mid.headerTop<-10&&mid.headerBottom>safe+10,"partial hand-off "+JSON.stringify(mid));
    near(mid.searchTop,mid.anchor,"search follows normal anchor before pin");
    near(mid.spacer,start.spacer,"spacer never shrinks");
    assertStatusBand(mid,safe,"partial descent");
    await scroll(p,start.documentY+220);await waitEdge(p);const deep=await measure(p);
    near(deep.searchTop,safe,"sticky search at safe top");
    near(deep.headerBottom,safe,"header moved out without overlap");
    near(deep.documentY,start.documentY,"natural anchor unchanged");
    near(deep.spacer,start.spacer,"no scroll jump");
    assert(deep.scrollWidth<=deep.width+2,"horizontal overflow");
    assert.equal(deep.buttons,start.buttons);assert.equal(deep.nav,6);
    assertStatusBand(deep,safe,"fully pinned");
    // User report: scroll UP from service content through the partially restored header.
    await scroll(p,start.documentY-(safe+(start.headerHeight-safe)/2));
    await waitEdge(p);const rising=await measure(p);
    assert(rising.headerTop<-10&&rising.headerBottom>safe+10,"partial ascent "+JSON.stringify(rising));
    near(rising.searchTop,mid.searchTop,"same hand-off edge on ascent");
    near(rising.spacer,start.spacer,"no scroll jump on ascent");
    assertStatusBand(rising,safe,"partial ascent");
    await scroll(p,0);
    const restored=await measure(p);
    near(restored.headerTop,0,"fully restored at top");
    near(restored.spacer,start.spacer,"original spacer remains on restoration");
    assertStatusBand(restored,safe,"fully restored on ascent",true);
    await scroll(p,start.documentY+220);await waitEdge(p);
    assertStatusBand(await measure(p),safe,"re-pinned after ascent");
    const zone=p.getByTestId("home-market-zone").getByRole("button",{name:/Zone d’annonces :/});
    await zone.click();await p.getByTestId("home-market-zone").getByRole("dialog").waitFor();await p.keyboard.press("Escape");
    // Keyboard focus must reveal the menu without removing any header controls.
    await p.keyboard.press("Tab");
    const menu=p.locator(".mka-shared-header-actions").getByRole("button",{name:"Menu",exact:true});
    await menu.focus();await p.waitForFunction(()=>Math.abs(document.querySelector(".mka-shared-header").getBoundingClientRect().top)<=2);
    assertStatusBand(await measure(p),safe,"keyboard restoration",true);
    await menu.click();await p.getByTestId("global-account-menu").waitFor();
    await p.keyboard.press("Escape");await p.getByTestId("global-account-menu").waitFor({state:"detached"});
    await p.getByTestId("home-intelligent-search").getByRole("link",{name:/Recherche intelligente/}).click();
    await p.waitForURL(/recherche-universelle/);
    await p.waitForFunction(()=>!document.querySelector(".mka-shared-layout")?.hasAttribute("data-mobile-home-header"));
    near(await p.locator(".mka-shared-header").evaluate(e=>e.getBoundingClientRect().top),0,"header restored on different route");
    await p.locator(".mka-shared-bottom-nav").getByRole("link",{name:"Accueil"}).click();
    await p.getByTestId("home-intelligent-search").waitFor();await scroll(p,0);
    near((await measure(p)).headerTop,0,"header restored on return to home");
    assertStatusBand(await measure(p),safe,"home after navigation",true);
    if(width===390){
     await p.getByTestId("home-premium-services").getByRole("link",{name:"Tout voir",exact:true}).click();
     await p.waitForURL(/\/services$/);
     await p.locator(".mka-shared-bottom-nav").getByRole("link",{name:"Accueil"}).click();
     await p.getByTestId("main-web-home-intro").waitFor();
     await scroll(p,0);
     await assertPresentation(p,width);
    }
   }
   assert.deepEqual(errors,[]);await ctx.close();
   console.log(kind+" "+width+"px PASS real Home/Layout hand-off, stable spacer, focus/menu, nav and route restoration");
  }
  for(const options of [{reducedMotion:"reduce"},{classic:true},{reducedMotion:"reduce",safe:59},{classic:true,safe:59}]){
   const {ctx,p,errors}=await setup(browser,390,options);const initial=await measure(p);await scroll(p,initial.documentY+200);
   const deep=await measure(p);near(deep.headerTop,0,"classic header visible");near(deep.searchTop,deep.headerHeight,"classic sticky restored");
   assertStatusBand(deep,options.safe||0,"classic/reduced-motion",true);
   assert.equal(await p.locator(".mka-shared-layout").evaluate(e=>e.style.getPropertyValue("--mka-home-search-top")),"");
   assert.deepEqual(errors,[]);await ctx.close();console.log(kind+" classic/reduced-motion PASS",options);
  }
  // Existing no-inset mobile cases remain covered, including a real MAIN UA
  // signature without simulating an Android bridge or claiming a physical device.
  for(const [width,native,installed] of [[320,false,null],[768,false,null],[390,true,null],[768,true,null],[390,false,"ios"],[768,false,"pwa"]]){
   const {ctx,p,errors}=await setup(browser,width,{native,installed,safe:0});
   await p.waitForFunction(()=>document.querySelector(".mka-shared-layout").style.getPropertyValue("--mka-home-search-top")!=="");
   const initial=await measure(p);
   await assertPresentation(p,width,native||!!installed);
   near(initial.headerHeight,73,"zero inset adds no header padding or native double padding");
   assertStatusBand(initial,0,"zero inset initial",true,native||!!installed);
   await scroll(p,initial.documentY+220);await waitEdge(p);
   const deep=await measure(p);
   near(deep.searchTop,0,"zero inset sticky top unchanged");
   assertStatusBand(deep,0,"zero inset pinned");
   await scroll(p,0);
   near((await measure(p)).headerTop,0,"zero inset header restored");
   assertStatusBand(await measure(p),0,"zero inset restored",true,native||!!installed);
   assert.deepEqual(errors,[]);await ctx.close();
   console.log(kind+" "+width+"px "+(native?"MAIN UA":installed||"web")+" zero-inset PASS");
  }
  // MAIN installed app entering the separate B2B portal. Simulate the real iOS
  // notch 59px and zero-inset Android WebView; test only this route's chrome.
  for(const [width,native,installed,safe,signed] of [[320,true,null,0,true],[390,true,null,0,false],[390,false,"ios",59,true],[768,false,"ios",24,false],[1024,false,"pwa",0,true]]){
   const {ctx,p,errors}=await setup(browser,width,{native,installed,safe:0,signed});
   await p.goto(origin+"/b2b?metier=partenaires",{waitUntil:"domcontentloaded"});
   const header=p.locator(".mka-b2b-header");await header.waitFor();await p.getByRole("heading",{name:"Rejoindre le réseau",exact:true}).waitFor();
   await header.evaluate((e,n)=>e.style.setProperty("--mka-b2b-safe-top",n+"px"),safe);
   const check=async()=>{const r=await header.evaluate(e=>({top:e.getBoundingClientRect().top,row:e.querySelector(".mka-b2b-header-row").getBoundingClientRect().top,padding:parseFloat(getComputedStyle(e).paddingTop),overflow:document.documentElement.scrollWidth>innerWidth+2}));near(r.padding,safe,"B2B exact inset");near(r.top,0,"B2B sticky top");near(r.row,safe,"B2B controls clear OS bar");assert(!r.overflow,JSON.stringify(r));};
   await check();await scroll(p,600);await check();await scroll(p,0);await check();
   if(signed)await header.getByRole("button",{name:"Quitter",exact:true}).waitFor();
   const ret=header.getByRole("link",{name:"Retour à l’application",exact:true});assert.equal(await ret.count(),1);assert.equal(await ret.getAttribute("href"),"/");await ret.click();await p.waitForURL(origin+"/");await p.getByTestId("home-intelligent-search").waitFor();assert.equal(await p.locator(".mka-b2b-header").count(),0);assert.deepEqual(errors,[]);await ctx.close();console.log(kind+" "+width+"px B2B safe area and MAIN return PASS");
  }
 }finally{await browser.close();}
}
