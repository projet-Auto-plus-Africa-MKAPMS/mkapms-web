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
     'export const trpc={marketing:{banners:{useQuery:()=>({data:location.search.includes("fixture=empty")?[]:location.search.includes("fixture=error")?undefined:window.fixtureAds,isError:location.search.includes("fixture=error")})},createPubRequest:{useMutation:()=>({mutate:()=>{throw new Error("No mutation permitted in fixture")}})}}};':
     a.path.endsWith("currency")?'export const useCurrency=()=>({format:x=>x+" €",country:"FR"});':'export const getToken=()=>null;',loader:"js"}));
 }
};
const compiled=await build({stdin:{contents:`import React from "react"; import { createRoot } from "react-dom/client"; import { BrowserRouter,Routes,Route } from "react-router-dom"; import HomeAdScreen from "./client/src/components/HomeAdScreen"; import DemandePublicite from "./client/src/pages/DemandePublicite"; createRoot(document.getElementById("root")).render(<BrowserRouter><Routes><Route path="/" element={<main><HomeAdScreen destination={new URLSearchParams(location.search).get("country")||undefined} placementKey="ad_accueil_haut"/><HomeAdScreen destination={new URLSearchParams(location.search).get("country")||undefined} placementKey="ad_accueil_milieu"/><HomeAdScreen destination={new URLSearchParams(location.search).get("country")||undefined} placementKey="ad_accueil_bas"/></main>}/><Route path="/demande-publicite" element={<DemandePublicite/>}/></Routes></BrowserRouter>);`,resolveDir:root,loader:"tsx"},bundle:true,jsx:"automatic",platform:"browser",write:false,outdir:"output",plugins:[mock]});
const css=await postcss([tailwindcss(resolve(repo,"tailwind.config.js"))]).process(await readFile(resolve(repo,"client/src/index.css"),"utf8"),{from:resolve(repo,"client/src/index.css")});
const componentCss=compiled.outputFiles.find(f=>f.path.endsWith(".css")).text;
const js=compiled.outputFiles.find(f=>f.path.endsWith(".js")).text;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
const testCards=["ad_accueil_haut","ad_accueil_milieu","ad_accueil_bas"];
try {
  for(const width of [320,390,768,1440]){
    const page=await browser.newPage({viewport:{width,height:900},reducedMotion:"reduce"});
 await page.addInitScript(()=>sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1"));
    await page.route("**/*",async route=>{
      const u=new URL(route.request().url());
      if(u.hostname!=="qa.mkapms.site") throw new Error("External fixture request unexpected: "+u.href);
      if(u.pathname==="/fixture.js")return route.fulfill({contentType:"application/javascript",body:js});
      if(u.pathname==="/fixture.css")return route.fulfill({contentType:"text/css",body:css.css+"\n"+componentCss});
      if(u.pathname==="/broken-campaign.jpg")return route.fulfill({status:404,body:"Not found"});
      if(u.pathname.startsWith("/videos/home/"))return route.fulfill({contentType:"image/jpeg",body:await readFile(resolve(repo,"client/public"+u.pathname))});
      return route.fulfill({contentType:"text/html",body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/fixture.css"><div id="root"></div><script src="/fixture.js"></script>'});
    });
    await page.goto("https://qa.mkapms.site/");
    const frames=[];
    const requests=["accueil-1","accueil-services","accueil-2"];
    const titles=["Votre publicité ici","Vos pièces et produits en lumière","Faites connaître votre activité"];
    for(const key of testCards){
      const card=page.getByTestId(key); await card.waitFor();
      const bounds=await card.locator(".mka-ad-screen__frame").boundingBox();
      assert(bounds.x>=0&&bounds.x+bounds.width<=width+1,"frame overflow "+key);
      assert.equal(await card.getByText("PUBLICITÉ",{exact:true}).count(),1);
      assert.equal(await card.getByText("DÉCOUVRIR NOS SERVICES",{exact:true}).count(),0);
      assert.equal(await card.getByText("MKA.P-MS · Espace publicitaire",{exact:true}).count(),1);
      assert.equal(await card.getByText(titles[testCards.indexOf(key)],{exact:true}).count(),1);
      assert.equal(await card.locator("a.mka-ad-screen__creative").count(),0);
      assert.equal(await card.locator("a.mka-ad-screen__spotlight").getAttribute("href"),"/demande-publicite?emplacement="+requests[testCards.indexOf(key)]);
      assert.equal(await card.locator(".mka-ad-screen__dots i").count(),3);
      await card.getByRole("button",{name:"Mettre en pause le défilement"}).click();
      await card.getByRole("button",{name:"Reprendre le défilement"}).click();
      const actual=await card.locator(".mka-ad-screen__spotlight").evaluate(el=>({width:el.clientWidth,scrollWidth:el.scrollWidth,height:el.clientHeight,
       image:getComputedStyle(el).backgroundImage.match(/url\("(.*?)"\)/)?.[1]}));
      assert(actual.scrollWidth<=actual.width+1&&actual.image,"spotlight overflow or missing local background");
      frames.push(actual.height);
      assert.equal(await card.getByRole("link",{name:/Présenter votre publicité/}).count(),1);
    }
    assert(frames[0]>frames[1]&&frames[2]>frames[1],"large and compact screens not distinct");
    if(width===390){
      await page.goto("https://qa.mkapms.site/");
      await page.emulateMedia({reducedMotion:"no-preference"});
      await page.mouse.move(0,0);
      const top=page.getByTestId(testCards[0]);
      await top.getByText("Vos pièces et produits en lumière",{exact:true}).waitFor({timeout:12000});
      await top.getByRole("button",{name:"Mettre en pause le défilement"}).click();
      await top.getByRole("button",{name:"Reprendre le défilement"}).waitFor();
      await page.emulateMedia({reducedMotion:"reduce"});
    }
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
    for(const state of ["empty","error"]){
      await page.goto("https://qa.mkapms.site/?fixture="+state);
      for(const key of testCards){
        const card=page.getByTestId(key);
        await card.getByText("MKA.P-MS · Espace publicitaire",{exact:true}).waitFor();
        assert.equal(await card.getByText("PUBLICITÉ",{exact:true}).count(),1);
        assert.equal(await card.locator("a.mka-ad-screen__creative").count(),0);
      }
    }
    await page.addInitScript(()=>{window.fixtureAds=[
      {id:1,titre:"Visuel de test actif",imageUrl:"/videos/home/home_acheter.jpg",targetUrl:"/acheter",emplacement:"ad_accueil_haut",active:true},
      {id:2,titre:"INACTIF",imageUrl:"/videos/home/home_acheter.jpg",targetUrl:"/acheter",emplacement:"ad_accueil_milieu",active:false},
      {id:3,titre:"INJECTION",imageUrl:"/videos/home/home_acheter.jpg",targetUrl:"javascript:alert(1)",emplacement:"ad_accueil_bas",active:true},
      {id:4,titre:"AUTRE EMPLACEMENT",imageUrl:"/videos/home/home_acheter.jpg",targetUrl:"/acheter",emplacement:"ad_produit",active:true},
      {id:5,titre:"Image indisponible",imageUrl:"/broken-campaign.jpg",targetUrl:"/acheter",emplacement:"accueil-2",active:true},
      {id:6,titre:"Création historique active",imageUrl:"/videos/home/home_reparer.jpg",targetUrl:"/pieces",emplacement:"accueil-services",active:true},
      {id:7,titre:"FR seulement",imageUrl:"/videos/home/home_acheter.jpg",targetUrl:"/acheter",emplacement:"ad_accueil_haut",active:true,countryTargets:["FR"]},
      {id:8,titre:"US seulement",imageUrl:"/videos/home/home_acheter.jpg",targetUrl:"/acheter",emplacement:"ad_accueil_haut",active:true,countryTargets:["US"]},
      {id:9,titre:"Monde",imageUrl:"/videos/home/home_acheter.jpg",targetUrl:"/acheter",emplacement:"ad_accueil_milieu",active:true,countryTargets:[]}
    ];});
    await page.goto("https://qa.mkapms.site/");
    const real=page.getByTestId(testCards[0]);
    assert(await real.getByText("PUBLICITÉ",{exact:true}).isVisible());
    assert.equal(await real.locator("a.mka-ad-screen__creative").getAttribute("href"),"/acheter");
    assert.equal(await real.getByText("MKA.P-MS · Espace publicitaire").count(),0);
    const legacy=page.getByTestId(testCards[1]);
    assert(await legacy.getByText("PUBLICITÉ",{exact:true}).isVisible());
    assert.equal(await legacy.locator("a.mka-ad-screen__creative").getAttribute("href"),"/pieces");
    assert.equal(await legacy.getByText("MKA.P-MS · Espace publicitaire").count(),0);
    const broken=page.getByTestId(testCards[2]);
    await broken.scrollIntoViewIfNeeded();
    await broken.getByText("MKA.P-MS · Espace publicitaire",{exact:true}).waitFor();
    assert(await broken.getByText("PUBLICITÉ",{exact:true}).isVisible());
    assert.equal(await broken.locator("a.mka-ad-screen__creative").count(),0);
    for(const label of ["INJECTION","INACTIF","AUTRE EMPLACEMENT","DÉCOUVRIR NOS SERVICES"])assert.equal(await page.getByText(label,{exact:true}).count(),0);
    for(const country of ["FR","US"]){
      await page.goto("https://qa.mkapms.site/?country="+country);
      await page.getByTestId(testCards[0]).getByText(country+" seulement",{exact:true}).waitFor();
      assert.equal(await page.getByText((country==="FR"?"US":"FR")+" seulement",{exact:true}).count(),0);
      assert.equal(await page.getByText("Visuel de test actif",{exact:true}).count(),0);
      await page.getByTestId(testCards[1]).getByText("Monde",{exact:true}).waitFor();
      await page.getByTestId(testCards[2]).getByText("MKA.P-MS · Espace publicitaire",{exact:true}).waitFor();
    }
    console.log(width,"Active creative, inactive/unsafe/unrelated/broken rejected PASS");
    await page.close();
  }
} finally { await browser.close(); }
