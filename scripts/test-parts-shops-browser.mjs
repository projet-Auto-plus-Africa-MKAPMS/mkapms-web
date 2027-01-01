/** Real MAIN shop directory + fiche, loopback fixture only. No account or write. */
import assert from "node:assert/strict";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186", origin=new URL(base).origin;
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
const shop={id:37,nom:"Magasin fixture international",type:"grossiste",description:"Présentation réelle du magasin fixture.\nDeuxième paragraphe.",adresse:"Adresse commerciale",ville:"Conakry",codePostal:null,countryCode:"GN",logoUrl:null};
const part={id:89,shopId:37,nom:"Filtre fixture",referenceInterne:"REF-89",description:"Données de contrôle",condition:"neuf",prixHt:"100",prixTtc:null,currency:"GNF",stockDisponible:1,photoUrl:null,active:true};
try{
 for(const [width,height,native] of [[320,740,false],[390,844,true],[768,1024,true],[1440,900,false]]){
  const ua="Mozilla/5.0 (Linux; Android 15; wv) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36 MKAPMSApp/1.7.15 (grandpublic)";
  const ctx=await browser.newContext({viewport:{width,height},locale:"fr-FR",reducedMotion:"reduce",...(native?{userAgent:ua}:{})}),page=await ctx.newPage(),calls=[],errors=[];
  let active=true,withdrawnPage=null;
  const withdrawnCalls=[];
  await ctx.addCookies([{name:"mkapms_audience_v1",value:"no",url:origin},{name:"mkapms_search_metrics_v2",value:"no",url:origin}]);
  await ctx.addInitScript(()=>{sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1");localStorage.setItem("mkapms_install_dismissed",String(Date.now()));});
  page.on("pageerror",e=>errors.push(e.message));
  await ctx.route("**/*",route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  await ctx.route("**/api/trpc/**",async route=>{
   const req=route.request(),u=new URL(req.url()),ns=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||req.postData()||"{}");
   const result=ns.map((proc,i)=>{
    const arg=inputs[i]?.json??inputs.json??{};
    const call=[proc,arg,req.method()];calls.push(call);
    if(withdrawnPage&&req.frame().page()===withdrawnPage)withdrawnCalls.push(call);
    let json;
    if(proc==="auth.me")json=null;
    else if(proc==="resilience.acces")json={open:true};
    else if(proc==="currency.rates")json={rates:{EUR:1},live:false};
    else if(proc==="notifications.unreadCount")json=0;
    else if(proc==="pieces.shops")json=active?{total:1,items:[shop]}:{total:0,items:[]};
    else if(proc==="pieces.shop"){assert.equal(arg.id,37);json=active?shop:null;}
    else if(proc==="pieces.catalog")json=active&&arg.shopId===37?{items:[part],total:1}:{items:[],total:0};
    else if(proc==="pieces.part")json=arg.id===89?part:null;
    else if(proc==="pieces.destinationLivraison")json={status:"confirmation_required",destination:"GN"};
    else if(proc==="reputationEngine.reputation")json={totalReviews:0,averageRating:null,raison:"Aucun avis publié."};
    else if(proc==="reviewsV2.list")json=[];
    else if(proc==="garages.list"||proc==="annonces.list")json={items:[],total:0};
    else if(proc==="meta.legal")json=null;
    else return {error:{json:{message:"fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:proc}}}};
    return {result:{data:{json}}};
   });
   await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?result:result[0])});
  });
  await page.goto(base+"/pieces?onglet=boutique",{waitUntil:"domcontentloaded"});
  const directory=page.getByTestId("main-parts-shops");
  await directory.getByRole("heading",{name:"Magasins de pièces",exact:true}).waitFor();
  await directory.getByRole("heading",{name:shop.nom,exact:true}).waitFor();
  assert.equal(await directory.getByLabel("Pays",{exact:true}).inputValue(),"");
  assert(calls.some(([p,a])=>p==="pieces.shops"&&!a.country));
  await directory.getByLabel("Pays",{exact:true}).selectOption("GN");
  await directory.getByLabel("Ville",{exact:true}).fill("Conakry");
  await Promise.all([page.waitForRequest(r=>r.url().includes("pieces.shops")&&decodeURIComponent(r.url()).includes("Conakry")),directory.getByRole("button",{name:"Rechercher",exact:true}).click()]);
  await directory.getByRole("heading",{name:shop.nom,exact:true}).waitFor();
  assert(calls.some(([p,a])=>p==="pieces.shops"&&a.country==="GN"&&a.city==="Conakry"));
  await directory.getByRole("link",{name:"Voir le magasin",exact:true}).click();
  await page.waitForURL(/\/pieces\?onglet=boutique&magasin=37$/);
  const detail=page.getByTestId("main-shop-detail");await detail.getByRole("heading",{name:shop.nom,exact:true}).waitFor();
  await detail.getByText(part.nom,{exact:true}).waitFor();
  await detail.getByText("Aucun avis publié.",{exact:true}).waitFor();
  assert(calls.some(([p,a])=>p==="pieces.catalog"&&a.shopId===37));
  assert.equal(await detail.getByRole("heading",{name:shop.nom,exact:true}).evaluate(e=>getComputedStyle(e).textAlign),"center");
  assert.equal(await detail.locator('a[href^="tel:"],a[href^="mailto:"]').count(),0);
  assert.match(await detail.getByRole("link",{name:"Contacter via MKA.P-MS",exact:true}).getAttribute("href"),/^\/aide\?topic=pieces-shop&reference=Magasin\+37/);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),`horizontal overflow at ${width}px`);
  assert.equal(await detail.getByRole("link",{name:"Voir la pièce",exact:true}).getAttribute("href"),"/pieces/produit/89");
  await detail.getByRole("link",{name:"Voir la pièce",exact:true}).click();
  await page.waitForURL(base+"/pieces/produit/89");await page.getByRole("heading",{name:part.nom,exact:true}).waitFor();
  await page.getByRole("link",{name:"Consulter le magasin",exact:true}).click();await detail.waitFor();
  await detail.getByText(part.nom,{exact:true}).waitFor();
  // Test a fresh document after withdrawal. The previous navigation can still
  // have a cached catalogue refetch in flight; never attribute it to this page.
  await page.close();active=false;withdrawnPage=await ctx.newPage();
  withdrawnPage.on("pageerror",e=>errors.push(e.message));
  await withdrawnPage.goto(base+"/pieces?onglet=boutique&magasin=37",{waitUntil:"domcontentloaded"});
  await withdrawnPage.getByRole("heading",{name:"Magasin indisponible",exact:true}).waitFor();
  assert(withdrawnCalls.some(([p,a])=>p==="pieces.shop"&&a.id===37));
  assert(!withdrawnCalls.some(([p,a])=>p==="pieces.catalog"&&a.shopId===37));
  assert(!withdrawnCalls.some(([p,a])=>p==="reputationEngine.reputation"&&a.targetId===37));
  assert.equal(await withdrawnPage.getByTestId("main-shop-detail").count(),0);
  assert(!calls.some(([p,,method])=>method==="POST"&&(p.startsWith("pieces.")||p==="support.submit"||p==="reviewsV2.create")));
  assert.deepEqual(errors,[]);
  console.log("PASS",width,native?"Android presentation":"web presentation","directory, filters, centered fiche, scoped catalogue, reviews, mediated contact, inactive withdrawal, no overflow");
  await ctx.close();
 }
}finally{await browser.close();}
