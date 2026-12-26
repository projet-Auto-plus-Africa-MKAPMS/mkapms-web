/** Local browser fixtures only: no records, no publication and no external network. */
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||'playwright');
const base=process.env.QA_BASE_URL||'http://127.0.0.1:5189',origin=new URL(base).origin;
assert(['127.0.0.1','localhost'].includes(new URL(base).hostname));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
async function fixture(auth,role="pro"){
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'fr-FR'});
 await ctx.addInitScript(active=>{if(active)localStorage.setItem('mkapms_token','fixture-quality-token');localStorage.setItem('mkapms_install_dismissed',String(Date.now()));},auth);
 const p=await ctx.newPage(),calls=[];await p.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
 await p.route('**/api/trpc/**',async r=>{
  const u=new URL(r.request().url()),names=u.pathname.split('/api/trpc/')[1].split(','),inputs=JSON.parse(u.searchParams.get('input')||r.request().postData()||'{}');
  const results=names.map((method,i)=>{calls.push([method,inputs[i]?.json??inputs.json??inputs[i]??inputs]);let json;
   if(method==='auth.me')json=auth?{id:101,name:'Utilisateur fixture',email:'fixture@example.invalid',role,accountType:role==='pro'?'professionnel':'particulier'}:null;
   else if(method==='voEspaces.acces')json=role==='pro'?{autorise:true,espace:'pro'}:{autorise:false,espace:'particulier'};
   else if(method==='resilience.acces')json={open:true};else if(method==='currency.rates')json={rates:{EUR:1},live:false};
   else if(method==='annonces.mine')json=[{id:12,type:'vente',titre:'Fixture 12',status:'brouillon',pays:'GN',prix:'19000',devise:'GNF',kilometrage:123},{id:13,type:'vente',titre:'Fixture 13',status:'publiee',pays:'FR',prix:'900',devise:'EUR',kilometrage:321},{id:14,type:'location',titre:'Location privée',status:'publiee'}];
   else if(method==='reputationEngine.avisDeMesCibles')json={avis:[{id:1,targetType:'user',ratingGlobal:4,comment:'Avis fixture réel',responseText:null,createdAt:'2026-12-25',status:'publie'},{id:2,targetType:'user',ratingGlobal:4,responseText:'Réponse fixture',createdAt:'2026-12-25',status:'publie'},{id:3,targetType:'garage',ratingGlobal:4,responseText:null,createdAt:'2026-12-25',status:'publie'}],cibles:[]};
   else if(method==='disputes.mine')json=[{univers:'vente'},{univers:'garage'}];
   else if(method.toLowerCase().includes('list')||method.includes('notifications'))json=[];else return {error:{json:{message:'fixture unavailable',code:-32603,data:{code:'INTERNAL_SERVER_ERROR',httpStatus:500,path:method}}}};
   return {result:{data:{json}}};});
  await r.fulfill({contentType:'application/json',body:JSON.stringify(u.searchParams.get('batch')==='1'?results:results[0])});});return{ctx,p,calls};
}
try{
 const guest=await fixture(false);await guest.p.goto(base+'/garage/preparation-vente-v-o');await guest.p.getByText('Votre espace personnel',{exact:true}).waitFor();assert(!guest.calls.some(([m])=>m==='annonces.mine'));await guest.ctx.close();
 const locked=await fixture(true,'user');await locked.p.goto(base+'/vente/controle-qualite');await locked.p.getByRole('heading',{name:'Espace VO professionnel'}).waitFor();assert(!locked.calls.some(([m])=>m==='annonces.mine'));await locked.ctx.close();
 const {ctx,p,calls}=await fixture(true);
 for(const path of ['/garage/preparation-vente-v-o','/garage/preparation-vente-vo']){
  await p.goto(base+path);await p.getByRole('heading',{name:'Préparation à la vente d’un véhicule'}).waitFor();await p.getByLabel('Choisir une de mes annonces').selectOption('12');await p.getByText('19 000 GNF',{exact:true}).waitFor();assert.equal(await p.getByRole('link',{name:'Ouvrir l’éditeur de cette annonce'}).getAttribute('href'),'/vendre?edit=12');assert.equal(await p.getByText('0/5 point(s) déclaré(s) effectué(s)',{exact:true}).count(),1);await p.getByLabel('Lavage extérieur').selectOption('declare');await p.getByText('1/5 point(s) déclaré(s) effectué(s)',{exact:true}).waitFor();await p.getByLabel('Choisir une de mes annonces').selectOption('13');await p.getByText('0/5 point(s) déclaré(s) effectué(s)',{exact:true}).waitFor();await p.getByLabel('Choisir une de mes annonces').selectOption('12');await p.getByText('1/5 point(s) déclaré(s) effectué(s)',{exact:true}).waitFor();assert.equal(await p.getByRole('option',{name:/Location privée/}).count(),0);await p.getByRole('button',{name:'Réinitialiser seulement cette liste'}).click();await p.getByText('0/5 point(s) déclaré(s) effectué(s)',{exact:true}).waitFor();
 }
 for(const path of ['/vente/controle-qualite','/vente/centre-controle-qualite']){
  await p.goto(base+path);await p.getByRole('heading',{name:'Qualité et conformité de mes annonces'}).waitFor();await p.getByText('0/7 point(s) déclaré(s) effectué(s)',{exact:true}).waitFor();await p.getByLabel('Contrôle technique, si requis').selectOption('non_applicable');await p.getByText('1 non applicable(s)',{exact:true}).waitFor();assert.equal(await p.getByRole('button',{name:/Publier l’annonce|Valider publication/}).count(),0);
 }
 await p.goto(base+'/vente/qualite');await p.getByRole('heading',{name:'Qualité de mon activité vendeur'}).waitFor();await p.getByText('Avis du compte dans la liste reçue').waitFor();await p.getByText(/1 dossier\(s\) de vente/).waitFor();assert.equal(await p.getByText(/98\/100|Excellent|Premium/,{exact:true}).count(),0);assert.equal(await p.getByRole('link',{name:'Consulter et traiter les avis reçus'}).getAttribute('href'),'/pro/avis');
 await p.goto(base+'/pro/avis');await p.getByText('« Avis fixture réel »',{exact:true}).waitFor();
 assert(!calls.some(([m])=>m==='annonces.update'||m==='annonces.create'||m.startsWith('quality.')||m.startsWith('vo.')));await ctx.close();console.log('PASS guest, both quality routes + aliases, zero prechecked, owner selection/currency, no fake score, no mutation');
}finally{await browser.close();}
