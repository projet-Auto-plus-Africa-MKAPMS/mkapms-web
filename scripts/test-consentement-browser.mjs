/** Browser local only with synthetic tRPC; no production requests. */
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
const base='http://127.0.0.1:5186';
for(const [name,engine,viewport] of [
 ['chromium-small',chromium,{width:320,height:640}],
 ['chromium-mobile',chromium,{width:390,height:844}],
 ['chromium-tablet',chromium,{width:768,height:1024}],
 ['chromium-desktop',chromium,{width:1440,height:900}],
 ['webkit-mobile',webkit,{width:390,height:844}],
]){
 if(process.env.CONSENT_BROWSER_FILTER&&!name.includes(process.env.CONSENT_BROWSER_FILTER))continue;
 const browser=await engine.launch({headless:true,...(engine===chromium&&process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}: {})});
 try {
 async function fixture({ welcome = false, installDismissed = true, native = null } = {}){
  const userAgent=native?'Mozilla/5.0 (Linux; Android 15; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.200 Mobile Safari/537.36 MKAPMSApp/1.7.14 ('+native+')':undefined;
  const page=await browser.newPage({viewport,locale:'fr-FR',...(userAgent?{userAgent}:{})});
  await page.addInitScript(({welcome,installDismissed})=>{
   if(!welcome)sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1");
   if(installDismissed)localStorage.setItem("mkapms_install_dismissed",String(Date.now()));
   localStorage.setItem("mkapms_country","FR");
   localStorage.setItem("mkapms_country_origin","manual");
  },{welcome,installDismissed});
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
  return {page,tracked,initial:page.locator('[data-audience-entry="initial"]'),inline:page.locator('[data-audience-entry="inline"]')};
 }
 const cookies=async (page,analytics,search)=>page.waitForFunction(([a,b])=>{
  const c=document.cookie.split(/;\s*/);
  return c.includes('mkapms_audience_v1='+a)&&c.includes('mkapms_search_metrics_v2='+b);
 },[analytics,search]);
 let {page,tracked,initial,inline}=await fixture();
 await page.goto(base,{waitUntil:'domcontentloaded'});
 await initial.waitFor({timeout:30000});
 await page.waitForTimeout(500);
 assert.equal(tracked.length,0,'no tracking before choice');
 const geometry=await initial.evaluate(e=>{
  const r=e.getBoundingClientRect(),buttons=[...e.querySelectorAll('.mka-consent-action')];
  return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:innerWidth,height:innerHeight,buttons:buttons.map(b=>({height:b.getBoundingClientRect().height,background:getComputedStyle(b).backgroundColor,color:getComputedStyle(b).color})),overflow:e.scrollWidth>e.clientWidth+1,modal:e.matches(':modal')};
 });
 if(process.env.CONSENT_CAPTURE_DIR)await page.screenshot({path:process.env.CONSENT_CAPTURE_DIR+'/'+name+'.png'});
 assert(geometry.left>=-1&&geometry.right<=geometry.width+1&&geometry.top>=0&&geometry.bottom<=geometry.height+1&&geometry.bottom>geometry.height-35&&!geometry.overflow&&geometry.modal,JSON.stringify(geometry));
 assert(geometry.bottom-geometry.top<=Math.min(geometry.height*.55,340),'compact first view '+JSON.stringify(geometry));
 assert(geometry.buttons.every(b=>b.height>=44),'accessible action targets');
 assert.deepEqual(geometry.buttons[1],geometry.buttons[2],'accept and refuse equal emphasis');
 assert.equal(await initial.getByRole('link',{name:'Politique de confidentialité'}).getAttribute('href'),'/confidentialite#choix-confidentialite');
 assert.equal(await initial.getByRole('checkbox').count(),0,'details only on demand');
 const priorUrl=page.url();
 const priorY=await page.evaluate(()=>scrollY);
 await page.mouse.move(viewport.width/2,Math.max(1,geometry.top/2));
 await page.mouse.wheel(0,600);
 await page.waitForTimeout(100);
 assert.equal(await page.evaluate(()=>scrollY),priorY,"backdrop does not scroll the page");
 await page.mouse.click(viewport.width/2,Math.max(1,geometry.top/2));
 await page.keyboard.press('Escape');
 assert.equal(await initial.count(),1,'backdrop and Escape cannot dismiss');
 assert.equal(page.url(),priorUrl);
 assert.equal(await page.evaluate(()=>document.cookie.includes('mkapms_audience_v1=')),false,'no choice implied');
 for(let i=0;i<8;i++){await page.keyboard.press('Tab');assert(await page.evaluate(()=>document.activeElement?.closest('[data-audience-entry="initial"]')!==null||document.activeElement===document.body),'focus stays inside the modal or browser chrome');}
 await initial.getByRole('button',{name:'Gérer mes préférences'}).click();
 const essential=initial.getByRole('checkbox',{name:'Cookies et stockage indispensables'});
 assert(await essential.isChecked()); assert(await essential.isDisabled());
 const audience=initial.getByRole('checkbox',{name:'Mesure d’audience'});
 const search=initial.getByRole('checkbox',{name:'Statistiques de recherche'});
 assert.equal(await audience.isChecked(),false);assert.equal(await search.isChecked(),false);
 assert.equal(await initial.evaluate(e=>e.matches(':modal')),true,'details also modal');
 await search.check();
 assert.equal(await audience.isChecked(),false,'independent choice');
 await initial.getByRole('button',{name:'Enregistrer mes préférences'}).click();
 await cookies(page,'no','yes');await initial.waitFor({state:'detached'});
 await page.waitForTimeout(400);assert.equal(tracked.length,0,'search-only does not enable page visits');
 await page.reload({waitUntil:'domcontentloaded'});
 await page.getByTestId('home-intelligent-search').waitFor({timeout:30000});
 assert.equal(await initial.count(),0,'both choices persisted');
 await page.goto(base+'/confidentialite#choix-confidentialite',{waitUntil:'domcontentloaded'});
 await page.getByRole('heading',{name:'Politique de confidentialité',exact:true}).waitFor({timeout:30000});
 await inline.waitFor({timeout:30000});
 assert.equal(await inline.getByRole('checkbox',{name:'Mesure d’audience'}).isChecked(),false);
 assert.equal(await inline.getByRole('checkbox',{name:'Statistiques de recherche'}).isChecked(),true);
 await inline.getByRole('checkbox',{name:'Statistiques de recherche'}).uncheck();
 await inline.getByRole('checkbox',{name:'Mesure d’audience'}).check();
 await inline.getByRole('button',{name:'Enregistrer mes préférences'}).click();
 await cookies(page,'yes','no');
 await page.goto(base,{waitUntil:'domcontentloaded'});
 // The network mock runs in the test process; DOMContentLoaded alone does
 // not guarantee that the lazy public home and its tracker have hydrated.
 await page.getByTestId('home-intelligent-search').waitFor({timeout:30000});
 const deadline = Date.now()+15000;
 while(!tracked.some(t=>t.page==='/') && Date.now()<deadline) await new Promise(resolve=>setTimeout(resolve,100));
 assert.ok(tracked.some(t=>t.page==='/'),'consented home tracking not received: '+JSON.stringify(tracked));
 await page.goto(base+'/parametres',{waitUntil:'domcontentloaded'});
 await page.getByRole('button',{name:'Gérer mes cookies'}).click();
 await inline.waitFor({timeout:30000});
 assert.equal(await inline.getByRole('checkbox',{name:'Mesure d’audience'}).isChecked(),true);
 assert.equal(await inline.getByRole('checkbox',{name:'Statistiques de recherche'}).isChecked(),false);
 await inline.getByRole('button',{name:'Tout refuser'}).click();
 await cookies(page,'no','no');
 await page.waitForTimeout(400);const before=tracked.length;
 await page.goto(base,{waitUntil:'domcontentloaded'});
 await page.getByTestId('home-intelligent-search').waitFor({timeout:30000});
 await page.waitForTimeout(500);assert.equal(tracked.length,before,'withdrawal stops further tracking');
 assert.equal(await initial.count(),0,'refusal persists');
 await page.context().close();

 ({page,tracked,initial,inline}=await fixture());
 await page.goto(base,{waitUntil:'domcontentloaded'});
 await initial.waitFor({timeout:30000});
 await initial.getByRole('button',{name:'Tout accepter'}).click();
 await cookies(page,'yes','yes');await initial.waitFor({state:'detached'});
 await page.context().close();
 ({page,tracked,initial,inline}=await fixture());
 await page.context().addCookies([{name:'mkapms_audience_v1',value:'yes',url:base}]);
 await page.goto(base,{waitUntil:'domcontentloaded'});
 await initial.waitFor({timeout:30000});
 await initial.getByRole('button',{name:'Gérer mes préférences'}).click();
 assert.equal(await initial.getByRole('checkbox',{name:'Mesure d’audience'}).isChecked(),true,'old consent retained');
 assert.equal(await initial.getByRole('checkbox',{name:'Statistiques de recherche'}).isChecked(),false,'old consent never grants new purpose');
 await initial.getByRole('button',{name:'Tout refuser'}).click();
 await cookies(page,'no','no');await initial.waitFor({state:'detached'});
 await page.context().close();
 ({page,tracked,initial}=await fixture({welcome:true}));
 await page.goto(base,{waitUntil:'domcontentloaded'});
 const welcome=page.locator('dialog[data-testid="public-welcome-portal"][open]');
 await welcome.waitFor({timeout:30000});
 await welcome.getByRole('button',{name:'Découvrir'}).click();
 await welcome.waitFor({state:'detached'});
 await initial.waitFor({timeout:30000});
 await initial.getByRole('button',{name:'Tout refuser'}).click();
 await cookies(page,'no','no');
 assert.equal(tracked.length,0,'welcome does not grant consent');
 await page.context().close();
 ({page,tracked,initial}=await fixture({installDismissed:false}));
 await page.goto(base,{waitUntil:'domcontentloaded'});
 await initial.waitFor({timeout:30000});
 const installer=page.locator('[data-install-prompt="banner"]');
 // Installation previously appeared above the consent panel after 1.5 s.
 // Let its real timer run; only the expanded privacy panel gets priority.
 await installer.waitFor({state:'attached',timeout:15000});
 assert.equal(await installer.isVisible(),false,'installer cannot cover privacy choices');
 await initial.getByRole('button',{name:'Tout refuser'}).click();
 await cookies(page,'no','no');
 await initial.waitFor({state:'detached'});
 await installer.waitFor({state:'visible',timeout:15000});
 assert.equal(tracked.length,0,'restoring installer grants no optional consent');
 await page.context().close();
 // The same shared privacy component must retain its modal behaviour inside actual native entry variants.
 for(const [native,path] of [['grandpublic','/'],['pro','/b2b']]){
  ({page,tracked,initial}=await fixture({native}));
  await page.goto(base+path,{waitUntil:'domcontentloaded'});
  await initial.waitFor({timeout:30000});
  assert(await initial.evaluate(e=>e.matches(':modal')&&e.getBoundingClientRect().height<=Math.min(innerHeight*.55,340)),native+' compact modal');
  await page.keyboard.press('Escape');
  assert.equal(await initial.count(),1);
  await initial.getByRole('button',{name:'Tout refuser'}).click();
  await cookies(page,'no','no');await initial.waitFor({state:'detached'});
  assert.equal(tracked.length,0);
  await page.context().close();
 }
 console.log(name,'PASS compact modal, focus/backdrop, independent choices, accept/reject, policy/settings, persistence, withdrawal & install prompt priority');
 }finally{await browser.close();}
}
