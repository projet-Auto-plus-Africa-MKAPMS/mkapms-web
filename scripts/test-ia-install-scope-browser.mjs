/** Fresh install widget scope on the real compiled route, no local dismissal marker. */
import assert from 'node:assert/strict';
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||'playwright');
const base=process.env.QA_BASE_URL||'http://127.0.0.1:5186',origin=new URL(base).origin;
assert(['127.0.0.1','localhost'].includes(new URL(base).hostname));
for(const [name,engine,viewport] of [['chromium-390',chromium,{width:390,height:844}],['chromium-1440',chromium,{width:1440,height:900}],['webkit-390',webkit,{width:390,height:844}]]){
 if(process.env.QA_ENGINE&&!process.env.QA_ENGINE.split(',').includes(name))continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']}: {})});
 const context=await browser.newContext({viewport,locale:'fr-FR'}),page=await context.newPage();
 try{
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await page.route('**/api/trpc/**',async r=>{const u=new URL(r.request().url()),ns=u.pathname.split('/api/trpc/')[1].split(',');const result=ns.map(n=>({result:{data:{json:n==='auth.me'?null:n==='resilience.acces'?{open:true}:n==='currency.rates'?{rates:{EUR:1},live:false}:n==='auth.googleConfig'?{clientId:null}:[]}}}));await r.fulfill({contentType:'application/json',body:JSON.stringify(u.searchParams.get('batch')==='1'?result:result[0])});});
  const widget=page.locator('[data-install-prompt]');
  const assertUndismissed=()=>page.evaluate(()=>localStorage.getItem('mkapms_install_dismissed')).then(v=>assert.equal(v,null));
  async function go(path){await page.goto(base+path,{waitUntil:'domcontentloaded'});const refuse=page.getByRole('button',{name:'Tout refuser',exact:true});if(await refuse.isVisible())await refuse.click();await assertUndismissed();}
  // Wait beyond the real 1.5 s timer: genuine new contexts, not a bypass.
  async function independent(path,heading){await go(path);await page.getByRole('heading',{name:heading,exact:true}).waitFor();await page.waitForTimeout(1900);assert.equal(await widget.count(),0,path);await assertUndismissed();}
  await independent('/ia/abonnements','AL-HUDHUD·M — Abonnements');
  await independent('/utilisateurs/portefeuille-ia','Portefeuille IA');
  await independent('/connexion?next=%2Fia%2Fabonnements%3Faudience%3Dprofessionnel','Connexion');
  await go('/ia/abonnements/automobile');await page.getByRole('heading',{name:'IA automobile — Abonnements',exact:true}).waitFor();await page.locator('[data-install-prompt="banner"]').waitFor();
  // SPA navigation from an already visible marketplace widget into the IA shell
  // must remove it immediately, then restore it on the marketplace history route.
  await page.getByRole('navigation',{name:'Familles d’offres IA'}).getByRole('link',{name:'IA généraliste',exact:true}).click();await page.getByRole('heading',{name:'AL-HUDHUD·M — Abonnements',exact:true}).waitFor();assert.equal(await widget.count(),0);await page.goBack();await page.locator('[data-install-prompt="banner"]').waitFor();
  // A normal sign-in (including automotive continuation) remains marketplace.
  await go('/connexion?next=%2Fia%2Fabonnements%2Fautomobile');await page.locator('[data-install-prompt="banner"]').waitFor();await assertUndismissed();
  await go('/connexion');await page.locator('[data-install-prompt="banner"]').waitFor();await assertUndismissed();
  console.log(name,'PASS fresh independent catalogue/wallet/login no marketplace install widget; automotive/normal login and SPA back preserved');
 }finally{await context.close();await browser.close();}
}
