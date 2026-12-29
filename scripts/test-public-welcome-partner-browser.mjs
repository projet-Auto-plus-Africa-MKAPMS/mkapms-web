/** Visitor acquisition through actual compiled routes. Only local assets and fictitious API responses. */
import assert from "node:assert/strict";
import superjson from "superjson";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186", origin=new URL(base).origin;
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const domains=["www.mkapms.site","www.mkapms.pro"];
const key="mkapms_public_welcome_seen_session_v2", legacyKey="mkapms_public_welcome_seen_v1", selector='dialog[data-testid="public-welcome-portal"][open]';
const partner="/partenaires/inscription-partenaire";
const sizes=[["chromium",chromium,320],["chromium",chromium,390],["chromium",chromium,768],["chromium",chromium,1440],["webkit",webkit,390]];
for(const [kind,engine,width] of sizes){
 if(process.env.QA_ENGINE&&process.env.QA_ENGINE!==kind)continue;
 if(process.env.QA_WIDTHS&&!process.env.QA_WIDTHS.split(",").includes(String(width)))continue;
 const browser=await engine.launch({headless:true,...kind==="chromium"?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]}:{}});
 async function fixture({variant="",signed=false,returning=false,storageDenied=false,domain=origin,country=true,usedCars="available",delayUsed=0,viewport={width,height:width===320?640:844}}={}){
  const ua=variant?"Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 MKAPMSApp/1.7.11 ("+variant+")":undefined;
  const ctx=await browser.newContext({viewport,locale:"fr-FR",reducedMotion:"reduce",userAgent:ua});
  await ctx.addInitScript(({key,returning,storageDenied,signed,country})=>{
   // Welcome/partner fixtures model a device that already rejected optional
   // measurement. The separate consent test exercises BOTH panels on a truly
   // fresh visitor before any cookie choice is made.
   document.cookie="mkapms_audience_v1=no; Path=/; SameSite=Lax";
   document.cookie="mkapms_search_metrics_v2=no; Path=/; SameSite=Lax";
   localStorage.setItem("mkapms_install_dismissed",String(Date.now()));
   if(country){localStorage.setItem("mkapms_country","FR");localStorage.setItem("mkapms_country_origin","manual");}
   if(returning)sessionStorage.setItem(key,"1");
   if(storageDenied){
    const read=Storage.prototype.getItem,write=Storage.prototype.setItem;
    Storage.prototype.getItem=function(k){if(this===sessionStorage&&k===key)throw new DOMException("Fixture preference denied","SecurityError");return read.call(this,k);};
    Storage.prototype.setItem=function(k,v){if(this===sessionStorage&&k===key)throw new DOMException("Fixture preference denied","SecurityError");return write.call(this,k,v);};
   }
   if(signed)localStorage.setItem("mkapms_token","fixture-only");
   Object.defineProperty(navigator,"permissions",{value:{query:async()=>({state:"prompt"})}});
  },{key,returning,storageDenied,signed,country});
  const p=await ctx.newPage(),mutations=[],usedQueries=[];
  await ctx.route("**/*",async route=>{
   const u=new URL(route.request().url());
   if(u.origin!==origin&&!domains.includes(u.hostname))return route.abort();
   if(u.pathname.startsWith("/api/trpc/")){
    const methods=u.pathname.split("/api/trpc/")[1].split(",");
    if(route.request().method()==="POST")mutations.push(...methods);
    const inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
    const rs=await Promise.all(methods.map(async(m,i)=>{
     const envelope=inputs[i]??inputs;const input=envelope?.json!==undefined?superjson.deserialize(envelope):envelope;let json=[];
     if(m==="auth.me")json=signed?{id:1,name:"Fixture",email:"test@fixture.invalid",role:"user",accountType:"particulier",country:"FR"}:null;
     else if(m==="resilience.acces")json={open:true};
     else if(m==="currency.rates")json={rates:{EUR:1},live:false};
     else if(m==="annonces.list"){
      // Only the precise used-car public inventory query is populated. The
      // fixtures model two published cars, not an actual live stock count.
      if(input.limit===2&&input.type==="vente"&&input.etat==="occasion"&&Array.isArray(input.categories)){
       assert(input.categories.includes("citadine")&&input.categories.includes("berline")&&!input.categories.includes("moto"),"same public used-car categories");
       usedQueries.push(input);
       if(delayUsed)await new Promise(r=>setTimeout(r,delayUsed));
       if(usedCars==="error")return {error:{json:{message:"Fixture inventory unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:m}}}};
       json=usedCars==="available"?{items:[{id:701,titre:"Voiture fixture 1",type:"vente",categorie:"citadine",etat:"occasion",status:"publiee",pays:input.pays||"FR"},{id:702,titre:"Voiture fixture 2",type:"vente",categorie:"berline",etat:"occasion",status:"publiee",pays:input.pays||"FR"}],total:2}:{items:[],total:0};
      }else json={items:[],total:0};
     }
     else if(m==="annonces.facettes")json={};
     else if(m==="meta.homeStats")json={membres:0,vehicules:0};
     else if(m==="garages.list"||m==="pieces.catalog")json={items:[],total:0};
     else if(m==="notifications.unreadCount")json=0;
     else if(m==="meta.legal")json=null;
     else if(m==="proPortal.countries")json=[{code:"FR",name:"France"}];
     else if(m==="country.list")json=[{code:"FR",nameFr:"France",defaultCurrency:"EUR",defaultLanguage:"fr"}];
     else if(m==="buttonEngine.resoudre")json={genre:"formulaire",cible:"assistant",cibleCassee:false};
     return {result:{data:{json}}};
    }));return route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?rs:rs[0])});
   }
   if(u.origin===origin)return route.continue();
   if(u.pathname.startsWith("/api/"))return route.fulfill({contentType:"application/json",body:"{}"});
   try{return await route.fulfill({response:await route.fetch({url:origin+u.pathname+u.search})});}catch{return route.abort();}
  });
  async function go(path){await p.goto(domain+path,{waitUntil:"domcontentloaded",timeout:90000});await p.locator("#root").waitFor({timeout:90000});await p.waitForTimeout(800);}
  return {ctx,p,go,mutations,usedQueries};
 }
 async function fresh(path="/",options={}){
  const f=await fixture(options);await f.go(path);await f.p.locator(selector).waitFor({timeout:30000});return f;
 }
 async function hidden(f){await f.p.locator(selector).waitFor({state:"detached",timeout:30000});}
 async function close(f){await f.ctx.close();}
 try{
  let f=await fresh(),d=f.p.locator(selector);
  const used=d.getByRole("link",{name:/Voir les véhicules/});await used.waitFor({timeout:30000});
  assert.equal(await d.locator(".mka-public-welcome-actions").getByRole("link").count(),2);assert.equal(await d.getByRole("button").count(),2);
  assert.equal(await used.getAttribute("href"),"/voiture-occasion?pays=FR");
  assert(f.usedQueries.some(q=>q.pays==="FR"),"explicit device country used for inventory");
  assert.equal(await d.locator(".mka-public-welcome-signup").getByRole("link").count(),2);
  assert.equal(await d.getByRole("link",{name:"créez votre compte",exact:true}).getAttribute("href"),"/connexion?tab=register");
  assert.equal(await d.getByRole("link",{name:"créez votre compte professionnel",exact:true}).getAttribute("href"),"/connexion?tab=register&next=%2Fpro%2Fdemarrer");
  assert.match(await d.innerText(),/ouvre progressivement ses services/);
  assert.equal(await d.getByText("Explorez librement, sans créer de compte.",{exact:true}).count(),0);
  assert(!/code promo|réduction|remise/i.test(await d.innerText()),"no invented promotion");
  assert.equal(await d.getByRole("link",{name:"Devenir partenaire"}).getAttribute("href"),partner);
  const geom=await d.evaluate(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,w:innerWidth,h:innerHeight,contentW:e.querySelector(".mka-public-welcome-content").getBoundingClientRect().width,contentX:e.querySelector(".mka-public-welcome-content").getBoundingClientRect().x,dialogOverflow:e.scrollWidth>e.clientWidth+1,targets:[...e.querySelectorAll(".mka-public-welcome-actions>a,.mka-public-welcome-actions>button")].map(b=>b.getBoundingClientRect().height),back:getComputedStyle(e,"::backdrop").backgroundColor,overflow:document.documentElement.scrollWidth>innerWidth+2};});
  assert(geom.x>=0&&geom.y>=0&&geom.right<=geom.w+1&&geom.bottom<=geom.h+1&&!geom.overflow,JSON.stringify(geom));
  assert(geom.targets.every(h=>h>=44));assert(/0\.28/.test(geom.back));
  // The actual dialog must fill the viewport, not merely fit inside it.
  assert(Math.abs(geom.x)<=1&&Math.abs(geom.y)<=1&&Math.abs(geom.right-geom.w)<=1&&Math.abs(geom.bottom-geom.h)<=1,"full-screen welcome "+JSON.stringify(geom));
  assert(geom.contentW>0&&geom.contentW<=560&&Math.abs(geom.contentX-(geom.w-geom.contentW)/2)<=2&&!geom.dialogOverflow,"readable centred content "+JSON.stringify(geom));
  if(process.env.QA_CAPTURE_DIR)await f.p.screenshot({path:process.env.QA_CAPTURE_DIR+"/"+kind+"-"+width+"-welcome-blue.png"});
  await d.click({position:{x:4,y:80}});assert(await d.isVisible(),"blank full-screen surface must not dismiss");
  await d.getByRole("button",{name:"Découvrir"}).click();await hidden(f);assert.equal(new URL(f.p.url()).pathname,"/");
  assert.equal(await f.p.evaluate(k=>sessionStorage.getItem(k),key),"1");
  assert.equal(await f.p.evaluate(k=>localStorage.getItem(k),key),null,"session mark is not persisted");
  const hero=f.p.getByTestId("home-video-hero");assert.deepEqual(await hero.locator("video").evaluateAll(vs=>vs.map(v=>v.getAttribute("src"))),["acheter","vendre","louer","reparer","finance","services"].map(n=>"/videos/home/home_"+n+".mp4"));
  const cta=f.p.getByTestId("public-partner-invitation");assert.equal(await cta.count(),1);assert.equal(await cta.getByRole("link").getAttribute("href"),partner);
  await f.p.reload({waitUntil:"domcontentloaded"});await f.p.getByTestId("home-video-hero").waitFor();await hidden(f);await f.go("/louer");await hidden(f);assert.equal(await f.p.evaluate(k=>sessionStorage.getItem(k),key),"1","same tab retains the visit mark across routes and reload");await close(f);
  f=await fresh();await f.p.locator(selector).getByRole("link",{name:/Voir les véhicules/}).click();await f.p.waitForURL(u=>u.pathname==="/voiture-occasion");await hidden(f);await close(f);
  f=await fresh();await f.p.locator(selector).getByRole("link",{name:"Devenir partenaire"}).click();await f.p.waitForURL(u=>u.pathname===partner);await f.p.locator("#partner-profession").waitFor();assert.equal(await f.p.locator("#partner-profession").inputValue(),"");await hidden(f);assert(!f.mutations.includes("partnerEngine.candidater"));await close(f);
  f=await fresh("/louer");await f.p.keyboard.press("Escape");await hidden(f);assert.equal(new URL(f.p.url()).pathname,"/louer");await close(f);
  if(width===390){
   // Empty, failed and still-loading inventory never show a used-car CTA.
   for(const usedCars of ["empty","error"]){
    f=await fresh("/",{usedCars});const modal=f.p.locator(selector);
    await f.p.waitForFunction(()=>document.querySelector('[data-testid="public-welcome-portal"][open]'));
    assert.equal(await modal.getByRole("link",{name:/Voir les véhicules/}).count(),0,usedCars+" does not advertise used cars");
    assert(await modal.getByRole("button",{name:"Découvrir"}).isVisible());
    assert(await modal.getByRole("link",{name:"Devenir partenaire"}).isVisible());
    assert(await modal.getByRole("link",{name:"créez votre compte",exact:true}).isVisible());
    assert(await modal.getByRole("link",{name:"créez votre compte professionnel",exact:true}).isVisible());
    await modal.getByRole("button",{name:"Fermer l’accueil"}).click();await hidden(f);await close(f);
   }
   f=await fresh("/",{delayUsed:3500});let modal=f.p.locator(selector);
   assert.equal(await modal.getByRole("link",{name:/Voir les véhicules/}).count(),0,"welcome must not wait for inventory");
   await modal.getByRole("link",{name:/Voir les véhicules/}).waitFor({timeout:30000});
   await modal.getByRole("button",{name:"Fermer l’accueil"}).click();await close(f);
   // Both subtle registration links open the real account registration form.
   for(const [name,next] of [["créez votre compte",null],["créez votre compte professionnel","/pro/demarrer"]]){
    f=await fresh("/",{usedCars:"empty"});modal=f.p.locator(selector);
    await modal.getByRole("link",{name,exact:true}).click();
    await f.p.waitForURL(u=>u.pathname==="/connexion"&&u.searchParams.get("tab")==="register");
    assert.equal(new URL(f.p.url()).searchParams.get("next"),next);
    await f.p.locator("#connexion-profile").waitFor({timeout:30000});
    assert.equal(await f.p.locator("#connexion-profile").inputValue(),"particulier");
    if(next)await f.p.locator("#connexion-profile").selectOption("pro_vente");
    assert(!f.mutations.includes("auth.register"),"registration page only; no account created");
    await hidden(f);await close(f);
   }
   // Explicit URL country takes precedence; global stays global.
   for(const [path,pays,href] of [["/?pays=GN","GN","/voiture-occasion?pays=GN"],["/?pays=monde",undefined,"/voiture-occasion?pays=monde"]]){
    f=await fresh(path);modal=f.p.locator(selector);const link=modal.getByRole("link",{name:/Voir les véhicules/});await link.waitFor({timeout:30000});
    assert.equal(await link.getAttribute("href"),href);assert(f.usedQueries.some(q=>q.pays===pays));
    await modal.getByRole("button",{name:"Fermer l’accueil"}).click();await close(f);
   }
  }
  if(width===390){
   // A previously seen durable v1 mark must not hide a new visit. The old
   // mark remains untouched, and a real second tab shares that localStorage
   // without sharing the new session preference (no opener/cloned session).
   f=await fixture();await f.go("/voiture-occasion");await hidden(f);
   assert.equal(await f.p.evaluate(k=>sessionStorage.getItem(k),key),null);
   await f.p.evaluate(k=>localStorage.setItem(k,"1"),legacyKey);
   await f.go("/");await f.p.locator(selector).waitFor({timeout:30000});
   assert.equal(await f.p.evaluate(k=>localStorage.getItem(k),legacyKey),"1","legacy marker preserved");
   assert.equal(await f.p.evaluate(k=>sessionStorage.getItem(k),key),"1");
   assert.equal(await f.p.evaluate(k=>localStorage.getItem(k),key),null);
   await f.p.locator(selector).getByRole("button",{name:"Découvrir"}).click();await hidden(f);
   await f.p.reload({waitUntil:"domcontentloaded"});await f.p.getByTestId("home-video-hero").waitFor();await hidden(f);
   const second=await f.ctx.newPage();
   await second.goto(origin+"/voiture-occasion",{waitUntil:"domcontentloaded"});
   await second.locator("#root").waitFor();await second.waitForTimeout(800);
   await second.locator(selector).waitFor({state:"detached"});
   assert.equal(await second.evaluate(k=>localStorage.getItem(k),legacyKey),"1","same localStorage in second tab");
   assert.equal(await second.evaluate(k=>sessionStorage.getItem(k),key),null,"excluded page does not consume second visit");
   await second.goto(origin+"/",{waitUntil:"domcontentloaded"});
   await second.locator(selector).waitFor({timeout:30000});
   assert.equal(await second.evaluate(k=>sessionStorage.getItem(k),key),"1","new tab has its own visit mark");
   await second.locator(selector).getByRole("button",{name:"Fermer l’accueil"}).click();
   await second.locator(selector).waitFor({state:"detached"});
   await hidden(f);await second.close();await close(f);
   // The new optional destination invitation is independent of the welcome.
   // It must neither steal focus while the full-screen dialog is open nor
   // force a country choice after the visitor closes it.
   f=await fresh("/",{country:false,usedCars:"empty"});
   assert(f.usedQueries.some(q=>q.pays===undefined),"no guessed country restricts global used-car inventory");
   const hint=f.p.getByTestId("destination-first-visit"),welcome=f.p.locator(selector);
   await hint.waitFor({state:"attached"});
   assert(await welcome.evaluate(el=>el.contains(document.activeElement)),"welcome retains focus before destination hint");
   await welcome.getByRole("button",{name:"Découvrir"}).click();await hidden(f);
   await hint.getByRole("button",{name:"Plus tard, choisir ma destination"}).click();await hint.waitFor({state:"detached"});
   assert.equal(await f.p.evaluate(k=>sessionStorage.getItem(k),key),"1","destination dismissal does not reset welcome");
   assert.equal(await f.p.evaluate(()=>localStorage.getItem("mkapms_destination_hint_v1")),"1","destination hint retains its independent preference");
   assert.equal(await f.p.evaluate(()=>localStorage.getItem("mkapms_country_origin")),null,"no destination choice forced");
   await close(f);
   // If the preference is denied, the existing in-document fallback still
   // permits dismissal and prevents another overlay during SPA navigation.
   f=await fresh("/",{storageDenied:true});
   await f.p.locator(selector).getByRole("button",{name:"Découvrir"}).click();await hidden(f);
   const entry=f.p.getByTestId("public-partner-invitation").getByRole("link");
   await entry.click();await f.p.waitForURL(u=>u.pathname===partner);await hidden(f);
   await f.p.goBack();await f.p.getByTestId("home-video-hero").waitFor();await hidden(f);await close(f);
  }
  if(width===390){
   // A short landscape viewport must start at the viewport edge and permit
   // scrolling to each action while the explicit close remains reachable.
   f=await fresh("/",{viewport:{width:844,height:240}});const short=f.p.locator(selector);
   const sg=await short.evaluate(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,w:innerWidth,h:innerHeight,client:e.clientHeight,scroll:e.scrollHeight};});
   assert(Math.abs(sg.x)<=1&&Math.abs(sg.y)<=1&&Math.abs(sg.right-sg.w)<=1&&Math.abs(sg.bottom-sg.h)<=1&&sg.scroll>sg.client,"short full-screen scroll "+JSON.stringify(sg));
   await short.getByRole("link",{name:/Voir les véhicules/}).waitFor({timeout:30000});
   for(const action of [short.getByRole("link",{name:/Voir les véhicules/}),short.getByRole("button",{name:"Découvrir"}),short.getByRole("link",{name:"Devenir partenaire"}),short.getByRole("link",{name:"créez votre compte",exact:true}),short.getByRole("link",{name:"créez votre compte professionnel",exact:true})]){
    await action.scrollIntoViewIfNeeded();const ar=await action.evaluate(e=>{const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,h:innerHeight};});
    assert(ar.top>=-1&&ar.bottom<=ar.h+1,"short-screen accessible action "+JSON.stringify(ar));
   }
   const exit=short.getByRole("button",{name:"Fermer l’accueil"});
   const er=await exit.evaluate(e=>{const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,h:innerHeight};});
   assert(er.top>=-1&&er.bottom<=er.h+1,"close stays reachable after scrolling "+JSON.stringify(er));
   await exit.click();await hidden(f);assert.equal(new URL(f.p.url()).pathname,"/");await close(f);
  }
  if(width===390&&kind==="chromium"){
   for(const [path,profile] of [["/devis","service-automobile"],["/vendre","vendeur-vehicules"],["/garages","service-automobile"],["/pieces","pieces-automobiles"]]){
    console.log("Testing contextual invitation",path);f=await fresh(path);await f.p.locator(selector).getByRole("button",{name:"Fermer l’accueil"}).click();await hidden(f);
    const c=f.p.getByTestId("public-partner-invitation");await c.waitFor();assert.equal(await c.count(),1,path);assert.equal(await c.getByRole("link").getAttribute("href"),partner+"?profil="+profile,path);
    if(path==="/garages"){await c.getByRole("link").click();await f.p.locator("#partner-profession").waitFor();assert.match(await f.p.locator("#partner-profession").inputValue(),/garage/);}
    assert(!f.mutations.includes("partnerEngine.candidater"));await close(f);
   }
   f=await fresh("/",{variant:"grandpublic"});await f.p.locator(selector).evaluate(el=>el.dispatchEvent(new Event("cancel",{cancelable:true})));await hidden(f);await close(f);
   for(const path of ["/voiture-occasion","/connexion","/pieces?panier=1","/vendre?depot=1","/devis?estimation=1","/louer?pays=FR&ville=Paris","/b2b","/investisseurs/espace-investisseurs","/intelligences"]){
    console.log("Testing exclusion",path);f=await fixture();await f.go(path);await hidden(f);assert.equal(await f.p.evaluate(k=>sessionStorage.getItem(k),key),null,path);assert.equal(f.usedQueries.length,0,"excluded welcome inventory not requested "+path);await close(f);
   }
   for(const variant of ["pro","intelligence","investor","command"]){f=await fixture({variant});await f.go("/");await hidden(f);assert.equal(await f.p.evaluate(k=>sessionStorage.getItem(k),key),null,variant+" exclusion must not consume visit");await close(f);}
   f=await fixture({signed:true});await f.go("/");await hidden(f);assert.equal(await f.p.evaluate(k=>sessionStorage.getItem(k),key),null,"authenticated exclusion must not consume visit");await close(f);
   f=await fixture({domain:"https://www.mkapms.pro"});await f.go("/");await hidden(f);assert.equal(await f.p.evaluate(k=>sessionStorage.getItem(k),key),null,"professional domain must not consume visit");await close(f);
   f=await fresh("/",{domain:"https://www.mkapms.site"});await f.p.locator(selector).getByRole("button",{name:"Découvrir"}).click();await hidden(f);assert.equal(await f.p.getByTestId("public-partner-invitation").count(),1);await close(f);
  }
  console.log(kind,width,"PASS first visit choice, VO, discover, partner, returning, contextual invitation; no candidature write");
 }finally{await browser.close();}
}
