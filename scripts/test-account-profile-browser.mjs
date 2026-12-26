/** Local fixture only. No real account, no network/production/database access. */
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||'playwright');
const base=process.env.QA_BASE_URL||'http://127.0.0.1:5189';
const origin=new URL(base).origin;
assert(['localhost','127.0.0.1'].includes(new URL(base).hostname));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
async function setup(authenticated,role='user'){
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'fr-FR'});
 await ctx.addInitScript(auth=>{if(auth)localStorage.setItem('mkapms_token','fixture-account-token');localStorage.setItem('mkapms_install_dismissed',String(Date.now()));},authenticated);
 const calls=[];let favorites=[{annonce:{id:42,status:'publiee',type:'location',segmentLocation:'professionnel',marque:'Fixture',modele:'Location',prix:'100',devise:'GNF'}},{annonce:{id:43,status:'archivee'}}],events=[];
 const p=await ctx.newPage();await p.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
 await p.route('**/api/trpc/**',async r=>{
  const u=new URL(r.request().url()),names=u.pathname.split('/api/trpc/')[1].split(','),inputs=JSON.parse(u.searchParams.get('input')||r.request().postData()||'{}');
  const results=names.map((method,i)=>{const a=inputs[i]?.json??inputs.json??inputs[i]??inputs;calls.push([method,a]);let json;
   if(method==='auth.me')json=authenticated?{id:101,name:'Utilisateur fixture',email:'fixture@example.invalid',role,accountType:role==='user'?'particulier':'professionnel'}:null;
   else if(method==='resilience.acces')json={open:true}; else if(method==='currency.rates')json={rates:{EUR:1},live:false};
   else if(method==='identity.mfa.status')json={activated:false}; else if(method==='identity.sessions.list')json=[]; else if(method==='identity.audit.recent')json=[];
   else if(method==='identity.changePassword')json={ok:true};
   else if(method==='dossiers.list')json=[{id:15,marque:'Fixture',modele:'Carnet',immatriculation:'QA-42'}];
   else if(method==='dossiers.events')json=events; else if(method==='dossiers.addEvent'){events.push({...a,id:1});json={ok:true};}
   else if(method==='documents.list')json=[];
   else if(method==='favoris.mine')json=favorites; else if(method==='favoris.set'){favorites=favorites.filter(x=>x.annonce.id!==a.annonceId);json={favori:false};}
   else if(method==='language.list')json=[{code:'fr',nameFr:'Français',nameNative:'Français'}];else if(method==='language.preferences.me')json={preferredLanguage:'fr'};
   else if(method==='smartEngine.myMemory')json=[{id:1,data:{annonceId:44,viewedAt:'2026-12-25'},createdAt:'2026-12-25'}];
   else if(method.toLowerCase().includes('list')||method.includes('notifications'))json=[];else return {error:{json:{message:'fixture unavailable',code:-32603,data:{code:'INTERNAL_SERVER_ERROR',httpStatus:500,path:method}}}};
   return {result:{data:{json}}};});
  await r.fulfill({contentType:'application/json',body:JSON.stringify(u.searchParams.get('batch')==='1'?results:results[0])});});return {ctx,p,calls};
}
try{
 const g=await setup(false);await g.p.goto(base+'/dossier-vehicule-numerique');await g.p.getByText('Votre espace personnel',{exact:true}).waitFor();assert(!g.calls.some(([m])=>m==='dossiers.list'));await g.ctx.close();
 const {ctx,p,calls}=await setup(true);await p.goto(base+'/parametres');await p.getByRole('link',{name:/Modifier le mot de passe/}).click();await p.getByRole('heading',{name:'Sécurité et connexion'}).waitFor();await p.getByLabel('Mot de passe actuel').fill('fixture-ancien');await p.getByLabel('Nouveau mot de passe',{exact:true}).fill('fixture-nouveau');await p.getByLabel('Confirmer le nouveau mot de passe').fill('fixture-nouveau');await p.getByRole('button',{name:'Changer mon mot de passe'}).click();await p.getByText('Mot de passe modifié par le serveur.').waitFor();assert(calls.some(([m,a])=>m==='identity.changePassword'&&a.currentPassword==='fixture-ancien'));assert(!calls.some(([m])=>m==='identity.mfa.enable'||m==='identity.mfa.setup'));
 await p.goto(base+'/dossier-vehicule-numerique');await p.getByRole('heading',{name:'Fixture Carnet'}).waitFor();await p.getByLabel('Objet').fill('Entretien fixture');await p.getByRole('button',{name:'Enregistrer l’événement'}).click();await p.getByText('Entretien fixture',{exact:true}).waitFor();assert(calls.some(([m,a])=>m==='dossiers.addEvent'&&a.dossierId===15));assert.equal(await p.getByText(/Peugeot/).count(),0);
 await p.goto(base+'/favoris');await p.getByText('Fixture Location',{exact:true}).waitFor();await p.getByText('Annonce indisponible',{exact:true}).waitFor();assert.equal(await p.getByText('Retirée privée').count(),0);assert.equal(await p.getByRole('link',{name:'Voir',exact:true}).getAttribute('href'),'/louer/pro/vehicule/42');await p.getByRole('button',{name:'Retirer',exact:true}).click();await p.getByText('Fixture Location',{exact:true}).waitFor({state:'hidden'});assert(calls.some(([m,a])=>m==='favoris.set'&&a.favori===false&&a.annonceId===42));
 await p.goto(base+'/historique-consultations');await p.getByText('Annonce n°44').waitFor();assert(!calls.some(([m])=>m==='annonces.get'));await ctx.close();console.log('PASS guest, real owner security, dossier creation event, rental favorite route and idempotent remove, consultation without artificial view.');
}finally{await browser.close();}
