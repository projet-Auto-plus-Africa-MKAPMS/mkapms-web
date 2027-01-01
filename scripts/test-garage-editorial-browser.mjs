/** Real MAIN routes, local fixture. No external API or genuine account access. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5296";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const engines=[["chromium",chromium,process.env.CHROMIUM_PATH||undefined]];
if(process.env.QA_WEBKIT==="1")engines.push(["webkit",webkit,process.env.WEBKIT_PATH||undefined]);
const own={id:81,typeIntervention:"Intervention fixture",status:"offres_recues",pays:"GN"};
const detail={devis:own,lignes:[{id:1,designation:"Pièce réelle fixture",quantite:"2",prixUnitaireHt:"50000"}],montant:{chiffrable:true,lignes:1,totalHt:100000,tauxTva:18,totalTva:18000,totalTtc:118000,devise:"GNF"}};
for(const [name,engine,executablePath] of engines){
 const browser=await engine.launch({executablePath,headless:true,...name==="chromium"?{args:["--no-sandbox","--disable-dev-shm-usage"]}:{}});
 try{
 for(const width of [320,390,1440]){
  const page=await browser.newPage({viewport:{width,height:844},locale:"fr-FR"});
 await page.addInitScript(()=>sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1"));
  const calls=[],writes=[];
  await page.addInitScript(()=>localStorage.setItem("mkapms_token","fixture-not-a-token"));
  await page.route("**/*",route=>new URL(route.request().url()).origin===new URL(base).origin?route.continue():route.abort());
  await page.route("**/api/**",route=>route.fulfill({json:{}}));
  await page.route("**/api/trpc/**",async route=>{
   const req=route.request(),u=new URL(req.url()),names=u.pathname.split("/api/trpc/")[1].split(",");
   if(req.method()!=="GET")writes.push(...names);
   const responses=names.map(p=>{calls.push(p);let json=[];
    if(p==="auth.me")json={id:99,name:"Compte fixture",email:"fixture@example.invalid",role:"user",accountType:"particulier",country:"GN"};
    else if(p==="currency.rates")json={rates:{EUR:1,GNF:9000},live:false};
    else if(p==="resilience.acces")json={open:true};
    else if(p==="platform.status")json={maintenance:false};
    else if(p==="garages.list")json={total:0,items:[]};
    else if(p==="devis.mine")json=[own];
    else if(p==="devis.detail")json=detail;
    else if(p==="annonces.list")json={items:[],total:0};
    return {result:{data:{json}}};
   });
   await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?responses:responses[0])});
  });
  const guide=page.getByTestId("garage-service-guide"),price=page.getByTestId("garage-price-examples");
  const check=async(mode,totals)=>{
   await guide.waitFor();
   assert.equal(await guide.getAttribute("data-guide-mode"),mode);
   const examples=price.getByTestId("garage-educational-examples");assert.equal(await examples.evaluate(e=>e.open),false);await examples.locator("summary").click();
   assert.deepEqual(await price.locator("[data-guide-total]").evaluateAll(es=>es.map(e=>Number(e.dataset.guideTotal))),totals);
   assert.equal(await price.getByText("Les montants ci-dessous sont des exemples pédagogiques fictifs",{exact:true}).isVisible(),true);
   assert(await guide.evaluate(el=>{const r=el.getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1&&el.scrollWidth<=el.clientWidth+2;}));
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false,width+" horizontal overflow "+mode);
   const footer=page.locator("footer").last();
   if(await footer.count())assert(await guide.evaluate((el,node)=>!!(el.compareDocumentPosition(node)&Node.DOCUMENT_POSITION_FOLLOWING),await footer.elementHandle()));
   const references=price.getByText(/Repères de marché externes/);
   await references.click();
   assert(await price.locator('a[href^="https://"]').first().isVisible());
   assert.equal(await price.locator('a[href^="https://"]').first().getAttribute("rel"),"noopener noreferrer");
   await references.click();
   const faq=guide.getByText("Les montants des exemples sont-ils les prix de MKA.P-MS ?",{exact:true});
   await faq.click();assert(await guide.getByText(/Ces simulations illustrent un calcul/).isVisible());await faq.click();
  };
  await page.goto(base+"/devis?estimation=1",{waitUntil:"domcontentloaded"});
  await check("repair",[36000,700000]);
  await page.getByRole("button",{name:/CHANGER MES PNEUS/}).click();
  await check("tires",[21600]);
  assert(await page.getByRole("heading",{name:"Trouver mes pneus",exact:true}).isVisible());
  await page.getByRole("button",{name:/ENTRETENIR MON VÉHICULE/}).click();
  await check("repair",[36000,700000]);
  await page.goto(base+"/devis",{waitUntil:"domcontentloaded"});await check("all",[36000,700000,20400,21600]);
  await page.goto(base+"/garage/carrosserie-garage",{waitUntil:"domcontentloaded"});await check("body",[20400]);
  assert(await page.getByRole("button",{name:/DEVIS CARROSSERIE/}).isVisible());
  assert(await page.getByRole("button",{name:/ESTIMATION CARROSSERIE/}).isVisible());
  assert(!calls.includes("devis.mine")&&!calls.includes("devis.detail"),"public guide must not preload personal pricing");
  const privateLink=page.getByTestId("garage-real-quote").getByRole("link",{name:/Consulter mes devis réels/});
  await privateLink.waitFor();assert.equal(await privateLink.getAttribute("href"),"/garage/validation-client");
  await privateLink.click();
  await page.getByRole("heading",{name:"Validation devis",exact:false}).waitFor();await page.getByText("Pièce réelle fixture",{exact:false}).waitFor();
  assert(await page.getByText("118 000 GNF",{exact:true}).isVisible());
  assert(calls.includes("devis.mine")&&calls.includes("devis.detail"));
  assert.equal(writes.filter(p=>p.startsWith("devis.")).length,0,"guide never writes/accepts a quote");
  console.log(name,width,"PASS service mode examples, arithmetic, FAQs, mobile bounds, real private quote jump (no mutation)");
  await page.close();
 }
 }finally{await browser.close();}
}
