/** Universe video and portal QA: real MP4/JPG assets, synthetic tRPC. Local preview only. */
const { chromium, webkit } = await import(process.env.PLAYWRIGHT_ENTRY || 'playwright');
import assert from 'node:assert/strict';
const base=process.env.QA_BASE_URL || 'http://127.0.0.1:5180';
const specimen={id:999001,titre:'Véhicule de test - Peugeot 208',marque:'Peugeot',modele:'208',categorie:'citadine',categorieAnnonce:'officielle',vendeurType:'professionnel',type:'vente',annee:2021,kilometrage:38000,carburant:'essence',prix:9500,ville:'Paris',photoPrincipale:'/categories/citadine.jpg'};
if (!['127.0.0.1','localhost'].includes(new URL(base).hostname)) throw new Error('QA fixture must use a local server');
const reqs=[];
for(const [name,engine,settings,launch] of [['chromium-mobile',chromium,{viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'fr-FR'},{executablePath:process.env.CHROMIUM_PATH || undefined,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']}],['chromium-desktop',chromium,{viewport:{width:1440,height:900},locale:'fr-FR'},{executablePath:process.env.CHROMIUM_PATH || undefined,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']}],['webkit-mobile',webkit,{viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'fr-FR'},{}]]){
 if(process.env.QA_ENGINE && process.env.QA_ENGINE!==name)continue;
 let browser;
 try{browser=await engine.launch({headless:true,...launch});}catch(e){throw new Error(name+' navigateur indisponible : '+String(e).split('\n')[0]);}
 try{
 const page=await browser.newPage(settings);let engineUnavailable=false;
 await page.addInitScript(()=>sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1"));
 page.on('pageerror',e=>console.log(name,'PAGE ERROR',e.stack));
 const fixture=async route=>{
 const u=new URL(route.request().url());const names=u.pathname.split('/api/trpc/')[1].split(',');
 const input=JSON.parse(u.searchParams.get('input')||route.request().postData()||'{}');
 const results=names.map((n,i)=>{
 const arg=input[i]?.json??input.json??{};reqs.push([n,arg]);let json=null;
 if(n==='annonces.list') {
 let items=arg.categorieAnnonce==='professionnelle'||arg.categorieAnnonce==='particulier'||arg.boosted||arg.selectionMka||arg.type==='location'||arg.famille==='moto'?[]:[specimen];
 if(arg.marque&&arg.marque!=='Peugeot')items=[];
 json={items,total:items.length};
 } else if(n==='annonces.facettes') json={pays:[{valeur:'FR',n:1}],villes:[{valeur:'Paris',n:1}],couleurs:[{valeur:'Noir',n:1}]};
 else if(n==='currency.rates') json={rates:{EUR:1},live:false};
 else if(n.includes('redirect')||n.includes('redirection')) return {error:{json:{message:'fixture unavailable',code:-32603,data:{code:'INTERNAL_SERVER_ERROR',httpStatus:500,path:n}}}};
 else if(n==='resilience.acces') json={open:true};
 else if(n==='auth.me') json=null;
  else if(n==='buttonEngine.resoudre' && !engineUnavailable) json={genre:'formulaire',cible:null,cibleCassee:false};
 else if(n.toLowerCase().includes('list')||n.includes('notifications')||n.includes('professions'))json=[];
 else return {error:{json:{message:'fixture unavailable',code:-32603,data:{code:'INTERNAL_SERVER_ERROR',httpStatus:500,path:n}}}};
 return {result:{data:{json}}};});
 await route.fulfill({contentType:'application/json',body:JSON.stringify(u.searchParams.get('batch')==='1'?results:results[0])});
 };
 await page.route('**/api/trpc/**',fixture);
 await page.goto(base,{waitUntil:'domcontentloaded',timeout:90000});
 const rail=page.getByTestId('home-univers-rail');await rail.waitFor({timeout:90000});
 await rail.scrollIntoViewIfNeeded();
 await rail.evaluate(e=>{e.dispatchEvent(new PointerEvent('pointerdown'));e.scrollLeft=0;e.scrollIntoView({block:'center',behavior:'instant'});});
 const snapshots=()=>rail.evaluate(e=>Array.from(e.querySelectorAll('video')).map(v=>{const r=v.getBoundingClientRect(),c=e.getBoundingClientRect(),width=Math.max(0,Math.min(r.right,c.right,innerWidth)-Math.max(r.left,c.left,0));return {label:v.closest('a').getAttribute('href'),visible:width/r.width>=.081&&r.bottom>0&&r.top<innerHeight,paused:v.paused,time:v.currentTime,poster:v.poster,muted:v.muted,loop:v.loop,inline:v.playsInline,opacity:getComputedStyle(v).opacity,ready:v.readyState,network:v.networkState,err:v.error?.message,mp4:v.canPlayType('video/mp4'),webm:v.canPlayType('video/webm'),top:r.top,bottom:r.bottom,viewH:innerHeight};}));
 async function verifyVisible(tag){
  try{await page.waitForFunction(()=>{const e=document.querySelector('[data-testid="home-univers-rail"]'),c=e.getBoundingClientRect();if(c.top<0||c.bottom>innerHeight){e.scrollIntoView({block:'center',behavior:'instant'});return false;}const visible=[...e.querySelectorAll('video')].filter(v=>{const r=v.getBoundingClientRect();return Math.max(0,Math.min(r.right,c.right,innerWidth)-Math.max(r.left,c.left,0))/r.width>=.081});return visible.length>=2&&visible.every(v=>!v.paused&&v.currentTime>0&&v.readyState>=2);},{},{timeout:30000});}catch(e){console.error(name,tag,'VIDEO STATES',JSON.stringify(await snapshots()));throw e;}
  const before=await snapshots();const visible=before.filter(v=>v.visible);assert(visible.length>=2);await page.waitForFunction(samples=>samples.every(s=>{const v=[...document.querySelectorAll('[data-testid="home-univers-rail"] video')].find(v=>v.closest('a').getAttribute('href')===s.label);return v&&!v.paused&&v.readyState>=2&&Math.abs(v.currentTime-s.time)>.05&&v.muted&&v.playsInline&&v.loop;}),visible,{timeout:15000});
  for(const v of before.filter(v=>!v.visible))assert(v.paused,tag+' offscreen running '+v.label);
  console.log(name,tag,'PLAYING',visible.map(v=>v.label).join(','));
 }
 await verifyVisible('left');
 await rail.evaluate(e=>{e.dispatchEvent(new PointerEvent('pointerdown'));const card=e.querySelector('a[href="/finance"]');e.scrollLeft=card.offsetLeft-e.firstElementChild.offsetLeft;});
 await verifyVisible('finance/services');
 const posterUrls=await rail.locator('video').evaluateAll(vs=>[...new Set(vs.map(v=>v.poster))]);for(const poster of posterUrls){const res=await page.request.get(poster);assert(res.ok()&&res.headers()['content-type'].includes('image/jpeg')&&(await res.body()).length>1000,'poster unavailable '+poster);}
 await page.emulateMedia({reducedMotion:'reduce'});await page.waitForTimeout(300);const reduced=await snapshots();assert(reduced.every(v=>v.paused&&v.opacity==='0'),'reduced-motion did not show posters');console.log(name,'PASS reduced motion and '+posterUrls.length+' real poster URLs');
 await page.emulateMedia({reducedMotion:'no-preference'});await verifyVisible('resume');
 await page.evaluate(()=>window.scrollTo(0,0));await page.waitForTimeout(500);assert((await snapshots()).every(v=>v.paused),'rail plays when offscreen');
 // Serve the build via a fake production origin so the actual menu navigation
 // can be observed without contacting an external site or forwarding a token.
 const portal=await browser.newPage(settings);
 await portal.addInitScript(()=>sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1"));
 await portal.route('https://www.mkapms.fr/**',async route=>{const u=new URL(route.request().url());if(u.pathname.startsWith('/api/'))return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({result:{data:{json:null}}})});const res=await route.fetch({url:base+u.pathname+u.search});await route.fulfill({response:res});});
 await portal.route('**/api/trpc/**',fixture);
 let destination;
 await portal.route('https://www.mkapms.pro/**',async route=>{destination=route.request().url();await route.fulfill({status:200,contentType:'text/html',body:'<h1>Portail pro</h1>'});});
 await portal.goto('https://www.mkapms.fr/',{waitUntil:'domcontentloaded'});
 await portal.getByTestId('home-univers-rail').waitFor({timeout:30000});
 const switcher=portal.getByRole('button',{name:'Changer de domaine'}).filter({visible:true}).first();await switcher.click({timeout:20000});
 await portal.getByRole('button',{name:/Professionnels.*B2B/}).filter({visible:true}).first().click();await portal.waitForURL('https://www.mkapms.pro/');assert.equal(destination,'https://www.mkapms.pro/');console.log(name,'PASS pro menu canonical navigation '+destination);await portal.close();
 await page.close();
 }finally{await browser.close();}
}
