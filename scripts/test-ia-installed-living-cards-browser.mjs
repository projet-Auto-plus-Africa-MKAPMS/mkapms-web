/** Actual compiled IA entry, fixture auth and notifications only. No real account or provider call. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5187",origin=new URL(base).origin;
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const variants=[["android-small",chromium,320,false,true],["ios-guest",webkit,390,false,true],["ios-account",webkit,390,true,true],["ipad-account",webkit,768,true,true],["chromium-ios",chromium,390,false,true],["chromium-ios-account",chromium,390,true,true],["web-guest",chromium,390,false,false]];
for(const [name,engine,width,account,installed] of variants){
 if(process.env.QA_CASE&&!process.env.QA_CASE.split(',').includes(name))continue;
 const browser=await engine.launch({headless:true,...engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{}});
 try{
 const android=name.startsWith("android");const height=width===320?640:844;
 const ctx=await browser.newContext({viewport:{width,height},locale:"fr-FR",timezoneId:"Europe/Paris",reducedMotion:"reduce",isMobile:true,hasTouch:true,userAgent:android?"Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 MKAPMSApp/1.7.27 (intelligence)":"Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1"});
 const p=await ctx.newPage(),errors=[],calls=[];let unread=0;
 p.on('pageerror',e=>errors.push(e.message));
 await p.clock.setFixedTime(new Date('2027-01-01T08:00:00Z'));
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
   else if(proc==='notifications.unreadCount'||proc==='notifications.list'){assert(account);assert.equal(a.sessionUserId,42);assert.equal(a.scope,'intelligence');assert.equal(r.request().headers().authorization,'Bearer fixture-private-ia');json=proc.endsWith('unreadCount')?unread:[{id:7,title:'Rappel réel fixture',body:'Échéance enregistrée',createdAt:'2027-01-01T08:00:00Z',read:false,type:'systeme',url:'/intelligence?rappels=1'}];}
   else if(/intelligences\.(assistant|demander)|notifications\.mark/.test(proc))throw Error('No AI or write allowed: '+proc);
   return {result:{data:{json}}};});
  await r.fulfill({contentType:'application/json',body:JSON.stringify(u.searchParams.get('batch')==='1'?res:res[0])});
 });
 await p.goto(base+'/intelligence',{waitUntil:'domcontentloaded'});
 const greeting=p.getByTestId('standalone-greeting'),primary=p.getByTestId('standalone-suggestion'),stack=p.locator('.alhud-suggestion-stack');
 await primary.waitFor();assert.match(await greeting.innerText(),/Bonjour/);const before=await primary.getAttribute('data-kind');
 const shell=p.locator('[data-alhud-installed=true]');assert.equal(await shell.count(),installed?1:0);
 const composer=p.getByRole('textbox',{name:account?'Votre message':'Votre question',exact:true});
 if(installed){
  // Return from foreground/background at actual different device-local times. No page reload.
  await p.clock.setFixedTime(new Date('2027-01-01T17:00:00Z'));await p.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await p.waitForFunction(()=>document.querySelector('[data-testid=standalone-greeting]')?.textContent?.includes('Bonsoir'));
  assert.notEqual(await primary.getAttribute('data-kind'),before);
  const surface=p.locator('[data-alhud-gesture-surface]');await surface.waitFor();
  // Drag outside the card, in the blank content area. A real mouse/touch
  // event sequence must toggle the cards without selecting a service.
  const box=await surface.boundingBox();assert(box);const x=box.x+box.width/2,y=box.y+Math.min(70,box.height/4);
  await p.mouse.move(x,y+100);await p.mouse.down();await p.mouse.move(x,y,{steps:7});await p.mouse.up();
  await stack.locator('[data-stack-toggle][aria-expanded=true]').waitFor();await p.waitForFunction(()=>document.querySelector('[data-alhud-gesture-surface]')?.scrollTop<=1);
  await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x,y+100,{steps:7});await p.mouse.up();
  await stack.locator('[data-stack-toggle][aria-expanded=false]').waitFor();
  if(engine===chromium){const cdp=await ctx.newCDPSession(p);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:y+100}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y+60}]});await p.waitForFunction(()=>Number(document.querySelector('.alhud-suggestion-stack')?.style.getPropertyValue('--stack-progress'))>0);await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await stack.locator('[data-stack-toggle][aria-expanded=true]').waitFor();await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y+100}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await stack.locator('[data-stack-toggle][aria-expanded=false]').waitFor();await cdp.detach();}
  await primary.click();await stack.locator('[data-stack-toggle][aria-expanded=true]').waitFor();
  assert.equal(await stack.locator('.alhud-suggestion-cta').count(),6);assert.equal(await composer.inputValue(),'');
  const metrics=()=>p.evaluate(()=>{const h=document.querySelector('.alhud-approved-header').getBoundingClientRect(),c=document.querySelector('.alhud-composer-wrap').getBoundingClientRect(),s=document.querySelector('[data-chat-transcript],[role=log]');return {h:h.top,c:c.bottom,root:scrollY,top:s.scrollTop,range:s.scrollHeight-s.clientHeight,w:document.documentElement.scrollWidth};});
  const a=await metrics();assert(a.range>100,JSON.stringify(a));assert(a.w<=width+2);
  await p.locator('[data-chat-transcript],[role=log]').first().evaluate(e=>e.scrollTop=e.scrollHeight);const b=await metrics();assert(b.top>100);assert.equal(b.h,a.h);assert.equal(b.c,a.c);assert.equal(b.root,0);
  await p.locator('[data-chat-transcript],[role=log]').first().evaluate(e=>e.scrollTop=0);const back=await metrics();assert.equal(back.h,a.h);assert.equal(back.c,a.c);assert.equal(back.root,0);assert.equal(back.top,0);
  // Rubber-band offset alone must not move the fixed shell on a full viewport.
  await p.evaluate(()=>{if(window.visualViewport){Object.defineProperty(window.visualViewport,'offsetTop',{value:-28,configurable:true});window.visualViewport.dispatchEvent(new Event('scroll'));}});await p.waitForTimeout(100);assert.equal((await metrics()).h,a.h);
  assert.equal(await p.getByRole("button",{name:"Aller à la dernière réponse"}).count(),0,"No history navigation on an empty welcome screen");
  if(process.env.QA_CAPTURE_DIR)await p.screenshot({path:`${process.env.QA_CAPTURE_DIR}/${name}-cards.png`});
  await stack.getByRole('button',{name:'Traduire un texte',exact:true}).click();assert.equal(await composer.inputValue(),'Traduis le texte suivant vers la langue : ');await composer.fill('');await composer.blur();await primary.waitFor();
  if(account){unread=2;await p.evaluate(()=>{window.dispatchEvent(new Event('focus'));document.dispatchEvent(new Event('visibilitychange'));});await p.waitForFunction(()=>document.querySelector('[data-testid=standalone-suggestion]')?.dataset.kind==='notifications',null,{timeout:35000});assert.match(await primary.innerText(),/\(2\)/);await primary.click();await stack.locator('[data-stack-toggle][aria-expanded=true]').waitFor();await primary.click();const feed=p.getByTestId('native-ia-notifications');await feed.getByText('Rappel réel fixture').waitFor();await p.getByRole('button',{name:'Conversation',exact:true}).click();await primary.waitFor();assert.equal(await primary.getAttribute('data-kind'),'notifications');}
  else assert(!calls.some(x=>x.startsWith('notifications.')));
 }else{assert.equal(await primary.getAttribute('data-kind'),'draft');await primary.click();assert.equal(await composer.inputValue(),'Aide-moi à rédiger un message : ');}
 assert(!calls.some(x=>/intelligences\.(assistant|demander)|notifications\.mark/.test(x)));assert.deepEqual(errors,[]);
 console.log(name,'PASS full cards, local clock, viewport stability, real owner scope, zero writes');
 }finally{await browser.close();}
}
