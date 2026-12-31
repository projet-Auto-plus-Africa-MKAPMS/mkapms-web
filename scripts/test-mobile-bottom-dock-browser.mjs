/** Mobile docking regression: real routes, synthetic viewport/share and fixture data only. */
import assert from "node:assert/strict";
const playwright=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const {chromium,webkit}=playwright.default||playwright;
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5215";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const longTitle="Mercedes-Benz Classe V 300 d 4MATIC Extra-Longue Édition Professionnelle Internationale — SérieExclusivementLongueSansEspacement";
const cases=[
 {id:201,path:"/acheter/mkapms-officiel/vehicule/201",cat:"officielle",name:"Chevrolet Captiva 2.0 Diesel LT 4WD",price:3200},
 {id:202,path:"/acheter/professionnel/vehicule/202",cat:"professionnelle",name:longTitle,price:98765432},
 {id:203,path:"/acheter/particulier/vehicule/203",cat:"particulier",name:"Toyota Land Cruiser Série Internationale",price:49200},
 {id:204,path:"/acheter/professionnel/vehicule/204",cat:"professionnelle",tier:"elite",name:"BMW Série 3 édition Elite",price:19999},
 {id:205,path:"/vehicule/205",cat:"professionnelle",boosted:true,name:"Ford Transit version professionnelle premium",price:23990},
 {id:206,path:"/louer/particulier/vehicule/206",cat:"particulier",rental:true,name:"Renault Fixture Location",price:50}
];
const photo='<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#dbeafe"/></svg>';
function listing(id){
 const c=cases.find(x=>x.id===id);if(!c)return null;
 return {id,titre:c.name,type:c.rental?"location":"vente",status:"publiee",categorie:"berline",categorieAnnonce:c.cat,
  ownership:c.cat==="officielle"?"plateforme":null,vendeurType:c.cat==="professionnelle"?"professionnel":"particulier",tier:c.tier,boosted:c.boosted===true,
  boostedUntil:c.boosted?"2099-01-01T00:00:00.000Z":null,ownerId:99,segmentLocation:c.rental?"particulier":null,
  devise:"EUR",prix:c.price,prixJour:c.rental?50:null,ville:"Belloy-en-France",pays:"FR",annee:2024,marque:"Fixture",modele:"Modèle",
  motorisation:"Diesel 130",carburant:"Diesel",kilometrage:123456,reference:"QA-"+id,description:"Annonce locale de test",photoPrincipale:"/fixture-car.jpg",
  photos:[{id:1,url:"/fixture-car.jpg",categorie:"exterieur"}],pointsForts:[],equipements:[],confort:[],securite:[],multimedia:[],imperfections:[],garanties:[],videos360:[],videosNormales:[],
  contactTelephone:"+33123456789",vendeur:{id:99,nom:"Vendeur fictif",name:"Vendeur fictif",rating:0,reviewCount:0,phone:"+33123456789"}};
}

const engines=[["chromium",chromium,process.env.CHROMIUM_PATH||undefined]];
if(process.env.QA_WEBKIT==="1")engines.push(["webkit",webkit,process.env.WEBKIT_PATH||undefined]);
const nav=".mka-shared-bottom-nav";
const near=(a,b,label)=>assert(Math.abs(a-b)<=2,label+" "+a+" != "+b);
async function bottom(page,{actions=false,desktop=false}={}){
 const metrics=await page.evaluate(()=>{
  const nav=document.querySelector(".mka-shared-bottom-nav");
  const dock=document.querySelector(".mka-mobile-bottom-dock");
  const action=document.querySelector(".mka-mobile-dock-actions > div");
  const spacer=document.querySelector(".mka-shared-nav-spacer");
  return {nav:nav?.getBoundingClientRect().toJSON(),dock:dock?.getBoundingClientRect().toJSON(),action:action?.getBoundingClientRect().toJSON(),spacer:spacer?.getBoundingClientRect().height,
  rootOverscroll:getComputedStyle(document.documentElement).overscrollBehaviorY,bodyOverscroll:getComputedStyle(document.body).overscrollBehaviorY,
  bottom:(visualViewport?.height??innerHeight)+(visualViewport?.offsetTop??0),
  targets:nav?[...nav.querySelectorAll("a")].map(a=>{const r=a.getBoundingClientRect();return r.height>=44&&document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.closest("a")===a;}):[]};});
 if(desktop){assert.equal(metrics.nav?.height,0,"desktop navigation hidden");assert.notEqual(metrics.rootOverscroll,"none","desktop retains normal root scrolling");return;}
 assert.equal(metrics.rootOverscroll,"none","disable root rubber-band only with the mobile shared dock");
 assert.equal(metrics.bodyOverscroll,"none","BODY fallback for mobile root rubber-band");
 assert.equal(metrics.targets.length,6);
 near(metrics.nav.bottom,metrics.bottom,"nav stays at visible bottom");
 assert(metrics.targets.every(Boolean),"six links are actually touchable "+JSON.stringify(metrics));
 assert(metrics.dock,"single dock mounted");
 near(metrics.spacer,metrics.dock.height,"reserved full dock height");
 if(actions){assert(metrics.action?.height>0,"actions stay visible during scroll");near(metrics.action.bottom,metrics.nav.top,"no overlap/gap");}
 else assert(!metrics.action?.height,"no old actions on home/tablet");
}
async function scroll(page,y){await page.evaluate(y=>window.scrollTo({top:y,behavior:"instant"}),y);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));}
// Desktop Playwright engines do not implement a physical iPhone compositor
// rubber-band. Reproduce the out-of-range viewport/scroll coordinates Safari
// can emit, but exercise the real dock event listeners and DOM geometry.
async function elastic(page, edge) {
 const result=await page.evaluate(async edge=>{
  const viewport=window.visualViewport;
  const nav=document.querySelector(".mka-shared-bottom-nav");
  const rect=()=>nav.getBoundingClientRect().bottom;
  const fixed=rect();
  const maxY=Math.max(0,document.scrollingElement.scrollHeight-document.scrollingElement.clientHeight);
  const height=viewport.height;
  const frames=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const replacements=[[window,"scrollY"],[viewport,"height"],[viewport,"offsetTop"]];
  const originals=replacements.map(([obj,key])=>Object.getOwnPropertyDescriptor(obj,key));
  const override=(obj,key,value)=>Object.defineProperty(obj,key,{configurable:true,value});
  const moved=[];
  try{
   for(const [scrollY,sampleHeight,top] of edge==="top"?
    [[0,height,-120],[-120,height-100,0],[0,height-60,-40]]:
    [[maxY+120,height-100,0],[maxY,height-60,140]]){
    override(window,"scrollY",scrollY);override(viewport,"height",sampleHeight);override(viewport,"offsetTop",top);
    window.dispatchEvent(new Event("scroll"));viewport.dispatchEvent(new Event("scroll"));viewport.dispatchEvent(new Event("resize"));
    await frames();
    moved.push({scrollY,top,height:sampleHeight,delta:rect()-fixed});
   }
   // A second drag where WebKit clips all coordinates to valid values:
   // the passive touch edge detector must hold the dock even without an
   // obviously out-of-range viewport sample.
   override(window,"scrollY",edge==="top"?0:maxY);override(viewport,"height",height);override(viewport,"offsetTop",0);
   window.dispatchEvent(new Event("scroll"));viewport.dispatchEvent(new Event("resize"));await frames();
   const touch=(type,y)=>{
    const event=new Event(type,{bubbles:true});
    Object.defineProperty(event,"touches",{value:y===null?[]:[{clientY:y}]});
    window.dispatchEvent(event);
   };
   touch("touchstart",400);touch("touchmove",edge==="top"?450:350);
   override(viewport,"height",height-100);
   window.dispatchEvent(new Event("scroll"));viewport.dispatchEvent(new Event("resize"));await frames();
   moved.push({gesture:edge,delta:rect()-fixed});
   touch("touchend",null);
   // A real, stable viewport shrink after the gesture (e.g. keyboard/chrome)
   // is still accommodated when the elastic latch has settled.
   await new Promise(resolve=>setTimeout(resolve,450));await frames();
   const afterRelease=rect()-fixed;
   if(Math.abs(afterRelease+100)>2)throw new Error("stable viewport resize after gesture "+afterRelease);
  }finally{
   replacements.forEach(([obj,key],i)=>{if(originals[i])Object.defineProperty(obj,key,originals[i]);else delete obj[key]});
   window.dispatchEvent(new Event("scroll"));viewport.dispatchEvent(new Event("resize"));
   await frames();
  }
  return {moved,restored:rect()-fixed};
 },edge);
 assert(result.moved.every(m=>Math.abs(m.delta)<=2),edge+" rubber-band moved dock "+JSON.stringify(result));
 near(result.restored,0,edge+" returns without dock displacement");
}

for(const [name,engine,executablePath] of engines){
 if(process.env.QA_ENGINE&&process.env.QA_ENGINE!==name)continue;
 const browser=await engine.launch({executablePath,headless:true,...name==="chromium"?{args:["--no-sandbox","--disable-dev-shm-usage"]}:{}});
 try{
 for(const [width,native] of [[320,false],[390,false],[390,true],[768,true],[1440,false]]){
  if(process.env.QA_WIDTHS&&!process.env.QA_WIDTHS.split(",").map(Number).includes(width))continue;
  const context=await browser.newContext({viewport:{width,height:844},isMobile:width<1024,hasTouch:width<1024,...(native?{userAgent:"Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 MKAPMSApp/1.7.13 (grandpublic)"}:{}),locale:"fr-FR",reducedMotion:"reduce"}),page=await context.newPage(),errors=[];
  let adminAccount=false;
  page.on("pageerror",error=>errors.push(error.message));
  // Absolute isolation: only local Vite and controlled tRPC fixtures.
  await page.route("**/*",route=>route.request().url().startsWith(base+"/")?route.continue():route.abort());
  await page.route("**/fixture-car.jpg",route=>route.fulfill({contentType:"image/svg+xml",body:photo}));
  await page.route("**/api/trpc/**",async route=>{
   const u=new URL(route.request().url()),ns=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
   const result=ns.map((proc,i)=>{
    const input=inputs[i]?.json??inputs.json??{};let json;
    if(proc==="auth.me")json=adminAccount?{id:99,name:"Compte fixture",email:"fixture@example.invalid",role:"super_admin",accountType:"particulier",country:"FR"}:null;
    else if(proc==="meta.legal")json=null;
    else if(proc==="admin.stats")json={users:12,annonces:8,garages:3,subscriptions:2,payments:7,devis:5};
    else if(proc==="admin.dashboard")json={caJour:1234.56,caSemaine:2000,caMois:3000,caAnnee:4000,commissionsMois:20,remboursementsMois:6,abonnementsActifs:2,nouveauxComptes:4,nouveauxParticuliers:3,nouveauxPros:1,vehiculesVendus:2,reservations:4,paiementsEnAttente:1,paiementsEchoues:0,litigesOuverts:0,kycEnAttente:1,annoncesEnAttente:1};
    else if(proc==="admin.kpis")json={vente:{vendus:2,total:8,tauxConversion:25,panierMoyen:1200},garage:{devisCrees:5,devisAcceptes:1,tauxAcceptation:20},location:{reservations:3},pieces:{commandes:0,boutiques:0,produits:0},livraison:{missions:2},afrique:{importations:0,paysActifs:[]}};
    else if(proc==="admin.annoncesAll")json={items:[],total:0};
    else if(proc==="platform.status")json={maintenance:false};
    else if(proc==="platform.monitoring")json={criticalOpen:0,events:[]};
    else if(proc.startsWith("admin."))json=[];
    else if(proc==="currency.rates")json={rates:{EUR:1,GNF:10000},live:false};
    else if(proc==="resilience.acces")json={open:true};
    else if(proc==="annonces.get")json=listing(input.id);
    // Real sale pages enable the estimate query as soon as the listing arrives.
    // Leaving it on the generic error fixture creates a delayed retry during
    // history/document navigation (WebKit can report that as a page error).
    else if(proc==="annonces.estimate")json={method:"estimation_marche",sampleSize:0,low:17000,mid:20000,high:23000};
    else if(proc==="annonces.incrementView")json={success:true};
    else if(proc==="annonces.list")json={items:[],total:0};
    else return {error:{json:{message:"Fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:proc}}}};
    return {result:{data:{json}}};
   });
   await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?result:result[0])});
  });
  await page.addInitScript(()=>{if(window.top!==window||!/^https?:/.test(location.protocol))return;if(!localStorage.getItem("mkapms_currency"))localStorage.setItem("mkapms_currency","EUR");localStorage.setItem("mkapms_country","FR");localStorage.setItem("mkapms_country_origin","manual");localStorage.setItem("mkapms_install_dismissed",String(Date.now()));sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1");document.cookie="mkapms_audience_v1=no; Path=/";document.cookie="mkapms_search_metrics_v2=no; Path=/";});

  for(const c of cases.slice(0,3)){
    // The previous case ends after browser history navigation, which can
    // issue another estimate asynchronously. End that document *before*
    // listening so a late response from it cannot be mistaken for this case.
    // Wait for the new request to finish and read its actual body before any
    // click/history navigation; keep the HTTP and payload assertions below.
    await page.goto("about:blank",{waitUntil:"load"});
    const estimation=page.waitForEvent("requestfinished",{predicate:r=>new URL(r.url()).pathname.split("/api/trpc/")[1]?.split(",").includes("annonces.estimate"),timeout:60000}).then(async request=>{
      const response=await request.response();
      assert(response,"estimate has a completed HTTP response");
      return {response,body:await response.json()};
    });
    const [, {response:reponseEstimation,body:corpsEstimation}]=await Promise.all([
      page.goto(base+c.path,{waitUntil:"domcontentloaded"}),
      estimation,
    ]);
    await page.getByRole("heading",{name:c.name,exact:true}).waitFor({timeout:60000});
    assert(reponseEstimation.ok(),"estimate fixture responds successfully");
    const estimationUrl=new URL(reponseEstimation.url());
    const indexEstimation=estimationUrl.pathname.split("/api/trpc/")[1].split(",").indexOf("annonces.estimate");
    const estimationResult=Array.isArray(corpsEstimation)?corpsEstimation[indexEstimation]:corpsEstimation;
    assert.equal(estimationResult?.result?.data?.json?.method,"estimation_marche","estimate fixture is consumed without an error/retry");
    const navigation=page.locator(nav);
    await navigation.waitFor({state:width<1024?"visible":"hidden"});
    if(width>=1024){await bottom(page,{desktop:true});console.log(name,width,c.path,"PASS desktop sans dock");continue;}
    const actions=width<768;
    if(actions) await page.locator(".mka-mobile-dock-actions button").first().waitFor();
    await page.locator(".mka-shared-layout").evaluate(el=>el.style.setProperty("--mka-layout-safe-bottom","34px"));
    await page.waitForFunction(()=>Math.abs(document.querySelector(".mka-shared-nav-spacer").getBoundingClientRect().height-document.querySelector(".mka-mobile-bottom-dock").getBoundingClientRect().height)<=1);
    for(const y of [0,400,900,1300,500,0]){await scroll(page,y);await bottom(page,{actions});}
    if(width===390&&c.id===201){
      // Emulate a Safari returning from its native share sheet with a
      // changed viewport while the layout viewport retains its old height.
      const share=page.getByRole("button",{name:"Partager",exact:true}).first();
      await share.evaluate(b=>b.scrollIntoView({block:"center"}));
      await page.evaluate(()=>{
        const original=visualViewport.height;
        Object.defineProperty(navigator,"share",{configurable:true,value:async()=>{
          Object.defineProperty(visualViewport,"height",{configurable:true,value:original-120});
        }});
      });
      await share.click();
      await page.waitForFunction(()=>Math.abs(document.querySelector(".mka-shared-bottom-nav").getBoundingClientRect().bottom-(visualViewport.offsetTop+visualViewport.height))<=2);
      await bottom(page,{actions:true});
      await scroll(page,1000);await bottom(page,{actions:true});
      await page.evaluate(()=>{delete visualViewport.height;window.dispatchEvent(new PageTransitionEvent("pageshow",{persisted:true}));});
      await page.waitForFunction(()=>Math.abs(document.querySelector(".mka-shared-bottom-nav").getBoundingClientRect().bottom-(visualViewport.offsetTop+visualViewport.height))<=2);
      await bottom(page,{actions:true});
      await scroll(page,0);await elastic(page,"top");await bottom(page,{actions:true});
      await scroll(page,100000000);await elastic(page,"bottom");await bottom(page,{actions:true});
    }
    await navigation.getByRole("link",{name:"Accueil"}).click();
    await page.waitForURL(base+"/");
    await page.getByTestId("home-intelligent-search").waitFor();
    await page.waitForFunction(()=>!document.querySelector(".mka-mobile-dock-actions > div")&&Math.abs(document.querySelector(".mka-shared-nav-spacer").getBoundingClientRect().height-document.querySelector(".mka-mobile-bottom-dock").getBoundingClientRect().height)<=1);
    for(const y of [0,700,1400,300,0]){await scroll(page,y);await bottom(page);}
    if(width===390&&c.id===201){
      await elastic(page,"top");await scroll(page,100000000);await elastic(page,"bottom");await bottom(page);
    }
    await page.goBack();await page.getByRole("heading",{name:c.name,exact:true}).waitFor();
    await page.waitForFunction(()=>Math.abs(document.querySelector(".mka-shared-nav-spacer").getBoundingClientRect().height-document.querySelector(".mka-mobile-bottom-dock").getBoundingClientRect().height)<=1);
    await bottom(page,{actions});
    if(actions&&c.id===201){
      // Les actions du dock restent réellement utilisables, sans achat ni
      // envoi de message : ces deux clics d'un invité mènent à la connexion.
      for(const label of ["Acheter","Message"]){
        await page.locator(".mka-mobile-dock-actions").getByRole("button",{name:label,exact:true}).click();
        await page.waitForURL(/\/connexion$/);
        await page.goBack();await page.getByRole("heading",{name:c.name,exact:true}).waitFor();
        await page.locator(".mka-mobile-dock-actions button").first().waitFor();
      }
    }
    console.log(name,width,native?"UA native simulé":"web",c.path,"PASS scroll partages retour accueil et historique");
  }
  if(width===390){
    // Reproduce the user's second report on the actual shared Back-office
    // route, both ordinary browser and simulated grandpublic native UA.
    adminAccount=true;
    await page.evaluate(()=>localStorage.setItem("mkapms_token","fixture-not-a-token"));
    await page.goto(base+"/admin",{waitUntil:"domcontentloaded"});
    await page.getByRole("heading",{name:"Back-office",exact:true}).waitFor({timeout:30000});
    await page.locator(nav).waitFor();
    await scroll(page,0);await bottom(page);await elastic(page,"top");
    await scroll(page,500);await bottom(page);
    await scroll(page,100000000);await bottom(page);await elastic(page,"bottom");
    await scroll(page,0);await bottom(page);
    console.log(name,width,native?"UA native simulé":"web","/admin PASS scroll et élastique aux deux extrémités");
    // A standalone full-screen entry must not inherit the shared root class.
    if(!native){
      await page.goto(base+"/intelligence",{waitUntil:"domcontentloaded"});
      await page.waitForFunction(()=>!document.documentElement.classList.contains("mka-shared-scroll-root"));
      assert.equal(await page.locator(".mka-mobile-bottom-dock").count(),0);
    }
  }
  assert.deepEqual(errors,[]);
  await context.close();
 }
 }finally{await browser.close();}
}
