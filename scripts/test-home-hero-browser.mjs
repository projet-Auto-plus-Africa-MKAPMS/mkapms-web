/** Verify original video sources, simplified hero and actual service routes. Local fixture only. */
import assert from "node:assert/strict";
const { chromium, webkit } = await import(process.env.PLAYWRIGHT_ENTRY || "playwright");
const base=process.env.QA_BASE_URL || "http://127.0.0.1:5186";
const origin=new URL(base).origin;
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const cases=[["chromium-320",chromium,320,"reduce"],["chromium-320-motion",chromium,320,"no-preference"],["chromium-mobile",chromium,390,"no-preference"],["chromium-desktop",chromium,1440,"no-preference"],["webkit-mobile",webkit,390,"reduce"]];
for(const [name,engine,width,reducedMotion] of cases){
  if(process.env.QA_ENGINE && process.env.QA_ENGINE!==name)continue;
  const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]}:{})});
  try{
    const page=await browser.newPage({viewport:{width,height:844},reducedMotion});
 await page.addInitScript(()=>sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1"));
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
    const service=hero.getByTestId("home-hero-service");assert.equal(await service.getAttribute("href"),"/acheter");assert.equal(await service.locator("svg").count(),0,"service button has no arrow icon");
    const bounds=await hero.evaluate(e=>({w:e.clientWidth,scroll:e.scrollWidth}));assert(bounds.scroll<=bounds.w+1);
    assert.equal(await page.getByText("Mettre les vidéos en pause",{exact:true}).count(),0,"The old visible text row has been removed");
    assert.equal(await hero.locator("button").count(),reducedMotion==="reduce"?0:1,"Only the discreet motion control remains");
    assert.equal(await hero.locator("video").evaluateAll(vs=>vs.every(v=>getComputedStyle(v).pointerEvents==="none")),true);
    const control=page.getByTestId("home-hero-motion-control");
    if(reducedMotion==="reduce") {
      assert.equal(await control.count(),0);
      await service.click();
      await page.waitForURL(u=>u.pathname==="/acheter");
    } else {
      assert.equal(await control.textContent(),"","Icon only, no visible pause copy");
      assert.equal(await control.getAttribute("aria-label"),"Mettre le bandeau vidéo en pause");
      const controlFits=await control.evaluate(b=>{const r=b.getBoundingClientRect(),hero=b.closest('[data-testid="home-video-hero"]'),h=hero.getBoundingClientRect();const intersects=(a,c)=>a.left<c.right&&a.right>c.left&&a.top<c.bottom&&a.bottom>c.top;return getComputedStyle(b).position==="absolute"&&r.width>=44&&r.height>=44&&r.left>=h.left&&r.right<=h.right&&r.top>=h.top&&r.bottom<=h.bottom&&[...hero.querySelectorAll("h1,[data-testid='home-hero-service']")].every(e=>!intersects(r,e.getBoundingClientRect()));});
      assert(controlFits,"Discreet motion control stays in the corner, without covering title/service");
      if(process.env.QA_REQUIRE_REAL_VIDEO==="1")await page.waitForFunction(()=>{const v=document.querySelector('[data-testid="home-video-hero"] video');return v&&!v.paused&&v.currentTime>0.15;},{},{timeout:20000});
      await control.focus();
      await page.keyboard.press("Enter");
      assert.equal(await control.getAttribute("aria-label"),"Reprendre le bandeau vidéo");
      await page.waitForFunction(()=>[...document.querySelectorAll('[data-testid="home-video-hero"] video')].every(v=>v.paused));
      assert.equal(await control.textContent(),"");
      await page.waitForTimeout(1000);
      assert.equal(await service.getAttribute("href"),"/acheter");
      await page.keyboard.press("Enter");
      assert.equal(await control.getAttribute("aria-label"),"Mettre le bandeau vidéo en pause");
      await page.waitForFunction(()=>document.querySelector('[data-testid="home-hero-service"]')?.getAttribute("href")==="/vendre",{},{timeout:13000});
      if(process.env.QA_REQUIRE_REAL_VIDEO==="1")await page.waitForFunction(()=>{const v=document.querySelectorAll('[data-testid="home-video-hero"] video')[1];return v&&!v.paused&&v.currentTime>0.15;},{},{timeout:20000});
      await service.hover();
      await page.waitForTimeout(8100);
      assert.equal(await service.getAttribute("href"),"/vendre","CTA stable during selection");
      await service.click();
      await page.waitForURL(u=>u.pathname==="/vendre");
    }
    console.log(name,"PASS original six video files, discreet accessible pause icon, no extra row, active service link, responsive width"+(process.env.QA_REQUIRE_REAL_VIDEO==="1"&&reducedMotion!=="reduce"?", actual playback":""));
  }finally{await browser.close();}
}
