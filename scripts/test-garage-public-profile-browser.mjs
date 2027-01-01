/** Garage public profile: genuine route and local API fixture, no real requests. */
import assert from 'node:assert/strict';
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||'playwright');
const base=process.env.QA_BASE_URL||'http://127.0.0.1:5186',origin=new URL(base).origin;
assert(['localhost','127.0.0.1'].includes(new URL(base).hostname));
const g={id:37,slug:'fixture-garage',name:'Garage fixture international',country:'GN',city:'Conakry',addressLine:null,postalCode:null,description:'Bienvenue au garage. * Freinage * Vidange\n**Atelier**\nMécanique générale',logoUrl:null,coverUrl:null,services:'Freinage, Diagnostic',specialites:'Pneus, Freinage',hours:'9h–17h',status:'valide'};
for(const [engine,width,native] of [[chromium,320,true],[webkit,390,true],[chromium,768,true],[chromium,1440,false],[chromium,390,false]]){
 const browser=await engine.launch({headless:true,...(engine===chromium?{args:['--no-sandbox','--disable-dev-shm-usage']}: {})});
 try{
 const page=await browser.newPage({viewport:{width,height:844},locale:'fr-FR',...(native?{userAgent:'Mozilla/5.0 (Linux; Android 15; wv) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36 MKAPMSApp/1.7.15 (grandpublic)'}:{})});
 await page.addInitScript(()=>{sessionStorage.setItem('mkapms_public_welcome_seen_session_v2','1');localStorage.setItem('mkapms_install_dismissed',String(Date.now()));});
 const calls=[];
 await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());await page.route('**/api/**',r=>r.fulfill({json:{}}));
 await page.route('**/api/trpc/**',r=>{const u=new URL(r.request().url()); const names=u.pathname.split('/api/trpc/')[1].split(',');const data=names.map(n=>{calls.push([n,r.request().method()]);return {result:{data:{json:n==='auth.me'?null:n==='garages.getBySlug'||n==='garages.get'?g:n==='garages.list'?{items:[g],total:1}:n==='resilience.acces'?{open:true}:n==='platform.status'?{maintenance:false}:n==='currency.rates'?{rates:{EUR:1},live:false}:n==='reputationEngine.reputation'?{totalReviews:0,averageRating:null}:[]}}}});return r.fulfill({json:u.searchParams.get('batch')==='1'?data:data[0]});});
 await page.goto(base+'/garages/fixture-garage',{waitUntil:'domcontentloaded'});
 const p=page.getByTestId('garage-public-profile');await p.getByRole('heading',{name:g.name,exact:true}).waitFor();
 assert.equal(await p.getAttribute('data-presentation'),native?'application':'site');assert.equal(await p.locator('header h1').evaluate(e=>getComputedStyle(e).textAlign),'center');
 const presentation=p.locator('section[aria-labelledby="garage-presentation"]');assert.deepEqual(await presentation.locator('li').allTextContents(),['Freinage','Vidange']);assert.equal(await presentation.getByRole('heading',{name:'Atelier'}).count(),1);
 assert.equal(await p.locator('section[aria-labelledby="garage-services"] li').count(),3);
 assert.equal(await p.locator('a[href^="tel:"],a[href^="mailto:"]').count(),0);assert.equal(await p.getByRole('link',{name:'Demander un devis',exact:true}).first().getAttribute('href'),'/garage/demande-devis?garage=37');assert.equal(await p.getByRole('link',{name:'Prendre rendez-vous',exact:true}).first().getAttribute('href'),'/garage/prise-rendez-vous?garage=37');
 await p.getByText('Aucun avis publié',{exact:true}).first().waitFor();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false,'overflow at '+width);
 assert(!calls.some(([n,m])=>m==='POST'&&(n.startsWith('devis.')||n.startsWith('garages.'))));console.log(width,native?'app':'site','PASS centered profile, real services, contact mediation, linked quote/appointment, no fake reviews');
 }finally{await browser.close();}
}
