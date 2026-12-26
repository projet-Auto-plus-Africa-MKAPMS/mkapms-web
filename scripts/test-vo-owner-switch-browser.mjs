/** Local dev-server test harness exercising the actual auth, VO gate and review components. */
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {join,basename} from 'node:path';
const base=process.env.QA_BASE_URL||'http://127.0.0.1:5189',origin=new URL(base).origin;
assert(['127.0.0.1','localhost'].includes(new URL(base).hostname));
const tmp=await mkdtemp(join(process.cwd(),'client','qa-vo-owner-'));
let browser;
try{
 await writeFile(join(tmp,'index.html'),'<!DOCTYPE html><html lang="fr"><body><div id="root"></div><script type="module" src="./entry.tsx"></script></body></html>');
 await writeFile(join(tmp,'entry.tsx'),`import React from 'react'; import {createRoot} from 'react-dom/client';import {BrowserRouter} from 'react-router-dom';import {QueryClient,QueryClientProvider} from '@tanstack/react-query';import {httpBatchLink} from '@trpc/client';import superjson from 'superjson';import {trpc} from '../src/lib/trpc';import {AuthProvider,useAuth,getToken} from '../src/lib/auth';import VoProGate from '../src/components/VoProGate';import AvisPro from '../src/pages/pro/AvisPro';
const qc=new QueryClient();const client=trpc.createClient({links:[httpBatchLink({url:'/api/trpc',transformer:superjson,headers:()=>({authorization:'Bearer '+getToken()})})]});
function Harness(){const {login,logout}=useAuth();return <><button onClick={()=>login('owner-pro',{id:1,name:'Pro fixture',role:'pro',email:'p@example.invalid',accountType:'professionnel'})}>Pro fixture</button><button onClick={()=>login('owner-user',{id:2,name:'Particulier fixture',role:'user',email:'u@example.invalid',accountType:'particulier'})}>Particulier fixture</button><button onClick={logout}>Invité fixture</button><VoProGate><h1>Contenu VO habilité</h1></VoProGate><AvisPro/></>}
createRoot(document.getElementById('root')!).render(<trpc.Provider client={client} queryClient={qc}><QueryClientProvider client={qc}><AuthProvider><BrowserRouter><Harness/></BrowserRouter></AuthProvider></QueryClientProvider></trpc.Provider>);`);
 const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||'playwright');browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const p=await browser.newPage({viewport:{width:390,height:844}});p.on('pageerror',e=>console.error('pageerror',e.message));p.on('console',m=>{if(m.type()==='error')console.error('console',m.text());});const seen=[];await p.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
 let delayedSuggestion=null;
 await p.route('**/api/trpc/**',async r=>{
  const u=new URL(r.request().url()),names=u.pathname.split('/api/trpc/')[1].split(','),owner=r.request().headers().authorization?.replace('Bearer ','');
  const results=names.map(method=>{seen.push([owner,method]);let json;
   if(method==='voEspaces.acces')json=owner==='owner-pro'?{autorise:true,espace:'pro'}:{autorise:false,espace:'particulier'};
   else if(method==='reputationEngine.avisDeMesCibles')json={cibles:[],avis:[{id:owner==='owner-pro'?1:2,targetType:'user',ratingGlobal:5,status:'publie',comment:owner==='owner-pro'?'Avis propriétaire PRO':'Avis propriétaire Particulier',createdAt:'2026-12-25'}]};
   else if(method==='reputationEngine.suggestionReponse')json={reviewId:1,suggestion:'BROUILLON PRO SECRET FIXTURE',bases:[]};else json={ok:true};return {result:{data:{json}}};});
  if(names.includes('reputationEngine.suggestionReponse')){await new Promise(resolve=>delayedSuggestion=resolve);}if(owner==='owner-user')await new Promise(resolve=>setTimeout(resolve,300));
  try{await r.fulfill({contentType:'application/json',body:JSON.stringify(u.searchParams.get('batch')==='1'?results:results[0])});}catch{}
 });
 await p.goto(base+'/'+basename(tmp)+'/index.html');await p.waitForTimeout(500);await p.getByRole('heading',{name:'Espace VO professionnel'}).waitFor();await p.getByRole('button',{name:'Pro fixture'}).click();await p.getByRole('heading',{name:'Contenu VO habilité'}).waitFor();await p.getByText('« Avis propriétaire PRO »',{exact:true}).waitFor();await p.getByRole('button',{name:'Proposer une réponse'}).click();await p.waitForFunction(()=>true);for(let i=0;i<30&&!delayedSuggestion;i++)await new Promise(r=>setTimeout(r,25));assert(delayedSuggestion);
 await p.getByRole('button',{name:'Particulier fixture'}).click();await p.getByText('« Avis propriétaire PRO »',{exact:true}).waitFor({state:'hidden'});assert.equal(await p.getByRole('heading',{name:'Contenu VO habilité'}).count(),0);delayedSuggestion();await p.getByRole('heading',{name:'Espace VO professionnel'}).waitFor();await p.getByText('« Avis propriétaire Particulier »',{exact:true}).waitFor();assert.equal(await p.getByText('BROUILLON PRO SECRET FIXTURE',{exact:true}).count(),0);assert(seen.some(([o,m])=>o==='owner-user'&&m==='voEspaces.acces'));
 await p.getByRole('button',{name:'Invité fixture'}).click();await p.getByText('Votre espace personnel',{exact:true}).waitFor();assert.equal(await p.getByText('« Avis propriétaire Particulier »',{exact:true}).count(),0);console.log('PASS actual AuthProvider: PRO → Particulier → invité, gate closes before new verdict, delayed PRO suggestion never shown to next owner');
}finally{await browser?.close();await rm(tmp,{recursive:true,force:true});}
