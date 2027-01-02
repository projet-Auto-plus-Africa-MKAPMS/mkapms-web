/* Installed IA bottom tabs: account-isolated read and real destinations. Fixture only. */
import assert from 'node:assert/strict';
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||'playwright');
const base=process.env.QA_BASE_URL||'http://127.0.0.1:5187',origin=new URL(base).origin;
assert(['localhost','127.0.0.1'].includes(new URL(base).hostname));
const variants=[['android-guest',chromium,320,false,true],['ios-guest',webkit,390,false,true],['ios-account',webkit,390,true,true],['ios-small',webkit,320,false,true],['ios-large',webkit,430,false,true],['ipad-account',webkit,768,true,true],['ipad-landscape',webkit,1024,false,true],['chromium-ios-guest',chromium,390,false,true],['chromium-ios-account',chromium,390,true,true],['desktop-installed',chromium,1440,false,true],['desktop-web',chromium,1440,false,false],['android-tablet',chromium,768,true,true],['web-guest',chromium,390,false,false],['web-account',chromium,390,true,false]];
for(const [name,engine,width,account,installed] of variants){
 if(process.env.QA_CASE&&!process.env.QA_CASE.split(',').includes(name))continue;
 const browser=await engine.launch({headless:true,...engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']}:{} });
 try{
 const android=name.startsWith('android'),desktop=name.startsWith('desktop'),height=width===320?640:width===430?932:width===768?1024:width===1024?768:desktop?900:844;
 const ctx=await browser.newContext({viewport:{width,height},locale:'fr-FR',timezoneId:'Europe/Paris',reducedMotion:'reduce',isMobile:!desktop,hasTouch:!desktop,userAgent:android?'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 MKAPMSApp/1.7.28 (intelligence)':desktop?'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36':'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1'});
 const p=await ctx.newPage(),errors=[],calls=[];let signed=account;
 p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(({account,installed,android,desktop})=>{if(installed&&desktop){const original=window.matchMedia.bind(window);window.matchMedia=q=>q==='(display-mode: standalone)'?Object.assign(original('(min-width: 1px)'),{}):original(q);}else if(installed&&!android)Object.defineProperty(navigator,'standalone',{value:true,configurable:true});if(account)localStorage.setItem('mkapms_token','fixture-private-ia');localStorage.setItem('mkapms_install_dismissed',String(Date.now()));sessionStorage.setItem('mkapms_public_welcome_seen_session_v2','1');},{account,installed,android,desktop});
 await p.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 await p.route('**/api/trpc/**',async r=>{
  const u=new URL(r.request().url()),ns=u.pathname.split('/api/trpc/')[1].split(','),inputs=JSON.parse(u.searchParams.get('input')||r.request().postData()||'{}');
  const res=ns.map((proc,i)=>{const a=inputs[i]?.json??inputs.json??inputs[i]??inputs;calls.push(proc);let json=[];
   if(proc==='auth.me')json=signed?{id:42,uid:42,name:'Compte fixture',email:'fixture@example.invalid',role:'user',accountType:'particulier',country:'GN'}:null;
   else if(proc==='auth.login'){assert.equal(a.email,'fixture@example.invalid');signed=true;json={token:'fixture-private-ia',user:{id:42,uid:42,name:'Compte fixture',email:'fixture@example.invalid',role:'user',accountType:'particulier',country:'GN'}};}
   else if(proc==='auth.googleConfig')json={clientId:null};
   else if(proc==='resilience.acces')json={open:true};else if(proc==='currency.rates')json={rates:{EUR:1},live:false};
   else if(proc==='intelligences.domainesPublics')json=a.portee==='standalone'?[{code:'generaliste',libelle:'Discussion générale',effet:'Fixture',limite:'Fixture'}]:[];
   else if(proc==='intelligences.configStatus'||proc==='intelligences.configStatusCompte')json={etat:'available',nom:'AL-HUDHUD·M',preuveRecente:true};
   else if(proc==='intelligences.accesTravail')json={disponible:false,coffreAutorise:false};
   else if(proc==='notifications.unreadCount'||proc==='notifications.list'){assert(signed);assert.equal(a.sessionUserId,42);assert.equal(a.scope,'intelligence');assert.equal(r.request().headers().authorization,'Bearer fixture-private-ia');json=proc.endsWith('unreadCount')?2:[];}
   else if(proc==='schedulerOs.personalReminders'){assert(signed);assert.equal(a.sessionUserId,42);assert.equal(r.request().headers().authorization,'Bearer fixture-private-ia');json=[{id:71,title:'Vérifier le dossier fixture',runAt:'2027-01-03T08:00:00Z',status:'pending'},{id:72,title:'Rappel passé fixture',runAt:'2026-12-30T08:00:00Z',status:'done'}];}
   else if(/intelligences\.(assistant|demander|agentAutonome)|schedulerOs\.(create|cancel)|notifications\.mark/.test(proc))throw Error('No AI, PDG or write allowed: '+proc);
   return {result:{data:{json}}};});
  await r.fulfill({contentType:'application/json',body:JSON.stringify(u.searchParams.get('batch')==='1'?res:res[0])});
 });
 await p.goto(base+'/intelligence',{waitUntil:'domcontentloaded'});await p.getByTestId('standalone-greeting').waitFor();
 const dock=p.getByTestId('alhud-mobile-tabs'),composer=p.getByRole('textbox',{name:account?'Votre message':'Votre question',exact:true});
 if(!installed){assert.equal(await dock.count(),0);assert(!calls.includes('schedulerOs.personalReminders'));}
 else{
  await dock.waitFor();assert.equal(await dock.getByRole('button').count(),3);
  assert.equal(await p.locator('.alhud-compact-privacy').count(),0);
  await p.getByRole('button',{name:'Ouvrir le menu'}).click();
  const privacy=p.getByRole('dialog',{name:account?'Menu personnel AL-HUDHUD·M':'Menu AL-HUDHUD·M'});
  assert.equal(await privacy.getByRole('link',{name:'Confidentialité et usage',exact:true}).getAttribute('href'),(android?'':'/intelligence/app')+'/confidentialite');
  if(!account){assert.equal(await p.locator('header').getByRole('button',{name:'Nouveau fil',exact:true}).count(),0);await privacy.getByRole('button',{name:'Nouvelle conversation',exact:true}).waitFor();}
  if(account){
   // Reproduce a slow iPad animation frame during menu close: focus can reach
   // the editor before the deferred return-to-menu focus callback fires.
   await p.evaluate(()=>{const raf=window.requestAnimationFrame,cancel=window.cancelAnimationFrame,queued=new Map();let sequence=-1;window.__iaReleaseFrames=()=>{window.requestAnimationFrame=raf;window.cancelAnimationFrame=cancel;for(const cb of queued.values())cb(performance.now());delete window.__iaReleaseFrames;};window.requestAnimationFrame=cb=>{const id=sequence--;queued.set(id,cb);return id;};window.cancelAnimationFrame=id=>id<0?queued.delete(id):cancel(id);});
  }
  await privacy.getByRole('button',{name:'Fermer',exact:true}).click();assert.equal(await dock.locator('[aria-current=page]').getAttribute('data-tab'),'home');
  if(account){await composer.focus();await p.evaluate(()=>window.__iaReleaseFrames?.());assert(await composer.evaluate(el=>document.activeElement===el),'menu close must not steal focus from newly selected composer');}
  await composer.fill('Brouillon conservé fixture');await composer.blur();assert.equal(await composer.inputValue(),'Brouillon conservé fixture','draft exists before tab switch');await p.getByTestId('standalone-suggestion').waitFor({state:'hidden'});
  await dock.locator('[data-tab=assistant]').click();await p.getByRole('heading',{name:'Mon assistant',exact:true}).waitFor();assert.equal(await dock.locator('[aria-current=page]').getAttribute('data-tab'),'assistant');assert(!(await composer.isVisible()));
  if(account){await p.getByText('Vérifier le dossier fixture',{exact:true}).waitFor();assert.equal(await p.getByText('Rappel passé fixture',{exact:true}).count(),0);await p.getByRole('button',{name:/Planifier un rappel/}).click();await p.getByRole('heading',{name:'Planifié',exact:true}).waitFor();await p.getByLabel('Titre du rappel',{exact:true}).waitFor();await dock.locator('[data-tab=assistant]').click();await p.getByRole('button',{name:/Mes notifications/}).click();await p.getByTestId('native-ia-notifications').waitFor();await dock.locator('[data-tab=assistant]').click();}
  else{assert.equal(await p.getByRole('link',{name:'Se connecter',exact:true}).getAttribute('href'),(android?'/connexion':'/intelligence/app/intelligence/connexion')+'?next=%2Fintelligence%3Fassistant%3D1');assert(!calls.includes('schedulerOs.personalReminders'));}
  if(process.env.QA_CAPTURE_DIR)await p.screenshot({path:`${process.env.QA_CAPTURE_DIR}/${name}-assistant.png`});
  await dock.locator('[data-tab=tools]').click();await p.getByRole('heading',{name:'Explorer',exact:true}).waitFor();assert.equal(await p.locator('.alhud-personal-tile').count(),8);assert.equal(await dock.locator('[aria-current=page]').getAttribute('data-tab'),'tools');
  const search=p.getByRole('searchbox',{name:'Filtrer les outils'}).or(p.getByRole('textbox',{name:'Filtrer les outils'}));await search.fill('Planifié');assert.equal(await p.locator('.alhud-personal-tile').count(),1);await search.fill('');await search.blur();
  if(process.env.QA_CAPTURE_DIR)await p.screenshot({path:`${process.env.QA_CAPTURE_DIR}/${name}-tools.png`});
  const geometry=await p.evaluate(()=>{const nav=document.querySelector('[data-testid=alhud-mobile-tabs]'),e=nav.getBoundingClientRect(),labels=[...nav.querySelectorAll('button')].map(b=>b.getBoundingClientRect().bottom);return {w:document.documentElement.scrollWidth,b:e.bottom,h:innerHeight,y:scrollY,gap:e.bottom-Math.max(...labels)};});assert(geometry.w<=width+2,JSON.stringify(geometry));assert(Math.abs(geometry.b-geometry.h)<=2,JSON.stringify(geometry));assert(geometry.gap<=34,JSON.stringify(geometry));assert.equal(geometry.y,0);
  if(!android&&!desktop){
   // Simulate real iPhone safe areas in addition to the test's synthetic
   // visual viewport measurements. Controls remain visible, never clipped.
   await p.evaluate(top=>{const root=document.querySelector('[data-alhud-installed=true]');root.style.setProperty('--alhud-device-safe-top',top+'px');root.style.setProperty('--alhud-device-safe-bottom','34px');},width===430?59:47);
   await p.waitForFunction(()=>{const nav=document.querySelector('[data-testid=alhud-mobile-tabs]'),r=nav.getBoundingClientRect(),labels=[...nav.querySelectorAll('button')].map(b=>b.getBoundingClientRect().bottom);return labels.every(b=>b<=innerHeight+2)&&r.bottom-Math.max(...labels)<=34;});
   await p.evaluate(()=>{const root=document.querySelector('[data-alhud-installed=true]');root.style.removeProperty('--alhud-device-safe-top');root.style.removeProperty('--alhud-device-safe-bottom');});
   // A genuinely shortened viewport and a stale measurement are indistinguishable.
   // Never clip the controls by forcing the large layout height.
   const realHeight=await p.evaluate(()=>innerHeight);
   await p.evaluate(()=>{const v=window.visualViewport,h=innerHeight;window.__iaRestoreHeight=[[window,'innerHeight',Object.getOwnPropertyDescriptor(window,'innerHeight')],[document.documentElement,'clientHeight',Object.getOwnPropertyDescriptor(document.documentElement,'clientHeight')],[v,'height',Object.getOwnPropertyDescriptor(v,'height')]];Object.defineProperty(window,'innerHeight',{value:h-76,configurable:true});Object.defineProperty(document.documentElement,'clientHeight',{value:h-76,configurable:true});Object.defineProperty(v,'height',{value:h-76,configurable:true});v.dispatchEvent(new Event('resize'));});
   await p.waitForFunction(h=>{const dock=document.querySelector('[data-testid=alhud-mobile-tabs]');return Math.abs(dock.getBoundingClientRect().bottom-h)<=2&&[...dock.querySelectorAll('button')].every(b=>b.getBoundingClientRect().bottom<=h);},realHeight-76);
   await p.evaluate(()=>{for(const [target,key,descriptor] of window.__iaRestoreHeight){if(descriptor)Object.defineProperty(target,key,descriptor);else delete target[key];}delete window.__iaRestoreHeight;window.visualViewport.dispatchEvent(new Event('resize'));});
   // iOS reports the visible rectangle smaller than a still-large layout.
   // This is the actual clipping regression: nav labels must fit visibly.
   await p.evaluate(()=>{const v=window.visualViewport;Object.defineProperty(v,'height',{value:innerHeight-76,configurable:true});v.dispatchEvent(new Event('resize'));});
   await p.waitForFunction(h=>{const dock=document.querySelector('[data-testid=alhud-mobile-tabs]');return Math.abs(dock.getBoundingClientRect().bottom-h)<=2&&[...dock.querySelectorAll('button')].every(b=>b.getBoundingClientRect().bottom<=h);},realHeight-76);
   await p.evaluate(()=>{delete window.visualViewport.height;window.visualViewport.dispatchEvent(new Event('resize'));});
   await p.waitForFunction(h=>Math.abs(document.querySelector('[data-testid=alhud-mobile-tabs]').getBoundingClientRect().bottom-h)<=2,realHeight);
  }
  await dock.locator('[data-tab=home]').click();await composer.waitFor();assert.equal(await composer.inputValue(),'Brouillon conservé fixture');
  if(process.env.QA_CAPTURE_DIR)await p.screenshot({path:`${process.env.QA_CAPTURE_DIR}/${name}-home.png`});
  // Real browser resize plus Safari's focus-time visual viewport pan (the
  // physical OS keyboard cannot be invoked in Playwright). Both event orders.
  await composer.focus();await dock.waitFor({state:'hidden'});
  await p.evaluate(()=>{const v=window.visualViewport;window.__iaTestViewport={top:125,height:v.height};Object.defineProperty(v,'offsetTop',{configurable:true,get:()=>window.__iaTestViewport.top});Object.defineProperty(v,'height',{configurable:true,get:()=>window.__iaTestViewport.height});v.dispatchEvent(new Event('scroll'));});
  const visibleGeometry=()=>p.evaluate(()=>{const root=document.querySelector('[data-alhud-installed=true]'),v=window.visualViewport,r=root.getBoundingClientRect(),h=root.querySelector('.alhud-approved-header').getBoundingClientRect(),c=root.querySelector('.alhud-composer-input').getBoundingClientRect(),d=root.querySelector('[data-testid=alhud-mobile-tabs]');return {top:r.top,bottom:r.bottom,viewTop:v.offsetTop,viewBottom:Math.min(innerHeight,v.offsetTop+v.height),headerTop:h.top,composerTop:c.top,composerBottom:c.bottom,dock:getComputedStyle(d).display,y:scrollY};});
  const checkVisible=async()=>{const g=await visibleGeometry();assert(Math.abs(g.top-g.viewTop)<=2&&Math.abs(g.bottom-g.viewBottom)<=2&&g.headerTop>=g.top-2&&g.composerTop>=g.headerTop&&g.composerBottom<=g.bottom+2&&g.dock==='none'&&g.y===0,JSON.stringify(g));};
  await checkVisible();
  await p.evaluate(()=>{window.__iaTestViewport.top=200;window.__iaTestViewport.height=390;window.visualViewport.dispatchEvent(new Event('resize'));});await checkVisible();
  if(process.env.QA_CAPTURE_DIR)await p.screenshot({path:`${process.env.QA_CAPTURE_DIR}/${name}-keyboard-pan.png`});
  // iOS may report a stale keyboard-sized height when focus has already left.
  await composer.blur();
  await p.evaluate(()=>{window.__iaTestViewport.top=0;window.visualViewport.dispatchEvent(new Event('scroll'));});
  await dock.waitFor({state:'hidden'});const smaller=await visibleGeometry();assert(smaller.bottom<=390+2&&smaller.composerBottom<=smaller.bottom+2,JSON.stringify(smaller));
  await p.evaluate(()=>{delete window.visualViewport.offsetTop;delete window.visualViewport.height;window.visualViewport.dispatchEvent(new Event('resize'));});
  await dock.waitFor();const restored=await dock.boundingBox();assert(restored&&Math.abs(restored.y+restored.height-height)<=2,JSON.stringify(restored));
  await p.setViewportSize({width,height:360});await p.waitForFunction(()=>getComputedStyle(document.querySelector('[data-testid=alhud-mobile-tabs]')).display==='none');assert(await composer.isVisible());await p.setViewportSize({width,height});await dock.waitFor();
  assert.equal(await composer.inputValue(),'Brouillon conservé fixture');
  if(!account&&!android){
   // Same-window, in-scope PWA login and real route continuation. Only fixture credentials.
   await dock.locator('[data-tab=assistant]').click();
   await p.getByRole('link',{name:'Se connecter',exact:true}).click();
   await p.getByTestId('native-auth-brand-intelligence').waitFor();
   assert.equal(new URL(p.url()).pathname,'/intelligence/app/intelligence/connexion');
   assert.equal(await p.locator('.mka-shared-layout').count(),0);
   // Installed IA actual login route: the tap target sits below the device
   // safe area and remains 44px tall, not underneath the status bar.
   for(const inset of [0,24,47,59]){
    const rect=await p.locator('.mka-auth-page[data-native-auth="intelligence"]').evaluate((el,n)=>{el.style.setProperty('--mka-auth-safe-top',n+'px');const r=el.querySelector('.mka-dedicated-auth-back').getBoundingClientRect(),box=el.getBoundingClientRect();return {top:r.top-box.top,absoluteTop:r.top,bottom:r.bottom,h:r.height,vh:innerHeight};},inset);
    assert(Math.abs(rect.top-Math.max(22,inset+8))<=2&&rect.absoluteTop>=0&&rect.bottom<=rect.vh+1&&rect.h>=44,JSON.stringify({inset,rect}));
   }
   await p.locator('.mka-auth-page[data-native-auth="intelligence"]').evaluate(el=>el.style.removeProperty('--mka-auth-safe-top'));
   await p.getByLabel('Adresse email').fill('fixture@example.invalid');
   await p.getByLabel('Mot de passe',{exact:true}).fill('fixture-password');
   await p.getByRole('button',{name:'Se connecter',exact:true}).click();
   await p.getByRole('heading',{name:'Mon assistant',exact:true}).waitFor();
   assert.equal(new URL(p.url()).pathname,'/intelligence/app/intelligence');
   assert.equal(new URL(p.url()).search,'?assistant=1');
   assert.equal(await p.evaluate(()=>localStorage.getItem('mkapms_token')),'fixture-private-ia');
   await p.reload();await p.getByRole('heading',{name:'Mon assistant',exact:true}).waitFor();
   assert.equal(await p.evaluate(()=>localStorage.getItem('mkapms_token')),'fixture-private-ia');
   assert.equal(ctx.pages().length,1);
  }
 }
 assert(!calls.some(x=>/intelligences\.(assistant|demander|agentAutonome)|schedulerOs\.(create|cancel)|notifications\.mark/.test(x)));assert.deepEqual(errors,[]);
 console.log(name,'PASS tabs, private reminders, tool destinations, draft retained, keyboard, no write');
 }finally{await browser.close();}
}
