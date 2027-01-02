/** Local compiled production HTML and API fixtures. No real credentials or writes. */
import assert from 'node:assert/strict';
import express from 'express';
import path from 'node:path';
import {readFile} from 'node:fs/promises';
import {installFrontendStatic,commandInstallHtml} from '../server/frontend-static.ts';
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||'playwright');
const dir=path.resolve('dist/public'),template=await readFile(path.join(dir,'index.html'),'utf8');
const app=express();installFrontendStatic(app,dir,path.resolve('public'));app.get('*',(_req,res)=>res.type('html').send(template));
const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base=`http://127.0.0.1:${server.address().port}`;
const ua='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const entry='/admin?app=command',auth='/admin/connexion',scope='/admin/app',scopedEntry=scope+entry,scopedAuth=scope+auth;
assert.throws(()=>commandInstallHtml('<head></head>'));
try{
 for(const route of [entry,auth+'?tab=register&next=%2F',auth,scopedAuth,scope+'/superadmin',scope+'/parametres']){
  const res=await fetch(base+route);assert.equal(res.status,200);assert.equal(res.headers.get('x-robots-tag'),'noindex');assert.match(res.headers.get('cache-control')||'',/no-cache/);const html=await res.text();assert.match(html,/rel="manifest" href="\/manifest-command.webmanifest"/);assert.match(html,/apple-mobile-web-app-title" content="MKA.P-MS COMMAND"/);assert.match(html,/apple-touch-icon" href="\/icon-command-private-180.png"/);assert.doesNotMatch(html,/rel="manifest" href="\/manifest.webmanifest"/);
 }
 for(const route of ['/','/admin','/connexion','/admin/intelligences','/superadmin'])assert.equal(await (await fetch(base+route)).text(),template);
 const manifest=await (await fetch(base+'/manifest-command.webmanifest')).json();assert.equal(manifest.start_url,entry);assert.equal(manifest.scope,'/admin');assert.equal(manifest.display,'standalone');assert.notEqual(manifest.id,(await (await fetch(base+'/manifest.webmanifest')).json()).id);
 for(const size of [180,192,512]){const r=await fetch(base+`/icon-command-private-${size}.png`);assert.equal(r.status,200);const b=Buffer.from(await r.arrayBuffer());assert.equal(b.readUInt32BE(16),size);assert.equal(b.readUInt32BE(20),size);}
 for(const [name,engine,viewport] of [['chromium-phone',chromium,{width:390,height:844}],['webkit-phone',webkit,{width:390,height:844}],['webkit-tablet',webkit,{width:768,height:1024}]]){
  if(process.env.QA_ENGINE&&process.env.QA_ENGINE!==name)continue;
  const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage',...(process.env.QA_SINGLE_PROCESS?['--single-process','--no-zygote','--disable-gpu']:[])]}:{})});
  try{
   const context=await browser.newContext({viewport,userAgent:ua,locale:'fr-FR',hasTouch:true});await context.addCookies(['mkapms_audience_v1','mkapms_search_metrics_v2'].map(name=>({name,value:'no',url:base})));await context.addInitScript(()=>{Object.defineProperty(navigator,'standalone',{value:true});sessionStorage.setItem('mkapms_public_welcome_seen_session_v2','1');});
   const page=await context.newPage();page.setDefaultTimeout(45000);let role=null;const reads=[],writes=[];const account=()=>({id:42,uid:42,name:'Compte local',email:'fixture@example.invalid',role,accountType:'particulier',country:'FR'});
   await page.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort());await page.route('**/api/**',r=>r.fulfill({contentType:'application/json',body:'{}'}));await page.route('**/api/trpc/**',r=>{const u=new URL(r.request().url()),names=u.pathname.split('/api/trpc/')[1].split(',');const rs=names.map(n=>{if(r.request().method()==='GET')reads.push(n);else writes.push(n);let json=[];if(n==='auth.me')json=role?account():null;else if(n==='auth.login'){const data=JSON.parse(r.request().postData()||'{}');const input=(data[0]??data).json??data;role=input.email==='user@example.invalid'?'user':'super_admin';json={token:'fixture-local',user:account()};}else if(n==='auth.logout'){role=null;json={ok:true};}else if(n==='resilience.acces')json={open:true};else if(n==='notifications.unreadCount')json=0;else if(n==='platform.status')json={maintenance:false};else if(n==='currency.rates')json={rates:{EUR:1},live:false};else if(n==='admin.stats')json={users:0,annonces:0,garages:0,subscriptions:0,payments:0,devis:0};else if(n==='admin.dashboard')json={caJour:0,caSemaine:0,caMois:0,caAnnee:0,commissionsMois:0,remboursementsMois:0,abonnementsActifs:0,nouveauxComptes:0,nouveauxParticuliers:0,nouveauxPros:0,vehiculesVendus:0,reservations:0,paiementsEnAttente:0,paiementsEchoues:0,litigesOuverts:0,kycEnAttente:0,annoncesEnAttente:0};else if(n==='admin.kpis')json={vente:{vendus:0,total:0,tauxConversion:0,panierMoyen:0},garage:{devisCrees:0,devisAcceptes:0,tauxAcceptation:0},location:{reservations:0},pieces:{commandes:0,boutiques:0,produits:0},livraison:{missions:0},afrique:{importations:0,paysActifs:[]}};else if(n==='admin.annoncesAll'||n==='admin.kpiRegister'||n==='annonces.list')json={items:[],total:0,rows:[]};return {result:{data:{json}}};});return r.fulfill({contentType:'application/json',body:JSON.stringify(u.searchParams.get('batch')==='1'?rs:rs[0])});});
   await page.goto(base+manifest.start_url);await page.getByRole('heading',{name:'MKA.P-MS COMMAND',exact:true}).waitFor();assert.equal(await page.getByTestId('command-navigation').count(),0);assert(!reads.some(n=>n.startsWith('admin.')||n.startsWith('intelligences.')));assert.equal(await page.locator('link[rel=manifest]').getAttribute('href'),'/manifest-command.webmanifest');
   await page.getByRole('link',{name:'Connexion',exact:true}).click();await page.waitForURL(base+scopedAuth);await page.getByTestId('native-auth-brand-command').waitFor();assert.equal(await page.getByRole('button',{name:'Créer mon compte'}).count(),0);
   for(const inset of [0,24,47,59]){
    const rect=await page.locator('.mka-auth-page[data-native-auth="command"]').evaluate((el,n)=>{el.style.setProperty('--mka-auth-safe-top',n+'px');const r=el.querySelector('.mka-dedicated-auth-back').getBoundingClientRect(),box=el.getBoundingClientRect();return {top:r.top-box.top,absoluteTop:r.top,bottom:r.bottom,h:r.height,vh:innerHeight};},inset);
    assert(Math.abs(rect.top-Math.max(22,inset+8))<=2&&rect.absoluteTop>=0&&rect.bottom<=rect.vh+1&&rect.h>=44,JSON.stringify({inset,rect}));
   }
   await page.locator('.mka-auth-page[data-native-auth="command"]').evaluate(el=>el.style.removeProperty('--mka-auth-safe-top'));
   await page.goto(base+auth+'?tab=register&next=%2F');await page.getByRole('heading',{name:'Connexion',exact:true}).waitFor();assert.equal(await page.getByRole('button',{name:'Créer mon compte'}).count(),0);
   const login=async email=>{await page.getByLabel('Adresse email').fill(email);await page.getByLabel('Mot de passe',{exact:true}).fill('fixture-only');await page.getByRole('button',{name:'Se connecter',exact:true}).click();await page.waitForURL(base+scopedEntry);};
   await login('user@example.invalid');await page.getByText('Ce compte ne dispose pas de l’accès autorisé à cet espace.').waitFor();assert.equal(await page.getByTestId('command-navigation').count(),0);assert(!reads.some(n=>n.startsWith('admin.')||n.startsWith('intelligences.')));
   await page.getByRole('button',{name:'Changer de compte',exact:true}).click();await page.waitForURL(base+scopedAuth);await login('pdg@example.invalid');await page.getByRole('heading',{name:'Back-office',exact:true}).waitFor();await page.getByTestId('command-navigation').waitFor();assert.equal(await page.locator('.mka-shared-layout').count(),0);
   await page.reload();await page.getByTestId('command-navigation').waitFor();assert.equal(await page.locator('link[rel=manifest]').getAttribute('href'),'/manifest-command.webmanifest');
   for(const [label,canonical] of [['Rubriques','/superadmin'],['Réglages','/parametres']]){
    const target=scope+canonical,dock=page.getByTestId('command-navigation');
    const link=dock.getByRole('link',{name:label,exact:true});
    assert.equal(await link.getAttribute('href'),target);
    await link.click();await page.waitForURL(base+target);await dock.waitFor();
    await page.reload();await dock.waitFor();assert.equal(await page.locator('link[rel=manifest]').getAttribute('href'),'/manifest-command.webmanifest');
    assert.equal(await page.locator('.mka-shared-layout').count(),0);
   }
   await page.getByTestId('command-navigation').getByRole('link',{name:'Accueil COMMAND',exact:true}).click();
   await page.waitForURL(base+scope+'/admin');await page.getByRole('heading',{name:'Back-office',exact:true}).waitFor();assert.equal(context.pages().length,1);
   await page.getByRole('button',{name:'Déconnexion',exact:true}).click();await page.waitForURL(base+scopedAuth);await page.getByTestId('native-auth-brand-command').waitFor();assert.equal(await page.getByTestId('command-navigation').count(),0);
   assert(writes.every(n=>n==='auth.login'||n==='auth.logout'||n==='permissionEngine.logDenied'||n.startsWith('analytics.')),JSON.stringify(writes));
   // Separate freshly installed MAIN: not a COMMAND instance even though
   // display mode is identical. A public browser does not gain private chrome.
   const mainPage=await context.newPage();await mainPage.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort());await mainPage.route('**/api/trpc/**',r=>{const u=new URL(r.request().url());const rows=u.pathname.split('/api/trpc/')[1].split(',').map(n=>({result:{data:{json:n==='auth.me'?null:n==='resilience.acces'?{open:true}:n==='notifications.unreadCount'?0:[]}}}));return r.fulfill({contentType:'application/json',body:JSON.stringify(u.searchParams.get('batch')==='1'?rows:rows[0])});});
   await mainPage.goto(base+'/');await mainPage.locator('.mka-shared-layout').waitFor();assert.equal(await mainPage.locator('link[rel=manifest]').getAttribute('href'),'/manifest.webmanifest');assert.equal(await mainPage.getByTestId('command-navigation').count(),0);
   await mainPage.goto(base+'/connexion');await mainPage.getByRole('heading',{name:'Connexion',exact:true}).waitFor();assert.equal(await mainPage.getByTestId('native-auth-brand-command').count(),0);
   await context.close();console.log(name+' PASS scoped COMMAND install, guest, user refused, PDG, reload and logout, fresh MAIN unchanged (synthetic)');
  }finally{await browser.close();}
 }
}finally{await new Promise(r=>server.close(r));}
