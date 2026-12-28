/** Actual MAIN home route, no production requests. Local fixture only. */
import assert from "node:assert/strict";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5283";
const origin=new URL(base).origin;
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const expected=["/finance","/historique","/livraison","/livraison-vehicule","/vente/garantie","/garage/controle-technique","/pieces","/depannage"];
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
try{
  for(const [width,destination] of [[320,"/rewards"],[390,"/historique"],[1440,"/finance"]]){
    if(process.env.QA_WIDTH&&width!==Number(process.env.QA_WIDTH))continue;
    const page=await browser.newPage({viewport:{width,height:844},reducedMotion:"reduce"});
 await page.addInitScript(()=>sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1"));
    try {
      await page.route("**/*",route=>route.request().url().startsWith(origin+"/")?route.continue():route.abort());
      await page.route("**/api/trpc/**",async route=>{
        const u=new URL(route.request().url());const names=u.pathname.split("/api/trpc/")[1].split(",");
        const results=names.map(method=>({result:{data:{json:method==="annonces.list"?{items:[],total:0}:method==="annonces.facettes"?{pays:[],villes:[],couleurs:[]}:method==="currency.rates"?{rates:{EUR:1},live:false}:method==="auth.me"?null:method==="resilience.acces"?{open:true}:[]}}}));
        await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?results:results[0])});
      });
      await page.goto(base,{waitUntil:"domcontentloaded",timeout:90000});
      const services=page.getByTestId("home-premium-services");await services.waitFor({timeout:90000});
      const cards=services.locator(".mka-home-premium-card");
      assert.deepEqual(await cards.evaluateAll(links=>links.map(a=>a.getAttribute("href"))),expected);
      const data=await services.evaluate(section=>({
        grid:getComputedStyle(section.querySelector(".mka-home-premium-grid")).gridTemplateColumns.split(" ").length,
        sectionWidth:section.clientWidth,scrollWidth:section.scrollWidth,
        clipped:[...section.querySelectorAll(".mka-home-premium-card, .mka-home-premium-card h3, .mka-home-premium-card p")].filter(e=>e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+1).map(e=>e.textContent),
        dimensions:[...section.querySelectorAll(".mka-home-premium-card")].map(e=>[e.clientWidth,e.clientHeight]),
      }));
      assert.equal(data.grid,width<640?2:4);
      assert(data.scrollWidth<=data.sectionWidth+1);
      assert.deepEqual(data.clipped,[]);
      assert(data.dimensions.every(([w,h])=>w>=44&&h>=44));
      assert(!/10x|officiels|60 mois|7\/7|24h\/24/.test(await services.innerText()));
      const reward=page.getByTestId("home-rewards-banner");
      assert.equal(await reward.getByRole("link").getAttribute("href"),"/rewards");
      assert(!/\d+ points/.test(await reward.innerText()),"No fabricated balance");
      assert(await reward.evaluate(e=>e.scrollWidth<=e.clientWidth+1&&[...e.querySelectorAll("h2,p,span")].every(x=>x.scrollWidth<=x.clientWidth+1)));
      await page.locator(`[data-testid="${destination==="/rewards"?"home-rewards-banner":"home-premium-services"}"] a[href="${destination}"]`).click();
      await page.waitForURL(u=>u.pathname===destination);
      console.log(width,"PASS 8 direct services, no clipping/overflow, real Rewards link, click",destination);
    } finally {await page.close();}
  }
} finally {await browser.close();}
