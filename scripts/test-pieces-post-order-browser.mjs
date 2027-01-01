/** Isolated real component: no actual account, payment or support request. */
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {build} from 'esbuild';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||'playwright');
const root=process.cwd();
const plugin={name:'pieces-fixture',setup(b){
 b.onResolve({filter:/^\.\.\/lib\/(auth|trpc)$|^\.\/auth$|^\.\.\/components\/MoyensPaiement$/},a=>({path:a.path,namespace:'fixture'}));
 b.onLoad({filter:/.*/,namespace:'fixture'},a=>{
  if(a.path.endsWith('auth'))return {contents:'export const getToken=()=>"test-token";export const useAuth=()=>({user:{id:42},token:getToken(),isSessionLoading:false})'};
  if(a.path.endsWith('MoyensPaiement'))return {contents:'export default function Means(){return null}'};
  return {contents:`
 const data=()=>{const paid=location.pathname.endsWith('/7');return {order:{id:paid?7:8,reference:paid?'FIX-7':'FIX-8',shopId:3,totalTtc:'12',modeRetrait:'livraison',status:paid?'expedie':'panier',transporteur:paid?'DHL':null,numeroColis:paid?'FIX-SUIVI':null,trackingUrl:paid?'https://example.com/fixture':null},financial:{status:paid?'paid':'failed',currency:'EUR'},items:[{id:1,catalogId:2,nom:'Filtre fixture',currency:'EUR',prixUnitaireHt:'10',totalHt:'10',quantite:1}],tracking:paid?[{id:1,label:'Expédition enregistrée',createdAt:'2026-12-30T12:00:00Z'}]:[],awaitingPayment:!paid,shop:{nom:'Magasin fixture'}}};
 export const trpc={useUtils:()=>({client:{pieces:{order:{query:async()=>data()}}}}),pieces:{payOrder:{useMutation:()=>({isPending:false,mutateAsync:async arg=>{if(arg.orderId!==8)throw Error('wrong id');return {url:'/fixture-payment/8'}}})}}};
 `};
 });
}};
const built=await build({stdin:{contents:'import React from "react";import{createRoot}from"react-dom/client";import{BrowserRouter,Routes,Route}from"react-router-dom";import App from "./client/src/pages/PiecesCommande";createRoot(document.getElementById("root")).render(<BrowserRouter><Routes><Route path="/pieces/commande/:id" element={<App/>}/><Route path="*" element={<p>Destination fixture</p>}/></Routes></BrowserRouter>);',resolveDir:root,loader:'tsx'},bundle:true,jsx:'automatic',platform:'browser',write:false,plugins:[plugin]});
const styled=await postcss([tailwindcss(resolve(root,'tailwind.config.js'))]).process(await readFile(resolve(root,'client/src/index.css'),'utf8'),{from:resolve(root,'client/src/index.css')});
for(const width of (process.env.QA_WIDTH?[Number(process.env.QA_WIDTH)]:[320,390,768,1440])){
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 try{
 const page=await browser.newPage({viewport:{width,height:900}});await page.route('**/*',r=>{const u=new URL(r.request().url());assert.equal(u.hostname,'qa.mkapms.site');return u.pathname==='/fixture.js'?r.fulfill({contentType:'application/javascript',body:built.outputFiles[0].text}):u.pathname==='/fixture.css'?r.fulfill({contentType:'text/css',body:styled.css}):r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/fixture.css"><div id="root"></div><script src="/fixture.js"></script>'})});
 const base='https://qa.mkapms.site';
 await page.goto(base+'/pieces/commande/7');await page.getByText('Paiement confirmé par le prestataire').waitFor();
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await page.getByRole('link',{name:'Suivre ma commande'}).click();await page.getByText('FIX-SUIVI',{exact:true}).waitFor();await page.getByText('DHL',{exact:true}).waitFor();await page.getByText('Expédition enregistrée',{exact:true}).waitFor();await page.getByRole('button',{name:'Actualiser le suivi'}).click();await page.getByText('FIX-SUIVI',{exact:true}).waitFor();
 await page.getByRole('link',{name:'Retour à ma commande'}).click();
 const refund=page.getByRole('link',{name:'Demander un remboursement'});assert.match(await refund.getAttribute('href'),/reference=FIX-7/);await refund.click();assert.match(page.url(),/\/aide\?/);
 await page.goto(base+'/pieces/commande/7?vue=articles');await page.getByText('Filtre fixture').waitFor();await page.getByRole('button',{name:'Acheter à nouveau'}).click();assert.equal(new URL(page.url()).search,'?panier=1');assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('mkapms_pieces_cart_v1'))[0].catalogId),2);
 await page.goto(base+'/pieces/commande/8?vue=paiement');await page.getByText('Tentative de paiement non aboutie').waitFor();assert.equal(await page.getByText('Paiement confirmé par le prestataire').count(),0);await page.getByRole('button',{name:'Reprendre le paiement'}).click();await page.waitForURL('**/fixture-payment/8');
 console.log(width,'pieces: tracking, update, case reference, reorder and exact retry PASS');
 }finally{await browser.close()}
}
