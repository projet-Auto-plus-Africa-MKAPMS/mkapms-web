/** Real customer/staff order detail components using isolated fixtures: no API, no payment. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { build } from "esbuild";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const root=process.cwd(), repo=process.env.QA_ASSET_ROOT||root;
const plugin={name:"sale-fixture",setup(b){
 b.onResolve({filter:/^@shared\//},a=>({path:resolve(root,"shared",a.path.slice(8)+".ts")}));
 b.onResolve({filter:/^(\.\.\/\.\.\/lib\/(auth|trpc)|\.\.\/\.\.\/components\/StepTracker|\.\/MesCommandes)$/},a=>({path:a.path,namespace:"fixture"}));
 b.onLoad({filter:/.*/,namespace:"fixture"},a=>{
 if(a.path.endsWith("auth"))return{contents:'export const useAuth=()=>({user:{id:5,role:"employee"},isSessionLoading:false})'};
 if(a.path.endsWith("StepTracker"))return{contents:'export const StepTracker=()=>null'};
 if(a.path.endsWith("MesCommandes"))return{contents:'export const CLIENT_LABELS={vehicule_remis_livre:"Remis",pret_inspection_livraison:"Prêt",vehicule_reserve:"Dossier enregistré"}'};
 return{contents:`
 const mode=new URLSearchParams(location.search).get("fixture");
 const terminal=mode.startsWith("terminal"),paid=mode.endsWith("paid")&&!mode.endsWith("unpaid");
 const zeroDeposit=mode==="zero-deposit",zeroBalance=mode==="zero-balance";
 const depositAmount=zeroDeposit?"0.00":zeroBalance?"1000":"100",balanceAmount=zeroBalance?"0.00":zeroDeposit?"1000":"900";
 const depositPaid=paid||mode==="terminal-unpaid"||zeroBalance,balancePaid=paid||zeroBalance;
 const detail={reference:"CMD-FICTIF",status:terminal?"vendue":"pret_visite_livraison",customerId:1,supplierProfileId:2,assignedEmployeeId:5,totalAmount:"1000",depositAmount,balanceAmount,depositPaymentRef:depositPaid?100:null,balancePaymentRef:balancePaid?200:null,currency:"EUR"};
 const query=data=>({data,isLoading:false,isError:false});
 const mutation=()=>({isPending:false,isError:false,mutate:()=>{throw Error("NO PAYMENT OR ORDER MUTATION IN FIXTURE")}});
 const customer={reference:detail.reference,totalAmount:detail.totalAmount,depositAmount,balanceAmount,currency:"EUR",depositPaid,balancePaid,paiementPossible:!terminal,statutClient:terminal?"vehicule_remis_livre":"pret_inspection_livraison",etapes:2,documents:[],timeline:[{id:1,label:"Demande de véhicule enregistrée",createdAt:"2026-12-29T12:00:00Z"}]};
 export const trpc={useUtils:()=>({orderEngine:{detailCommandeEmploye:{invalidate:()=>{}}}}),documentOs:{legalEntities:{list:{useQuery:(_input,options)=>{if(options?.enabled)throw Error("unexpected legal entity request for employee fixture");return query([]);}}}},orderEngine:{detailCommandeClient:{useQuery:()=>query(customer)},suiviTransportClient:{useQuery:()=>query([])},detailCommandeEmploye:{useQuery:()=>query({commande:detail,decision:null,documents:[]})},creerCheckoutAcompte:{useMutation:mutation},creerCheckoutSolde:{useMutation:mutation},avancerStatut:{useMutation:mutation},validerPrixEtMarge:{useMutation:mutation},poserDecision:{useMutation:mutation},attribuerEmploye:{useMutation:mutation},genererDocument:{useMutation:mutation},enregistrerDocument:{useMutation:mutation}}};
 `};
 });
}};
const built=await build({stdin:{contents:'import React from "react";import{createRoot}from"react-dom/client";import{BrowserRouter,Routes,Route}from"react-router-dom";import Client from "./client/src/pages/vehicule-sur-commande/CommandeDetailClient";import Staff from "./client/src/pages/vehicule-sur-commande/CommandeDetailEmploye";createRoot(document.getElementById("root")).render(<BrowserRouter><Routes><Route path="/client/:orderItemId" element={<Client/>}/><Route path="/staff/:orderItemId" element={<Staff/>}/></Routes></BrowserRouter>);',resolveDir:root,loader:"tsx"},bundle:true,jsx:"automatic",platform:"browser",write:false,plugins:[plugin]});
const styled=await postcss([tailwindcss(resolve(repo,"tailwind.config.js"))]).process(await readFile(resolve(repo,"client/src/index.css"),"utf8"),{from:resolve(repo,"client/src/index.css")});
const js=built.outputFiles[0].text;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
try{
 for(const width of [320,390,768,1440]){
  const page=await browser.newPage({viewport:{width,height:900}});
  await page.route("**/*",route=>{const u=new URL(route.request().url());assert.equal(u.hostname,"qa.mkapms.site");if(u.pathname==="/fixture.js")return route.fulfill({contentType:"application/javascript",body:js});if(u.pathname==="/fixture.css")return route.fulfill({contentType:"text/css",body:styled.css});return route.fulfill({contentType:"text/html",body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/fixture.css"><div id="root"></div><script src="/fixture.js"></script>'})});
  const base="https://qa.mkapms.site";
  await page.goto(base+"/client/1?fixture=terminal-unpaid");
  await page.getByText("CMD-FICTIF",{exact:true}).waitFor();assert.equal(await page.getByRole("button",{name:/Payer/}).count(),0);await page.getByRole("link",{name:"Suivre ma commande",exact:true}).click();await page.getByText("Demande de véhicule enregistrée",{exact:true}).waitFor();await page.getByRole("link",{name:"Retour à ma commande"}).click();await page.getByRole("link",{name:"Paiement et remboursements"}).click();assert.equal(await page.getByRole("link",{name:/Contacter l’assistance/}).getAttribute("href"),"/aide");
  await page.goto(base+"/client/1?fixture=terminal-paid&vue=paiement");await page.getByText("CMD-FICTIF",{exact:true}).waitFor();assert.equal(await page.getByRole("button",{name:/Payer/}).count(),0);assert.equal(await page.getByText("Payé",{exact:true}).count(),2);assert.equal(await page.getByRole("link",{name:/Contacter l’assistance/}).count(),0);
  await page.goto(base+"/client/1?fixture=zero-deposit&vue=paiement");await page.getByRole("button",{name:/Payer le solde/}).waitFor();assert.equal(await page.getByRole("button",{name:/Payer l'acompte/}).count(),0);
  await page.goto(base+"/client/1?fixture=active-unpaid&vue=paiement");await page.getByRole("button",{name:/Payer l'acompte/}).waitFor();assert.equal(await page.getByRole("button",{name:/Payer le solde/}).count(),0);assert(await page.getByText("Acompte à confirmer d’abord",{exact:true}).isVisible());assert(await page.getByText("Solde : 900 EUR",{exact:true}).isVisible());
  await page.goto(base+"/client/1?fixture=zero-balance&vue=paiement");await page.getByText("CMD-FICTIF",{exact:true}).waitFor();assert.equal(await page.getByRole("button",{name:/Payer/}).count(),0);
  await page.goto(base+"/staff/1?fixture=active-unpaid");const accept=page.getByRole("button",{name:"Vente acceptée"});await accept.waitFor();assert(await accept.isDisabled());assert(await page.getByRole("button",{name:"Préparer le retour"}).isEnabled());
  await page.goto(base+"/staff/1?fixture=active-paid");await accept.waitFor();assert(await accept.isEnabled());assert.equal(await page.getByText("Émetteur juridique explicite (facultatif pour brouillon)",{exact:false}).count(),0);
  console.log(width,"terminal paid/unpaid, zero tranche, deposit first, sale UI enabled only settled PASS");
  await page.close();
 }
}finally{await browser.close();}
