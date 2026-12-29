/** Real compiled APP and existing catalogues. Synthetic account/provider; no payment or external request. */
import assert from 'node:assert/strict';
import {ALL_PLANS} from '../shared/plans.ts';
import {IA_PRODUCT_CATALOG} from '../server/ia-commerce/catalog.ts';
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||'playwright');
const base=process.env.QA_BASE_URL||'http://127.0.0.1:5323';assert.equal(new URL(base).hostname,'127.0.0.1');
const catalog=IA_PRODUCT_CATALOG.filter(p=>p.active).map(p=>({...p,meta:p.metadata}));
const monthly=catalog.find(p=>p.meta?.kind==='abonnement'&&p.meta.audience==='professionnel'&&p.meta.periodiciteLabel==='mensuel');
assert(monthly);const activePlan={id:99,userId:1,category:'ia_abonnement',planCode:monthly.code,status:'active',currentPeriodEnd:new Date(Date.now()+3600000).toISOString()};
const proSub={id:80,userId:1,category:'pro_subscription',planCode:'garage_start',stripeSubscriptionId:'sub_fixture',status:'active',currentPeriodEnd:new Date(Date.now()+3600000).toISOString(),amount:'29',currency:'EUR'};
const variants=[['grandpublic','user'],['pro','pro'],['intelligence','user'],['investor','user'],['command','super_admin'],[null,'user']];
const ua='Mozilla/5.0 (Linux; Android 15; wv) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36';
for(const [engine,engineName,width] of [[chromium,'chromium-mobile',Number(process.env.QA_WIDTH||390)],[webkit,'webkit-mobile',Number(process.env.QA_WIDTH||390)]]){
 if(process.env.QA_ENGINE&&process.env.QA_ENGINE!==engineName)continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']}: {})});
 try{
 for(const [variant,role] of variants){
  const context=await browser.newContext({viewport:{width,height:844},locale:'fr-FR',userAgent:ua+(variant?` MKAPMSApp/1.7.10 (${variant})`:''),reducedMotion:'reduce'}),page=await context.newPage(),calls=[];
  await page.addInitScript(()=>{localStorage.setItem('mkapms_token','fixture-owner');localStorage.setItem('mkapms_install_dismissed',String(Date.now()));localStorage.setItem('mkapms_currency','EUR');});
  await page.route('**/*',route=>route.request().url().startsWith(base+'/')?route.continue():route.abort());
  await page.route('**/api/trpc/**',async route=>{
   const u=new URL(route.request().url()),ns=u.pathname.split('/api/trpc/')[1].split(','),input=JSON.parse(u.searchParams.get('input')||route.request().postData()||'{}');
   const result=ns.map((proc,i)=>{
    const arg=input[i]?.json??input.json??{};calls.push([proc,arg,route.request().method()]);let json;
    if(proc==='auth.me')json={id:1,name:'Fixture',role,accountType:role==='pro'?'professionnel':'particulier',email:'fixture@example.invalid'};
    else if(proc==='resilience.acces')json={open:true};else if(proc==='currency.rates')json={rates:{EUR:1},live:false};
    else if(proc==='iaCommerce.catalog')json=catalog;else if(proc==='iaCommerce.mine')json=[activePlan];
    else if(proc==='iaCommerce.walletMine')json={balance:13,ledger:[]};
    else if(proc==='abonnements.listPlans')json=ALL_PLANS;else if(proc==='abonnements.mine')json=[proSub,activePlan];
    else if(proc==='abonnements.cancelRenewal')json={status:'scheduled',cancelAt:'2030-01-01T00:00:00.000Z'};
    else if(proc==='iaCommerce.checkoutAbonnement'||proc==='abonnements.createCheckout')json={url:'/paiement/simulation?payment=999',configured:false,paymentId:999};
    else if(proc==='annonces.mine')json=[];else if(proc==='meta.legal')json=null;else if(proc==='notifications.unreadCount')json=0;
    else if(proc==='modules.list')json=[];
    else if(proc==='pieces.catalog')json=arg.brandsOnly?{brands:[]}:{total:1,items:[{id:12345,nom:'PIÈCE FIXTURE',referenceOem:'TEST-OE',condition:'neuf',prixHt:'10.01',currency:'EUR',shopId:1,stockDisponible:5,photoUrl:null}]};
    else if(proc==='pieces.verifierPanier')json=[{catalogId:12345,nom:'PIÈCE FIXTURE',prixHt:'10.01',currency:'EUR',disponible:5,active:true}];
    else if(proc==='pieces.estimateLivraison')json={totalPoidsKg:1,maxDimensionCm:10,options:[{type:'moto',label:'Moto',prix:12.99,eligible:true}],vehiculePropose:'moto'};
    else return {error:{json:{message:'fixture unavailable',code:-32603,data:{code:'INTERNAL_SERVER_ERROR',httpStatus:500,path:proc}}}};
    return {result:{data:{json}}};
   });await route.fulfill({contentType:'application/json',body:JSON.stringify(u.searchParams.get('batch')==='1'?result:result[0])});
  });
  await page.goto(base+'/ia/abonnements?audience=professionnel',{waitUntil:'domcontentloaded'});
  await page.getByTestId('ia-tier-card').first().waitFor({timeout:30000});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'IA horizontal overflow');
  const activeCard=page.getByTestId('ia-tier-card').filter({has:page.getByRole('heading',{name:monthly.meta.tier,exact:true})});await activeCard.getByRole('button',{name:'Mensuel',exact:true}).click();const active=page.getByTestId('ia-choose-'+monthly.code);await active.filter({hasText:'Abonnement actif'}).waitFor();assert(await active.isDisabled());
  if(variant){
   const c=page.locator('[data-testid^="ia-choose-"]');assert(await c.count()>1);for(const button of await c.all())assert(await button.isDisabled());
   assert(await page.getByText('Vos accès déjà actifs et unités existantes restent utilisables. Les achats numériques ne sont pas disponibles dans cette application.',{exact:true}).isVisible());
   assert(await page.getByRole('button',{name:'Essai gratuit (3 jours)',exact:true}).isEnabled());
  }else {const nonActive=page.locator('[data-testid^="ia-choose-"]').filter({hasText:'Choisir cette formule'}).first();await nonActive.waitFor();assert(await nonActive.isEnabled());await nonActive.click();await page.getByText('Le paiement est momentanément indisponible. Aucun abonnement n’a été activé.',{exact:true}).waitFor();assert.equal(calls.filter(x=>x[0]==='iaCommerce.checkoutAbonnement').length,1);}
  if(variant==='intelligence'){
   await page.goto(base+'/ia/abonnements/automobile');await page.waitForURL(base+'/ia/abonnements');await page.getByTestId('ia-tier-card').first().waitFor();
   assert.equal(await page.locator('[data-ia-catalog-scope="automobile"],.mka-shared-layout,[data-assistant-flottant],.mka-native-portal-header .mka-header-brand').count(),0);
   assert.equal(await page.getByRole('button',{name:'Automobile (add-on)',exact:true}).count(),0);
   assert.equal(await page.locator('a[href="/ia/abonnements/automobile"]').count(),0);
  }
  await page.goto(base+'/utilisateurs/portefeuille-ia');await page.getByText('unités AL-HOUDOUD·M',{exact:true}).waitFor({timeout:30000});assert(await page.getByText('13',{exact:true}).isVisible());
  if(variant){const packs=page.getByRole('button',{name:'Achat numérique non disponible dans cette application.',exact:true});assert(await packs.count()>0);for(const b of await packs.all())assert(await b.isDisabled());}
  await page.goto(base+'/abonnements?categorie=garage&offre=garage_start');const offer=page.getByTestId('subscribe-btn-garage_start');await offer.waitFor({timeout:30000});assert.equal(await offer.isDisabled(),!!variant);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'catalogue horizontal overflow');
  if(variant){
   const purchases=calls.filter(x=>/^(iaCommerce\.checkoutAbonnement|abonnements\.createCheckout|abonnements\.openPortal)$/.test(x[0]));assert.equal(purchases.length,0);
   await page.goto(base+'/utilisateurs/abonnements-utilisateur');const cancel=page.getByRole('button',{name:'Arrêter le renouvellement',exact:true});await cancel.waitFor({timeout:30000});assert.equal(await page.getByRole('button',{name:'Gérer mon abonnement récurrent',exact:true}).count(),0);assert(await page.getByText('Actif',{exact:true}).count()>0);await cancel.click();assert.equal(calls.filter(x=>x[0]==='abonnements.cancelRenewal').length,0);await page.getByRole('button',{name:'Confirmer la résiliation en fin de période',exact:true}).click();await page.getByText(/Le prestataire confirme l’arrêt du renouvellement/).waitFor();assert.deepEqual(calls.filter(x=>x[0]==='abonnements.cancelRenewal').map(x=>x[1]),[{subscriptionId:80,confirmEndOfPeriod:true}]);
  }
  await page.goto(base+'/pieces');await page.getByText('PIÈCE FIXTURE',{exact:true}).first().waitFor({timeout:30000});assert.equal(await calls.filter(x=>x[0]==='pieces.catalog').length>0,true);
  await context.close();console.log(engineName,variant??'web','PASS entitlement, digital plans/credit actions, renewal cancel-only fixture and physical catalogue');
 }
 }finally{await browser.close();}
}
