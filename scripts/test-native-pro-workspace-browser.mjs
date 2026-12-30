/** Native PRO entry + work routes, real compiled UI with owner-scoped synthetic data. */
import assert from 'node:assert/strict';
import {ALL_PLANS,PLAN_CATEGORY_LABELS} from '../shared/plans.ts';
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||'playwright');
const base=process.env.QA_BASE_URL||'http://127.0.0.1:5186',origin=new URL(base).origin;
assert(['localhost','127.0.0.1'].includes(new URL(base).hostname));
const ua='Mozilla/5.0 (Linux; Android 15; wv) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36 MKAPMSApp/1.7.12 (pro)';
const matrix=[['chromium-320',chromium,320,740],['chromium-390',chromium,390,844],['chromium-tablet',chromium,768,1024],['chromium-landscape',chromium,1024,768],['chromium-desktop',chromium,1440,900],['webkit-390',webkit,390,844]];
const categories=Object.keys(PLAN_CATEGORY_LABELS).filter(c=>c!=='particulier');
for(const [name,engine,width,height] of matrix){
 if(process.env.QA_ENGINE&&!process.env.QA_ENGINE.split(',').includes(name))continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']}: {})});
 async function fixture(activity=null){
  const context=await browser.newContext({viewport:{width,height},locale:'fr-FR',userAgent:ua,reducedMotion:'reduce'}),page=await context.newPage(),calls=[],errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const user={id:42,uid:42,name:'Compte de contrôle',email:'fixture@example.invalid',role:'pro',accountType:'professionnel',country:'FR'};
  const profile=activity?{id:7,userId:42,activity,validated:true,companyName:'Entreprise de contrôle'}:null;
  let signed=!!activity,failFleet=false;
  await context.addCookies(['mkapms_audience_v1','mkapms_search_metrics_v2'].map(n=>({name:n,value:'no',url:origin})));
  await page.addInitScript(active=>{sessionStorage.setItem('mkapms_public_welcome_seen_session_v2','1');localStorage.setItem('mkapms_install_dismissed',String(Date.now()));localStorage.setItem('mkapms_currency','EUR');if(active)localStorage.setItem('mkapms_token','fixture-pro-owner');},!!activity);
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());await page.route('**/api/**',r=>r.fulfill({contentType:'application/json',body:'{}'}));
  await page.route('**/api/trpc/**',async r=>{
   const url=new URL(r.request().url()),ns=url.pathname.split('/api/trpc/')[1].split(','),input=JSON.parse(url.searchParams.get('input')||r.request().postData()||'{}');
   const result=ns.map((proc,i)=>{const arg=input[i]?.json??input.json??{};calls.push([proc,arg]);let json=[];
    if(proc==='auth.me')json=signed?user:null;
    else if(proc==='auth.logout'){signed=false;json={ok:true};}
    else if(proc==='auth.googleConfig')json={clientId:null};
    else if(proc==='resilience.acces')json={open:true};
    else if(proc==='currency.rates')json={rates:{EUR:1},live:false};
    else if(proc==='meta.legal')json=null;
    else if(proc==='notifications.unreadCount')json=0;
    else if(proc==='notifications.list'||proc==='messages.listThreads'){assert(signed);json=[];}
    else if(proc==='annonces.list')json={items:[],total:0};
    else if(proc==='annonces.facettes')json={};
    else if(proc==='annonces.mine'){assert(signed);json=[{id:18,ownerId:42,titre:'Vente de contrôle',status:'publiee',type:'vente',prix:'1000'}];}
    else if(proc==='pro.getProfile'){assert(signed);json=profile;}
    else if(proc==='pro.dashboard'){assert(signed);json={profile,annonces:{total:3,publiees:2,vendues:1},documents:{total:1,valides:1,enAttente:0,expires:0}};}
    else if(proc==='pro.locationListFlotte'){assert(signed&&activity==='location_pro');if(failFleet)return {error:{json:{message:'fixture unavailable',code:-32603,data:{code:'INTERNAL_SERVER_ERROR',httpStatus:500,path:proc}}}};json=[{id:17,userId:42,marque:'Renault',modele:'Contrôle',status:'disponible',immatriculation:'AA-000-AA'},{id:19,userId:88,marque:'Hors',modele:'compte',status:'loue'}];}
    else if(proc==='pro.locationListContrats'){assert(signed&&activity==='location_pro');json=[{id:24,loueurId:42,vehiculeId:17,dateDebut:'2030-01-02T00:00:00.000Z',dateFin:'2030-01-05T00:00:00.000Z',status:'en_cours'},{id:99,loueurId:88,vehiculeId:19,dateDebut:'2030-01-02T00:00:00.000Z',dateFin:'2030-01-05T00:00:00.000Z',status:'en_cours'}];}
    else if(proc==='pro.listDocuments'){assert(signed);json=[];}
    else if(proc==='rentalContracts.myLoueurStats'){assert(signed);assert.equal(arg.sessionUserId,42);json={actifs:4,loues:1,disponibles:3,rating:null,reviewCount:0,reservations:[]};}
    else if(proc==='reservations.ownerLocationRequests'){assert(signed);assert.equal(arg.sessionUserId,42);json=[{id:48,reference:'LOC-FIXTURE',titre:'Demande de location de contrôle',status:'nouveau',statusLabel:'Demande reçue',detail:'Dossier de contrôle',createdAt:'2030-01-02T00:00:00Z'}];}
    else if(proc==='abonnements.listPlans')json=ALL_PLANS;
    else if(proc==='abonnements.mine'){assert(signed);json=[{id:80,userId:42,category:'pro_subscription',planCode:'garage_start',stripeSubscriptionId:'sub_fixture',status:'active',currentPeriodEnd:'2030-01-05T00:00:00Z',amount:'29',currency:'EUR'},{id:81,userId:42,category:'ia_abonnement',planCode:'ia_fixture_hidden',status:'active',amount:'49',currency:'EUR'}];}
    else if(proc==='proPortal.countries')json=[{code:'FR',name:'France'},{code:'GN',name:'Guinée'}];
    else if(proc==='proPortal.professions')json=[{code:'vente_pro',label:'Vente automobile'}];
    else if(proc==='support.myDetail'){assert(signed);assert.equal(arg.id,55);json={ticket:{id:55,sujet:'Dossier de contrôle',status:'ouvert',priority:'normale',message:'Demande de contrôle',createdAt:'2030-01-01',updatedAt:'2030-01-01'},events:[],latestLegacy:null};}
    else if(proc==='support.myTickets'){assert(signed);json=[];}
    else if(proc==='buttonEngine.resoudre')return {error:{json:{message:'fixture direct fallback',code:-32603,data:{code:'INTERNAL_SERVER_ERROR',httpStatus:500,path:proc}}}};
    else if(proc==='buttonEngine.signaler')json={ok:true};
    else if(/(createCheckout|openPortal|locationAddVehicule|locationUpdateStatus|locationCreateContrat|createProfile|support\.addMyMessage|respondLocationRequest)/.test(proc))throw Error('Mutation prohibée dans la fixture : '+proc);
    return {result:{data:{json}}};
   });await r.fulfill({contentType:'application/json',body:JSON.stringify(url.searchParams.get('batch')==='1'?result:result[0])});
  });
  return {page,context,calls,errors,failFleet:()=>{failFleet=true;}};
 }
 const open=(p,path)=>p.goto(base+path,{waitUntil:'domcontentloaded'});
 const nav=p=>p.getByRole('navigation',{name:'Navigation de l’application professionnelle',exact:true});
 const screen=async(p)=>{await p.getByTestId('native-pro-portal').waitFor();await nav(p).waitFor();assert.equal(await p.locator('.mka-shared-layout,[data-assistant-flottant],.mka-shared-bottom-nav').count(),0);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));const bounds=await nav(p).boundingBox();assert(bounds&&bounds.x>=0&&bounds.y>=0&&bounds.width<=width+2&&bounds.y+bounds.height<=height+2);};
 try{
  const g=await fixture();let p=g.page;await open(p,'/espace-pro');await p.waitForURL(base+'/b2b');const home=p.getByTestId('native-pro-workspace-home');await home.waitFor();await screen(p);await p.getByRole('heading',{name:'Votre espace de travail'}).waitFor();assert.equal(await p.locator('.bpHero,.bpOffer,#metiers').count(),0);assert.equal(await p.getByTestId('native-pro-footer').count(),1);assert.deepEqual(await nav(p).locator('a').allTextContents(),['Accueil','Métiers','Partenaires','Assistance','Compte']);assert(!g.calls.some(([x])=>/^(pro\.|proPortal\.|support\.my|abonnements\.|messages\.|admin\.)/.test(x)));
  if(process.env.QA_CAPTURE_DIR)await p.screenshot({path:`${process.env.QA_CAPTURE_DIR}/${name}-pro-home.png`});
  await home.getByRole('link',{name:/Mes outils/}).click();await p.waitForURL(base+'/b2b?vue=services');await p.getByTestId('native-pro-services').waitFor();await screen(p);assert.equal(await home.count(),0);assert.equal(await p.getByRole('link',{name:/Location professionnelle/}).getAttribute('href'),'/louer/pro');assert.equal(await p.getByRole('link',{name:'Accéder à mon tableau de bord'}).getAttribute('href'),'/connexion?next=%2Fespace-pro');
  await nav(p).getByRole('link',{name:'Métiers',exact:true}).click();await p.getByRole('heading',{name:'Les métiers professionnels'}).waitFor();for(const label of ['Location professionnelle','Location VTC et taxis','Centres de contrôle technique','Carrosserie et peinture','Lavage automobile','Fournisseurs et grossistes','Experts automobiles','Bornes électriques','Dépanneurs'])assert.equal(await p.locator('#metiers').getByRole('link',{name:new RegExp(label)}).count(),1,label);await p.getByRole('searchbox',{name:'Rechercher un métier'}).fill('location');await p.getByRole('link',{name:/Location professionnelle/}).click();await p.waitForURL(base+'/louer/pro');await screen(p);
  await nav(p).getByRole('link',{name:'Accueil',exact:true}).click();await home.waitFor();const footer=p.getByTestId('native-pro-footer');await footer.getByRole('link',{name:'Toutes les informations'}).click();await p.getByTestId('native-pro-information').waitFor();await p.getByRole('heading',{name:'Informations professionnelles'}).waitFor();await screen(p);assert(await p.getByTestId('native-pro-information').getByRole('link',{name:'CGV / CGU'}).count());
  await nav(p).getByRole('link',{name:'Partenaires',exact:true}).click();await p.getByRole('heading',{name:'Rejoindre le réseau'}).waitFor();await screen(p);await p.getByRole('link',{name:'Voir tous les métiers →'}).click();await p.waitForURL(base+'/partenaires');await p.getByRole('heading',{name:'Location VTC et taxis',exact:true}).waitFor();await p.getByRole('heading',{name:'Loueurs · location classique',exact:true}).waitFor();await p.getByRole('heading',{name:'Carrosserie et peinture',exact:true}).waitFor();assert.equal(await p.getByText('Transport de personnes et mobilité.',{exact:true}).count(),0);await p.getByRole('link',{name:/Location VTC et taxis/}).click();await p.waitForURL(base+'/partenaires/inscription-partenaire?profil=vtc-taxi');await p.getByLabel('Location de véhicules VTC',{exact:true}).waitFor();await screen(p);await nav(p).getByRole('link',{name:'Assistance',exact:true}).click();await p.getByRole('heading',{name:/Comment pouvons-nous vous aider/}).waitFor();await screen(p);
  await open(p,'/aide/dossier/55');await p.getByTestId('support-dossier').getByText(/Connexion nécessaire/).waitFor();await screen(p);assert(!g.calls.some(([x])=>x==='support.myDetail'));
  await open(p,'/abonnements?categorie=particulier');await p.getByTestId('plan-card-pro_start').waitFor();const choice=p.getByRole('region',{name:'Choisir une activité'});assert.equal(await choice.getByRole('button').count(),categories.length);assert.equal(await choice.getByRole('button',{name:'Annonces particulières'}).count(),0);assert.equal(await p.locator('a[href^="/ia/abonnements"]').count(),0);
  for(const category of name==='chromium-390'?categories:['location','atelier_pro']){const button=choice.getByRole('button',{name:category==='pro_vente'?'Vente professionnelle':category==='location'?'Location':category==='vo'?'Véhicules d’occasion':category==='comptable_independant'?'Cabinet indépendant':category==='vtc_taxi'?'Location VTC / Taxi':category==='autodata'?'Données techniques':category==='garage'?'Garage+':category==='pieces'?'Pièces':category==='encheres'?'Enchères':PLAN_CATEGORY_LABELS[category],exact:true});await button.click();await p.waitForURL(base+'/abonnements?categorie='+category);const expected=ALL_PLANS.filter(x=>x.category===category);assert(expected.length>0);await p.getByTestId('plan-card-'+expected[0].code).waitFor();assert.equal(await p.locator('[data-testid^="plan-card-"]').count(),expected.length);const price=expected[0].priceEur==null?'Sur demande':new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(expected[0].priceEur);assert((await p.getByTestId('plan-card-'+expected[0].code).innerText()).replace(/\s+/g,' ').includes(price.replace(/\s+/g,' ')));assert(await p.getByTestId('subscribe-btn-'+expected[0].code).isDisabled());}
  await screen(p);assert.deepEqual(g.errors,[]);await g.context.close();
  for(const kind of ['vente_pro','location_pro']){const f=await fixture(kind);p=f.page;await open(p,'/espace-pro');await screen(p);await p.getByRole('heading',{name:kind==='vente_pro'?'Tableau de bord — Vente Pro':'Tableau de bord — Location Pro'}).waitFor();
   if(kind==='vente_pro'){const tools=p.getByRole('navigation',{name:'Outils de vente de mon activité'});assert.equal(await tools.getByRole('link').count(),4);assert.match(await tools.getByRole('link',{name:'Déposer une annonce'}).getAttribute('href'),/^\/vendre\?/);assert.match(await p.getByRole('button',{name:/^Vendues/}).innerText(),/1/);}
   else{const panel=p.getByTestId('native-pro-location-workspace');await panel.getByText('Renault Contrôle').waitFor();assert.equal(await panel.getByText('Hors compte').count(),0);await panel.getByRole('button',{name:'Mes contrats'}).click();await panel.getByText('Contrat n°24').waitFor();assert.equal(await panel.getByText('Contrat n°99').count(),0);assert.equal(await panel.getByRole('button',{name:'Créer un contrat'}).count(),0);if(process.env.QA_CAPTURE_DIR)await p.screenshot({path:`${process.env.QA_CAPTURE_DIR}/${name}-pro-location.png`});if(name==='chromium-390'){f.failFleet();await p.reload();await panel.getByRole('alert').filter({hasText:/Flotte indisponible/}).waitFor();assert.equal(await panel.getByText('Renault Contrôle').count(),0);}await panel.getByRole('link',{name:'Demandes et suivi des locations'}).click();await p.waitForURL(base+'/louer/tableau-bord-loueur');await p.getByRole('heading',{name:'Gestion des locations'}).waitFor();await p.getByRole('heading',{name:'Demande de location de contrôle'}).waitFor();assert(await p.getByRole('button',{name:'Enregistrer la réponse'}).isVisible());assert.match(await p.getByRole('link',{name:'Publier une annonce de location'}).getAttribute('href'),/type=location/);await screen(p);}
   await open(p,'/utilisateurs/abonnements-utilisateur');await p.getByRole('heading',{name:'Abonnements',exact:true}).waitFor();await p.getByRole('heading',{name:ALL_PLANS.find(x=>x.code==='garage_start').label,exact:true}).waitFor();assert.equal(await p.getByText('ia_fixture_hidden').count(),0);assert.equal(await p.locator('a[href^="/ia/abonnements"]').count(),0);await screen(p);await open(p,'/aide/dossier/55');await p.getByRole('heading',{name:'Dossier de contrôle'}).waitFor();await screen(p);assert(f.calls.some(([x])=>x==='support.myDetail'));assert(!f.calls.some(([x])=>/locationCreateContrat|createCheckout|createProfile|admin\./.test(x)));assert.deepEqual(f.errors,[]);await f.context.close();}
  console.log(name,'PASS native PRO distinct work launcher, all professional categories, owner work records, guest support and protected dossier, no mutation');
 }finally{await browser.close();}
}
