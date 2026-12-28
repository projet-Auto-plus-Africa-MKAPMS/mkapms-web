/** Real PDG management component against local hook fixtures; no real API. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { build } from "esbuild";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const root=process.cwd(), repo=process.env.QA_ASSET_ROOT||root;
const fixture={name:"home-banner-admin-fixture",setup(b){
 b.onResolve({filter:/^@shared\//},a=>({path:resolve(root,"shared",a.path.slice(8)+".ts")}));
 b.onResolve({filter:/^\.\.\/lib\/trpc$/},()=>({path:"trpc",namespace:"fixture"}));
 b.onLoad({filter:/.*/,namespace:"fixture"},()=>({contents:`
 import React from "react";
 let rows=[], version=0; const subscribers=new Set(); window.fixtureActions=[];
 function refresh(){version++; subscribers.forEach(fn=>fn());}
 function useList(){React.useSyncExternalStore(fn=>{subscribers.add(fn);return()=>subscribers.delete(fn)},()=>version);return {data:rows,isLoading:false,isError:false}}
 function mutation(kind,opts){const [success,setSuccess]=React.useState(false);return {isPending:false,isSuccess:success,isError:false,mutate(input){window.fixtureActions.push({kind,input}); if(kind==="create") rows=[...rows,{...input,id:1,active:false}];else rows=rows.map(r=>r.id===input.id?{...r,...(kind==="classify"?{countryTargets:input.countryTargets}:{active:input.active})}:r);setSuccess(true);opts?.onSuccess?.();refresh();}}}
 export const trpc={useUtils:()=>({marketing:{homeBannerList:{invalidate:refresh},banners:{invalidate:refresh}, homeBannerActiveList:{invalidate:refresh}}}),marketing:{homeBannerList:{useQuery:useList},createHomeBanner:{useMutation:o=>mutation("create",o)},setHomeBannerActive:{useMutation:o=>mutation("state",o)},setHomeBannerTerritories:{useMutation:o=>mutation("classify",o)}}};
 `,loader:"js",resolveDir:root}));
}};
const buildResult=await build({stdin:{contents:'import React from "react";import {createRoot} from "react-dom/client";import HomeAdAdministration from "./client/src/components/HomeAdAdministration";createRoot(document.getElementById("root")).render(<HomeAdAdministration/>);',resolveDir:root,loader:"tsx"},bundle:true,jsx:"automatic",platform:"browser",write:false,plugins:[fixture]});
const css=await postcss([tailwindcss(resolve(repo,"tailwind.config.js"))]).process(await readFile(resolve(repo,"client/src/index.css"),"utf8"),{from:resolve(repo,"client/src/index.css")});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
try{
 for(const width of [320,390,768,1440]){
  const page=await browser.newPage({viewport:{width,height:900}});
 await page.addInitScript(()=>sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1"));
  await page.route("**/*",async route=>{
   const u=new URL(route.request().url());assert.equal(u.hostname,"qa.mkapms.site");
   if(u.pathname==="/fixture.js")return route.fulfill({contentType:"application/javascript",body:buildResult.outputFiles[0].text});
   if(u.pathname==="/fixture.css")return route.fulfill({contentType:"text/css",body:css.css});
   if(u.pathname.startsWith("/videos/home/"))return route.fulfill({contentType:"image/jpeg",body:await readFile(resolve(repo,"client/public"+u.pathname))});
   return route.fulfill({contentType:"text/html",body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/fixture.css"><div id="root"></div><script src="/fixture.js"></script>'});
  });
  await page.goto("https://qa.mkapms.site/");
  await page.getByLabel("Diffusion géographique").selectOption("world");
  await page.getByLabel("Titre",{exact:true}).fill("Visuel fictif");
  await page.getByLabel("URL du visuel").fill("/videos/home/home_acheter.jpg");
  await page.getByLabel("Destination du clic").fill("javascript:alert(1)");
  assert(await page.getByRole("button",{name:"Enregistrer le brouillon"}).isDisabled());
  await page.getByLabel("Destination du clic").fill("/acheter");
  await page.getByRole("button",{name:"Aperçu",exact:true}).click();
  assert(await page.getByText("Aperçu privé — aucun clic public").isVisible());
  assert.equal(await page.evaluate(()=>window.fixtureActions.length),0);
  await page.getByRole("button",{name:"Enregistrer le brouillon"}).click();
  await page.getByText("Hors diffusion",{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>window.fixtureActions.length),1);
  await page.getByRole("button",{name:"Activer la diffusion"}).click();
  await page.getByRole("button",{name:"Annuler"}).click();
  assert.equal(await page.evaluate(()=>window.fixtureActions.length),1);
  await page.getByRole("button",{name:"Activer la diffusion"}).click();
  await page.getByRole("button",{name:"Confirmer"}).click();
  await page.getByText("En diffusion",{exact:true}).waitFor();
  assert.deepEqual(await page.evaluate(()=>window.fixtureActions[1].input),{id:1,active:true,expectedActive:false});
  await page.getByRole("button",{name:"Désactiver",exact:true}).click();
  await page.getByRole("button",{name:"Confirmer"}).click();
  await page.getByText("Hors diffusion",{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>window.fixtureActions.length),3);
  await page.getByRole("button",{name:"Définir les destinations"}).click();
  await page.getByLabel("Diffusion géographique").last().selectOption("countries");
  await page.getByLabel("Rechercher un pays").fill("FR");
  await page.getByRole("checkbox",{name:/\(FR\)/}).check();
  await page.getByRole("button",{name:"Enregistrer le ciblage"}).click();
  await page.getByText("Ciblage enregistré. État de diffusion inchangé.").waitFor();
  assert.deepEqual(await page.evaluate(()=>window.fixtureActions[3].input),{id:1,expectedActive:false,expectedTargets:[],countryTargets:["FR"]});
  assert(await page.getByText("Hors diffusion",{exact:true}).isVisible());
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"page overflow "+width);
  console.log(width,"preview, draft only, cancel, explicit enable/disable, layout PASS");
  await page.close();
 }
}finally{await browser.close();}
