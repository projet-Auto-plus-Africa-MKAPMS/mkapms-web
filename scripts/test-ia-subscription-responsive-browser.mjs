/** Real compiled UI and original catalog seed (read only, not billing or live offers). */
import assert from "node:assert/strict";
import {IA_PRODUCT_CATALOG} from "../server/ia-commerce/catalog.ts";
import {formatPrice} from "../shared/currency.ts";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const rows=IA_PRODUCT_CATALOG.filter(p=>p.active).map(p=>({...p,meta:p.metadata}));
const profiles={particulier:"Particuliers",professionnel:"Professionnels",developpeur:"Développeurs",marchand:"Marchands & e-commerce",equipe:"Équipes & organisations",specialise:"Offres spécialisées",automobile:"Automobile (add-on)"};
const cadence={hebdomadaire:"Hebdo",mensuel:"Mensuel",annuel:"Annuel"};
const normalize=s=>s.replace(/\s+/g," ").trim();
for(const [name,engine,width] of [["chromium-small",chromium,320],["chromium-mobile",chromium,390],["chromium-tablet",chromium,768],["chromium-desktop",chromium,1440],["webkit-mobile",webkit,390]]){
 if(process.env.QA_ENGINE&&process.env.QA_ENGINE!==name)continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
 try{
 const page=await browser.newPage({viewport:{width,height:844},locale:"fr-FR",reducedMotion:"reduce"}),calls=[];
 await page.addInitScript(()=>{localStorage.setItem("mkapms_install_dismissed",String(Date.now()));localStorage.setItem("mkapms_currency","EUR");});
 await page.route("**/api/trpc/**",async route=>{
 const u=new URL(route.request().url()),names=u.pathname.split("/api/trpc/")[1].split(",");
 const inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
 const result=names.map((p,i)=>{calls.push([p,route.request().method(),inputs[i]?.json??inputs.json??{}]);const json=p==="auth.me"?null:p==="resilience.acces"?{open:true}:p==="currency.rates"?{rates:{EUR:1},live:false}:p==="notifications.unreadCount"?0:p==="iaCommerce.catalog"?rows:p==="meta.legal"?null:[];return {result:{data:{json}}};});
 await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?result:result[0])});
 });
 await page.goto(base+"/ia/abonnements?audience=professionnel",{waitUntil:"domcontentloaded"});
 const group=page.getByRole("group",{name:"Profils d’abonnement"});await group.waitFor({timeout:30000});
 assert.equal(await group.getByRole("button",{name:"Professionnels",exact:true}).getAttribute("aria-pressed"),"true");
 async function noAutomotiveChrome(){
  assert.equal(await page.locator(".mka-shared-layout,[data-assistant-flottant],.mka-shared-bottom-nav,.mka-native-portal-header .mka-header-brand").count(),0);
  assert.equal(await page.getByRole("link",{name:"Notifications",exact:true}).count(),0);
  assert.equal(await page.locator('[data-ia-catalog-scope="generaliste"]').count(),1);
  assert.equal(await group.getByRole("button",{name:"Automobile (add-on)",exact:true}).count(),0);
  assert.equal(await page.locator("a[href='/ia/abonnements/automobile']").count(),0);
 }
 await noAutomotiveChrome();
 async function geometry(){
 const result=await page.evaluate(()=>{
 const bounds=el=>el.getBoundingClientRect();
 const cards=[...document.querySelectorAll('[data-testid="ia-tier-card"]')],tab=document.querySelector('[aria-label="Profils d’abonnement"]');
 const clipped=(container,controls)=>{const a=bounds(container);return controls.some(e=>{const b=bounds(e);return b.left<a.left-1||b.right>a.right+1||b.width<44||b.height<44||e.scrollWidth>e.clientWidth+1;});};
 return {overflow:document.documentElement.scrollWidth>innerWidth+2,tabsClipped:clipped(tab,[...tab.querySelectorAll("button")]),cards:cards.map(c=>{const r=bounds(c);return {x:r.x,y:r.y,width:r.width,clipped:clipped(c,[...c.querySelectorAll("button")]),overflow:c.scrollWidth>c.clientWidth+1};})};
 });
 assert.equal(result.overflow,false,JSON.stringify(result));assert.equal(result.tabsClipped,false,JSON.stringify(result));
 assert(result.cards.every(c=>!c.clipped&&!c.overflow&&c.x>=0&&c.x+c.width<=width+1),JSON.stringify(result));
 const columns=new Set(result.cards.map(c=>Math.round(c.x))).size;
 assert.equal(columns,Math.min(result.cards.length,width<768?1:width<1024?2:3));
 }
 for(const [profile,label] of Object.entries(profiles)){
 if(profile==="automobile"){
  await page.goto(base+"/ia/abonnements/automobile",{waitUntil:"domcontentloaded"});
  await group.waitFor();
  assert.equal(await page.locator('[data-ia-catalog-scope="automobile"]').count(),1);
  assert.equal(await group.getByRole("button").count(),1);
  const family=page.getByRole("navigation",{name:"Familles d’offres IA"});
  assert.equal(await family.getByRole("link",{name:"Automobile",exact:true}).getAttribute("aria-current"),"page");
  assert.equal(await family.getByRole("link",{name:"IA généraliste",exact:true}).getAttribute("href"),"/ia/abonnements");
  assert.equal(await page.getByText("Offre découverte — pas l'abonnement normal",{exact:true}).count(),0);
 }else await noAutomotiveChrome();
 const tab=group.getByRole("button",{name:label,exact:true});await tab.click();
 assert.equal(await tab.getAttribute("aria-pressed"),"true");
 const byTier=new Map();
 for(const product of rows.filter(p=>p.meta.kind==="abonnement"&&p.meta.audience===profile)){
  const list=byTier.get(product.meta.tier)||[];list.push(product);byTier.set(product.meta.tier,list);
 }
 assert.equal(await page.getByTestId("ia-tier-card").count(),byTier.size);
 await geometry();
 for(const [tier,products] of byTier){
 const card=page.getByTestId("ia-tier-card").filter({has:page.getByRole("heading",{name:tier,exact:true})});
 for(const product of products){
 if(products.length>1){
 const control=card.getByRole("button",{name:cadence[product.meta.periodiciteLabel],exact:true});await control.click();
 assert.equal(await control.getAttribute("aria-pressed"),"true");
 }
 const choose=card.getByTestId("ia-choose-"+product.code);await choose.waitFor();
 assert(await choose.isEnabled());
 assert(normalize(await card.innerText()).includes(normalize(formatPrice(product.price,"EUR"))),JSON.stringify({tier,code:product.code,price:product.price,text:await card.innerText()}));
 assert((await card.innerText()).includes(String(product.meta.creditsInclus)+" unités"));
 if(product.refundPolicy){const details=card.locator("details");await details.locator("summary").click();assert((await details.innerText()).includes(product.refundPolicy));await details.locator("summary").click();}
 if(product.validityDays){assert((await card.locator("details").textContent()).includes(String(product.validityDays)+" jours"));}
 }
 }
 }
 assert(calls.some(([p,m,arg])=>p==="iaCommerce.catalog"&&arg.scope==="generaliste"));
 assert(calls.some(([p,m,arg])=>p==="iaCommerce.catalog"&&arg.scope==="automobile"));
 await page.getByRole("navigation",{name:"Familles d’offres IA"}).getByRole("link",{name:"IA généraliste",exact:true}).click();
 await page.waitForURL(base+"/ia/abonnements");await group.waitFor();await noAutomotiveChrome();
 if(process.env.QA_CAPTURE_DIR)await page.screenshot({path:process.env.QA_CAPTURE_DIR+"/"+name+"-general-catalog.png",fullPage:true});
 await page.goto(base+"/ia/abonnements?audience=automobile");await page.waitForURL(base+"/ia/abonnements/automobile");await group.waitFor();assert.equal(await group.getByRole("button").count(),1);
 if(process.env.QA_CAPTURE_DIR)await page.screenshot({path:process.env.QA_CAPTURE_DIR+"/"+name+"-auto-catalog.png",fullPage:true});
 await page.goto(base+"/ia/abonnements/automobile?success=1");await page.getByText("Retour du prestataire de paiement",{exact:true}).waitFor();await group.waitFor();assert.equal(await group.getByRole("button").count(),1);
 await page.goto(base+"/ia/abonnements/automobile?canceled=1");await page.getByText("Paiement annulé",{exact:true}).waitFor();await group.waitFor();assert.equal(await group.getByRole("button").count(),1);
 assert(!calls.some(([p,m])=>m==="POST"&&/^iaCommerce\.(checkout|start|subscribe)/.test(p)));
 console.log(name,"PASS 7 profiles, all "+rows.filter(p=>p.meta.kind==="abonnement").length+" seeded plan IDs, amounts and cadences, no clipping/payment");
 }finally{await browser.close();}
}
