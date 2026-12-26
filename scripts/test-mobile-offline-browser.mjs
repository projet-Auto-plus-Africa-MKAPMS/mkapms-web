/** Test the embedded offline shell only, not a native Android/iOS device. */
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const file=pathToFileURL(resolve(process.env.QA_OFFLINE_HTML||"mobile/www/index.html")).href;
const engines=[["chromium",chromium,process.env.CHROMIUM_PATH||undefined]];
if(process.env.QA_WEBKIT==="1")engines.push(["webkit",webkit,process.env.WEBKIT_PATH||undefined]);
for(const [engine,browserType,executablePath] of engines){
  const browser=await browserType.launch({headless:true,executablePath,...engine==="chromium"?{args:["--no-sandbox","--disable-dev-shm-usage"]}:{}});
  try{
    for(const viewport of [{width:320,height:568},{width:390,height:844},{width:568,height:320},{width:844,height:390},{width:768,height:1024},{width:1024,height:768},{width:1440,height:900}]){
      const ctx=await browser.newContext({viewport,locale:"fr-FR"});
      const p=await ctx.newPage();
      // No production endpoint, network check, or retry is executed.
      await p.route("**/*",route=>route.request().url().startsWith("file:")?route.continue():route.abort());
      await p.goto(file);
      await p.getByRole("heading",{name:"Connexion indisponible"}).waitFor();
      const retry=p.getByRole("button",{name:"Réessayer"});
      assert(await retry.isVisible());
      assert(await p.getByText("Les données déjà enregistrées",{exact:false}).isVisible());
      const rect=await retry.boundingBox();
      assert(rect.height>=44&&rect.x>=0&&rect.y>=0&&rect.x+rect.width<=viewport.width+1&&rect.y+rect.height<=viewport.height+1,
        `${engine} ${viewport.width}x${viewport.height} retry out of viewport`);
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.documentElement.scrollHeight<=innerHeight+1),
        `${engine} ${viewport.width}x${viewport.height} offline shell overflow`);
      await retry.focus();assert(await retry.evaluate(e=>document.activeElement===e));
      console.log(engine+" "+viewport.width+"x"+viewport.height+" PASS offline shell, retry accessible");
      await ctx.close();
    }
  }finally{await browser.close();}
}
