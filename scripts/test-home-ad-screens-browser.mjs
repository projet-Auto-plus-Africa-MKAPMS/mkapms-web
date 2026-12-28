/** Component + request-form browser fixture. No live traffic or submissions. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { build } from "esbuild";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
const { chromium } = await import(process.env.PLAYWRIGHT_ENTRY || "playwright");
const root=process.cwd();
const repo=process.env.QA_ASSET_ROOT || root;
const mock = {
 name:"ad-fixture",
 setup(b) {
   b.onResolve({filter:/^@shared\//},a=>({path:resolve(root,"shared",a.path.slice(8)+".ts")}));
   b.onResolve({filter:/^\.\.\/lib\/(trpc|currency|auth)$/},a=>({path:a.path,namespace:"fixture"}));
   b.onLoad({filter:/.*/,namespace:"fixture"},a=>({contents:a.path.endsWith("trpc")?
     'export const trpc={marketing:{banners:{useQuery:()=>({data:window.fixtureAds||[]})},createPubRequest:{useMutation:()=>({mutate:()=>{throw new Error("No mutation permitted in fixture")}})}}};':
     a.path.endsWith("currency")?'export const useCurrency=()=>({format:x=>x+" €",country:"FR"});':'export const getToken=()=>null;',loader:"js"}));
 }
};
const compiled=await build({stdin:{contents:`import React from "react"; import { createRoot } from "react-dom/client"; import { BrowserRouter,Routes,Route } from "react-router-dom"; import HomeAdScreen from "./client/src/components/HomeAdScreen"; import DemandePublicite from "./client/src/pages/DemandePublicite"; createRoot(document.getElementById("root")).render(<BrowserRouter><Routes><Route path="/" element={<main><HomeAdScreen placementKey="ad_accueil_haut"/><HomeAdScreen placementKey="ad_accueil_milieu"/><HomeAdScreen placementKey="ad_accueil_bas"/></main>}/><Route path="/demande-publicite" element={<DemandePublicite/>}/></Routes></BrowserRouter>);`,resolveDir:root,loader:"tsx"},bundle:true,jsx:"automatic",platform:"browser",write:false,outdir:"output",plugins:[mock]});
const css=await postcss([tailwindcss(resolve(repo,"tailwind.config.js"))]).process(await readFile(resolve(repo,"client/src/index.css"),"utf8"),{from:resolve(repo,"client/src/index.css")});
const componentCss=compiled.outputFiles.find(f=>f.path.endsWith(".css")).text;
const js=compiled.outputFiles.find(f=>f.path.endsWith(".js")).text;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
const testCards=["ad_accueil_haut","ad_accueil_milieu","ad_accueil_bas"];
try {
  for(const width of [320,390,768,1440]){
    const page=await browser.newPage({viewport:{width,height:900},reducedMotion:"reduce"});
 await page.addInitScript(()=>localStorage.setItem("mkapms_public_welcome_seen_v1","1"));
    await page.route("**/*",async route=>{
      const u=new URL(route.request().url());
      if(u.hostname!=="qa.mkapms.site") throw new Error("External fixture request unexpected: "+u.href);
      if(u.pathname==="/fixture.js")return route.fulfill({contentType:"application/javascript",body:js});
      if(u.pathname==="/fixture.css")return route.fulfill({contentType:"text/css",body:css.css+"\n"+componentCss});
      if(u.pathname.startsWith("/videos/home/"))return route.fulfill({contentType:"image/jpeg",body:await readFile(resolve(repo,"client/public"+u.pathname))});
      return route.fulfill({contentType:"text/html",body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/fixture.css"><div id="root"></div><script src="/fixture.js"></script>'});
    });
    await page.goto("https://qa.mkapms.site/");
    const frames=[];
    for(const key of testCards){
      const card=page.getByTestId(key); await card.waitFor();
      const bounds=await card.locator(".mka-ad-screen__frame").boundingBox();
      assert(bounds.x>=0&&bounds.x+bounds.width<=width+1,"frame overflow "+key);
      assert.equal(await card.getByText("DÉCOUVRIR NOS SERVICES",{exact:true}).count(),1);
      const actual=await card.locator(".mka-ad-screen__spotlight").evaluate(el=>({width:el.clientWidth,scrollWidth:el.scrollWidth,height:el.clientHeight,
       image:getComputedStyle(el).backgroundImage.match(/url\("(.*?)"\)/)?.[1]}));
      assert(actual.scrollWidth<=actual.width+1&&actual.image,"spotlight overflow or missing local background");
      frames.push(actual.height);
      assert.equal(await card.getByRole("link",{name:/Présenter votre publicité/}).count(),1);
    }
    assert(frames[0]>frames[1]&&frames[2]>frames[1],"large and compact screens not distinct");
    const requests=["accueil-1","accueil-services","accueil-2"];
    for(let i=0;i<requests.length;i++){
      await page.goto("https://qa.mkapms.site/");
      await page.getByTestId(testCards[i]).getByRole("link",{name:/Présenter votre publicité/}).click();
      await page.waitForURL("**/demande-publicite?emplacement="+requests[i]);
      await page.locator("select").first().selectOption("garage");
      await page.getByPlaceholder("Ex: Garage Saint-Denis").fill("Entreprise fictive");
      await page.getByPlaceholder("Prénom Nom").fill("Personne test");
      await page.getByRole("button",{name:"Suivant →"}).click();
      assert.equal(await page.locator('input[name="emplacement"]:checked').getAttribute("value"),requests[i]);
      if(i===1)assert(await page.getByText("Sur devis",{exact:true}).isVisible());
    }
    console.log(width,"3 distinct screens + 3 real form preselections PASS",frames);
    if(width===390){
      await page.addInitScript(()=>{window.fixtureAds=[
        {id:1,titre:"Visuel de test actif",imageUrl:"/videos/home/home_acheter.jpg",targetUrl:"/acheter",emplacement:"ad_accueil_haut",active:true},
        {id:2,titre:"INACTIF",imageUrl:"/videos/home/home_acheter.jpg",targetUrl:"/acheter",emplacement:"ad_accueil_milieu",active:false},
        {id:3,titre:"INJECTION",imageUrl:"/videos/home/home_acheter.jpg",targetUrl:"javascript:alert(1)",emplacement:"ad_accueil_bas",active:true}
      ];});
      await page.goto("https://qa.mkapms.site/");
      const real=page.getByTestId(testCards[0]);
      assert(await real.getByText("PUBLICITÉ",{exact:true}).isVisible());
      assert.equal(await real.locator("a.mka-ad-screen__creative").getAttribute("href"),"/acheter");
      for(const key of testCards.slice(1))assert(await page.getByTestId(key).getByText("DÉCOUVRIR NOS SERVICES",{exact:true}).isVisible());
      assert.equal(await page.getByText("INJECTION").count(),0);
      assert.equal(await page.getByText("INACTIF").count(),0);
      console.log("Active creative, inactive/unsafe rejected PASS");
    }
    await page.close();
  }
} finally { await browser.close(); }
