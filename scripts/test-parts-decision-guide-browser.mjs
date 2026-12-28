/** Real frontend route with local catalogue fixture, no real purchase or request. */
import assert from "node:assert/strict";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5233";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
try{
 for(const width of (process.env.QA_WIDTHS||"320,390,1440").split(",").map(Number)){
  const ctx=await browser.newContext({viewport:{width,height:844},locale:"fr-FR",reducedMotion:"reduce"}),page=await ctx.newPage(),errors=[],calls=[];
 await page.addInitScript(()=>sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1"));
  page.on("pageerror",e=>errors.push(e.message));await page.addInitScript(()=>localStorage.setItem("mkapms_install_dismissed",String(Date.now())));
  await page.route("**/*",route=>route.request().url().startsWith(base+"/")?route.continue():route.abort());
  await page.route("**/api/trpc/**",async route=>{
   const u=new URL(route.request().url()),ns=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
   const result=ns.map((proc,i)=>{
    const arg=inputs[i]?.json??inputs.json??{};calls.push([proc,arg,route.request().method()]);
    let json;
    if(proc==="auth.me")json=null;
    else if(proc==="resilience.acces")json={open:true};
    else if(proc==="currency.rates")json={rates:{EUR:1},live:false};
    else if(proc==="pieces.catalog")json=arg.brandsOnly?{brands:[]}:{total:1,items:[{id:12345,nom:"PIÈCE FIXTURE",referenceOem:"TEST-OE",condition:arg.condition??"neuf",prixHt:"123.45",currency:"EUR",shopId:1,stockDisponible:1,photoUrl:null}]};
    else if(proc==="garages.list"||proc==="annonces.list")json={items:[],total:0};
    else if(proc==="meta.legal")json=null;
    else if(proc==="notifications.unreadCount")json=0;
    else return {error:{json:{message:"fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:proc}}}};
    return {result:{data:{json}}};
   });
   await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?result:result[0])});
  });
  await page.goto(base+"/pieces",{waitUntil:"domcontentloaded"});
  const guide=page.locator(".pg"),extra=guide.locator("section.pgq");
  await guide.getByRole("heading",{name:"Bien choisir sa pièce neuve",exact:true}).waitFor({timeout:60000});
  assert.equal(await extra.count(),4);await page.getByText("PIÈCE FIXTURE",{exact:true}).waitFor();
  assert.equal(await guide.locator("section").count(),9);
  const footer=page.locator(".pc-home > footer");await footer.waitFor();
  assert(await page.evaluate(()=>{const el=document.querySelector(".pg"),f=document.querySelector(".pc-home > footer"),p=[...document.querySelectorAll("h3")].find(x=>x.textContent==="PIÈCE FIXTURE"),s=[...document.querySelectorAll("b")].find(x=>x.textContent==="Livraison suivie");return !!el&&!!f&&!!p&&!!s&&!!(p.compareDocumentPosition(el)&Node.DOCUMENT_POSITION_FOLLOWING)&&!!(s.compareDocumentPosition(el)&Node.DOCUMENT_POSITION_FOLLOWING)&&!!(el.compareDocumentPosition(f)&Node.DOCUMENT_POSITION_FOLLOWING);}));
  assert(await footer.getByText("Mes achats",{exact:true}).isVisible());
  assert.equal(await guide.getByRole("heading",{name:"Neuve",exact:true}).count(),1);
  assert.equal(await guide.getByRole("heading",{name:"D'occasion",exact:true}).count(),1);
  assert.equal(await guide.getByRole("heading",{name:"Reconditionnée",exact:true}).count(),1);
  assert.equal(await guide.getByRole("heading",{name:"Échange standard",exact:true}).count(),1);
  await guide.getByText(/plaque française lorsque l’identification est disponible/).waitFor();
  await guide.getByText(/aucun tarif de vente MKA.P-MS, aucun prix en direct/).waitFor();
  assert.equal(await guide.getByText("50 à 150 €",{exact:true}).count(),1);
  assert.equal(await guide.getByText("120 à 300 €",{exact:true}).count(),1);
  const urls=await extra.locator("a[href^='https://']").evaluateAll(a=>a.map(e=>e.getAttribute("href")));
  assert(urls.some(u=>u.includes("auto-doc.fr/pieces-auto")));assert(urls.some(u=>u.includes("opisto.fr")));assert(urls.some(u=>u.includes("idgarages.com")&&u.includes("disques-de-frein-et-plaquettes")));assert(urls.some(u=>u.includes("service-public.gouv.fr")));
  assert.equal(await extra.locator("a[href='/pieces/montage-garage'],a[href='/pieces/verification-compatibilite']").count(),0);
  for(const section of await extra.all()){
    await section.scrollIntoViewIfNeeded();
    assert(await section.evaluate(e=>{const r=e.getBoundingClientRect();return e.scrollWidth<=e.clientWidth+1&&r.left>=-1&&r.right<=innerWidth+1;}),`section overflow at ${width}px`);
    assert(await section.locator(".pgq-card,.pgq-action,.pgq-cost").evaluateAll(els=>els.every(e=>e.scrollWidth<=e.clientWidth+1)),`card/control overflow at ${width}px`);
  }
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),`page overflow at ${width}px`);
  if(process.env.QA_SCREEN_DIR){
    for(let i=0;i<4;i++){const section=extra.nth(i);await section.evaluate(e=>e.scrollIntoView({block:"start"}));await section.screenshot({path:`${process.env.QA_SCREEN_DIR}/parts-${width}-section${i+6}.png`});}
  }
  // The condition chips rerender immediately, before the asynchronous tRPC
  // request necessarily reaches the fixture. Wait for recorded real catalogue
  // arguments, not an arbitrary sleep or the visual state alone. A previously
  // fetched neuf result is valid when the query engine serves its cache.
  async function waitCatalogueCondition(condition){
   const matched=()=>calls.some(([p,a])=>p==="pieces.catalog"&&a.condition===condition&&!a.brandsOnly);
   const deadline=Date.now()+30000;
   while(!matched()&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,50));
   assert(matched(),`Expected pieces.catalog request for condition=${condition} at ${width}px`);
  }
  await guide.getByRole("button",{name:"Voir les pièces d’occasion",exact:true}).click();
  await page.waitForFunction(()=>document.querySelector(".pc-results")?.textContent?.includes("Occasion"));
  await waitCatalogueCondition("occasion");
  assert(calls.some(([p,a])=>p==="pieces.catalog"&&a.condition==="occasion"));
  await guide.getByRole("button",{name:"Voir les pièces neuves",exact:true}).click();
  await page.waitForFunction(()=>{const results=document.querySelector(".pc-results");return !!results&&!results.textContent?.includes("Occasion");});
  await waitCatalogueCondition("neuf");
  assert(calls.some(([p,a])=>p==="pieces.catalog"&&a.condition==="neuf"));
  await guide.getByRole("link",{name:"Ouvrir la demande de devis",exact:true}).click();
  await page.waitForURL(/\/garage\/demande-devis$/);await page.getByRole("heading",{name:"Demande de devis",exact:true}).waitFor();
  await page.goBack();await guide.getByRole("link",{name:"Préparer une estimation",exact:true}).click();
  await page.waitForURL(/\/devis\?estimation=1/);await page.getByRole("heading",{name:/Comparez les garages/}).waitFor();
  await page.goBack();await guide.getByRole("link",{name:"Consulter les retours et garanties",exact:true}).click();
  await page.waitForURL(/\/pieces\/retours-pieces$/);await page.getByRole("heading",{name:"Retours et garanties",exact:true}).waitFor();
  assert(!calls.some(([p,,method])=>method==="POST"&&(p.startsWith("pieces.")||p==="devis.create"||p.startsWith("payments.")||p.startsWith("reservations."))));
  assert.deepEqual(errors,[]);await ctx.close();console.log(`PASS ${width}px actual /pieces route, original 5 sections + 4 appended after services before footer, no overflow, source attribution, new/used engine filters, real quote/estimate/returns paths, no writes`);
 }
}finally{await browser.close();}
