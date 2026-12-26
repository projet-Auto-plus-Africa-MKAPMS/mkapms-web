/** Deterministic production-style code splitting, localhost only. No account or real API. */
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {createServer} from 'node:http';
import {build} from 'esbuild';
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||'playwright');
const dir=await mkdtemp(join(process.cwd(),'qa-chunk-recovery-'));let server,browser;
try{
 await writeFile(join(dir,'entry.tsx'),`import React,{Suspense,lazy} from 'react';import {createRoot} from 'react-dom/client';import {BrowserRouter} from 'react-router-dom';import Boundary from '../client/src/components/UniversBoundary';const Fixture=lazy(()=>import('./fixtureLazy'));function RuntimeFailure(){throw new TypeError('Fixture runtime only');}createRoot(document.getElementById('root')!).render(<BrowserRouter><Boundary name="Fixture"><Suspense fallback={<p>Chargement</p>}>{location.pathname==='/runtime'?<RuntimeFailure/>:<Fixture/>}</Suspense></Boundary></BrowserRouter>);`);
 await writeFile(join(dir,'fixtureLazy.tsx'),`import React from 'react';export default function Fixture(){return <h1>Assistant fixture chargé</h1>;}`);
 await build({entryPoints:[join(dir,'entry.tsx')],bundle:true,splitting:true,jsx:'automatic',format:'esm',platform:'browser',outdir:join(dir,'assets'),entryNames:'entry',chunkNames:'chunks/[name]-[hash]',define:{'process.env.NODE_ENV':'"production"'}});
 server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://127.0.0.1');if(u.pathname.startsWith('/assets/')){res.setHeader('content-type','application/javascript');res.end(await readFile(join(dir,u.pathname)));return;}res.setHeader('content-type','text/html');res.end('<!doctype html><html lang="fr"><body><div id="root"></div><script type="module" src="/assets/entry.js"></script></body></html>');}catch{res.statusCode=404;res.end('Not found');}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const host='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 async function scenario(path,{failure}){
  const ctx=await browser.newContext({viewport:{width:390,height:844}});const p=await ctx.newPage();let loads=0,chunkRequests=0;
  await p.route('**/*',r=>{if(!r.request().url().startsWith(host+'/'))return r.abort();if(r.request().resourceType()==='document'&&r.request().url()===host+path)loads++;if(r.request().url().includes('/chunks/fixtureLazy-')){chunkRequests++;if(failure==='always'||failure==='first'&&chunkRequests===1)return r.fulfill({status:404,contentType:'text/plain',body:'Missing stale chunk'});}return r.continue();});
  await p.goto(host+path,{waitUntil:'domcontentloaded'}).catch(error=>{if(!String(error).includes('ERR_ABORTED'))throw error;});return {ctx,p,loads:()=>loads,requests:()=>chunkRequests};
 }
 const recovered=await scenario('/intelligences',{failure:'first'});await recovered.p.getByRole('heading',{name:'Assistant fixture chargé'}).waitFor();assert.equal(recovered.loads(),2);assert.equal(recovered.requests(),2);await recovered.ctx.close();
 const stalled=await scenario('/intelligences',{failure:'always'});await stalled.p.getByRole('button',{name:'Recharger la page'}).waitFor();for(let i=0;i<30&&stalled.loads()<2;i++)await new Promise(r=>setTimeout(r,50));await stalled.p.waitForTimeout(600);assert.equal(stalled.loads(),2);assert.equal(stalled.requests(),2);await stalled.p.getByRole('button',{name:'Recharger la page'}).click();await stalled.p.getByRole('button',{name:'Recharger la page'}).waitFor();for(let i=0;i<30&&stalled.loads()<3;i++)await new Promise(r=>setTimeout(r,50));await stalled.p.waitForTimeout(600);assert.equal(stalled.loads(),3);await stalled.ctx.close();
 const runtime=await scenario('/runtime',{failure:'none'});await runtime.p.getByRole('button',{name:'Réessayer'}).waitFor();await runtime.p.waitForTimeout(600);assert.equal(runtime.loads(),1);await runtime.p.getByRole('button',{name:'Réessayer'}).click();await runtime.p.getByRole('button',{name:'Réessayer'}).waitFor();assert.equal(runtime.loads(),1);await runtime.ctx.close();
 console.log('PASS actual lazy chunk: 404→automatic single reload→loaded; persistent 404 bounded, explicit reload; ordinary runtime error never auto-reloads.');
}finally{await browser?.close();if(server)await new Promise(resolve=>server.close(resolve));await rm(dir,{recursive:true,force:true});}
