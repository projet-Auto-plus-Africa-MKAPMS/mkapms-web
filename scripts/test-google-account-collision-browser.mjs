/** Actual existing login/recovery UI with synthetic Google callback error; no provider call. */
import assert from 'node:assert/strict';
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||'playwright');
const base=process.env.QA_BASE_URL||'http://127.0.0.1:5186',origin=new URL(base).origin;
assert(['127.0.0.1','localhost'].includes(new URL(base).hostname));
const engine=process.env.QA_ENGINE==='webkit'?webkit:chromium;
const browser=await engine.launch({headless:true,executablePath:engine===chromium?process.env.CHROMIUM_PATH:process.env.WEBKIT_PATH,...engine===chromium?{args:['--no-sandbox','--disable-dev-shm-usage']}:{}});
const prompt='Un compte existe déjà pour cette adresse. Connectez-vous avec vos identifiants habituels ou utilisez la récupération de compte vérifiée. Aucune liaison Google automatique n’a été effectuée.';
try{for(const width of (engine===webkit?[390]:[320,390,1440])){
 const ctx=await browser.newContext({viewport:{width,height:844},locale:'fr-FR'});const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
 await p.route('**/api/trpc/**',async r=>{const u=new URL(r.request().url()),names=u.pathname.split('/api/trpc/')[1].split(',');const result=names.map(method=>({result:{data:{json:method==='auth.googleConfig'?{clientId:'fixture.apps.googleusercontent.com',site:true,application:true}:method==='auth.me'?null:method==='resilience.acces'?{open:true}:method==='currency.rates'?{rates:{EUR:1},live:false}:[]}}}));await r.fulfill({contentType:'application/json',body:JSON.stringify(u.searchParams.get('batch')==='1'?result:result[0])});});
 await p.goto(base+'/connexion?google_erreur='+encodeURIComponent(prompt));await p.getByText(prompt,{exact:true}).waitFor();assert.equal(await p.getByRole('heading',{name:'Connexion',exact:true}).count(),1);
 await p.getByRole('button',{name:'Mot de passe oublié ?'}).click();await p.getByRole('heading',{name:'Mot de passe oublié',exact:true}).waitFor();assert.equal(await p.getByRole('button',{name:'Envoyer le lien de réinitialisation'}).isDisabled(),true);assert.equal(errors.length,0,errors.join(';'));console.log('PASS recovery prompt',width);await ctx.close();
}}finally{await browser.close();}
