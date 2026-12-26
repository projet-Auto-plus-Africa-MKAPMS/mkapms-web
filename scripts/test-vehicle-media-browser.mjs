/** Local, genuine 1-second silent synthetic WebM response. No published data or provider. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5209";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const bytes=Buffer.from("GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAAJjEU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHWTbuMU6uEElTDZ1OsggEjTbuMU6uEHFO7a1OsggJN7AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsCrXsYMPQkBNgIxMYXZmNjEuNy4xMDNXQYxMYXZmNjEuNy4xMDNEiYhAj0AAAAAAABZUrmvIrgEAAAAAAAA/14EBc8WI5MKCbKyc14+cgQAitZyDdW5kiIEAhoVWX1ZQOIOBASPjg4QL68IA4JCwgUC6gTCagQJVsIRVuYEBElTDZ/tzc59jwIBnyJlFo4dFTkNPREVSRIeMTGF2ZjYxLjcuMTAzc3PWY8CLY8WI5MKCbKyc149nyKFFo4dFTkNPREVSRIeUTGF2YzYxLjE5LjEwMSBsaWJ2cHhnyKFFo4hEVVJBVElPTkSHkzAwOjAwOjAxLjAwMDAwMDAwMAAfQ7Z1QKTngQCjv4EAAICQAwCdASpAADAAAEcIhYWIhYSIAgICdaoD+AP4Agc7eeLPMx5eAP7upj/+8Z50Fzf2Lv/d5sAYS/4QAKOWgQDIANEBAAEQEAAYABhYL/QACIwAAKOWgQGQANEBAAEQEAAYABhYL/QACIwAAKOWgQJYANEBAAEQEAAYABhYL/QACIwAAKOWgQMgANEBAAEQEAAYABhYL/QACIwAABxTu2uRu4+zgQC3iveBAfGCAaPwgQM=","base64");
// Exact data URL shape returned by /api/upload for the same real synthetic film.
const uploadedData="data:video/webm;base64,"+bytes.toString("base64");
const malformedData="data:video/webm;base64,not!base64";
const spoofedData="data:video/mp4;base64,"+Buffer.from("<svg/>").toString("base64");
const paths=[
 [201,"/acheter/mkapms-officiel/vehicule/201","officielle","vente"],
 [202,"/acheter/professionnel/vehicule/202","professionnelle","vente"],
 [203,"/acheter/particulier/vehicule/203","particulier","vente"],
 [204,"/louer/particulier/vehicule/204","particulier","location"],
 [205,"/acheter/particulier/vehicule/205","particulier","vente"],
];
function listing(id){
 const match=paths.find(x=>x[0]===id);if(!match)return null;
 const [,,categorieAnnonce,type]=match;
 const photos=[{id:1,url:"/fixture-car.jpg",categorie:"exterieur"}];
 if(id!==205)photos.push({id:2,url:"/fixture-legacy.webm",categorie:"video360_2"});
 // Legacy rows must not display valid or denied video data as photos.
 if(id!==205)photos.push({id:3,url:uploadedData,categorie:"autres"});
 photos.push({id:4,url:malformedData,categorie:"autres"});
 return {id,titre:"Véhicule fixture "+id,type,status:"publiee",categorie:"berline",categorieAnnonce,ownership:categorieAnnonce==="officielle"?"plateforme":null,vendeurType:categorieAnnonce==="professionnelle"?"professionnel":"particulier",ownerId:99,segmentLocation:type==="location"?"particulier":null,devise:"EUR",prix:5000,prixJour:type==="location"?45:null,ville:"Paris",pays:"FR",annee:2024,marque:"Fixture",modele:"Test",carburant:"Essence",kilometrage:1234,description:"Annonce locale de test",photoPrincipale:photos[0].url,photos,pointsForts:[],equipements:[],confort:[],securite:[],multimedia:[],imperfections:[],garanties:[],videos360:id===205?[malformedData,spoofedData]:["/fixture-tour.webm","/fixture-tour.webm",...(id%2===1?[uploadedData]:[]),malformedData],videosNormales:id===205?[spoofedData]:["/fixture-tour.webm","/fixture-error.webm","/fixture-detail.webm",uploadedData,spoofedData],vendeur:{id:99,name:"Vendeur fixture",rating:0,reviewCount:0,phone:null}};
}
const engines=[["chromium",chromium,process.env.CHROMIUM_PATH||undefined]];
if(process.env.QA_WEBKIT==="1")engines.push(["webkit",webkit,process.env.WEBKIT_PATH||undefined]);
for(const [name,engine,executablePath] of engines){
 const browser=await engine.launch({executablePath,headless:true,...name==="chromium"?{args:["--no-sandbox","--disable-dev-shm-usage"]}:{}});
 try{
 for(const width of (process.env.QA_WIDTHS||"320,390,1440").split(",").map(Number)){
  const ctx=await browser.newContext({viewport:{width,height:844},locale:"fr-FR",reducedMotion:"reduce"}),page=await ctx.newPage(),videoRequests=[],errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.route("**/*",route=>route.request().url().startsWith(base+"/")?route.continue():route.abort());
  await page.route("**/fixture-*.webm",route=>{
   const path=new URL(route.request().url()).pathname;videoRequests.push(path);
   return path==="/fixture-error.webm"?route.fulfill({status:404,body:"not found"}):route.fulfill({status:200,contentType:"video/webm",body:bytes});
  });
  await page.route("**/fixture-car.jpg",route=>route.fulfill({contentType:"image/svg+xml",body:'<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#dbeafe"/></svg>'}));
  await page.route("**/api/trpc/**",async route=>{
   const u=new URL(route.request().url()),ns=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
   const result=ns.map((proc,i)=>{
    const input=inputs[i]?.json??inputs.json??{};let json;
    if(proc==="auth.me"||proc==="meta.legal")json=null;
    else if(proc==="currency.rates")json={rates:{EUR:1},live:false};
    else if(proc==="resilience.acces")json={open:true};
    else if(proc==="annonces.get")json=listing(input.id);
    else if(proc==="annonces.incrementView")json={success:true};
    else if(proc==="annonces.list")json={items:[],total:0};
    else return {error:{json:{message:"Fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:proc}}}};
    return {result:{data:{json}}};
   });
   await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?result:result[0])});
  });
  for(const [id,path] of paths){
   const prior=videoRequests.length;
   await page.goto(base+path,{waitUntil:"domcontentloaded"});
   await page.getByRole("heading",{name:"Véhicule fixture "+id,exact:true}).waitFor({timeout:60000});
   const gallery=page.getByTestId("vehicle-video-gallery");
   assert.equal(await page.locator("img[src*='fixture-'][src$='.webm']").count(),0,"video must not enter photo carousel");
   assert.equal(await page.locator("img[src^='data:video/']").count(),0,"uploaded video must not enter photo carousel");
   if(id===205){assert.equal(await gallery.count(),0);continue;}
   await gallery.waitFor();assert.equal(await gallery.locator("video").count(),0);assert.equal(videoRequests.length,prior);
   assert.equal(await gallery.getByRole("button",{name:/Vidéo 360°/}).count(),id%2===1?3:2);
   assert.equal(await gallery.getByRole("button",{name:/^Vidéo ·/}).count(),id%2===1?2:3);
   await gallery.getByRole("button",{name:"Vidéo 360° · 1",exact:true}).click();
   let player=gallery.locator("video");
   assert.equal(await player.getAttribute("src"),"/fixture-tour.webm");
   assert.equal(await player.getAttribute("preload"),"none");
   assert(await player.evaluate(el=>el.controls&&el.playsInline&&!el.autoplay&&el.paused));
   if(name==="chromium"){
    await player.evaluate(el=>el.play());await player.evaluate(el=>el.pause());
    assert(videoRequests.includes("/fixture-tour.webm"));
   }
   await gallery.getByRole("button",{name:"Vidéo · 1",exact:true}).click();
   await player.evaluate(el=>el.play().catch(()=>{}));
   await gallery.getByRole("alert").waitFor();
   await gallery.getByRole("button",{name:"Réessayer"}).click();
   await player.waitFor();assert.equal(await player.getAttribute("src"),"/fixture-error.webm");
   await gallery.getByRole("button",{name:"Vidéo · 2",exact:true}).click();
   await player.waitFor();assert.equal(await player.getAttribute("src"),"/fixture-detail.webm");
   const uploadRequests=videoRequests.length;
   // 360 uploads are in the array before the legacy row; ordinary uploads
   // follow the two previous ordinary choices. Duplicate URL stays unique.
   await gallery.getByRole("button",{name:id%2===1?"Vidéo 360° · 2":"Vidéo · 3",exact:true}).click();
   await player.waitFor();assert.equal(await player.getAttribute("src"),uploadedData);
   if(name==="chromium"){
    await player.evaluate(el=>el.play());await player.evaluate(el=>el.pause());
    assert(await player.evaluate(el=>Number.isFinite(el.duration)&&el.duration>0&&el.readyState>=2));
    assert.equal(videoRequests.length,uploadRequests,"base64 playback must not fetch a remote video");
   }
   await gallery.getByRole("button",{name:"Fermer la vidéo"}).click();
   assert.equal(await gallery.locator("video").count(),0);
   const bounds=await gallery.evaluate(el=>({left:el.getBoundingClientRect().left,right:el.getBoundingClientRect().right,width:innerWidth,ancestors:[el.parentElement?.className,el.parentElement?.parentElement?.className]}));assert(bounds.left>=-1&&bounds.right<=bounds.width+1,path+" "+JSON.stringify(bounds));
  }
  assert.deepEqual(errors,[]);
  console.log(name,width,"PASS ventes officielle/pro/particulier, location, médias réels, absence, erreur/retry, pas de chargement automatique");
  await ctx.close();
 }
 }finally{await browser.close();}
}
