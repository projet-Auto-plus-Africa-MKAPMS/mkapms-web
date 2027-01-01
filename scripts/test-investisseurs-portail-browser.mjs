/** Portail Investisseurs : données fictives, aucune candidature ni transaction réelle. */
import assert from 'node:assert/strict';
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||'playwright');
const base=process.env.QA_BASE_URL||'http://127.0.0.1:5186';assert(['localhost','127.0.0.1'].includes(new URL(base).hostname));
const codes=['vente_particulier','vente_pro','vente_officiel','location_particulier','location_pro','garage','atelier','depannage','auction_engine','controle_technique','livraison','livraison_vehicule','pieces','transport','assurance','comptabilite'];
for(const [name,engine,viewport] of [['chromium-small',chromium,{width:320,height:740}],['chromium-mobile',chromium,{width:390,height:844}],['chromium-tablet',chromium,{width:768,height:1024}],['chromium-desktop',chromium,{width:1440,height:900}],['webkit-mobile',webkit,{width:390,height:844}]]){
 if(process.env.QA_ENGINE&&process.env.QA_ENGINE!==name)continue;const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']}:{})});
 try{const p=await browser.newPage({viewport,locale:'fr-FR'});let authenticated=false;let identity=1;let role='user';const calls=[];let submitted=null;let allowFixtureSubmit=false;await p.route('**/*',route=>new URL(route.request().url()).origin===new URL(base).origin?route.continue():route.abort());await p.route('**/api/trpc/**',async route=>{const u=new URL(route.request().url()),ns=u.pathname.split('/api/trpc/')[1].split(',');const inputs=JSON.parse(u.searchParams.get('input')||route.request().postData()||'{}');const rs=ns.map((n,i)=>{calls.push(n);let json=[];if(n==='auth.me')json=authenticated?{id:identity,uid:identity,name:'Test',email:'fixture@example.test',role,accountType:'particulier',country:'FR'}:null;else if(n==='resilience.acces')json={open:true};else if(n==='currency.rates')json={rates:{EUR:1},live:false};else if(n==='partnerEngine.investorUniverses')json=codes;else if(n==='partnerEngine.worldCountries')json=[{code:'FR',nameFr:'France'},{code:'GN',nameFr:'Guinée'}];else if(n==='partnerEngine.candidater'){assert(allowFixtureSubmit);submitted=inputs[i]?.json??inputs.json;json={reference:'PART-FIXTURE-AAAAA',status:'recue',suite:'Dossier synthétique reçu.'};}else if(n==='investment.monStatutKyc')json=null;else if(n==='investment.mineCandidatures')json=[{reference:identity===1?'PART-OWNER-ONE':'PART-OWNER-TWO',status:'recue',countryCode:'GN',createdAt:'2026-12-01T10:00:00Z',reviewedAt:null}];else if(n==='investment.candidaturesDirection')json=[{reference:'PART-DIRECTION-FIXTURE',companyName:'Société test',status:'recue',countryCode:'GN',city:'Conakry',createdAt:'2026-12-01T10:00:00Z',reviewedAt:null}];return {result:{data:{json}}};});await route.fulfill({contentType:'application/json',body:JSON.stringify(u.searchParams.get('batch')==='1'?rs:rs[0])});});
 const open=async(path)=>{await p.goto(base+path,{waitUntil:'domcontentloaded'});await p.locator('h1').first().waitFor({timeout:30000});};
 await open('/investisseurs/espace-investisseurs');
 // Last approved visual: centered real headline, copy, symmetric gold rules and two existing CTAs.
 const heroTitle=p.getByRole('heading',{name:'Développons ensemble les marchés de demain.'});
 const layout=await heroTitle.evaluate(h=>{
  const header=h.closest('header'),copy=h.nextElementSibling,kicker=h.previousElementSibling,actions=copy.nextElementSibling;
  const r=e=>{const b=e.getBoundingClientRect();return {x:b.x,width:b.width,y:b.y,height:b.height};};
  const bars=[...kicker.querySelectorAll('span[aria-hidden=true]')].map(r);
  const links=[...actions.querySelectorAll('a')].map(r);
  return {viewport:innerWidth,heading:r(h),copy:r(copy),titleAlign:getComputedStyle(h).textAlign,copyAlign:getComputedStyle(copy).textAlign,bars,links,hero:!!header,overflow:document.documentElement.scrollWidth>innerWidth+2};
 });
 const center=x=>x.x+x.width/2;assert.equal(layout.hero,true);assert.equal(layout.titleAlign,'center');assert.equal(layout.copyAlign,'center');
 assert.ok(Math.abs(center(layout.heading)-layout.viewport/2)<=2);assert.ok(Math.abs(center(layout.copy)-layout.viewport/2)<=2);
 assert.equal(layout.bars.length,2);assert.equal(layout.bars[0].width,layout.bars[1].width);assert.ok(layout.bars[0].width>0);
 assert.ok(Math.abs((layout.bars[0].x+layout.bars[1].x+layout.bars[1].width)/2-layout.viewport/2)<=2);
 assert.equal(layout.links.length,2);
 const sameRow=Math.abs(layout.links[0].y-layout.links[1].y)<2;
 if(sameRow){assert.ok(Math.abs((layout.links[0].x+layout.links[1].x+layout.links[1].width)/2-layout.viewport/2)<=2);}
 else for(const l of layout.links)assert.ok(Math.abs(center(l)-layout.viewport/2)<=2);
 assert.equal(layout.overflow,false);
 const guideDisclosure=p.getByText("Consulter le guide complet et les risques du projet",{exact:true});assert(await guideDisclosure.isVisible());assert.equal(await p.getByTestId("investor-home-tools").count(),0);await guideDisclosure.click();await p.getByRole("heading",{name:"Préparer un projet documenté et suivre chaque étape"}).waitFor();await guideDisclosure.click();
 const nav=p.getByRole('navigation',{name:'Navigation investisseurs'});
 const sections=['#modele','#univers-investisseurs','#profils-investisseurs','#parcours-investisseurs','#services-investisseurs','#faq-investisseurs'];
 assert.deepEqual(await nav.locator('a').evaluateAll(a=>a.map(x=>x.getAttribute('href'))),sections);
 for(const section of sections){assert.equal(await p.locator(section).count(),1);await nav.locator('a[href="'+section+'"]').click();await p.waitForFunction(hash=>location.hash===hash,section);}
 await open('/investisseurs/espace-investisseurs');
 await p.locator('#univers-investisseurs a[href*="?univers="]').first().waitFor({timeout:30000});let links=await p.locator('#univers-investisseurs a[href*="?univers="]').evaluateAll(els=>els.map(e=>new URL(e.href).searchParams.get('univers')));assert.deepEqual([...links].sort(),[...codes].sort());assert.equal(new Set(links).size,16);
 await p.getByLabel('Rechercher un univers').fill('zzzz-fixture');await p.getByText('Aucun univers correspondant aux filtres.').waitFor();
 await p.getByLabel('Rechercher un univers').fill('garage');assert.equal(await p.locator('#univers-investisseurs a[href*="?univers="]').count(),1);
 await p.getByRole('button',{name:'Réinitialiser les filtres'}).click();await p.getByLabel('Famille d’activité').selectOption('Vente et enchères');assert.equal(await p.locator('#univers-investisseurs a[href*="?univers="]').count(),4);await p.getByRole('button',{name:'Réinitialiser les filtres'}).click();
 await p.getByRole('button',{name:'Sélectionner un pays',exact:true}).click();await p.getByRole('button',{name:/Guinée/}).click();await p.locator('#univers-investisseurs a[href$="?univers=garage&pays=GN"]').click();await p.waitForURL(base+'/investissement/devenir-investisseur?univers=garage&pays=GN');await p.getByRole('button',{name:/Guinée/}).waitFor();await p.getByRole('heading',{name:'Préparer un projet documenté et suivre chaque étape'}).waitFor();
 await open('/investisseurs/espace-investisseurs');await p.locator('#univers-investisseurs a[href$="?univers=garage"]').waitFor();
 await p.locator('#univers-investisseurs a[href$="?univers=garage"]').click();await p.waitForURL(base+'/investissement/devenir-investisseur?univers=garage');const garage=p.getByRole('checkbox',{name:'Garage / entretien',exact:true});await garage.waitFor({timeout:20000});await p.waitForFunction(()=>Array.from(document.querySelectorAll('label')).some(l=>l.textContent.trim()==='Garage / entretien'&&l.querySelector('input')?.checked));assert.equal(await garage.isChecked(),true);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));await p.getByRole('button',{name:/déjà une société/}).click();await p.getByRole('button',{name:'Pas encore',exact:true}).click();assert.equal(await p.getByRole('button',{name:'Pas encore',exact:true}).getAttribute('aria-pressed'),'true');
 await open('/investisseurs/espace-investisseurs');const ledger=p.locator('#services-investisseurs a').filter({hasText:'Revenus'});assert.match(await ledger.getAttribute('href'),/next=%2Finvestissement%3Fonglet%3Dledger/);
 await p.getByRole('link',{name:'Notre vision'}).click();await p.waitForURL(base+'/investisseurs/objectif-global');await p.getByRole('heading',{name:'Un écosystème automobile, des marchés reliés.'}).waitFor();
 assert(!calls.some(n=>n==='investment.monLedger'||n==='investment.mesInvestissements'),'guest public route called private APIs');
 authenticated=true;await p.evaluate(()=>localStorage.setItem('mkapms_token','fixture-token'));await open('/investissement?onglet=ledger');await p.getByRole('button',{name:'Revenus',exact:true}).waitFor();assert.equal(await p.getByRole('button',{name:'Revenus',exact:true}).getAttribute('aria-pressed'),'true');await p.getByRole('button',{name:'Versements',exact:true}).click();await p.waitForURL(base+'/investissement?onglet=versements');assert.equal(await p.getByRole('button',{name:'Versements',exact:true}).getAttribute('aria-pressed'),'true');await open('/investissement');await p.getByText('PART-OWNER-ONE',{exact:true}).waitFor();assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
 identity=2;await p.evaluate(()=>localStorage.setItem('mkapms_token','fixture-token-2'));await open('/investissement');await p.getByText('PART-OWNER-TWO',{exact:true}).waitFor();assert.equal(await p.getByText('PART-OWNER-ONE',{exact:true}).count(),0);
 role='super_admin';await p.evaluate(()=>localStorage.setItem('mkapms_token','fixture-direction'));await open('/comptabilite/investissement');await p.getByText('PART-DIRECTION-FIXTURE',{exact:true}).waitFor();assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));assert.equal(await p.getByRole('link',{name:/Consulter les dossiers dans le moteur Partenaires/}).getAttribute('href'),'/superadmin/partenaires?tab=candidatures&profession=investisseur');
 role='employee';await p.evaluate(()=>localStorage.setItem('mkapms_token','fixture-employee'));const before=calls.length;await p.goto(base+'/comptabilite/investissement');await p.waitForTimeout(1000);assert(!calls.slice(before).includes('investment.candidaturesDirection'));assert.equal(await p.getByText('PART-DIRECTION-FIXTURE',{exact:true}).count(),0);
 assert(!calls.includes('partnerEngine.candidater')&&!calls.includes('investment.devenirInvestisseur'));
 // Separate synthetic submit: no actual application, payment, contract or account.
 authenticated=false;role='user';identity=1;await p.evaluate(()=>localStorage.removeItem('mkapms_token'));allowFixtureSubmit=true;
 await open('/investissement/devenir-investisseur?univers=garage&pays=GN');
 await p.getByRole('heading',{name:'Devenir investisseur',exact:true}).waitFor();
 await p.getByRole('link',{name:'Préparer ma candidature'}).click();await p.waitForFunction(()=>location.hash==='#candidature-investisseur');
 await p.getByLabel('Nom ou raison sociale *',{exact:true}).fill('Candidature fixture');
 await p.getByRole('button',{name:'Pas encore',exact:true}).click();await p.getByRole('button',{name:'Envoyer ma candidature',exact:true}).click();
 await p.getByRole('heading',{name:'Candidature enregistrée',exact:true}).waitFor();
 assert.equal(submitted.profession,'investisseur');assert.equal(submitted.companyName,'Candidature fixture');assert.equal(submitted.countryCode,'GN');assert.equal(submitted.details.hasCompany,false);assert.deepEqual(submitted.details.universesInteret,['garage']);assert.equal(calls.filter(n=>n==='partnerEngine.candidater').length,1);
 assert(!calls.some(n=>/^(investment\.devenirInvestisseur|payments\.|abonnements\.createCheckout)/.test(n)));

 console.log(name,'PASS 16 univers du moteur, préselection, 6 accès privés, vision, navigation par onglet sans écriture');
 }finally{await browser.close();}
}
