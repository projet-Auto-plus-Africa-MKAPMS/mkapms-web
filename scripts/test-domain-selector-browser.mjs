/** Domain selector, actual rendered UI under intercepted production origins. No credentials or external calls. */
import assert from "node:assert/strict";
const { chromium } = await import(process.env.PLAYWRIGHT_ENTRY || "playwright");
import { build } from "esbuild";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
import { readFile } from "node:fs/promises";
const compiled=await build({stdin:{contents:`import React from "react"; import { createRoot } from "react-dom/client"; import DomainSelector from "./client/src/components/DomainSelector"; import {DomainProvider} from "./client/src/lib/domain"; createRoot(document.getElementById("root")).render(<DomainProvider><header style={{display:"flex",justifyContent:"flex-end",padding:"12px 62px"}}><DomainSelector/></header></DomainProvider>);`,resolveDir:process.cwd(),loader:"tsx"},bundle:true,jsx:"automatic",platform:"browser",write:false,outdir:"output"});
const css=await postcss([tailwindcss("./tailwind.config.js")]).process(await readFile("client/src/index.css","utf8"),{from:"client/src/index.css"});
const componentCss=compiled.outputFiles.find(f=>f.path.endsWith(".css")).text;
const js=compiled.outputFiles.find(f=>f.path.endsWith(".js")).text;
const browser = await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
const hosts = ["www.mkapms.site","www.mkapms.fr","www.mkapms.pro"];
try {
  for (const width of [320,390,768,1440]) {
    const page = await browser.newPage({viewport:{width,height:844},locale:"fr-FR"});
 await page.addInitScript(()=>sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1"));
    await page.route("**/*",route=>route.abort()); // Only the intercepted fixture origins below are allowed.
    await page.route(/https:\/\/www\.mkapms\.(site|fr|pro)\//,async route=>{
      const u=new URL(route.request().url());
      if(u.pathname==="/fixture.js") return route.fulfill({contentType:"application/javascript",body:js});
      if(u.pathname==="/fixture.css") return route.fulfill({contentType:"text/css",body:css.css+"\n"+componentCss});
      return route.fulfill({contentType:"text/html",body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/fixture.css"><div id="root"></div><script src="/fixture.js"></script>'});

    });
    const opener = page.getByRole("button",{name:"Changer de domaine"}).filter({visible:true}).first();
    const menu = page.getByRole("region",{name:"Choisir un portail"});
    for(const host of hosts) {
      await page.goto("https://"+host+"/",{waitUntil:"domcontentloaded"});
      await opener.waitFor({timeout:30000});
      if(host.endsWith(".site")){
        const earth=opener.locator(".portal-earth__surface");
        await earth.waitFor({state:"attached"});
        assert(await opener.locator("svg.portal-earth").isVisible(),"earth icon must be visible");
        const getTransform=()=>earth.evaluate(el=>getComputedStyle(el).transform);
        const first=await getTransform();
        await page.waitForTimeout(300);
        assert.notEqual(await getTransform(),first,"earth continents should travel");
        await page.emulateMedia({reducedMotion:"reduce"});
        assert.equal(await earth.evaluate(el=>getComputedStyle(el).animationName),"none");
        await page.emulateMedia({reducedMotion:"no-preference"});
      }
      await opener.click(); await menu.waitFor();
      const bounds=await menu.boundingBox();
      assert(bounds.x>=0&&bounds.x+bounds.width<=width+1&&bounds.y>=0&&bounds.y+bounds.height<=845,"popup overflows viewport "+JSON.stringify(bounds));
      assert.equal(await menu.locator("button[aria-current='page']").count(),1);
      assert.equal(await menu.locator("button[aria-current='page']").evaluate(el=>el===document.activeElement),true);
      // Keep every original portal and close control, plus the explicit
      // regional preferences entry. The current portal remains the only
      // aria-current control and receives the initial focus.
      assert.equal(await menu.locator("button").count(),5);
      const close = menu.getByRole("button",{name:"Fermer les portails",exact:true});
      assert.equal(await close.count(),1);
      assert.equal(await close.isVisible(),true);
      for(const domain of hosts){
        const control=menu.getByRole("button",{name:new RegExp(domain.replaceAll(".","\\."))});
        assert.equal(await control.count(),1);
        assert.equal(await control.isVisible(),true);
        assert.equal(await control.getAttribute("aria-current"),domain===host?"page":null);
      }
      const regional=menu.getByRole("button",{name:/^Pays et langue(?:\s|$)/});
      assert.equal(await regional.count(),1);
      assert.equal(await regional.isVisible(),true);
      assert.equal(await regional.getAttribute("aria-current"),null);
      await page.keyboard.press("Escape"); await menu.waitFor({state:"detached"});
      assert.equal(await opener.evaluate(el=>el===document.activeElement),true);
      await opener.click(); await close.click();
      await menu.waitFor({state:"detached"});
      assert.equal(await opener.evaluate(el=>el===document.activeElement),true);
      // The independent regional-settings dialog consumes this event in the
      // application. This fixture mounts only the portal selector, so observe
      // its actual event and ensure clicking it changes no portal or location.
      await page.evaluate(()=>{
        window.__mkapmsRegionalEvents=0;
        window.addEventListener("mkapms:regional-preferences",()=>{window.__mkapmsRegionalEvents++;});
      });
      const urlBeforeRegional=page.url();
      await opener.click();
      await regional.click();
      await menu.waitFor({state:"detached"});
      assert.equal(await page.evaluate(()=>window.__mkapmsRegionalEvents),1);
      assert.equal(page.url(),urlBeforeRegional);
      assert.equal(await opener.getAttribute("aria-expanded"),"false");
      assert.equal(await opener.evaluate(el=>el===document.activeElement),true);
      await opener.click();
      const target = host.endsWith(".site")?"www.mkapms.pro":host.endsWith(".pro")?"www.mkapms.fr":"www.mkapms.site";
      await menu.getByRole("button",{name:new RegExp(target.replaceAll(".","\\."))}).click();
      await page.waitForURL("https://"+target+"/");
      console.log(width,host,"→",target,"PASS");
    }
    await page.close();
  }
} finally { await browser.close(); }
