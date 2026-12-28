/** Browser local only with synthetic tRPC; no production requests. */
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
const base='http://127.0.0.1:5186';
for(const [name,engine,viewport] of [['chromium-mobile',chromium,{width:390,height:844}],['chromium-desktop',chromium,{width:1440,height:900}],['webkit-mobile',webkit,{width:390,height:844}]]){
 if(process.env.CONSENT_BROWSER_FILTER&&!name.includes(process.env.CONSENT_BROWSER_FILTER))continue;
 const browser=await engine.launch({headless:true,...(engine===chromium&&process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}: {})});try{
 const page=await browser.newPage({viewport});
 await page.addInitScript(()=>sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1"));
 page.on('pageerror',e=>console.log(name,'PAGE ERROR',e.message));
 const tracked=[];
 await page.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
 await page.route('**/api/trpc/**',async route=>{
  const u=new URL(route.request().url()),names=u.pathname.split('/api/trpc/')[1].split(','),input=JSON.parse(u.searchParams.get('input')||route.request().postData()||'{}');
  const results=names.map((n,i)=>{
   const a=input[i]?.json??input.json??{};
   if(n==='smartEngine.trackPage')tracked.push(a);
   const json=n==='auth.me'?null:n==='annonces.list'?{items:[],total:0}:n==='currency.rates'?{rates:{EUR:1},live:false}:n==='resilience.acces'?{open:true}:n==='smartEngine.trackPage'?{ok:true}:n==='suppressionCompte.conditions'?{durees:{pieces:'fixture',journaux:'fixture'},conserve:[],entrainementIa:'fixture'}:n==='meta.legal'?null:[];
   return {result:{data:{json}}};
  });
  await route.fulfill({contentType:'application/json',body:JSON.stringify(u.searchParams.get('batch')==='1'?results:results[0])});
 });
 const aside=page.locator('aside[aria-label="Préférences de mesure d’audience"]');
 await page.goto(base,{waitUntil:'domcontentloaded'});
 await aside.waitFor({timeout:30000});
 await page.waitForTimeout(500);
 assert.equal(tracked.length,0,'no tracking before choice');
 await aside.getByRole('button',{name:'Accepter',exact:true}).click();
 await page.waitForFunction(()=>document.cookie.includes('mkapms_audience_v1=yes'));
 assert.equal(await page.evaluate(()=>document.cookie.includes('mkapms_search_metrics_v2=')),false,'old audience choice does not grant search measurement');
 await page.waitForTimeout(800);
 assert.ok(tracked.some(t=>t.page==='/'),JSON.stringify(tracked));
 await aside.waitFor({state:'detached'});
 await page.goto(base+'/confidentialite',{waitUntil:'domcontentloaded'});
 await page.getByRole('heading',{name:'Politique de confidentialité',exact:true}).waitFor({timeout:30000});
 await aside.waitFor({timeout:30000});
 await aside.getByRole('button',{name:'Accepter les statistiques de recherche',exact:true}).click();
 await page.waitForFunction(()=>document.cookie.includes('mkapms_search_metrics_v2=yes'));
 assert.equal(await page.evaluate(()=>document.cookie.includes('mkapms_audience_v1=yes')),true,'search opt-in does not mutate audience choice');
 await aside.getByRole('button',{name:'Refuser les statistiques de recherche',exact:true}).click();
 await page.waitForFunction(()=>document.cookie.includes('mkapms_search_metrics_v2=no'));
 assert.equal(await page.evaluate(()=>document.cookie.includes('mkapms_audience_v1=yes')),true,'search withdrawal does not mutate audience choice');
 await aside.getByRole('button',{name:'Refuser',exact:true}).click();
 await page.waitForFunction(()=>document.cookie.includes('mkapms_audience_v1=no'));
 await page.waitForTimeout(400);const before=tracked.length;
 await page.goto(base,{waitUntil:'domcontentloaded'});
 await page.getByTestId('home-intelligent-search').waitFor({timeout:30000});
 await page.waitForTimeout(500);assert.equal(tracked.length,before,'withdrawal stops further tracking');
 assert.equal(await aside.count(),0,'choice persists');
 console.log(name,'PASS default denied, accept, withdraw, no tracking');
 }finally{await browser.close();}
}
