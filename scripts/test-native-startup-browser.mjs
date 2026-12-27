/** Actual compiled 10709 UA entry routes, synthetic local tRPC only. No live auth, provider, payment or submission. */
import assert from 'node:assert/strict';
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||'playwright');
const base=process.env.QA_BASE_URL||'http://127.0.0.1:5192';const origin=new URL(base).origin;
assert(['127.0.0.1','localhost'].includes(new URL(base).hostname));
const ua='Mozilla/5.0 (Linux; Android 15; sdk_gphone64_x86_64 Build/AP3A.241005.015; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.200 Mobile Safari/537.36';
const contexts=[['chromium-small',chromium,{width:320,height:740}],['chromium-mobile',chromium,{width:390,height:844}],['chromium-tablet',chromium,{width:768,height:1024}],['chromium-desktop',chromium,{width:1440,height:900}],['webkit-mobile',webkit,{width:390,height:844}]];
const domains=[{code:'automobile',libelle:'Automobile & plateforme',effet:'Véhicules',limite:'Aucun diagnostic certain.'},{code:'professionnel',libelle:'Travail & activité professionnelle',effet:'Devis',limite:'Ne remplace pas un comptable.'},{code:'vie_quotidienne',libelle:'Fixture non autorisée',effet:'Fixture',limite:'Fixture'}];
const codes=['vente_particulier','vente_pro','vente_officiel','location_particulier','location_pro','garage','atelier','depannage','auction_engine','controle_technique','livraison','livraison_vehicule','pieces','transport','assurance','comptabilite'];
for(const [name,engine,viewport] of contexts){
 if(process.env.QA_ENGINE&&!process.env.QA_ENGINE.split(',').includes(name))continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']}:{})});
 async function fixture(variant,role=null){
  const context=await browser.newContext({viewport,userAgent:ua+(variant?` MKAPMSApp/1.7.9 (${variant})`:''),locale:'fr-FR',reducedMotion:'reduce'});const page=await context.newPage();page.setDefaultTimeout(20000);
  let signed=!!role, currentRole=role||'user', provider='available', failAuth=false, granted=false;const calls=[],messages=[],errors=[];
  const user=()=>({id:42,uid:42,name:'Compte fixture',email:'fixture@example.invalid',role:currentRole,accountType:'particulier',country:'FR'});
  page.on('pageerror',err=>errors.push(err.message));
  await page.addInitScript(()=>localStorage.setItem('mkapms_install_dismissed',String(Date.now())));
  if(role)await page.addInitScript(()=>localStorage.setItem('mkapms_token','fixture-local-credentials'));
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await page.route('**/api/**',r=>r.fulfill({contentType:'application/json',body:'{}'}));
  await page.route('**/api/trpc/**',async r=>{
   const url=new URL(r.request().url()),ns=url.pathname.split('/api/trpc/')[1].split(','),inputs=JSON.parse(url.searchParams.get('input')||r.request().postData()||'{}');
   const result=ns.map((proc,i)=>{const input=inputs[i]?.json??inputs.json??inputs[i]??inputs;calls.push(proc);let json=[];
    if(proc==='auth.me'){if(failAuth)return {error:{json:{message:'fictional network outage',code:-32603,data:{code:'INTERNAL_SERVER_ERROR',httpStatus:500,path:proc}}}};json=signed?user():null;}
    else if(proc==='auth.login'){assert(input.email.endsWith('.invalid'));signed=true;json={token:'fixture-local-credentials',user:user()};}
    else if(proc==='auth.logout'){signed=false;json={ok:true};}
    else if(proc==='auth.googleConfig')json={clientId:null};
    else if(proc==='resilience.acces')json={open:true};
    else if(proc==='currency.rates')json={rates:{EUR:1},live:false};
    else if(proc==='annonces.list')json={items:[],total:0};
    else if(proc==='annonces.facettes')json={};
    else if(proc==='notifications.unreadCount')json=0;
    else if(proc==='meta.legal')json=null;
    else if(proc==='intelligences.domainesPublics')json=domains;
    else if(proc==='intelligences.configStatus')json={etat:provider,nom:'AL-HUDHUD·M'};
    else if(proc==='intelligences.accesPublicPro'){assert(signed);json={disponible:granted,raison:granted?'accorde':'abonnement'};}
    else if(proc==='intelligences.assistant'){if(input.domaine==='professionnel')assert(signed&&granted);else assert.equal(input.domaine,'automobile');messages.push(input);json=provider==='available'?{sessionId:input.sessionId||123,reponse:'Réponse synthétique de contrôle UI',ok:true,motif:'',motifPublic:''}:{sessionId:123,reponse:'',ok:false,motifPublic:'Service temporairement indisponible',motif:'Service temporairement indisponible'};}
    else if(proc==='intelligences.conversations'){assert(signed);json=[];}
    else if(proc==='pro.getProfile'){assert(signed);json=null;}
    else if(proc==='partnerEngine.investorUniverses')json=codes;
    else if(proc==='partnerEngine.worldCountries')json=[{code:'FR',nameFr:'France'},{code:'GN',nameFr:'Guinée'}];
    else if(proc==='investment.monStatutKyc')json=null;
    else if(proc==='investment.mineCandidatures'){assert(signed);json=[];}
    else if(proc.startsWith('investment.')){assert(signed);json=[];}
    else if(proc==='admin.stats'){assert(currentRole==='super_admin'&&signed);json={users:12,annonces:8,garages:3,subscriptions:2,payments:7,devis:5};}
    else if(proc==='admin.dashboard')json={caJour:0,caSemaine:0,caMois:0,caAnnee:0};
    else if(proc==='admin.annoncesAll')json={items:[],total:0};
    else if(proc==='admin.kpis')json={vente:{},garage:{},location:{},pieces:{},livraison:{},afrique:{paysActifs:[]}};
    else if(proc==='platform.status')json={maintenance:false};
    else if(proc==='platform.monitoring')json={criticalOpen:0,events:[]};
    else if(proc==='investor.overview')json={annonces:0,utilisateurs:0,revenuTotal:0,valorisationIndicative:0,croissance:[]};
    return {result:{data:{json}}};
   });await r.fulfill({contentType:'application/json',body:JSON.stringify(url.searchParams.get('batch')==='1'?result:result[0])});
  });
  return {page,context,calls,messages,errors,setProvider:v=>provider=v,setAuthFailure:v=>failAuth=v,setGranted:v=>granted=v};
 }
 async function open(p,path){await p.goto(base+path,{waitUntil:'domcontentloaded'});}
 async function login(p,target){await p.locator('input[type=email]').fill('fixture@example.invalid');await p.locator('input[type=password]').fill('fixture-only-password');await p.getByRole('button',{name:'Se connecter',exact:true}).click();await p.waitForURL(base+target);}
 async function noOverflow(p){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false);}
 const noPrivate=c=>assert(!c.some(x=>/^(admin\.|investment\.|pro\.getProfile|intelligences\.(conversations|fil|indicateursAccueil|fichierDeposer))/.test(x)),c.join(','));
 try{
  const ai=await fixture('intelligence');const p=ai.page;await open(p,'/intelligence');const panel=p.getByTestId('assistant-native-conversation');await panel.waitFor();await panel.getByRole('heading',{name:'Comment puis-je vous aider ?'}).waitFor();await panel.getByRole('button',{name:'Automobile & plateforme'}).waitFor();assert.equal(await p.locator('.mka-shared-layout,[data-assistant-flottant],#question-assistant-portail').count(),0);assert.equal(await panel.getByRole('button',{name:'Fixture non autorisée'}).count(),0);await noOverflow(p);
  const composer=panel.getByTestId('assistant-public-composer'),send=panel.getByRole('button',{name:'Envoyer',exact:true}),question=panel.getByRole('textbox',{name:'Votre question'});
  const rect=await panel.boundingBox();assert(rect&&rect.width>=viewport.width-3&&rect.height>=viewport.height-3);assert((await composer.boundingBox()).y+(await composer.boundingBox()).height<=viewport.height+3);
  await question.fill('Question automobile synthétique');await send.click();await panel.getByText('Réponse synthétique de contrôle UI',{exact:true}).waitFor();assert.equal(ai.messages.length,1);assert.equal(ai.messages[0].sessionId,null);
  await question.fill('Une seconde question synthétique');await send.click();await panel.getByText('Réponse synthétique de contrôle UI',{exact:true}).nth(1).waitFor();assert.equal(ai.messages[1].sessionId,123);
  await panel.getByRole('button',{name:'Travail & activité professionnelle',exact:true}).click();await panel.getByTestId('public-pro-access').waitFor();assert(await send.isDisabled());assert.equal(ai.messages.length,2);noPrivate(ai.calls);
  await p.setViewportSize({width:viewport.width,height:360});await p.waitForFunction(()=>document.querySelector('[data-testid="assistant-public-composer"]').getBoundingClientRect().bottom<=innerHeight+2);await p.setViewportSize(viewport);
  await open(p,'/intelligences');await panel.waitFor();assert.equal(await p.locator('#question-assistant-portail,[data-assistant-flottant]').count(),0);ai.setProvider('unavailable');await p.reload();await panel.getByTestId('etat-service-intelligence').waitFor();await panel.getByRole('button',{name:'Automobile & plateforme'}).waitFor();await question.fill('Question sans fournisseur');await send.click();await panel.getByText('Service temporairement indisponible',{exact:true}).waitFor();assert.equal(ai.messages.length,3);noPrivate(ai.calls);
  await panel.getByRole('link',{name:'Connexion',exact:true}).click();await login(p,'/intelligence');await p.getByRole('textbox',{name:'Votre message'}).waitFor();assert.equal(await panel.count(),0);assert.equal(await p.locator('.mka-shared-layout').count(),0);assert(ai.calls.includes('intelligences.conversations'));await noOverflow(p);await ai.context.close();
  const paid=await fixture('intelligence');await open(paid.page,'/intelligence');const paidPanel=paid.page.getByTestId('assistant-native-conversation');await paidPanel.getByRole('button',{name:'Travail & activité professionnelle',exact:true}).click();const paidGate=paidPanel.getByTestId('public-pro-access');const paidLogin=paidGate.getByRole('link',{name:'Se connecter',exact:true});assert.equal(await paidLogin.getAttribute('href'),'/connexion?next=%2Fintelligences%3Fdomaine%3Dprofessionnel');await paidLogin.click();await login(paid.page,'/intelligences?domaine=professionnel');await paidGate.getByText('Un abonnement AL-HUDHUD·M professionnel actif est requis.',{exact:false}).waitFor();assert.equal(await paidPanel.getByRole('button',{name:'Travail & activité professionnelle',exact:true}).getAttribute('aria-pressed'),'true');assert(await paidPanel.getByRole('button',{name:'Envoyer',exact:true}).isDisabled());assert(paid.calls.includes('intelligences.accesPublicPro'));assert.equal(paid.messages.length,0);assert(!paid.calls.includes('intelligences.conversations'));paid.setGranted(true);await paidGate.getByRole('button',{name:'Vérifier mon accès',exact:true}).click();await paidPanel.getByRole('textbox',{name:'Votre question'}).fill('Question professionnelle synthétique');await paidPanel.getByRole('button',{name:'Envoyer',exact:true}).click();await paidPanel.getByText('Réponse synthétique de contrôle UI',{exact:true}).waitFor();assert.equal(paid.messages[0].domaine,'professionnel');await paid.context.close();
  const investor=await fixture('investor');await open(investor.page,'/investissement');await investor.page.waitForURL(base+'/investisseurs/espace-investisseurs');await investor.page.getByRole('heading',{name:'Développons ensemble les marchés de demain.'}).waitFor();await investor.page.locator('#univers-investisseurs a[href$="?univers=garage"]').waitFor();await noOverflow(investor.page);noPrivate(investor.calls);await investor.page.locator('#univers-investisseurs a[href$="?univers=garage"]').click();await investor.page.waitForURL(base+'/investissement/devenir-investisseur?univers=garage');await investor.page.getByRole('heading',{name:'Devenir investisseur',exact:true}).waitFor();noPrivate(investor.calls);await open(investor.page,'/investissement?onglet=ledger');await investor.page.getByRole('heading',{name:'MKA.P-MS Investisseur',exact:true}).waitFor();await investor.page.getByRole('link',{name:'Connexion',exact:true}).last().click();await login(investor.page,'/investissement?onglet=ledger');await investor.page.getByRole('button',{name:'Revenus',exact:true}).waitFor();assert(!investor.calls.includes('partnerEngine.candidater'));await investor.context.close();
  const pro=await fixture('pro');await open(pro.page,'/espace-pro');await pro.page.waitForURL(base+'/b2b');await pro.page.getByRole('heading',{name:'Quel est votre métier ?'}).waitFor();await noOverflow(pro.page);noPrivate(pro.calls);await pro.page.getByRole('link',{name:'Connexion',exact:true}).first().click();await login(pro.page,'/espace-pro');await pro.page.getByRole('heading',{name:'Espace Professionnel',exact:true}).waitFor();assert(pro.calls.includes('pro.getProfile'));await pro.context.close();
  const command=await fixture('command');await open(command.page,'/admin');await command.page.getByRole('heading',{name:'MKA.P-MS COMMAND'}).waitFor();assert.equal(await command.page.locator('.mka-shared-layout').count(),0);noPrivate(command.calls);await command.page.getByRole('link',{name:'Connexion',exact:true}).click();await login(command.page,'/admin');await command.page.getByText('Ce compte ne dispose pas de l’accès autorisé à cet espace.').waitFor();noPrivate(command.calls);assert.equal(await command.page.getByRole('heading',{name:'Back-office'}).count(),0);await noOverflow(command.page);await command.context.close();
  const authorized=await fixture('command','super_admin');await open(authorized.page,'/admin');await authorized.page.getByRole('heading',{name:'Back-office',exact:true}).waitFor();assert(authorized.calls.includes('admin.stats')||await authorized.page.locator('.admin-metric-grid').count());await authorized.context.close();
  const main=await fixture('grandpublic');await open(main.page,'/');await main.page.getByRole('heading',{name:'Achetez, vendez, louez, réparez'}).waitFor();await main.page.getByTestId('home-intelligent-search').waitFor();assert.equal(await main.page.getByTestId('assistant-native-conversation').count(),0);await main.context.close();
  const web=await fixture(null);await open(web.page,'/intelligence');await web.page.getByRole('heading',{name:'Connexion requise'}).waitFor();await open(web.page,'/intelligences');await web.page.getByRole('heading',{name:'AL-HUDHUD·M',exact:true}).waitFor();await web.page.getByRole('button',{name:'Ouvrir la discussion',exact:true}).waitFor();assert.equal(await web.page.getByTestId('assistant-native-conversation').count(),0);await open(web.page,'/espace-pro');await web.page.getByRole('heading',{name:'Espace Professionnel',exact:true}).waitFor();await open(web.page,'/investissement');await web.page.getByRole('heading',{name:'MKA.P-MS Investisseur',exact:true}).waitFor();await web.context.close();
  console.log(name,'PASS 5 startup routes, native-only assistant, guest limits, fixture provider failure, login returns, public web preservation and COMMAND role gate');
 }finally{await browser.close();}
}
