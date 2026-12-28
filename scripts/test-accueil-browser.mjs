/** Browser QA with synthetic tRPC responses. Run only on a local Vite preview. */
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
 await page.route('**/api/trpc/**',async route=>{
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
 else if(n==='auth.me') json=null;
  else if(n==='buttonEngine.resoudre' && !engineUnavailable) json={genre:'formulaire',cible:null,cibleCassee:false};
 else if(n.toLowerCase().includes('list')||n.includes('notifications')||n.includes('professions'))json=[];
 else return {error:{json:{message:'fixture unavailable',code:-32603,data:{code:'INTERNAL_SERVER_ERROR',httpStatus:500,path:n}}}};
 return {result:{data:{json}}};});
 await route.fulfill({contentType:'application/json',body:JSON.stringify(u.searchParams.get('batch')==='1'?results:results[0])});
 });
 await page.goto(base,{waitUntil:'domcontentloaded',timeout:90000});
 const sticky=page.getByTestId('home-intelligent-search');
 await sticky.waitFor({timeout:90000});
 await page.waitForTimeout(500);
 if(process.env.QA_CAPTURE_DIR) await page.screenshot({path:process.env.QA_CAPTURE_DIR+'/mka-'+name+'-top.png'});const initial=await sticky.boundingBox();assert((await sticky.getByRole('link',{name:/Recherche intelligente/}).boundingBox()).width>110,name+' usable search width');const mobile=settings.viewport.width<1024, expected=mobile?72:117;
 assert(initial.y>expected+20, name+' natural initial y '+initial.y);
 await page.evaluate(()=>window.scrollTo(0,1000));await page.waitForTimeout(400);
 if(process.env.QA_CAPTURE_DIR) await page.screenshot({path:process.env.QA_CAPTURE_DIR+'/mka-'+name+'-sticky.png'});const stuck=await sticky.boundingBox();assert(Math.abs(stuck.y-expected)<=2, name+' sticky y '+stuck.y);
 await page.evaluate(()=>window.scrollTo(0,0));await page.waitForTimeout(300);
 assert((await sticky.boundingBox()).y>expected+20,name+' unstuck');
 const card=page.locator('.mka-home-listing').first();await card.waitFor();assert.equal(await card.evaluate(e=>getComputedStyle(e).borderTopWidth),'0px');
 const nav=page.getByRole('navigation',{name:'Navigation principale'});if(mobile){assert.equal(await nav.locator('a').count(),6);assert.equal(await nav.locator('svg').first().getAttribute('stroke-width'),'2.5');}
 for (const id of ['home-univers-rail','home-services-rail','home-pro-rail','home-discovery-vehicles','home-discovery-services']){
 const rail=page.getByTestId(id);await rail.waitFor();
 await rail.evaluate(e=>window.scrollTo(0,e.getBoundingClientRect().top+window.scrollY-200));await page.waitForTimeout(350);
 const y1=await page.evaluate(()=>scrollY);const scroll=await rail.evaluate(e=>({x:e.scrollLeft,max:e.scrollWidth-e.clientWidth,links:e.querySelectorAll('a').length}));
 await page.waitForTimeout(4700);const after=await rail.evaluate(e=>e.scrollLeft);
 if(id==='home-discovery-vehicles' && process.env.QA_CAPTURE_DIR) await page.screenshot({path:process.env.QA_CAPTURE_DIR+'/mka-'+name+'-discovery.png'});assert(scroll.links>=5,id+' card count');if(scroll.max>5)assert(Math.abs(after-scroll.x)>5,id+' does not scroll '+JSON.stringify(scroll)+' after '+after);
 assert(Math.abs(await page.evaluate(()=>scrollY)-y1)<5,id+' jumped vertically');
 console.log(name,id,scroll.links,'scroll',scroll.x,after);
 }
 const univers=page.getByTestId('home-univers-rail');const links=await univers.locator('a').evaluateAll(es=>es.map(e=>e.getAttribute('href')));assert.deepEqual(links,['/acheter','/vendre','/louer','/devis','/finance','/services','/livraison','/livraison-vehicule','/depannage']);
 await page.evaluate(()=>scrollTo(0,0));await page.getByRole('button',{name:/Rechercher un véhicule/}).click();
 await page.locator('select').filter({has:page.locator('option[value="Peugeot"]')}).first().selectOption('Peugeot');
 await page.getByRole('button',{name:'Rechercher',exact:true}).click();await page.waitForURL(/acheter\?.*marque=Peugeot/);
 await page.getByRole('heading',{name:'Résultats de recherche'}).waitFor();
 await page.getByText('Marque : Peugeot').waitFor();
 assert(reqs.some(([n,a])=>n==='annonces.list'&&a.marque==='Peugeot'),name+' search criterion not sent');
 engineUnavailable=true; await page.goto(base,{waitUntil:'load'});await sticky.waitFor();await page.evaluate(()=>window.scrollTo(0,1000));await page.waitForTimeout(800);console.log(name,'error mode search',await sticky.boundingBox(),await sticky.getByRole('link',{name:/Recherche intelligente/}).boundingBox());assert((await sticky.getByRole('link',{name:/Recherche intelligente/}).boundingBox()).width>110,name+' error mode search must remain visible');
 await sticky.getByRole('link',{name:/Recherche intelligente/}).click({timeout:15000});await page.waitForURL('**/recherche-universelle');await page.getByTestId('home-intelligent-search').waitFor({state:'detached',timeout:15000});assert.equal(await page.getByTestId('home-intelligent-search').count(),0);
 console.log(name,'PASS sticky, cards, univers, search');
 await page.close();
 }finally{await browser.close();}
}
