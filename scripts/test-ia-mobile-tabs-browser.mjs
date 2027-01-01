/* Installed IA bottom tabs: account-isolated read and real destinations. Fixture only. */
import assert from 'node:assert/strict';
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||'playwright');
const base=process.env.QA_BASE_URL||'http://127.0.0.1:5187',origin=new URL(base).origin;
assert(['localhost','127.0.0.1'].includes(new URL(base).hostname));
const variants=[['android-guest',chromium,320,false,true],['ios-guest',webkit,390,false,true],['ios-account',webkit,390,true,true],['ipad-account',webkit,768,true,true],['chromium-ios-guest',chromium,390,false,true],['chromium-ios-account',chromium,390,true,true],['web-guest',chromium,390,false,false],['web-account',chromium,390,true,false]];
for(const [name,engine,width,account,installed] of variants){
 if(process.env.QA_CASE&&!process.env.QA_CASE.split(',').includes(name))continue;
 const browser=await engine.launch({headless:true,...engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']}:{} });
 try{
 const android=name.startsWith('android'),height=width===320?640:844;
 const ctx=await browser.newContext({viewport:{width,height},locale:'fr-FR',timezoneId:'Europe/Paris',reducedMotion:'reduce',isMobile:true,hasTouch:true,userAgent:android?'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 MKAPMSApp/1.7.28 (intelligence)':'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1'});
 const p=await ctx.newPage(),errors=[],calls=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(({account,installed,android})=>{if(installed&&!android)Object.defineProperty(navigator,'standalone',{value:true,configurable:true});if(account)localStorage.setItem('mkapms_token','fixture-private-ia');localStorage.setItem('mkapms_install_dismissed',String(Date.now()));sessionStorage.setItem('mkapms_public_welcome_seen_session_v2','1');},{account,installed,android});
 await p.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 await p.route('**/api/trpc/**',async r=>{
  const u=new URL(r.request().url()),ns=u.pathname.split('/api/trpc/')[1].split(','),inputs=JSON.parse(u.searchParams.get('input')||r.request().postData()||'{}');
  const res=ns.map((proc,i)=>{const a=inputs[i]?.json??inputs.json??inputs[i]??inputs;calls.push(proc);let json=[];
   if(proc==='auth.me')json=account?{id:42,uid:42,name:'Compte fixture',email:'fixture@example.invalid',role:'user',accountType:'particulier',country:'GN'}:null;
   else if(proc==='resilience.acces')json={open:true};else if(proc==='currency.rates')json={rates:{EUR:1},live:false};
   else if(proc==='intelligences.domainesPublics')json=a.portee==='standalone'?[{code:'generaliste',libelle:'Discussion générale',effet:'Fixture',limite:'Fixture'}]:[];
   else if(proc==='intelligences.configStatus'||proc==='intelligences.configStatusCompte')json={etat:'available',nom:'AL-HUDHUD·M',preuveRecente:true};
   else if(proc==='intelligences.accesTravail')json={disponible:false,coffreAutorise:false};
   else if(proc==='notifications.unreadCount'||proc==='notifications.list'){assert(account);assert.equal(a.sessionUserId,42);assert.equal(a.scope,'intelligence');assert.equal(r.request().headers().authorization,'Bearer fixture-private-ia');json=proc.endsWith('unreadCount')?2:[];}
   else if(proc==='schedulerOs.personalReminders'){assert(account);assert.equal(a.sessionUserId,42);assert.equal(r.request().headers().authorization,'Bearer fixture-private-ia');json=[{id:71,title:'Vérifier le dossier fixture',runAt:'2027-01-03T08:00:00Z',status:'pending'},{id:72,title:'Rappel passé fixture',runAt:'2026-12-30T08:00:00Z',status:'done'}];}
   else if(/intelligences\.(assistant|demander|agentAutonome)|schedulerOs\.(create|cancel)|notifications\.mark/.test(proc))throw Error('No AI, PDG or write allowed: '+proc);
   return {result:{data:{json}}};});
  await r.fulfill({contentType:'application/json',body:JSON.stringify(u.searchParams.get('batch')==='1'?res:res[0])});
 });
 await p.goto(base+'/intelligence',{waitUntil:'domcontentloaded'});await p.getByTestId('standalone-greeting').waitFor();
 const dock=p.getByTestId('alhud-mobile-tabs'),composer=p.getByRole('textbox',{name:account?'Votre message':'Votre question',exact:true});
 if(!installed){assert.equal(await dock.count(),0);assert(!calls.includes('schedulerOs.personalReminders'));}
 else{
  await dock.waitFor();assert.equal(await dock.getByRole('button').count(),3);assert.equal(await dock.locator('[aria-current=page]').getAttribute('data-tab'),'home');
  await composer.fill('Brouillon conservé fixture');await composer.blur();
  await dock.locator('[data-tab=assistant]').click();await p.getByRole('heading',{name:'Mon assistant',exact:true}).waitFor();assert.equal(await dock.locator('[aria-current=page]').getAttribute('data-tab'),'assistant');assert(!(await composer.isVisible()));
  if(account){await p.getByText('Vérifier le dossier fixture',{exact:true}).waitFor();assert.equal(await p.getByText('Rappel passé fixture',{exact:true}).count(),0);await p.getByRole('button',{name:/Planifier un rappel/}).click();await p.getByRole('heading',{name:'Planifié',exact:true}).waitFor();await p.getByLabel('Titre du rappel',{exact:true}).waitFor();await dock.locator('[data-tab=assistant]').click();await p.getByRole('button',{name:/Mes notifications/}).click();await p.getByTestId('native-ia-notifications').waitFor();await dock.locator('[data-tab=assistant]').click();}
  else{assert.equal(await p.getByRole('link',{name:'Se connecter',exact:true}).getAttribute('href'),'/connexion?next=%2Fintelligence%3Fassistant%3D1');assert(!calls.includes('schedulerOs.personalReminders'));}
  if(process.env.QA_CAPTURE_DIR)await p.screenshot({path:`${process.env.QA_CAPTURE_DIR}/${name}-assistant.png`});
  await dock.locator('[data-tab=tools]').click();await p.getByRole('heading',{name:'Explorer',exact:true}).waitFor();assert.equal(await p.locator('.alhud-personal-tile').count(),8);assert.equal(await dock.locator('[aria-current=page]').getAttribute('data-tab'),'tools');
  const search=p.getByRole('searchbox',{name:'Filtrer les outils'}).or(p.getByRole('textbox',{name:'Filtrer les outils'}));await search.fill('Planifié');assert.equal(await p.locator('.alhud-personal-tile').count(),1);await search.fill('');await search.blur();
  if(process.env.QA_CAPTURE_DIR)await p.screenshot({path:`${process.env.QA_CAPTURE_DIR}/${name}-tools.png`});
  const geometry=await p.evaluate(()=>{const e=document.querySelector('[data-testid=alhud-mobile-tabs]').getBoundingClientRect();return {w:document.documentElement.scrollWidth,b:e.bottom,h:innerHeight,y:scrollY};});assert(geometry.w<=width+2,JSON.stringify(geometry));assert(geometry.b<=geometry.h+2,JSON.stringify(geometry));assert.equal(geometry.y,0);
  await dock.locator('[data-tab=home]').click();await composer.waitFor();assert.equal(await composer.inputValue(),'Brouillon conservé fixture');
  if(process.env.QA_CAPTURE_DIR)await p.screenshot({path:`${process.env.QA_CAPTURE_DIR}/${name}-home.png`});
  await p.setViewportSize({width,height:360});await p.waitForFunction(()=>getComputedStyle(document.querySelector('[data-testid=alhud-mobile-tabs]')).display==='none');assert(await composer.isVisible());await p.setViewportSize({width,height});await dock.waitFor();
 }
 assert(!calls.some(x=>/intelligences\.(assistant|demander|agentAutonome)|schedulerOs\.(create|cancel)|notifications\.mark/.test(x)));assert.deepEqual(errors,[]);
 console.log(name,'PASS tabs, private reminders, tool destinations, draft retained, keyboard, no write');
 }finally{await browser.close();}
}
