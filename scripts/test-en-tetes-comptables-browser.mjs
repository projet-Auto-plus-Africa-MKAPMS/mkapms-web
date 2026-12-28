/** Contrôle des deux pages comptables réelles en recette locale, API fictives. */
import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
const base = "http://127.0.0.1:5186";
for (const [name, engine, viewport] of [
  ["chromium-320",chromium,{width:320,height:800}],
  ["chromium-390",chromium,{width:390,height:844}],
  ["chromium-desktop",chromium,{width:1440,height:900}],
  ["webkit-390",webkit,{width:390,height:844}],
  ["webkit-430",webkit,{width:430,height:932}],
]) {
  const browser=await engine.launch({headless:true});
  try {
    const page=await browser.newPage({viewport});
 await page.addInitScript(()=>sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1"));
    page.on("pageerror",error=>console.log(name,"PAGE ERROR",error.message));
    await page.route("**/api/trpc/**", async route=>{
      const u=new URL(route.request().url()),names=u.pathname.split("/api/trpc/")[1].split(",");
      const results=names.map(n=>{
        const json=n==="auth.me"?null:n==="country.list"?[{code:"FR",nameFr:"France",defaultCurrency:"EUR"}]:n==="resilience.acces"?{open:true}:n==="currency.rates"?{rates:{EUR:1},live:false}:n==="meta.legal"?null:[];
        return {result:{data:{json}}};
      });
      await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?results:results[0])});
    });
    await page.goto(base+"/comptables",{waitUntil:"domcontentloaded"});
    const heading=page.getByTestId("accounting-directory-title");
    await heading.waitFor({timeout:30000});
    const geo=await heading.evaluate(e=>{
      const r=e.getBoundingClientRect(),s=getComputedStyle(e);
      const spans=[...e.querySelectorAll("span")].map(x=>({height:x.getBoundingClientRect().height,scroll:x.scrollWidth,width:x.clientWidth}));
      return {text:e.textContent.trim().replace(/\s+/g," "),align:s.textAlign,font:parseFloat(s.fontSize),line:parseFloat(s.lineHeight),height:r.height,spans,overflow:document.documentElement.scrollWidth>innerWidth+1};
    });
    assert.equal(geo.text,"Annuaire des cabinets comptables",name);
    assert.equal(geo.align,"center",name);assert.ok(!geo.overflow,name);
    assert.ok(geo.height<=geo.line*2+3,name+" heading wraps: "+JSON.stringify(geo));
    assert.ok(geo.spans.every(x=>x.scroll<=x.width+1&&x.height<=geo.line+2),name+" span overflows");
    if(viewport.width<500)assert.ok(geo.font<=32,name+" oversized");
    assert.equal(await page.getByRole("link",{name:"Trouver mon comptable"}).getAttribute("href"),"#annuaire-comptable");
    const cabinet=page.getByRole("link",{name:"Référencer mon cabinet",exact:true}).first();
    assert.equal(await cabinet.getAttribute("href"),"/comptables?mon-cabinet=1");
    await page.goto(base+"/comptables?mon-cabinet=1",{waitUntil:"domcontentloaded"});
    const own=page.getByTestId("accounting-cabinet-title");
    await own.waitFor({timeout:30000});
    const ownGeo=await own.evaluate(e=>{
      const parent=e.parentElement,icon=parent.querySelector('[data-testid="cabinet-header-icon"]'),p=parent.querySelector("p");
      const r=parent.getBoundingClientRect(),i=icon.getBoundingClientRect();
      return {text:e.textContent.trim(),align:getComputedStyle(e).textAlign,description:getComputedStyle(p).textAlign,delta:Math.abs(r.left+r.width/2-i.left-i.width/2),overflow:document.documentElement.scrollWidth>innerWidth+1};
    });
    assert.equal(ownGeo.text,"Mon cabinet",name);assert.equal(ownGeo.align,"center",name);assert.equal(ownGeo.description,"center",name);assert.ok(ownGeo.delta<2&&!ownGeo.overflow,name);
    assert.equal(await page.getByRole("link",{name:"← Annuaire des comptables"}).getAttribute("href"),"/comptables");
    assert.ok((await page.getByRole("link",{name:"Se connecter",exact:true}).getAttribute("href")).includes("/connexion?next="));
    console.log(name,"PASS deux en-têtes, texte centré, taille, aucun débordement, liens conservés");
  } finally { await browser.close(); }
}
