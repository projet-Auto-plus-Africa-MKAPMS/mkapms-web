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
  bottom:(visualViewport?.height??innerHeight)+(visualViewport?.offsetTop??0),
  targets:nav?[...nav.querySelectorAll("a")].map(a=>{const r=a.getBoundingClientRect();return r.height>=44&&document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.closest("a")===a;}):[]};});
 if(desktop){assert.equal(metrics.nav?.height,0,"desktop navigation hidden");return;}
 assert.equal(metrics.targets.length,6);
 near(metrics.nav.bottom,metrics.bottom,"nav stays at visible bottom");
 assert(metrics.targets.every(Boolean),"six links are actually touchable "+JSON.stringify(metrics));
 assert(metrics.dock,"single dock mounted");
 near(metrics.spacer,metrics.dock.height,"reserved full dock height");
 if(actions){assert(metrics.action?.height>0,"actions stay visible during scroll");near(metrics.action.bottom,metrics.nav.top,"no overlap/gap");}
 else assert(!metrics.action?.height,"no old actions on home/tablet");
}
async function scroll(page,y){await page.evaluate(y=>window.scrollTo({top:y,behavior:"instant"}),y);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));}
for(const [name,engine,executablePath] of engines){
 if(process.env.QA_ENGINE&&process.env.QA_ENGINE!==name)continue;
 const browser=await engine.launch({executablePath,headless:true,...name==="chromium"?{args:["--no-sandbox","--disable-dev-shm-usage"]}:{}});
 try{
 for(const [width,native] of [[320,false],[390,false],[390,true],[768,true],[1440,false]]){
  if(process.env.QA_WIDTHS&&!process.env.QA_WIDTHS.split(",").map(Number).includes(width))continue;
  const context=await browser.newContext({viewport:{width,height:844},isMobile:width<1024,hasTouch:width<1024,...(native?{userAgent:"Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 MKAPMSApp/1.7.13 (grandpublic)"}:{}),locale:"fr-FR",reducedMotion:"reduce"}),page=await context.newPage(),errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  // Absolute isolation: only local Vite and controlled tRPC fixtures.
  await page.route("**/*",route=>route.request().url().startsWith(base+"/")?route.continue():route.abort());
  await page.route("**/fixture-car.jpg",route=>route.fulfill({contentType:"image/svg+xml",body:photo}));
  await page.route("**/api/trpc/**",async route=>{
   const u=new URL(route.request().url()),ns=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
   const result=ns.map((proc,i)=>{
    const input=inputs[i]?.json??inputs.json??{};let json;
    if(proc==="auth.me"||proc==="meta.legal")json=null;
    else if(proc==="currency.rates")json={rates:{EUR:1,GNF:10000},live:false};
    else if(proc==="resilience.acces")json={open:true};
    else if(proc==="annonces.get")json=listing(input.id);
    else if(proc==="annonces.incrementView")json={success:true};
    else if(proc==="annonces.list")json={items:[],total:0};
    else return {error:{json:{message:"Fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:proc}}}};
    return {result:{data:{json}}};
   });
   await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?result:result[0])});
  });
  await page.addInitScript(()=>{if(window.top!==window||!/^https?:/.test(location.protocol))return;if(!localStorage.getItem("mkapms_currency"))localStorage.setItem("mkapms_currency","EUR");localStorage.setItem("mkapms_country","FR");localStorage.setItem("mkapms_country_origin","manual");localStorage.setItem("mkapms_install_dismissed",String(Date.now()));sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1");document.cookie="mkapms_audience_v1=no; Path=/";document.cookie="mkapms_search_metrics_v2=no; Path=/";});

  for(const c of cases.slice(0,3)){
    await page.goto(base+c.path,{waitUntil:"domcontentloaded"});
    await page.getByRole("heading",{name:c.name,exact:true}).waitFor({timeout:60000});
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
    }
    await navigation.getByRole("link",{name:"Accueil"}).click();
    await page.waitForURL(base+"/");
    await page.getByTestId("home-intelligent-search").waitFor();
    await page.waitForFunction(()=>!document.querySelector(".mka-mobile-dock-actions > div")&&Math.abs(document.querySelector(".mka-shared-nav-spacer").getBoundingClientRect().height-document.querySelector(".mka-mobile-bottom-dock").getBoundingClientRect().height)<=1);
    for(const y of [0,700,1400,300,0]){await scroll(page,y);await bottom(page);}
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
  assert.deepEqual(errors,[]);
  await context.close();
 }
 }finally{await browser.close();}
}
