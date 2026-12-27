/** Real /pieces UI with synthetic tRPC and synthetic hosted checkout only. */
import assert from "node:assert/strict";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5254";
assert.equal(new URL(base).hostname,"127.0.0.1");
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
try{
 for(const width of (process.env.QA_WIDTHS||"320,390,768,1440").split(",").map(Number))for(const variant of (process.env.QA_VARIANTS||"web").split(",")){
  const context=await browser.newContext({viewport:{width,height:844},locale:"fr-FR",reducedMotion:"reduce",...(variant==="web"?{}:{userAgent:`Mozilla/5.0 (Linux; Android 15; wv) Chrome/131 Mobile Safari/537.36 MKAPMSApp/1.7.10 (${variant})`})}),page=await context.newPage(),calls=[],errors=[];
  let enabled=true;
  const item={id:12345,nom:"PIÈCE FIXTURE",referenceOem:"TEST-OE",condition:"neuf",prixHt:"10.01",currency:"EUR",shopId:1,stockDisponible:5,photoUrl:null};
  await page.addInitScript(()=>{localStorage.setItem("mkapms_install_dismissed",String(Date.now()));localStorage.setItem("mkapms_pieces_cart_v1",JSON.stringify([{catalogId:12345,nom:"PIÈCE FIXTURE",prixHt:10.01,currency:"EUR",quantite:2,shopId:1}]));});
  page.on("pageerror",e=>errors.push(e.message));
  await page.route("**/*",route=>route.request().url().startsWith(base+"/")?route.continue():route.abort());
  await page.route("https://checkout.stripe.com/**",route=>route.fulfill({contentType:"text/html",body:"<h1>Portail de test uniquement</h1>"}));
  await page.route("**/api/trpc/**",async route=>{
   const url=new URL(route.request().url()),ns=url.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(url.searchParams.get("input")||route.request().postData()||"{}");
   const result=ns.map((proc,i)=>{
    const arg=inputs[i]?.json??inputs.json??{};calls.push([proc,arg,route.request().method()]);
    let json;
    if(proc==="auth.me")json=null;
    else if(proc==="resilience.acces")json={open:true};
    else if(proc==="currency.rates")json={rates:{EUR:1},live:false};
    else if(proc==="pieces.catalog")json=arg.brandsOnly?{brands:[]}:{total:1,items:[item]};
    else if(proc==="pieces.verifierPanier")json=[{catalogId:12345,nom:item.nom,prixHt:item.prixHt,currency:"EUR",disponible:5,active:true}];
    else if(proc==="pieces.estimateLivraison")json={totalPoidsKg:1,maxDimensionCm:10,options:[{type:"moto",label:"Moto",prix:12.99,eligible:true}],vehiculePropose:"moto"};
    else if(proc==="pieces.guestAvailability")json={available:enabled};
    else if(proc==="pieces.guestQuote")json={currency:"EUR",totalCents:2402,netCents:2002,items:[{catalogId:12345,nom:item.nom,quantite:2,netCents:1001,grossCents:1201}],shop:{id:1,name:"Store fixture",pickupAddress:"10 Rue de test, Paris"}};
    else if(proc==="pieces.guestCheckout")json={url:"https://checkout.stripe.com/c/pay/fixture"};
    else if(proc==="meta.legal")json=null;
    else if(proc==="notifications.unreadCount")json=0;
    else if(proc==="garages.list"||proc==="annonces.list")json={items:[],total:0};
    else return {error:{json:{message:"fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:proc}}}};
    return {result:{data:{json}}};
   });
   await route.fulfill({contentType:"application/json",body:JSON.stringify(url.searchParams.get("batch")==="1"?result:result[0])});
  });
  await page.goto(base+"/pieces?panier=1",{waitUntil:"domcontentloaded"});
  await page.getByRole("button",{name:/Retrait en magasin/}).click();
  await page.getByRole("heading",{name:"Commander sans compte"}).waitFor({timeout:60000});
  const email=page.getByLabel("E-mail pour la confirmation et le suivi",{exact:true});
  await email.fill("guest@example.test");
  await page.getByText("Total TTC : 24.02 EUR",{exact:true}).waitFor();
  await page.getByText(/Retrait : 10 Rue de test/).waitFor();
  const pay=page.getByRole("button",{name:"Payer sans compte",exact:true});
  assert.equal(await pay.isDisabled(),true);
  await page.getByRole("checkbox",{name:/Je confirme ce total/}).check();
  assert.equal(await pay.isDisabled(),false);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),`page overflow ${width}`);
  const section=page.locator("section").filter({has:page.getByRole("heading",{name:"Commander sans compte"})});
  assert(await section.evaluate(e=>e.scrollWidth<=e.clientWidth+1),`guest section overflow ${width}`);
  assert.equal(await page.getByRole("button",{name:"Créer un compte",exact:true}).count(),1);
  assert.equal(await calls.filter(c=>c[0]==="pieces.guestCheckout").length,0);
  await pay.click();
  await page.waitForURL("https://checkout.stripe.com/c/pay/fixture");
  await page.getByRole("heading",{name:"Portail de test uniquement"}).waitFor();
  const mutations=calls.filter(c=>c[0]==="pieces.guestCheckout");
  assert.equal(mutations.length,1);assert.equal(mutations[0][1].acceptedCents,2402);
  assert.deepEqual(mutations[0][1].items,[{catalogId:12345,quantite:2}]);assert.equal(mutations[0][1].email,"guest@example.test");
  assert(!calls.some(c=>c[0]==="pieces.createOrder"||c[0]==="pieces.payOrder"||c[0]==="auth.register"));
  enabled=false;
  await page.goto(base+"/pieces?panier=1");
  await page.getByRole("button",{name:/Retrait en magasin/}).click();
  await page.getByRole("button",{name:"Continuer avec un compte"}).waitFor();
  assert.equal(await page.getByRole("heading",{name:"Commander sans compte"}).count(),0);
  assert.deepEqual(errors,[]);
  console.log(`PASS guest checkout browser ${variant} ${width}px — TTC confirmation, no account, mocked hosted checkout only; flag off preserves account checkout.`);
  await context.close();
 }
}finally{await browser.close();}
