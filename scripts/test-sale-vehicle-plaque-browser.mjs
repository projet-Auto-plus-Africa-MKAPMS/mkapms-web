/** Real vehicle routes, fixture only: no customer data, no calls/messages/payments. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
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
const source=readFileSync("client/src/pages/Vehicule.tsx","utf8");
assert.equal((source.match(/data-testid="sale-vehicle-plaque"/g)||[]).length,2);
assert(source.includes('if (isMkapmsStock && !isLocation)'));
assert(source.includes('&& !isLocation) {'));
const engines=[["chromium",chromium,process.env.CHROMIUM_PATH||undefined]];
if(process.env.QA_WEBKIT==="1")engines.push(["webkit",webkit,process.env.WEBKIT_PATH||undefined]);
for(const [name,engine,executablePath] of engines){
 const browser=await engine.launch({executablePath,headless:true,...name==="chromium"?{args:["--no-sandbox","--disable-dev-shm-usage"]}:{}});
 try{
 for(const width of (process.env.QA_WIDTHS||"320,390,768,1440").split(",").map(Number)){
  const context=await browser.newContext({viewport:{width,height:844},locale:"fr-FR",reducedMotion:"reduce"}),page=await context.newPage(),errors=[];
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
  await page.addInitScript(()=>{if(window.top!==window||!/^https?:/.test(location.protocol))return;if(!localStorage.getItem("mkapms_currency"))localStorage.setItem("mkapms_currency","EUR");localStorage.setItem("mkapms_country","FR");});
  for(const c of cases){
   // Test both normal EUR and long converted GNF prices; synthetic fixture only.
   if(page.url().startsWith(base+"/"))await page.evaluate(currency=>localStorage.setItem("mkapms_currency",currency),c.id===202?"GNF":"EUR");
   await page.goto(base+c.path,{waitUntil:"domcontentloaded"});
   await page.getByRole("heading",{name:c.name,exact:true}).waitFor({timeout:60000});
   const plaque=page.getByTestId("sale-vehicle-plaque");
   if(c.rental){assert.equal(await plaque.count(),0,"location unchanged");continue;}
   await plaque.waitFor();
   const title=plaque.getByRole("heading",{level:1,name:c.name,exact:true});
   const price=plaque.locator(".mka-sale-plaque__price");
   assert.equal(await plaque.count(),1);
   assert.equal(await plaque.getAttribute("role"),null);
   assert.equal(await plaque.getAttribute("tabindex"),null);
   assert.equal(await title.evaluate(el=>getComputedStyle(el).textAlign),"center");
   assert.equal(await title.textContent(),c.name);
   const ptext=await price.innerText();
   assert(c.id===202?/GNF|FG/i.test(ptext):ptext.includes("€"),ptext);
   assert((await plaque.innerText()).includes("/mois"),"estimation mensuelle conservée");
   assert((await plaque.innerText()).includes("Belloy-en-France"),"localisation conservée");
   assert((await plaque.innerText()).includes(c.cat==="officielle"?"MKA.P-MS Certifié":c.cat==="particulier"?"Particulier vérifié":"Pro vérifié"),"certification conservée");
   if(c.cat==="officielle")assert((await plaque.innerText()).includes("Réf. annonce"),"référence conservée");
   const geometry=await plaque.evaluate(el=>{
    const r=el.getBoundingClientRect(),s=getComputedStyle(el),h=el.querySelector("h1"),p=el.querySelector(".mka-sale-plaque__price");
    return {left:r.left,right:r.right,width:r.width,height:r.height,viewport:innerWidth,border:s.borderTopWidth,radius:parseFloat(s.borderTopLeftRadius),overflow:el.scrollWidth-el.clientWidth,titleOverflow:h.scrollWidth-h.clientWidth,priceOverflow:p.scrollWidth-p.clientWidth,pageOverflow:document.documentElement.scrollWidth-innerWidth,background:s.backgroundImage};
   });
   assert(geometry.left>=-1&&geometry.right<=geometry.viewport+1,c.path+" "+JSON.stringify(geometry));
   assert(geometry.overflow<=1&&geometry.titleOverflow<=1&&geometry.priceOverflow<=1,JSON.stringify(geometry));
   assert.equal(geometry.border,"1px");assert(geometry.radius>=30);assert(geometry.background.includes("linear-gradient"));
   assert(geometry.height<350,"plaque should remain compact "+JSON.stringify(geometry));
   assert(geometry.pageOverflow<=2,"page overflow "+JSON.stringify(geometry));
   if(c.tier==="elite")await page.getByText("PRO ELITE",{exact:true}).first().waitFor();
   if(c.boosted)await page.getByText("PRO PREMIUM",{exact:true}).first().waitFor();
   const photoImage=page.locator('img[src*="fixture-car.jpg"]').first();await photoImage.waitFor();
   const tel=page.locator('a[href="tel:+33123456789"]');assert(await tel.count()>0,"appel conservé");
   const wa=page.locator('a[href^="https://wa.me/33123456789"]');if(c.cat==="particulier")assert.equal(await wa.count(),0,"WhatsApp reste absent chez les particuliers");else assert(await wa.count()>0,"WhatsApp pro/officiel conservé");
   const msg=page.getByRole("button",{name:"Message",exact:true}).filter({visible:true}).first();await msg.waitFor();
   assert((await msg.boundingBox()).height>=44,"message tactile ≥44px");
   // Ne pas se contenter d’un clic avant le délai de 1,5 s de la bannière PWA.
   if(width<=390){
    await page.waitForTimeout(2100);
    assert.equal(await page.getByText("Téléchargez MKA.P-MS",{exact:true}).count(),0,"la bannière PWA ne couvre pas la fiche");
    assert.equal(await page.getByRole("button",{name:"Installer l'application",exact:true}).count(),0,"la bulle PWA ne couvre pas la fiche");
   }
   if(c.cat==="officielle"){
    const buy=page.getByRole("button",{name:"Acheter",exact:true}).filter({visible:true}).first();await buy.waitFor();
    assert((await buy.boundingBox()).height>=44,"acheter tactile ≥44px");
    await buy.click();await page.waitForURL(/\/connexion$/);await page.getByRole("button",{name:"Se connecter",exact:true}).first().waitFor(); // only login navigation, no payment
    if(width<=390){
     // Le passage SPA sur Connexion conserve le prompt et son état réduit.
     const banner=page.getByText("Téléchargez MKA.P-MS",{exact:true});await banner.waitFor();
     await page.getByRole("button",{name:"Réduire",exact:true}).click();
     const bubble=page.getByRole("button",{name:"Installer l'application",exact:true});await bubble.waitFor();
     await page.goBack();await page.getByTestId("sale-vehicle-plaque").waitFor();
     assert.equal(await bubble.count(),0,"retour SPA: bulle réduite masquée sur la fiche");
     assert.equal(await banner.count(),0);
     assert.equal(await page.evaluate(()=>localStorage.getItem("mkapms_install_dismissed")),null,"masquage temporaire, pas une fermeture permanente");
    }else{await page.goto(base+c.path);await page.getByTestId("sale-vehicle-plaque").waitFor();}
    await page.getByRole("button",{name:"Message",exact:true}).filter({visible:true}).first().click();await page.waitForURL(/\/connexion$/);await page.getByRole("button",{name:"Se connecter",exact:true}).first().waitFor(); // no message sent
    if(width<=390){
     const bubble=page.getByRole("button",{name:"Installer l'application",exact:true});await bubble.waitFor();
     await page.goBack();await page.getByTestId("sale-vehicle-plaque").waitFor();
     assert.equal(await bubble.count(),0);
     const guide=page.getByText("Ajouter le site à l’écran d’accueil",{exact:true});await guide.click();
     await page.getByText("iPhone / iPad :",{exact:true}).waitFor();
     assert.equal(await page.locator("details.market-footer-install").getAttribute("open"),"");
    }
   }
   if(process.env.QA_PLAQUE_SCREENSHOTS&&width===390&&[201,202].includes(c.id)) { /* evidence fixture only; official route may have navigated to login above */ await page.goto(base+c.path);await page.getByTestId("sale-vehicle-plaque").waitFor();await page.getByTestId("sale-vehicle-plaque").screenshot({path:process.env.QA_PLAQUE_SCREENSHOTS+"/"+c.id+".png"}); }
   console.log(name,width,c.path,"PASS plaque",Math.round(geometry.width),Math.round(geometry.height),"prix",ptext);
  }
  assert.deepEqual(errors,[]);
  await context.close();
 }
 }finally{await browser.close();}
}
