/** Local fixture only, no real account, no production or external network. */
import { mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createServer } from 'node:http';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const { chromium } = await import(process.env.PLAYWRIGHT_ENTRY || 'playwright');
process.env.DATABASE_URL='postgresql://test:test@127.0.0.1:1/documents_fixture_test';
const { proAccountRouter } = await import('../server/pro-account/index.ts');
const realSchema=proAccountRouter._def.procedures.save._def.inputs[0];
const pdf=Buffer.from('%PDF-1.7\n'+ 'TEST-DOCUMENT-'.repeat(100)+'\n%%EOF');
const url='data:application/pdf;base64,'+pdf.toString('base64');
const dir=resolve('.documents-pro-browser-fixture');mkdirSync(dir,{recursive:true});
writeFileSync(join(dir,'auth.ts'),`export const getToken=()=>"fixture-token";export const useAuth=()=>({user:{id:123,name:"Fixture Pro",role:"pro",accountType:"professionnel"},isSessionLoading:false});`);
writeFileSync(join(dir,'trpc.ts'),`import {useSyncExternalStore} from 'react';
const url=${JSON.stringify(url)};let v=0;const listeners=new Set<()=>void>();const emit=()=>{v++;listeners.forEach(l=>l());}; const sub=(l:()=>void)=>{listeners.add(l);return()=>listeners.delete(l);};
let app:any={professionCode:'garage',countryCode:'FR',status:'brouillon',paymentStatus:'non_requis',documents:[],moduleCodes:[],updatedAt:new Date().toISOString()};
const proDocs=[{id:2,type:'kbis',label:'KBIS récent',fileName:'recent.pdf',fileUrl:url,status:'envoye',createdAt:'2026-12-24',fileSize:1111},{id:1,type:'kbis',label:'Ancien KBIS',fileName:'ancien.pdf',fileUrl:url,status:'envoye',createdAt:'2026-12-20',fileSize:1000}];
const payloads:any[]=[];(window as any).fixture={payloads, get app(){return app}};
const q=(group:string,name:string)=>()=>{useSyncExternalStore(sub,()=>v);let data:any;
if(group==='proAccount')data=name==='mine'?app:name==='requirements'?{requiredDocs:['Justificatif PDF fixture'],requiredFields:[],registrationLabel:'Immatriculation'}:null;
if(group==='pro')data=name==='listDocuments'?proDocs:null;
if(group==='kyc')data={profile:{status:'en_cours'},documents:[{id:8,docType:'piece_identite',fileName:'KYC fixture.pdf',fileUrl:url,uploadedAt:'2026-12-23',sizeBytes:500}]};
if(group==='documents')data=[{id:5,title:'Coffre fixture',category:'facture',fileUrl:url,fileName:'coffre.pdf',createdAt:'2026-12-23',sizeBytes:1234}];
if(group==='editions')data=[{id:9,reference:'FAC-TEST',typeCode:'facture',status:'brouillon',createdAt:'2026-12-23',storageKey:null}];
return {data,isLoading:false,isError:false,refetch:async()=>({data})};};
const mutation=(group:string,name:string)=>(opts:any={})=>({isPending:false,isError:false,mutateAsync:async(input:any)=>{if(group==='proAccount'&&name==='save'){payloads.push(input);const r=await fetch('/fixture/save',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(input)});if(!r.ok)throw Error('Schema refuse');app={...app,...input,documents:input.documents,updatedAt:new Date().toISOString()};emit();opts.onSuccess?.(app);return app;} return {ok:true};}});
const group=(g:string)=>new Proxy({}, {get:(_t,n:string)=>({useQuery:q(g,n),useMutation:mutation(g,n)})});export const trpc={proAccount:group('proAccount'),pro:group('pro'),kyc:group('kyc'),documents:group('documents'),documentOs:{documents:group('editions')}};`);
writeFileSync(join(dir,'entry.tsx'),`import React from 'react';import {createRoot} from 'react-dom/client';import {BrowserRouter,Routes,Route} from 'react-router-dom';import DossierPro from '../client/src/pages/pro/DossierPro';import CentreDocuments from '../client/src/pages/CentreDocuments';import {DocumentsPro} from '../client/src/pages/EspacePro';createRoot(document.getElementById('root')!).render(<BrowserRouter><Routes><Route path='/pro/dossier' element={<DossierPro/>}/><Route path='/documents' element={<CentreDocuments/>}/><Route path='/espace-pro' element={<DocumentsPro activity='vente_pro'/>}/></Routes></BrowserRouter>);`);
await build({entryPoints:[join(dir,'entry.tsx')],bundle:true,outfile:join(dir,'ui.js'),platform:'browser',format:'esm',define:{'process.env.NODE_ENV':'"test"'},plugins:[{name:'fixture',setup(b){b.onResolve({filter:/\/lib\/trpc$/},()=>({path:join(dir,'trpc.ts')}));b.onResolve({filter:/\/lib\/auth$/},()=>({path:join(dir,'auth.ts')}));}}]});
const server=createServer((req,res)=>{if(req.url==='/ui.js'){res.setHeader('content-type','text/javascript; charset=utf-8');return res.end(readFileSync(join(dir,'ui.js')));}if(req.url==='/api/upload'){req.resume();res.setHeader('content-type','application/json');return res.end(JSON.stringify({files:[{url,originalName:'fixture.pdf',size:pdf.length,mimeType:'application/pdf'}]}));}if(req.url==='/fixture/save'){const chunks=[];req.on('data',c=>chunks.push(c));req.on('end',()=>{const parsed=realSchema.safeParse(JSON.parse(Buffer.concat(chunks).toString()));res.statusCode=parsed.success?200:400;if(!parsed.success)console.error(parsed.error.issues);res.end(JSON.stringify({ok:parsed.success}));});return;}res.setHeader('content-type','text/html; charset=utf-8');res.end('<!doctype html><html lang="fr"><meta name="viewport" content="width=device-width, initial-scale=1"><body><div id="root"></div><script type="module" src="/ui.js"></script></body></html>');});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
try{
 for(const viewport of [{width:390,height:844},{width:1440,height:1000}]){
  const page=await browser.newPage({viewport,acceptDownloads:true});page.setDefaultTimeout(8000);const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});await page.goto(base+'/pro/dossier?metier=garage&pays=FR');
  await page.getByText('Justificatif PDF fixture',{exact:true}).waitFor();await page.locator('input[type="file"]').first().setInputFiles({name:'fixture.pdf',mimeType:'application/pdf',buffer:pdf});await page.getByText('À ENREGISTRER',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Enregistrer sans transmettre'}).click();await page.getByText('ENREGISTRÉ',{exact:true}).waitFor();assert.equal(await page.evaluate(()=>window.fixture.payloads[0].documents[0].url),url);const d=page.waitForEvent('download');await page.getByRole('button',{name:'Télécharger',exact:true}).click();const downloaded=await d;assert.deepEqual(readFileSync(await downloaded.path()),pdf);
  await page.evaluate(()=>history.pushState(null,'','/documents'));await page.evaluate(()=>window.dispatchEvent(new PopStateEvent('popstate')));await page.getByRole('heading',{name:'Centre de documents'}).waitFor();for(const name of ['KYC fixture.pdf','KBIS récent','Ancien KBIS','Coffre fixture','Justificatif PDF fixture','FAC-TEST'])await page.getByText(name,{exact:true}).first().waitFor();await page.getByText('Trace uniquement : pas de téléchargement archivé').waitFor();
  await page.goto(base+'/espace-pro');await page.getByRole('heading',{name:'Mes documents'}).waitFor();const first=page.locator('div').filter({has:page.getByText('recent.pdf',{exact:true})}).first();await page.getByText('recent.pdf',{exact:true}).first().waitFor();assert.ok((await page.getByText('recent.pdf',{exact:true}).count())>=1);assert.deepEqual(errors,[]);await page.close();console.log(`${viewport.width}px : import > vrai schéma save > récupération octet-identique > centre 5 sources`);
 }
}finally{await browser.close();server.close();rmSync(dir,{force:true,recursive:true});}
