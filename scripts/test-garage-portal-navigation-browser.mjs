/** Local fixture only, preserved Garage services and canonical directory navigation. */
import assert from 'node:assert/strict';
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||'playwright');
const base=process.env.QA_BASE_URL||'http://127.0.0.1:5186',origin=new URL(base).origin;
assert(['localhost','127.0.0.1'].includes(new URL(base).hostname));
const services=['/garages?annuaire=1','/garage/carrosserie-garage','/garage/diagnostic-garage','/mecanicien-domicile','/garage/garage-particulier','/garage/ordre-reparation','/garage/controle-technique','/garage/pneumatiques','/garage/depannage-garage','/garage/assistance-routiere','/garage/prise-rendez-vous','/garage/demande-devis','/garage/centre-lavage','/garage/esthetique-auto','/pieces','/missions-professionnelles','/garage/garage-professionnel','/garage/entretiens-preventifs','/garage/preparation-vente-vo','/garage/centre-reclamations'];
for(const [engine,width,native] of [[chromium,320,true],[webkit,390,true],[chromium,768,true],[chromium,1440,false]]){
 const browser=await engine.launch({headless:true,...(engine===chromium?{args:['--no-sandbox','--disable-dev-shm-usage']}: {})});
 try{
 const page=await browser.newPage({viewport:{width,height:844},locale:'fr-FR',...(native?{userAgent:'Mozilla/5.0 MKAPMSApp/1.7.15 (grandpublic)'}:{})});
 await page.addInitScript(()=>{sessionStorage.setItem('mkapms_public_welcome_seen_session_v2','1');localStorage.setItem('mkapms_install_dismissed',String(Date.now()));});
 await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 await page.route('**/api/**',r=>r.fulfill({json:{}}));
 await page.route('**/api/trpc/**',r=>{const u=new URL(r.request().url()); const names=u.pathname.split('/api/trpc/')[1].split(',');const data=names.map(n=>({result:{data:{json:n==='auth.me'?null:n==='garages.list'?{items:[],total:0}:n==='resilience.acces'?{open:true}:n==='platform.status'?{maintenance:false}:n==='currency.rates'?{rates:{EUR:1},live:false}:[]}}}));return r.fulfill({json:u.searchParams.get('batch')==='1'?data:data[0]});});
 await page.goto(base+'/garage',{waitUntil:'domcontentloaded'});await page.waitForURL(/\/garages$/);
 const portal=page.getByTestId('garage-network-portal');await portal.waitFor();
 const links=await portal.locator('section[aria-label="Services de réparation"] a').evaluateAll(es=>es.map(e=>e.getAttribute('href')));assert.deepEqual(links,native?services.map(path=>({"/garage/demande-devis":"/devis?estimation=1","/garage/pneumatiques":"/devis?estimation=1&service=pneus","/garage/centre-lavage":"/devis?estimation=1&service=lavage-esthetique","/garage/esthetique-auto":"/devis?estimation=1&service=lavage-esthetique&groupe=detailing"}[path]??path)):services);
 assert.equal(await portal.locator('section').first().evaluate(e=>getComputedStyle(e).textAlign),'center');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false,'overflow at '+width);
 const search=portal.getByRole('form',{name:'Rechercher par nom de garage'});await search.getByLabel('Nom du garage').fill('Garage fixture');await search.getByRole('button',{name:'Rechercher',exact:true}).click();await page.getByTestId('garage-network-directory').waitFor();assert.equal(await page.getByTestId('garage-network-directory').getByLabel('Nom du garage').inputValue(),'Garage fixture');
 const footer=page.getByTestId('garage-footer-all-links');await footer.waitFor();assert.equal(await footer.evaluate(e=>e.open),false);await footer.locator(':scope > summary').click();assert.equal(await footer.evaluate(e=>e.open),true);assert(await footer.getByText('Politique de confidentialité',{exact:true}).count()>0);
 await page.goto(base+'/garage/garage-professionnel',{waitUntil:'domcontentloaded'});const pro=page.getByTestId('garage-professional-home');await pro.waitFor();assert.equal(await pro.locator('h1').evaluate(e=>getComputedStyle(e).textAlign),'center');assert.equal(await pro.locator('section[aria-label="Fonctions professionnelles"] a').count(),6);assert.equal(await pro.locator('section[aria-label="Services et prestations professionnelles"] a').count(),6);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false);
 await page.goto(base+'/devis',{waitUntil:'domcontentloaded'});await portal.waitFor();await portal.locator('section[aria-label="Services de réparation"] a[href="/garages"]').click();await page.waitForURL(/\/garages$/);await portal.waitFor();
 console.log(width,'PASS legacy redirect, 20 services, centered layout, direct portal and directory');
 }finally{await browser.close();}
}
