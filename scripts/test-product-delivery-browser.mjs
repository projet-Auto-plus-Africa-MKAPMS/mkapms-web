/** Compiled app routes, local synthetic fixture only; no external calls or purchase. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186", origin=new URL(base).origin;
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const routes=[
 [201,"/acheter/mkapms-officiel/vehicule/201","officielle"],
 [202,"/acheter/professionnel/vehicule/202","professionnelle"],
 [203,"/acheter/particulier/vehicule/203","particulier"],
 [204,"/louer/particulier/vehicule/204","particulier"],
 [205,"/pieces/produit/205","piece"],
];
function listing(id){
 const r=routes.find(x=>x[0]===id);if(!r)return null;
 return {id,titre:"Fixture véhicule "+id,type:id===204?"location":"vente",status:"publiee",categorie:"berline",categorieAnnonce:r[2],
 ownership:r[2]==="officielle"?"plateforme":null,vendeurType:r[2]==="professionnelle"?"professionnel":"particulier",ownerId:99,segmentLocation:id===204?"particulier":null,
 devise:"EUR",prix:3200,prixJour:id===204?50:null,ville:"Belloy-en-France",pays:"FR",annee:2024,marque:"Fixture",modele:"Modèle",
 kilometrage:12000,carburant:"Diesel",photos:[],pointsForts:[],equipements:[],confort:[],securite:[],multimedia:[],imperfections:[],garanties:[],videos360:[],videosNormales:[],vendeur:{id:99,nom:"Vendeur fixture",name:"Vendeur fixture",rating:0,reviewCount:0}};
}
const auction={id:301,reference:"LOT-FIXTURE",title:"Lot réel synthétique",description:"Lot fixture",category:"lot",lotDetails:{nbVehicules:1,vehicules:[{marque:"Fixture",modele:"Auto lot",annee:2024,km:1200,etat:"Non renseigné"}]},startPrice:"3200",increment:"100",currentPrice:3200,bidCount:0,bidderCount:0,startsAt:"2026-01-01T00:00:00Z",endsAt:"2099-01-01T00:00:00Z",photos:[],city:"Paris",countryCode:"FR",allowedProfiles:[],sellerId:99,audience:"professionnel",currency:"EUR",status:"en_cours",published:true};
const part={id:205,shopId:66,nom:"Pièce fixture",prixTtc:40,prixHt:33,currency:"EUR",stockDisponible:1,stockTotal:1,stockReserve:0,referenceInterne:"FIXTURE-205",condition:"neuf",compatibilites:[],stocks:[]};
for(const [engine,browserType] of [["chromium",chromium],...(process.env.QA_WEBKIT==="1"?[["webkit",webkit]]:[])]){
 if(process.env.QA_ENGINE&&process.env.QA_ENGINE!==engine)continue;
 const browser=await browserType.launch({headless:true,...(engine==="chromium"?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
 try{
 for(const width of (process.env.QA_WIDTHS||"320,390,768,1440").split(",").map(Number)){
 const context=await browser.newContext({viewport:{width,height:844},locale:"fr-FR",...(width<800&&process.env.QA_NATIVE==="1"?{userAgent:"Mozilla/5.0 (Linux; Android 15; wv) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 MKAPMSApp/1.7.11 (grandpublic)"}:{})});
 const page=await context.newPage();const calls=[];let account=null;
 await page.addInitScript(()=>{sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1");localStorage.setItem("mkapms_install_dismissed",String(Date.now()));});
 await page.route("**/*",route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
 await page.route("**/api/trpc/**",async route=>{
  const u=new URL(route.request().url()),ns=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
  const result=ns.map((proc,i)=>{const input=inputs[i]?.json??inputs.json??{};calls.push({proc,input});let json;
  if(proc==="auth.me")json=account;
  else if(proc==="meta.legal")json=null;
  else if(proc==="currency.rates")json={rates:{EUR:1},live:false};
  else if(proc==="resilience.acces")json={open:true};
  else if(proc==="annonces.get")json=listing(input.id);
  else if(proc==="annonces.list")json={items:[],total:0};
  else if(proc==="pieces.part")json=part;
  else if(proc==="auctionEngine.list")json=input.status==="programmee"?[]:[auction];
  else if(proc==="auctionEngine.detail")json={auction,bids:[]};
  else if(proc.endsWith(".destinationLivraison")&&input.id===201&&input.destination==="DE")return {error:{json:{message:"Fixture delivery unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:proc}}}};
  else if(proc.endsWith(".destinationLivraison"))json={originCountry:"FR",originCity:"Belloy-en-France",destination:input.destination,status:input.id===204?"local_rental":input.destination==="GN"&&[202,205].includes(input.id)?"not_available":"quote_required"};
  else return {error:{json:{message:"Fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:proc}}}};
  return {result:{data:{json}}};});
  await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?result:result[0])});
 });
 for(const [id,path] of routes){
  await page.goto(base+path,{waitUntil:"domcontentloaded"});
  const card=page.getByTestId("product-delivery-destination");await card.waitFor({timeout:30000});
  const select=card.locator("select");await select.selectOption("FR");
  if(id===204){await card.getByText("Location sur place",{exact:true}).waitFor();await Promise.all([page.waitForResponse(r=>r.url().includes("annonces.destinationLivraison")),select.selectOption("GN")]);await card.getByText("Location sur place",{exact:true}).waitFor();}
  else{
   await card.getByText("Livraison à confirmer vers France",{exact:true}).waitFor();
   if(id!==205)assert((await card.getByRole("link",{name:"Étudier un devis de transport"}).getAttribute("href")).includes("paysDepart=FR&paysArrivee=FR"));
   await select.selectOption("GN");
   await card.getByText([202,205].includes(id)?"Livraison non disponible vers Guinée":"Livraison à confirmer vers Guinée",{exact:true}).waitFor();
   assert(!await card.getByText("Livraison confirmée",{exact:true}).count());
  }
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false);
  const expectedProcedure=id===205?"pieces.destinationLivraison":"annonces.destinationLivraison";
  assert(calls.some(x=>x.proc===expectedProcedure&&x.input.id===id&&x.input.destination==="GN"));
  assert(!calls.some(x=>x.proc.endsWith(".destinationLivraison")&&x.proc!==expectedProcedure&&x.input.id===id),"wrong product endpoint must never be observed");
  if(id===201){
   await select.selectOption("DE");
   await card.getByText("Livraison à confirmer vers Allemagne",{exact:true}).waitFor();
   await card.getByText("La vérification est momentanément indisponible.",{exact:false}).waitFor();
   assert(await card.getByRole("link",{name:"Étudier un devis de transport"}).isVisible());
  }
 }
 // Genuine published auction lot: its own origin is informative, not
 // an ordinary listing ID nor a guarantee that a carrier can deliver it.
 await page.goto(base+"/acheter/encheres/operations?vue=detail&lot=301",{waitUntil:"domcontentloaded"});
 let lotCard=page.getByTestId("product-delivery-destination");await lotCard.waitFor();
 await lotCard.locator("select").selectOption("GN");
 await lotCard.getByText("Livraison à confirmer vers Guinée",{exact:true}).waitFor();
 assert(await lotCard.getByText("Retrait du lot selon les conditions de vente.",{exact:false}).isVisible());
 await page.getByText("Fixture Auto lot",{exact:true}).click();
 await page.getByRole("heading",{name:"Fixture Auto lot"}).waitFor();
 lotCard=page.getByTestId("product-delivery-destination");await lotCard.getByText("Livraison à confirmer vers Guinée",{exact:true}).waitFor();
 await page.goto(base+"/encheres/live",{waitUntil:"domcontentloaded"});
 await page.getByRole("button",{name:"Voir le détail et enchérir"}).click();
 lotCard=page.getByTestId("product-delivery-destination");await lotCard.getByText("Livraison à confirmer vers Guinée",{exact:true}).waitFor();
 assert(!calls.some(x=>x.proc.endsWith(".destinationLivraison")&&x.input.id===301),"auction ID must not be interpreted as ordinary product ID");
 account={id:88,name:"Compte fixture",email:"fixture@example.invalid",role:"user",country:"GN",accountType:"particulier"};
 await page.evaluate(()=>{for(const key of ["mkapms_country","mkapms_country_origin","mkapms_country_selection"])localStorage.removeItem(key);localStorage.setItem("mkapms_token","fixture-local-token");});
 await page.goto(base+"/pieces/produit/205",{waitUntil:"domcontentloaded"});
 const accountCard=page.getByTestId("product-delivery-destination");
 await accountCard.getByText("Livraison non disponible vers Guinée",{exact:true}).waitFor();
 assert.equal(await accountCard.locator("select").inputValue(),"GN");
 await accountCard.locator("select").selectOption("FR");
 await accountCard.getByText("Livraison à confirmer vers France",{exact:true}).waitFor();
 assert(!calls.some(x=>/^(payment|payments|reservations.request|annonces.create|pieces.createOrder|auctionEngine.bid)/.test(x.proc)));
 await context.close();console.log(engine,width,"PASS real sale/rental/part/auction routes, destination change, exclusion, no invented shipping or order");
 }
 }finally{await browser.close();}
}
