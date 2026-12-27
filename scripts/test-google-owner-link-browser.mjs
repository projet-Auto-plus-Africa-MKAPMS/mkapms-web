/** Actual owner security UI; provider and all tRPC traffic local synthetic only. */
import assert from 'node:assert/strict';
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||'playwright');
const base=process.env.QA_BASE_URL||'http://127.0.0.1:5186',origin=new URL(base).origin;
assert(['127.0.0.1','localhost'].includes(new URL(base).hostname));const engine=process.env.QA_ENGINE==='webkit'?webkit:chromium;
const browser=await engine.launch({headless:true,executablePath:engine===chromium?process.env.CHROMIUM_PATH:process.env.WEBKIT_PATH,...engine===chromium?{args:['--no-sandbox','--disable-dev-shm-usage']}:{}});
try{for(const width of (engine===webkit?[390]:[320,390,768,1440])){
 let enabled=false,linked=false,linkCalls=0;const ctx=await browser.newContext({viewport:{width,height:844},locale:'fr-FR'});
 await ctx.addInitScript(()=>{localStorage.setItem('mkapms_token','owner-fixture-token');localStorage.setItem('mkapms_install_dismissed',String(Date.now()));let cb;window.google={accounts:{id:{initialize(o){cb=o.callback;},renderButton(el){const b=document.createElement('button');b.type='button';b.textContent='Fixture bouton officiel Google';b.onclick=()=>cb({credential:'fixture-signed-google-credential'});el.append(b);}}}};});
 const p=await ctx.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));await p.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());await p.route('**/api/trpc/**',async r=>{
  const u=new URL(r.request().url()),names=u.pathname.split('/api/trpc/')[1].split(','),inputs=JSON.parse(u.searchParams.get('input')||r.request().postData()||'{}');const result=names.map((method,i)=>{const a=inputs[i]?.json??inputs.json??inputs[i]??inputs;let json;
   if(method==='auth.me')json={id:101,name:'Utilisateur fixture',email:'fixture@example.invalid',role:'user',accountType:'particulier',emailVerified:true,googleLinked:linked,twoFactorEnabled:true};
   else if(method==='auth.googleConfig')json={clientId:'fixture.apps.googleusercontent.com',site:true,application:true,ownerLink:enabled};
   else if(method==='auth.connectGoogle'){linkCalls++;assert.deepEqual(a,{idToken:'fixture-signed-google-credential',password:'fixture-fresh-password',mfaCode:'123456'});linked=true;json={ok:true,linked:true,alreadyLinked:false};}
   else if(method==='identity.mfa.status')json={activated:true};else if(method==='resilience.acces')json={open:true};else if(method==='currency.rates')json={rates:{EUR:1},live:false};else json=[];
   return {result:{data:{json}}};});await r.fulfill({contentType:'application/json',body:JSON.stringify(u.searchParams.get('batch')==='1'?result:result[0])});});
 await p.goto(base+'/utilisateurs/securite-utilisateur?section=google-link');await p.getByText('Liaison Google indisponible sur ce portail.',{exact:false}).waitFor();assert.equal(await p.getByRole('button',{name:'Préparer la liaison Google'}).count(),0);
 enabled=true;await p.reload();const form=p.locator('#google-link');await form.getByRole('button',{name:'Préparer la liaison Google'}).waitFor();assert(await form.getByRole('button',{name:'Préparer la liaison Google'}).isDisabled());assert(await form.evaluate(e=>e.scrollWidth-e.clientWidth)<=2);
 await form.getByLabel('Mot de passe actuel pour relier Google').fill('fixture-fresh-password');await form.getByLabel('Code de vérification ou de secours (si activé)').fill('123456');await form.getByLabel('Je confirme vouloir relier mon propre compte Google à mon compte actuel.').check();await form.getByRole('button',{name:'Préparer la liaison Google'}).click();await form.getByRole('button',{name:'Fixture bouton officiel Google'}).click();await form.getByText('Compte Google déjà relié.',{exact:true}).waitFor();assert.equal(linkCalls,1);
 const storage=await p.evaluate(()=>JSON.stringify({...localStorage,...sessionStorage}));assert.doesNotMatch(storage,/fixture-fresh-password|fixture-signed-google-credential|123456/);assert.equal(errs.length,0,errs.join(';'));console.log('PASS',width,'owner-only link unavailable / approved browser / explicit consent / MFA / no secret persistence');await ctx.close();
}}finally{await browser.close();}
