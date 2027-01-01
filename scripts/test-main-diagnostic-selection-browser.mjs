/** Installed MAIN only. Synthetic transport; no real user, request or payment. */
import assert from 'node:assert/strict';
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||'playwright');
const base=process.env.QA_BASE_URL||'http://127.0.0.1:5186',origin=new URL(base).origin;
assert(['localhost','127.0.0.1'].includes(new URL(base).hostname));
const keys=['diagnostic-electronique::Diagnostic électronique complet','controle-plaquettes::Contrôle plaquettes et freinage'];
const fixtures=[{id:5,slug:'garage-fixture-a',name:'Garage fixture A',country:'FR',city:'Argenteuil'},{id:6,slug:'garage-fixture-b',name:'Garage fixture B',country:'FR',city:'Argenteuil'},{id:7,slug:'garage-fixture-c',name:'Garage hors zone',country:'FR',city:'Lyon'}];
for(const [name,engine,width,native] of [['small',chromium,320,true],['mobile',webkit,390,true],['tablet',chromium,768,true],['desktop',chromium,1440,false]]){
 if(process.env.QA_ENGINE&&!process.env.QA_ENGINE.split(',').includes(name))continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']}: {})});
 try{
 const page=await browser.newPage({viewport:{width,height:844},locale:'fr-FR',...(native?{userAgent:'Mozilla/5.0 MKAPMSApp/1.7.15 (grandpublic)'}:{})});
 let authenticated=false;const calls=[];
 await page.addInitScript(()=>{sessionStorage.setItem('mkapms_public_welcome_seen_session_v2','1');document.cookie='mkapms_audience_v1=no; Path=/';document.cookie='mkapms_search_metrics_v2=no; Path=/';localStorage.setItem('mkapms_install_dismissed',String(Date.now()));});
 await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 await page.route('**/api/**',r=>r.fulfill({json:{}}));
 await page.route('**/api/trpc/**',async r=>{const u=new URL(r.request().url()),ns=u.pathname.split('/api/trpc/')[1].split(','),inputs=JSON.parse(u.searchParams.get('input')||r.request().postData()||'{}');
 const result=ns.map((m,i)=>{const input=inputs[i]?.json??inputs.json??inputs[i]??inputs;calls.push([m,input]);let json=[];
 if(m==='auth.me')json=authenticated?{id:42,uid:42,name:'Compte fixture',email:'fixture@example.invalid',role:'user',accountType:'particulier',country:'FR'}:null;
 else if(m==='garages.list')json={items:fixtures,total:3};
 else if(m==='garages.getBySlug')json=fixtures.find(x=>x.slug===input.slug)||null;
 else if(m==='devis.estimerTarifs'){const lines=keys.map((key,i)=>({id:i+1,key,label:key,totalHt:37.5,source:'Barème fixture',scope:'Fixture'}));json=[{garageId:5,missing:[],totalTtc:90,currency:'EUR',lines},{garageId:6,missing:[keys[1]],totalTtc:null,currency:'EUR',lines:lines.slice(0,1)}];}
 else if(m==='devis.create')json={id:123};
 else if(m==='carteGrise.catalogue')json={countries:[{code:'FR',name:'France'},{code:'GN',name:'Guinée'}],demarches:[]};
 else if(m==='resilience.acces')json={open:true};else if(m==='platform.status')json={maintenance:false};else if(m==='notifications.unreadCount')json=0;else if(m==='currency.rates')json={base:'EUR',rates:{EUR:1}};
 return {result:{data:{json}}};});await r.fulfill({json:u.searchParams.get('batch')==='1'?result:result[0]});});
 const noOverflow=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false);
 await page.goto(base+'/garages');const portal=page.getByTestId('garage-network-portal');await portal.waitFor();
 const sim=portal.getByRole('button',{name:/Simuler le prix/});assert.equal(await sim.count(),1);
 assert.match(await sim.getAttribute('class'),/from-\[#063B5C\] via-\[#075985\] to-\[#0B6B8F\]/);
 const before=await sim.evaluate(e=>Boolean(e.closest('section').compareDocumentPosition(document.querySelector('section[aria-label="Annuaire du réseau"]'))&Node.DOCUMENT_POSITION_FOLLOWING));assert.equal(before,native);
 await sim.click();await page.waitForURL(/\/devis\?estimation=1/);
 await page.goto(base+'/garage/diagnostic-garage');await page.getByTestId('warning-light-guide').waitFor();
 const choices=page.getByTestId('diagnostic-app-selection');
 if(native){
 await choices.waitFor();await noOverflow();assert.equal(await choices.locator('[data-diagnostic-group]').count(),3);
 await choices.getByLabel('Diagnostic électronique complet',{exact:true}).check();
 await choices.getByRole('button',{name:/Éclairage, freinage et pneumatiques/}).click();
 await choices.getByLabel('Freinage et plaquettes',{exact:true}).check();
 await choices.getByText('2 contrôles sélectionnés',{exact:true}).waitFor();await choices.getByRole('button',{name:/Voir les tarifs/}).click();
 await choices.getByLabel('Pays de l’intervention').selectOption('FR');await choices.getByLabel('Ville',{exact:true}).fill('Argenteuil');
 await choices.getByText('90 EUR TTC',{exact:true}).waitFor();await choices.getByText('À chiffrer',{exact:true}).waitFor();assert.equal(await choices.getByText('Garage hors zone').count(),0);
 assert(calls.some(([m,i])=>m==='devis.estimerTarifs'&&i.country==='FR'&&i.garageIds.length===2&&keys.every(k=>i.keys.includes(k))));
 if(process.env.QA_CAPTURE_DIR)await choices.screenshot({path:process.env.QA_CAPTURE_DIR+'/'+name+'-diagnostic.png'});
 await choices.getByRole('article').filter({hasText:'Garage fixture A'}).getByRole('button',{name:/Demander un devis/}).click();await page.waitForURL(/\/connexion\?next=/);
 assert.equal(new URL(page.url()).searchParams.get('next'),'/garage/demande-devis?service=diagnostic');
 // Simulate authenticated return from the existing login. Same tab keeps non-sensitive draft.
 authenticated=true;await page.evaluate(()=>localStorage.setItem('mkapms_token','fixture-local-credentials'));
 await page.goto(base+'/garage/demande-devis?service=diagnostic');
 const summary=page.getByTestId('diagnostic-quote-summary');await summary.waitFor();await summary.getByText(/Diagnostic électronique complet ; Freinage et plaquettes/).waitFor();
 assert.equal(await summary.getByLabel('Ville',{exact:true}).inputValue(),'Argenteuil');await page.getByText('Garage fixture A · Argenteuil',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Manuelle',exact:true}).click();await page.getByPlaceholder('Marque',{exact:true}).fill('Peugeot');await page.getByPlaceholder('Modèle',{exact:true}).fill('208');await page.getByPlaceholder('Année',{exact:true}).fill('2020');await page.getByRole('button',{name:'Envoyer ma demande'}).click();await page.waitForURL(/\/compte\?devis=DEV-123/);
 const sent=calls.find(([m])=>m==='devis.create')?.[1];assert.equal(sent.garageId,5);assert.equal(sent.pays,'FR');assert.equal(sent.ville,'Argenteuil');assert.deepEqual(sent.requestedServices,keys);
 }else assert.equal(await choices.count(),0);
 await page.goto(base+'/demarches');const select=page.getByLabel('Pays d’immatriculation / de la formalité *');await select.waitFor();await select.locator('option[value="GN"]').waitFor({state:'attached'});
 if(native)assert.equal(await select.inputValue(),'');
 await select.selectOption('GN');await page.waitForURL(/pays=GN/);const routes=await page.getByRole('link').filter({hasText:'Choisir cette démarche'}).evaluateAll(es=>es.map(e=>e.getAttribute('href')));assert.equal(routes.length,10);assert(routes.every(r=>new URL(r,base).searchParams.get('pays')==='GN'));await noOverflow();
 console.log(name,'PASS garage exact order and destination, diagnostic selection and quote (app only), ten administrative links, no external request');
 }finally{await browser.close();}
}
