/** Production static middleware + compiled UI, mocked API. Simulates launch URL;
 * does not claim a physical iOS home-screen installation. */
import assert from 'node:assert/strict';
import express from 'express';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {installFrontendStatic,intelligenceInstallHtml} from '../server/frontend-static.ts';
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||'playwright');
const dir=path.resolve('dist/public');
const template=await readFile(path.join(dir,'index.html'),'utf8');
assert.throws(()=>intelligenceInstallHtml('<head></head>'),/Identité d’installation/);
const app=express();installFrontendStatic(app,dir,path.resolve('public'));
app.get('*',(_req,res)=>res.type('html').send(template));
const server=app.listen(0,'127.0.0.1');
await new Promise(r=>server.once('listening',r));const base=`http://127.0.0.1:${server.address().port}`;
const iphone='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const assertIaHead=async(route)=>{
 const res=await fetch(base+route,{headers:{'user-agent':iphone}});assert.equal(res.status,200);assert.equal(res.headers.get('x-robots-tag'),'noindex');assert.match(res.headers.get('cache-control')||'',/no-cache/);const html=await res.text();
 assert.match(html,/<link rel="manifest" href="\/manifest-intelligence.webmanifest"/);assert.doesNotMatch(html,/<link rel="manifest" href="\/manifest.webmanifest"/);assert.match(html,/<meta name="apple-mobile-web-app-title" content="AL-HUDHUD·M"/);assert.match(html,/<link rel="apple-touch-icon" href="\/icon-intelligence-vitrine-v2-180.png"/);assert.match(html,/<title>AL-HUDHUD·M<\/title>/);assert.equal((html.match(/rel="manifest"/g)||[]).length,1);
};
try {
 for(const route of ['/intelligence','/intelligence/','/intelligence?installation=ios','/intelligence/connexion?next=%2Fintelligence','/intelligence/app/intelligence','/intelligence/app/intelligence/connexion'])await assertIaHead(route);
 for(const route of ['/','/connexion','/intelligences','/admin/intelligences','/b2b']){const res=await fetch(base+route,{headers:{'user-agent':iphone}});assert.equal(await res.text(),template,`${route} raw HTML unchanged`);}
 const main=await (await fetch(base+'/manifest.webmanifest')).json();assert.equal(main.start_url,'/');
 const manifest=await (await fetch(base+'/manifest-intelligence.webmanifest')).json();assert.equal(manifest.id,'/intelligence');assert.equal(manifest.start_url,'/intelligence');assert.equal(manifest.scope,'/intelligence');assert.equal(manifest.display,'standalone');assert.equal(manifest.orientation,'any');
 for(const [name,engine,viewport,ua] of [['chromium-phone',chromium,{width:390,height:844},iphone],['webkit-phone',webkit,{width:390,height:844},iphone],['webkit-tablet',webkit,{width:768,height:1024},iphone.replace('iPhone; CPU iPhone','iPad; CPU')]]){
  if(process.env.QA_ENGINE&&process.env.QA_ENGINE!==name)continue;
  const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage',...(process.env.QA_SINGLE_PROCESS?['--single-process','--no-zygote','--disable-gpu','--disable-gpu-sandbox','--use-gl=angle','--use-angle=swiftshader']:[])]}:{})});
  try{
   const context=await browser.newContext({viewport,userAgent:ua,locale:'fr-FR',hasTouch:true});await context.addInitScript(()=>{Object.defineProperty(navigator,'standalone',{value:true});sessionStorage.setItem('mkapms_public_welcome_seen_session_v2','1');});
   const page=await context.newPage();await page.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort());await page.route('**/api/trpc/**',async r=>{
    const u=new URL(r.request().url()),names=u.pathname.split('/api/trpc/')[1].split(',');const output=names.map(n=>({result:{data:{json:n==='auth.me'?null:n==='resilience.acces'?{open:true}:n==='intelligences.configStatus'?{etat:'available',nom:'AL-HUDHUD·M'}:n==='notifications.unreadCount'?0:[]}}}));await r.fulfill({contentType:'application/json',body:JSON.stringify(u.searchParams.get('batch')==='1'?output:output[0])});
   });
   // Start with the actual manifest URL, rather than a hard-coded landing page.
   await page.goto(base+manifest.start_url,{waitUntil:'domcontentloaded'});await page.getByTestId('assistant-native-conversation').waitFor({timeout:60000});assert.equal(new URL(page.url()).pathname,'/intelligence/app/intelligence');assert.equal(await page.locator('.mka-shared-layout').count(),0);assert.equal(await page.locator('link[rel=manifest]').getAttribute('href'),'/manifest-intelligence.webmanifest');assert.equal(await page.locator('link[rel=apple-touch-icon]').getAttribute('href'),'/icon-intelligence-vitrine-v2-180.png');assert.equal(await page.locator('link[rel=icon]').getAttribute('href'),'/icon-intelligence-vitrine-v2-192.png');
   await page.reload({waitUntil:'domcontentloaded'});await page.getByTestId('assistant-native-conversation').waitFor();assert.equal(new URL(page.url()).pathname,'/intelligence/app/intelligence');await context.close();console.log(`${name} PASS distinct IA launch (simulated), initial server metadata and reload`);
  }finally{await browser.close();}
 }
}finally{await new Promise(r=>server.close(r));}
