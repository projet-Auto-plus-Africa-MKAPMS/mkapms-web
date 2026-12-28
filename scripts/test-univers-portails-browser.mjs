/** Test public portals with fixture-only tRPC; no payment, publication or real request. */
import assert from 'node:assert/strict';
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||'playwright');
const base=process.env.QA_BASE_URL||'http://127.0.0.1:5186';
assert(['localhost','127.0.0.1'].includes(new URL(base).hostname));
const fixtureModules=['vente','location','garage','devis','pieces','livraison','qualite','finance','paiement_fractionne','marketing','controle_technique','fournisseurs','investisseurs','lab','wallet','lavage','ia'].map((code,id)=>({id,code,nom:code,description:code,status:['lab','lavage','ia'].includes(code)?'masque':'active',ordre:id,visiblePublic:code!=='lavage'}));
for(const [name,engine,settings] of [['chromium-mobile',chromium,{viewport:{width:390,height:844},isMobile:true,hasTouch:true}],['chromium-desktop',chromium,{viewport:{width:1440,height:900}}],['webkit-mobile',webkit,{viewport:{width:390,height:844},isMobile:true,hasTouch:true}]]){
 if(process.env.QA_ENGINE&&process.env.QA_ENGINE!==name)continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']}:{})});
 try {
 const page=await browser.newPage({...settings,locale:'fr-FR'}); const calls=[];
 await page.addInitScript(()=>sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1"));
 await page.route('**/api/trpc/**',async route=>{const u=new URL(route.request().url()),names=u.pathname.split('/api/trpc/')[1].split(',');const rs=names.map(n=>{calls.push(n);let json;if(n==='modules.list')json=fixtureModules;else if(n==='auth.me')json=null;else if(n==='resilience.acces')json={open:true};else if(n==='currency.rates')json={rates:{EUR:1},live:false};else if(n==='garages.list')json={items:[],total:0};else if(n==='buttonEngine.resoudre')json={genre:'formulaire',cible:null,cibleCassee:false};else return {error:{json:{message:'fixture unavailable',code:-32603,data:{code:'INTERNAL_SERVER_ERROR',httpStatus:500,path:n}}}};return {result:{data:{json}}};});await route.fulfill({contentType:'application/json',body:JSON.stringify(u.searchParams.get('batch')==='1'?rs:rs[0])});});
 async function open(path,selector){await page.goto(base+path,{waitUntil:'domcontentloaded'});if(selector)await page.locator(selector).first().waitFor({timeout:30000});}
 await open('/univers','[data-testid="universe-card-garage"]');
 assert.equal(await page.locator('[data-testid="universe-card-lavage"]').count(),0);
 assert.equal(await page.locator('[data-testid="universe-card-wallet"]').count(),0);
 assert.equal(await page.locator('[data-testid="universe-card-lab"]').count(),0);
 assert.equal(await page.locator('[data-testid="universe-card-ia"]').locator('xpath=..').evaluate(e=>e.tagName),'DIV','masked assistant must not be re-opened via fallback');
 assert.equal(await page.locator('[data-testid="universe-card-garage"]').locator('xpath=..').getAttribute('href'),'/garages');
 assert.equal(await page.locator('[data-testid="universe-card-qualite"]').locator('xpath=..').getAttribute('href'),'/operations/controle-qualite-global');
 const assets=await page.locator('[data-testid^="universe-card-"] img').evaluateAll(imgs=>imgs.map(i=>i.getAttribute('src')));for(const asset of new Set(assets))assert((await page.request.get(base+asset)).ok(),asset);
 await page.getByLabel('Rechercher un univers').fill('transport');assert.equal(await page.locator('[data-testid="universe-card-garage"]').count(),0);assert(await page.locator('[data-testid="universe-card-livraison"]').isVisible());await page.getByLabel('Rechercher un univers').fill('');
 await page.locator('[data-testid="universe-card-garage"]').click();await page.waitForURL(base+'/garages');await page.getByTestId('garage-network-portal').waitFor({timeout:30000});
 assert.equal(await page.getByText('Garage mécanique',{exact:true}).count(),0);
 await page.getByRole('link',{name:/Trouver un garage à proximité/}).click();await page.waitForURL(base+'/garages?proximite=1');await page.getByTestId('local-directory-garage').waitFor({timeout:30000});
 await open('/garages','[data-testid="garage-network-portal"]');await page.getByRole('link',{name:/Consulter les fiches du réseau/}).click();await page.waitForURL(base+'/garages?annuaire=1');await page.getByTestId('garage-network-directory').waitFor({timeout:30000});
 await open('/devis','[data-testid="garage-network-portal"]');
 await open('/finance','h1');assert.equal(await page.getByText('199 €/mois',{exact:false}).count(),0);await page.locator('a[href="/finance/paiement-fractionne"]').first().click();await page.waitForURL(base+'/finance/paiement-fractionne');await page.getByLabel('Montant total à régler').fill('12500');
 for(const [n,amount] of [[2,'6 250,00'],[3,'4 166,67'],[4,'3 125,00'],[5,'2 500,00'],[10,'1 250,00']]){const card=page.getByRole('button',{name:new RegExp(`^${n} fois`)});assert((await card.innerText()).includes(amount));}
 await page.getByRole('button',{name:/^4 fois/}).click();assert.match(await page.locator('aside[aria-live="polite"]').innerText(),/3 125,00/);assert(!calls.includes('installments.request'));
 await open('/rejoindre','h1');for(const selector of ['#plateforme','#boutique'])assert(await page.locator(selector).count());const ps=await page.locator('#plateforme img').evaluateAll(es=>es.map(e=>e.getAttribute('src')));assert(ps.length>=6);for(const img of ps)assert((await page.request.get(base+img)).ok());
 await open('/marketing','h1');assert.match(await page.locator('h1').first().innerText(),/Marketing et visibilité/);const routes=['publicites-pro','espaces-publicitaires','campagnes-automatiques','codes-promotionnels','programme-fidelite','programme-parrainage'];for(const r of routes){await open('/marketing','h1');await page.locator(`a[href="/marketing/${r}"]`).first().click();await page.waitForURL(base+'/marketing/'+r);await page.locator('h1').first().waitFor({timeout:20000});assert.equal(await page.getByText(/^Module /).count(),0);}
 console.log(name,'PASS univers, garage, finance, rejoindre, marketing, status and destinations');
 }finally{await browser.close();}
}
