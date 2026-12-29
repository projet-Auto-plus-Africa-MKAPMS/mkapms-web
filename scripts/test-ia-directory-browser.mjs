/** Actual MAIN public /ia route on simulated PRO origin, local assets only. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5332";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const origin="https://www.mkapms.pro";
const paths=[
 ["/ia/abonnements",/AL-HOUDOUD·M|AL-HUDHUD·M/],
 ["/ia/abonnements/automobile","IA automobile — Abonnements"],
 ["/ia/i-a-aide-devis","Préparation de devis"],
 ["/ia/i-a-analyse-marche","Observation du marché"],
 ["/ia/i-a-assistant-client","Assistant relation client"],
 ["/ia/i-a-detection-fraude","Prévention de la fraude"],
 ["/ia/i-a-estimation","Estimation automobile"],
];
for(const [name,engine,viewport] of [["chromium-small",chromium,{width:320,height:700}],["chromium-mobile",chromium,{width:390,height:844}],["chromium-tablet",chromium,{width:768,height:900}],["chromium-desktop",chromium,{width:1440,height:900}],["webkit-mobile",webkit,{width:390,height:844}]]){
 if(process.env.QA_ENGINE&&process.env.QA_ENGINE!==name)continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
 try{
  const page=await browser.newPage({viewport,locale:"fr-FR",reducedMotion:"reduce"}),calls=[],errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.addInitScript(()=>localStorage.setItem("mkapms_install_dismissed",String(Date.now())));
  await page.route("**/*",async route=>{
   const u=new URL(route.request().url());if(u.origin!==origin)return route.abort();
   if(!u.pathname.startsWith("/api/trpc/")){
    try{return await route.fulfill({response:await route.fetch({url:base+u.pathname+u.search})});}catch{return route.abort().catch(()=>{});}
   }
   const names=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
   const result=names.map((p,i)=>{
    const arg=inputs[i]?.json??inputs.json??{};calls.push({p,arg,method:route.request().method()});
    const json=p==="auth.me"?null:p==="resilience.acces"?{open:true}:p==="currency.rates"?{rates:{EUR:1},live:false}:p==="notifications.unreadCount"?0:p==="meta.legal"?null:p==="intelligences.configStatus"?{etat:"available",nom:"AL-HUDHUD·M"}:p==="intelligences.domainesPublics"?(arg.portee==="standalone"?[{code:"generaliste",libelle:"Discussion générale",effet:"Fixture",limite:"Fixture limite"}]:[{code:"automobile",libelle:"Automobile & plateforme",effet:"Fixture",limite:"Fixture limite"}]):p==="annonces.list"?{items:[],total:0}:[];
    return {result:{data:{json}}};
   });
   await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?result:result[0])});
  });
  const dir=page.getByTestId("ia-directory-home");
  await page.goto(origin+"/ia",{waitUntil:"domcontentloaded"});await dir.waitFor({timeout:30000});
  await dir.getByRole("heading",{name:"Intelligence métier",exact:true}).waitFor();await page.waitForFunction(()=>document.title==="AL-HUDHUD·M — Outils et services IA MKA.P-MS");
  const cards=dir.getByTestId("ia-directory-card");assert.equal(await cards.count(),7);
  assert.deepEqual(await cards.evaluateAll(elements=>elements.map(e=>e.getAttribute("href")).sort()),paths.map(item=>item[0]).sort());
  assert.equal(await dir.getByRole("link",{name:/Ouvrir AL-HUDHUD·M/}).getAttribute("href"),"/intelligence");
  assert.equal(await dir.getByRole("link",{name:"Portail professionnel",exact:true}).getAttribute("href"),"/");
  assert.equal(await dir.getByRole("link",{name:"Centre d’aide",exact:true}).getAttribute("href"),"/aide");
  assert(!calls.some(c=>c.p.startsWith("admin.")||c.p==="intelligences.assistant"));
  assert(await dir.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+2));
  assert.equal(await cards.first().evaluate(e=>getComputedStyle(e.parentElement).gridTemplateColumns.split(/\s+/).length),viewport.width>=1024?3:viewport.width>=768?2:1,"Directory uses full width on small phones");
  for(const card of await cards.all()){await card.scrollIntoViewIfNeeded();const g=await card.evaluate(e=>{const r=e.getBoundingClientRect();return {href:e.getAttribute("href"),sw:e.scrollWidth,cw:e.clientWidth,width:r.width,left:r.left,right:r.right,viewport:innerWidth};});assert(g.sw<=g.cw+1&&g.width>0&&g.left>=0&&g.right<=g.viewport+1,JSON.stringify(g));}
  for(const [path,title] of paths){
   await dir.locator('a[href="'+path+'"]').click();await page.waitForURL(origin+path);await page.getByRole("heading",{name:title,exact:typeof title==="string"}).waitFor();
   await page.goBack();await dir.waitFor();
  }
  await dir.getByRole("link",{name:/Ouvrir AL-HUDHUD·M/}).click();await page.waitForURL(origin+"/intelligence");await page.getByTestId("assistant-native-conversation").getByRole("heading",{name:"Comment puis-je vous aider ?"}).waitFor();await page.goBack();await dir.waitFor();
  // Returning from the directory on .pro keeps the real existing B2B portal.
  await dir.getByRole("link",{name:"Portail professionnel",exact:true}).click();
  await page.waitForURL(origin+"/");await page.getByRole("heading",{name:"Quel est votre métier ?",exact:true}).waitFor();
  assert.equal(await page.locator(".bpSite").count(),1);
  assert.equal(await dir.count(),0);
  // The other generic section directories are not replaced by the IA page.
  await page.goto(origin+"/formations",{waitUntil:"domcontentloaded"});await page.getByRole("heading",{name:"Formations",exact:true}).waitFor();assert.equal(await dir.count(),0);
  assert(!calls.some(c=>c.p==="intelligences.assistant"||c.p.startsWith("payments.")&&c.method==="POST"));
  assert.deepEqual(errors,[]);
  await page.close();console.log(name,"PASS 7 real IA routes, no private reads/model call, PRO home unchanged, responsive");
 }finally{await browser.close();}
}
