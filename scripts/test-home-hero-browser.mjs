/** Verify original video sources, simplified hero and actual service routes. Local fixture only. */
import assert from "node:assert/strict";
const { chromium, webkit } = await import(process.env.PLAYWRIGHT_ENTRY || "playwright");
const base=process.env.QA_BASE_URL || "http://127.0.0.1:5186";
const origin=new URL(base).origin;
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const cases=[["chromium-320",chromium,320,"reduce"],["chromium-mobile",chromium,390,"no-preference"],["chromium-desktop",chromium,1440,"reduce"],["webkit-mobile",webkit,390,"reduce"]];
for(const [name,engine,width,reducedMotion] of cases){
  if(process.env.QA_ENGINE && process.env.QA_ENGINE!==name)continue;
  const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]}:{})});
  try{
    const page=await browser.newPage({viewport:{width,height:844},reducedMotion});
    await page.route("**/*",route=>route.request().url().startsWith(origin+"/") ? route.continue() : route.abort());
    await page.route("**/api/trpc/**",async route=>{
      const u=new URL(route.request().url()); const names=u.pathname.split("/api/trpc/")[1].split(",");
      const results=names.map(method=>({result:{data:{json:method==="annonces.list"?{items:[],total:0}:method==="annonces.facettes"?{pays:[],villes:[],couleurs:[]}:method==="currency.rates"?{rates:{EUR:1},live:false}:method==="auth.me"?null:method==="resilience.acces"?{open:true}:[]}}}));
      await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?results:results[0])});
    });
    await page.goto(base,{waitUntil:"domcontentloaded",timeout:90000});
    const hero=page.getByTestId("home-video-hero");await hero.waitFor({timeout:90000});
    assert.deepEqual(await hero.locator("video").evaluateAll(vs=>vs.map(v=>[v.getAttribute("src"),v.loop,v.muted,v.playsInline])),["acheter","vendre","louer","reparer","finance","services"].map(n=>[`/videos/home/home_${n}.mp4`,true,true,true]));
    assert.equal(await hero.locator("h1").textContent(),"Achetez, vendez, louez, réparez");
    assert.equal(await hero.getByText("Acheter",{exact:true}).count(),0,"old indicator removed");
    const service=hero.getByTestId("home-hero-service");assert.equal(await service.getAttribute("href"),"/acheter");
    const bounds=await hero.evaluate(e=>({w:e.clientWidth,scroll:e.scrollWidth}));assert(bounds.scroll<=bounds.w+1);
    if(reducedMotion==="reduce")assert.equal(await hero.locator("button").count(),0);
    else{const pause=hero.getByRole("button",{name:"Mettre les vidéos en pause"});await pause.click();await hero.getByRole("button",{name:"Reprendre les vidéos"}).waitFor();await page.waitForTimeout(1000);assert.equal(await service.getAttribute("href"),"/acheter");await hero.getByRole("button",{name:"Reprendre les vidéos"}).click();await page.waitForFunction(()=>document.querySelector('[data-testid="home-hero-service"]')?.getAttribute("href")==="/vendre",{},{timeout:13000});}
    console.log(name,"PASS original six video files, no indicator bars, active service link, responsive width");
  }finally{await browser.close();}
}
