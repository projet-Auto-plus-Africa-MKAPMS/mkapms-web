/** Test de navigation sur les pages embarquées générées, moteur navigateur uniquement. */
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, cpSync, mkdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { mobileStartUrl,prepareOfflineShell } from "../mobile/offline-shell.cjs";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const root=mkdtempSync(join(tmpdir(),"mkapms-resume-browser-"));
const variants=JSON.parse(readFileSync("mobile/variants.json","utf8"));
const engines=[["chromium",chromium,process.env.CHROMIUM_PATH||undefined]];
if(process.env.QA_WEBKIT==="1")engines.push(["webkit",webkit,process.env.WEBKIT_PATH||undefined]);
try{
  mkdirSync(join(root,"mobile"),{recursive:true});
  cpSync(resolve("mobile/www"),join(root,"mobile/www"),{recursive:true});
  cpSync(resolve("mobile/artwork"),join(root,"mobile/artwork"),{recursive:true});
  cpSync(resolve("mobile/variants.json"),join(root,"mobile/variants.json"));
  const precedente="https://offline.fixture.invalid/previous";
  for(const [engine,browserType,executablePath] of engines){
    const browser=await browserType.launch({headless:true,executablePath,...engine==="chromium"?{args:["--no-sandbox","--disable-dev-shm-usage"]}:{}});
    try{
      for(const [nom,v] of Object.entries(variants)){
        const cible=mobileStartUrl(undefined,v.startPath);
        const dir=prepareOfflineShell(root,nom,cible);
        const pageOffline="https://offline.fixture.invalid/"+nom;
        const html=readFileSync(join(root,dir,"index.html"),"utf8");
        for(const trigger of ["click","online","history"]){
          const ctx=await browser.newContext({viewport:{width:390,height:844},locale:"fr-FR"});
          const page=await ctx.newPage(), navigations=[];
          // Aucun accès à MKA.P-MS réel : la requête cible est interceptée.
          await page.route("**/*",route=>{
            const url=route.request().url();
            if(url===pageOffline)return route.fulfill({contentType:"text/html",body:html});
            if(url===new URL("icon.png",pageOffline).href)return route.fulfill({contentType:"image/png",body:readFileSync(join(root,dir,"icon.png"))});
            if(url===precedente)return route.fulfill({contentType:"text/html",body:"<html><body>Écran précédent</body></html>"});
            navigations.push(url);
            if(url===cible)return route.fulfill({contentType:"text/html",body:"<html><body>Reprise fixture</body></html>"});
            return route.abort();
          });
          if(trigger==="history"){
            await page.goto(precedente);
            await page.goto(pageOffline);
            assert((await page.evaluate(()=>history.length))>1);
            await page.getByRole("button",{name:"Réessayer"}).click();
            await page.waitForURL(precedente);
            assert.deepEqual(navigations,[]);
          }else{
            // Le document de repli remplace l'entrée about:blank, comme une
            // première ouverture WebView; le domaine fixture est intercepté.
            await page.evaluate(url=>location.replace(url),pageOffline);
            await page.waitForURL(pageOffline);
            assert.equal(await page.evaluate(()=>history.length),1);
            if(trigger==="click")await page.getByRole("button",{name:"Réessayer"}).click();
            else await page.evaluate(()=>window.dispatchEvent(new Event("online")));
            await page.waitForURL(cible);
            assert.deepEqual(navigations,[cible]);
          }
          await ctx.close();
        }
        console.log(`${engine} ${nom} : PASS reprise froide clic/online + historique conservé, ${cible}`);
      }
    }finally{await browser.close();}
  }
}finally{rmSync(root,{recursive:true,force:true});}
