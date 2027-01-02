/** Actual compiled separate native authentication entry routes, synthetic local tRPC only. No live auth, provider, payment or submission. */
import assert from 'node:assert/strict';
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||'playwright');
const base=process.env.QA_BASE_URL||'http://127.0.0.1:5192';const origin=new URL(base).origin;
assert(['127.0.0.1','localhost'].includes(new URL(base).hostname));
const ua='Mozilla/5.0 (Linux; Android 15; sdk_gphone64_x86_64 Build/AP3A.241005.015; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.200 Mobile Safari/537.36';
const contexts=[['small',chromium,{width:320,height:740}],['mobile',chromium,{width:390,height:844}],['tablet',chromium,{width:768,height:1024}],['desktop',chromium,{width:1440,height:900}],['webkit-mobile',webkit,{width:390,height:844}],['webkit-large',webkit,{width:430,height:932}]];
const domains=[{code:'automobile',libelle:'Automobile & plateforme',effet:'Véhicules',limite:'Aucun diagnostic certain.'},{code:'professionnel',libelle:'Travail & activité professionnelle',effet:'Devis',limite:'Ne remplace pas un comptable.'},{code:'vie_quotidienne',libelle:'Fixture non autorisée',effet:'Fixture',limite:'Fixture'}];
const codes=['vente_particulier','vente_pro','vente_officiel','location_particulier','location_pro','garage','atelier','depannage','auction_engine','controle_technique','livraison','livraison_vehicule','pieces','transport','assurance','comptabilite'];
for(const [name,engine,viewport] of contexts){
 if(process.env.QA_ENGINE&&!process.env.QA_ENGINE.split(',').includes(name))continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']}:{})});
 async function fixture(variant,role=null){
  const context=await browser.newContext({viewport,userAgent:ua+(variant?` MKAPMSApp/1.7.11 (${variant})`:''),locale:'fr-FR',reducedMotion:'reduce'});const page=await context.newPage();page.setDefaultTimeout(20000);
 await page.addInitScript(()=>sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1"));
  let signed=!!role, currentRole=role||'user', currentProfile='particulier', provider='available', failAuth=false, granted=false;const calls=[],messages=[],errors=[];
  const user=()=>({id:42,uid:42,name:'Compte fixture',email:'fixture@example.invalid',role:currentRole,accountType:currentProfile,country:'FR'});
  page.on('pageerror',err=>errors.push(err.message));
  await page.addInitScript(()=>localStorage.setItem('mkapms_install_dismissed',String(Date.now())));
  await page.addInitScript(()=>{window.__speechMode='sync-denied';window.__reco=[];class FakeRecognition{constructor(){window.__reco.push(this);}start(){if(window.__speechMode==='sync-denied')this.onerror?.({error:'not-allowed'});else if(window.__speechMode==='async-denied')setTimeout(()=>this.onerror?.({error:'not-allowed'}),20);}stop(){/* deliberate missing onend */}abort(){}};window.SpeechRecognition=FakeRecognition;window.webkitSpeechRecognition=FakeRecognition;});
  if(role)await page.addInitScript(()=>localStorage.setItem('mkapms_token','fixture-local-credentials'));
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await page.route('**/api/**',r=>r.fulfill({contentType:'application/json',body:'{}'}));
  await page.route('**/api/trpc/**',async r=>{
   const url=new URL(r.request().url()),ns=url.pathname.split('/api/trpc/')[1].split(','),inputs=JSON.parse(url.searchParams.get('input')||r.request().postData()||'{}');
   const result=ns.map((proc,i)=>{const input=inputs[i]?.json??inputs.json??inputs[i]??inputs;calls.push(proc);let json=[];
    if(proc==='auth.me'){if(failAuth)return {error:{json:{message:'fictional network outage',code:-32603,data:{code:'INTERNAL_SERVER_ERROR',httpStatus:500,path:proc}}}};json=signed?user():null;}
    else if(proc==='auth.login'){assert(input.email.endsWith('.invalid'));signed=true;currentRole=input.email.startsWith('admin-')?'super_admin':'user';json={token:'fixture-local-credentials',user:user()};}
    else if(proc==='auth.register'){assert(variant!=='command');assert(input.email.endsWith('.invalid'));signed=true;currentProfile=input.profileType??'particulier';json={token:'fixture-local-credentials',user:user(),profileType:currentProfile};}
    else if(proc==='identity.password.forgot'){assert(input.email.endsWith('.invalid'));json={ok:true};}
    else if(proc==='identity.password.reset'){assert.equal(input.token,'fixture-only-token-1234567890');json={ok:true};}
    else if(proc==='auth.logout'){signed=false;json={ok:true};}
    else if(proc==='auth.googleConfig')json={clientId:null};
    else if(proc==='resilience.acces')json={open:true};
    else if(proc==='currency.rates')json={rates:{EUR:1},live:false};
    else if(proc==='annonces.list')json={items:[],total:0};
    else if(proc==='annonces.facettes')json={};
    else if(proc==='notifications.unreadCount')json=0;
    else if(proc==='meta.legal')json=null;
    else if(proc==='intelligences.domainesPublics')json=input.portee==='standalone'?[{code:'generaliste',libelle:'Discussion générale',effet:'Rédaction',limite:'Information uniquement.'},...domains]:domains;
    else if(proc==='intelligences.configStatus')json={etat:provider,nom:'AL-HUDHUD·M'};
    else if(proc==='intelligences.accesPublicPro'){assert(signed);json={disponible:granted,raison:granted?'accorde':'abonnement'};}
    else if(proc==='intelligences.assistant'){if(input.domaine==='professionnel')assert(signed&&granted);else assert.equal(input.domaine,input.portee==='standalone'?'generaliste':'automobile');messages.push(input);json=provider==='available'?{sessionId:input.sessionId||123,reponse:'Réponse synthétique de contrôle UI',ok:true,motif:'',motifPublic:''}:{sessionId:123,reponse:'',ok:false,motifPublic:'Service temporairement indisponible',motif:'Service temporairement indisponible'};}
    else if(proc==='intelligences.accesTravail'){assert(signed);json={disponible:granted,coffreAutorise:false};}
    else if(proc==='intelligences.demander'){assert(signed);messages.push(input);json={sessionId:123,reponse:'Réponse privée synthétique',ok:true,motifPublic:'',appelsOutils:[],modele:'fixture'};}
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
    else if(proc==='investor.overview')json={annonces:0,utilisateurs:0,paiementsParDevise:[],croissance:[]};
    return {result:{data:{json}}};
   });await r.fulfill({contentType:'application/json',body:JSON.stringify(url.searchParams.get('batch')==='1'?result:result[0])});
  });
  return {page,context,calls,messages,errors,setProvider:v=>provider=v,setAuthFailure:v=>failAuth=v,setGranted:v=>granted=v};
 }
 const variants={grandpublic:'/compte',pro:'/espace-pro',intelligence:'/intelligence',investor:'/investissement',command:'/admin',web:'/compte'};
 async function overflow(p){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false);}
 async function login(p,email='fixture@example.invalid'){await p.locator('input[type=email]').fill(email);await p.locator('input[type=password]').fill('fixture-only-password');await p.getByRole('button',{name:'Se connecter',exact:true}).click();}
 async function verifyBrand(p,variant){const dedicated=!['grandpublic','web'].includes(variant);if(dedicated){await p.getByTestId(`native-auth-brand-${variant}`).waitFor();assert.equal(await p.locator('.mka-shared-layout,[data-assistant-flottant]').count(),0);assert.equal(await p.getByTestId(`native-auth-brand-${variant}`).getByRole('link').getAttribute('href'),variants[variant]);
   // Actual page geometry with OS-provided inset simulated. Each value is
   // independent, including zero on surfaces already constrained by the OS.
   const inspect=()=>p.evaluate(()=>{const page=document.querySelector('.mka-auth-page[data-native-auth]'),link=page.querySelector('.mka-dedicated-auth-back'),r=link.getBoundingClientRect(),box=page.getBoundingClientRect();return {pad:parseFloat(getComputedStyle(page).paddingTop),top:r.top-box.top,h:r.height,right:r.right,width:innerWidth,visibleTop:r.top,visibleBottom:r.bottom,viewportHeight:innerHeight};});
   for(const inset of [0,24,47,59]){await p.locator('.mka-auth-page[data-native-auth]').evaluate((el,n)=>el.style.setProperty('--mka-auth-safe-top',n+'px'),inset);const g=await inspect();const expected=Math.max(22,inset+8);assert(Math.abs(g.pad-expected)<=1&&Math.abs(g.top-expected)<=2&&g.h>=44&&g.right<=g.width+1&&g.visibleTop>=0&&g.visibleBottom<=g.viewportHeight+1,JSON.stringify({inset,g,expected}));}
   await p.locator('.mka-auth-page[data-native-auth]').evaluate(el=>el.style.removeProperty('--mka-auth-safe-top'));
 }else{assert.equal(await p.locator('[data-testid^="native-auth-brand-"]').count(),0);await p.getByTestId('connexion-logo').waitFor();const mainBack=p.locator('.mka-main-auth-back');if(variant==='grandpublic'){assert.equal(await mainBack.count(),1);assert((await mainBack.boundingBox()).height>=44);assert.equal(await mainBack.evaluate(el=>el.closest('.mka-shared-layout')!==null),true);}else assert.equal(await mainBack.count(),0);}await overflow(p);}
 try{
 for(const [variant,start] of Object.entries(variants)){
  if(process.env.QA_VARIANT&&!process.env.QA_VARIANT.split(',').includes(variant))continue;
  const native=!['grandpublic','web'].includes(variant);const f=await fixture(variant==='web'?null:variant),p=f.page;
  try{
   await p.goto(base+'/connexion');await p.getByRole('heading',{name:'Connexion',exact:true}).waitFor();await verifyBrand(p,variant);if(process.env.QA_CAPTURE_DIR)await p.screenshot({path:`${process.env.QA_CAPTURE_DIR}/${name}-${variant}-login.png`});
   await p.getByRole('button',{name:/Mot de passe oublié/i}).click();await p.getByRole('heading',{name:'Mot de passe oublié',exact:true}).waitFor();await p.locator('input[type=email]').fill('fixture@example.invalid');await p.getByRole('button',{name:'Envoyer le lien de réinitialisation'}).click();await p.getByRole('status').filter({hasText:'Si votre demande peut être traitée'}).waitFor();assert(f.calls.includes('identity.password.forgot'));await overflow(p);
   await p.goto(base+'/reset-password#token=fixture-only-token-1234567890');await p.getByRole('heading',{name:'Réinitialiser mon mot de passe'}).waitFor();if(native)await p.getByTestId(`native-auth-brand-${variant}`).waitFor();await p.getByLabel('Nouveau mot de passe',{exact:true}).fill('fixture-new-password-2027');await p.getByLabel('Confirmer le mot de passe').fill('fixture-new-password-2027');await p.getByRole('button',{name:'Modifier mon mot de passe'}).click();await p.getByText('Mot de passe modifié.',{exact:true}).waitFor();assert(f.calls.includes('identity.password.reset'));assert(!new URL(p.url()).hash);await overflow(p);
   await p.goto(base+'/connexion?tab=register');if(variant==='command'){await p.getByRole('heading',{name:'Connexion',exact:true}).waitFor();assert.equal(await p.getByRole('button',{name:'Créer mon compte'}).count(),0);assert.equal(await p.getByText(/inscription publique dans COMMAND/).count(),1);await p.goto(base+'/inscription');await p.getByRole('heading',{name:'Connexion',exact:true}).waitFor();assert(!f.calls.includes('auth.register'));}else{await p.getByRole('heading',{name:'Créer un compte',exact:true}).waitFor();await p.getByLabel('Nom complet').fill('Compte fixture');await p.locator('input[type=email]').fill('new-fixture@example.invalid');await p.locator('input[type=password]').fill('fixture-only-password');if(variant==='pro')assert.equal(await p.locator('#connexion-profile').inputValue(),'pro_vente');await p.getByRole('button',{name:'Créer mon compte',exact:true}).click();await p.waitForURL(base+(variant==='pro'?'/compte/validation':variant==='investor'?'/investisseurs/espace-investisseurs':start));if(variant==='pro')await p.getByTestId('native-auth-brand-pro').waitFor();}
  }finally{await f.context.close();}
  const session=await fixture(variant==='web'?null:variant),q=session.page;
  try{
   await q.goto(base+'/connexion'+(native?'?next=%2Ffavoris':''));await login(q);await q.waitForURL(base+(variant==='investor'?'/investisseurs/espace-investisseurs':start));
   if(variant==='command'){await q.getByText('Ce compte ne dispose pas de l’accès autorisé à cet espace.').waitFor();assert(!session.calls.some(m=>m.startsWith('admin.')));await q.getByRole('button',{name:'Changer de compte'}).click();await q.waitForURL(base+'/connexion');await login(q,'admin-fixture@example.invalid');await q.waitForURL(base+'/admin');await q.getByRole('heading',{name:'Back-office',exact:true}).waitFor();}
   if(variant==='intelligence'){await q.getByRole('button',{name:'Ouvrir le menu',exact:true}).click();await q.locator('.alhud-menu-backdrop').getByRole('button',{name:'Paramètres',exact:true}).click();}
   if(variant==='investor'){await q.getByTestId('native-investor-home').waitFor();await q.getByRole('navigation',{name:'Navigation de l’application investisseur'}).getByRole('link',{name:'Compte',exact:true}).click();await q.waitForURL(base+'/investissement?onglet=dashboard');}
   if(!native){await q.getByRole('button',{name:'Modifier mon profil',exact:true}).click();await q.waitForURL(base+'/compte?tab=profil');}
   // The dedicated IA personal settings now label the same explicit account action.
   const logout=variant==='intelligence'?q.getByRole('region',{name:'Paramètres AL-HUDHUD·M'}).getByRole('button',{name:'Se déconnecter',exact:true}):q.getByRole('button',{name:'Déconnexion',exact:true});
   await logout.click();await q.waitForURL(base+(native?'/connexion':'/'));await q.waitForFunction(()=>!localStorage.getItem('mkapms_token'));if(native)await verifyBrand(q,variant);await overflow(q);assert.deepEqual(session.errors,[]);
  }finally{await session.context.close();}
  console.log(name,variant,'PASS login/forgot/reset/register-or-restricted, own continuation and logout');
 }
 }finally{await browser.close();}
}
