/** Local-only tRPC fixtures; no real user, database, password, TOTP or secret. */
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||'playwright');
const base=process.env.QA_BASE_URL||'http://127.0.0.1:5189',origin=new URL(base).origin;
assert(['127.0.0.1','localhost'].includes(new URL(base).hostname));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'fr-FR'});
await ctx.addInitScript(()=>{localStorage.setItem('mkapms_token','fixture-register-token');localStorage.setItem('mkapms_install_dismissed',String(Date.now()));});
const p=await ctx.newPage();let active=false;let calls=[];
await p.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
await p.route('**/api/trpc/**',async r=>{
 const u=new URL(r.request().url()),names=u.pathname.split('/api/trpc/')[1].split(','),inputs=JSON.parse(u.searchParams.get('input')||r.request().postData()||'{}');
 const results=names.map((method,i)=>{const a=inputs[i]?.json??inputs.json??inputs[i]??inputs;calls.push([method,a]);let json;
  const error=()=>({error:{json:{message:'fixture rejected',code:-32600,data:{code:'BAD_REQUEST',httpStatus:400,path:method}}}});
  if(method==='auth.me')json={id:101,name:'Utilisateur fixture',email:'fixture@example.invalid',role:'user',accountType:'particulier'};
  else if(method==='resilience.acces')json={open:true};else if(method==='currency.rates')json={rates:{EUR:1},live:false};
  else if(method==='identity.mfa.status')json={activated:active};else if(method==='identity.sessions.list'||method==='identity.audit.recent')json=[];
  else if(method==='identity.mfa.setup')json={secret:'FIXTURE-KEY-NOT-REAL',backupCodes:['FIXTURE-BACKUP-1','FIXTURE-BACKUP-2'],otpauth:'fixture'};
  else if(method==='identity.mfa.enable'){if(a.code!=='123456')return error();active=true;json={ok:true};}
  else if(method==='identity.mfa.disable'){if(a.currentPassword!=='fixture-good-password')return error();active=false;json={ok:true};}
  else if(method.toLowerCase().includes('list')||method.includes('notifications'))json=[];else return error();
  return {result:{data:{json}}};});
 await r.fulfill({contentType:'application/json',body:JSON.stringify(u.searchParams.get('batch')==='1'?results:results[0])});});
try{
 await p.goto(base+'/utilisateurs/securite-utilisateur?section=mfa');await p.getByText('Registre Identity : aucune configuration enregistrée',{exact:true}).waitFor();await p.getByRole('heading',{name:/ne protège pas encore toute connexion MAIN/}).waitFor();
 assert(!calls.some(([m])=>['identity.mfa.setup','identity.mfa.enable','identity.mfa.disable'].includes(m)));
 await p.getByRole('button',{name:'Gérer la configuration du registre Identity'}).click();await p.getByRole('button',{name:'Préparer la configuration Identity'}).click();await p.getByText('FIXTURE-KEY-NOT-REAL',{exact:true}).waitFor();
 assert(!active);assert(!calls.some(([m])=>m==='identity.mfa.enable'));const enable=p.getByRole('button',{name:'Vérifier le code et activer dans le registre'});assert(await enable.isDisabled());
 await p.getByLabel('Code à six chiffres de mon application').fill('000000');assert(await enable.isDisabled());await p.getByLabel('J’ai conservé mes codes de secours en lieu sûr.').check();await enable.click();await p.getByText(/Code non validé/).waitFor();assert(!active);
 await p.getByLabel('Code à six chiffres de mon application').fill('123456');await enable.click();await p.getByText('Registre Identity : configuration enregistrée',{exact:true}).waitFor();assert(active);assert.equal(await p.getByText('FIXTURE-KEY-NOT-REAL',{exact:true}).count(),0);
 const storage=await p.evaluate(()=>JSON.stringify({...localStorage,...sessionStorage}));assert(!storage.includes('FIXTURE-KEY-NOT-REAL')&&!storage.includes('FIXTURE-BACKUP-1'));
 await p.getByRole('button',{name:'Gérer la configuration du registre Identity'}).click();const disable=p.getByRole('button',{name:'Désactiver dans le registre Identity'});await p.getByLabel('Mot de passe actuel pour désactiver le registre').fill('fixture-bad-password');assert(await disable.isDisabled());await p.getByLabel('Je confirme la désactivation de la configuration du registre Identity.').check();await disable.click();await p.getByText(/Désactivation non confirmée/).waitFor();assert(active);
 await p.getByLabel('Mot de passe actuel pour désactiver le registre').fill('fixture-good-password');await disable.click();await p.getByText('Registre Identity : aucune configuration enregistrée',{exact:true}).waitFor();assert(!active);
 assert.equal(calls.filter(([m])=>m==='identity.mfa.enable').length,2);assert.equal(calls.filter(([m])=>m==='identity.mfa.disable').length,2);console.log('PASS fixture MFA setup, explicit consent, wrong and valid code, confirmation/password disable, no secret persistence');
}finally{await ctx.close();await browser.close();}
