import test from "node:test";
import assert from "node:assert/strict";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {MemoryRouter} from "react-router-dom";
import {QueryClient,QueryClientProvider} from "@tanstack/react-query";
import {observable} from "@trpc/server/observable";
// The project already ships react-test-renderer, but not its optional type declarations.
// @ts-ignore
import {create,act} from "react-test-renderer";
import {trpc} from "../../lib/trpc";
import {PublicPresentation,MissionDetails,CompanyDesk,ProfessionalDesk} from "../ProfessionalMarketplace";
import {MissionForm} from "../professional-marketplace/MissionForm";
import {CountryField} from "../professional-marketplace/Fields";
import {resolveSessionDestination} from "../../lib/continuation";
import {resumeService} from "@shared/serviceNavigation";
import {missionInput} from "@server/professional-marketplace/validation";

test("guest landing exposes real links, centered headings, three modes, and no private fields",()=>{
 const html=renderToStaticMarkup(createElement(MemoryRouter,{},createElement(PublicPresentation,{signed:false,onSelect:()=>{}})));
 assert.match(html,/Prestations Pro/);assert.match(html,/text-center/);assert.match(html,/Renfort horaire ou journalier/);assert.match(html,/Contrat par volume ou par lot/);assert.match(html,/Devis personnalisé/);assert.match(html,/Garages, fabricants et entreprises/);
 assert.match(html,/next=%2Fmissions-professionnelles%3Fvue%3Dcompany/);
 assert.match(html,/next=%2Fmissions-professionnelles%3Fvue%3Dprofessional/);
 assert.doesNotMatch(html,/<input|<textarea|Lien sécurisé du CV|Enregistrer en brouillon/);
});
test("country is neutral initially and full international selector remains available",()=>{
 const html=renderToStaticMarkup(createElement(CountryField,{value:"",onChange:()=>{}}));
 assert.match(html,/<option value="" selected="">Choisir un pays/);
 assert.match(html,/value="GN"/);assert.match(html,/value="NL"/);assert.match(html,/value="CA"/);assert.doesNotMatch(html,/value="FR" selected/);
});
test("both real login destinations are exact allowlisted in web and native pro, not IA/Investor",()=>{
 for(const page of ["/missions-professionnelles","/missions-professionnelles?vue=company","/missions-professionnelles?vue=professional"]){
  assert.equal(resumeService(page),page);
  assert.equal(resolveSessionDestination(null,page,"/"),page);
  assert.equal(resolveSessionDestination("/espace-pro",page,"/"),page);
  assert.equal(resolveSessionDestination("/intelligence",page,"/"),"/intelligence");
  assert.equal(resolveSessionDestination("/investissement",page,"/"),"/investissement");
 }
 assert.equal(resumeService("/missions-professionnelles?vue=admin"),undefined);
 assert.equal(resumeService("https://example.com"),undefined);
});
const wait=()=>new Promise(resolve=>setTimeout(resolve,30));
test("three mode forms save only real draft payloads, with explicit dates, no country or amount fabricated; emploi preserved",async()=>{
 const sent:{path:string;input:any}[]=[];
 const qc=new QueryClient({defaultOptions:{queries:{retry:false},mutations:{retry:false}}});
 const client=trpc.createClient({links:[()=>({op})=>observable(observer=>{
   sent.push({path:op.path,input:op.input});
   observer.next({result:{data:{id:123,reference:"MIS-TEST",status:"draft"}}});observer.complete();
 })]});
 let tree:any;
 await act(async()=>{tree=create(createElement(trpc.Provider,{queryClient:qc,client,children:createElement(QueryClientProvider,{client:qc},createElement(MissionForm))}));});
 const field=(label:string)=>tree.root.findAllByType("label").find((node:any)=>node.children[0]===label)?.findAll((n:any)=>["input","select","textarea"].includes(n.type))[0];
 const change=async(label:string,value:string)=>{const node=field(label);assert.ok(node,"missing field "+label);await act(async()=>{node.props.onChange({target:{value}})});};
 const check=async(label:string)=>{const node=tree.root.findAllByType("label").find((n:any)=>n.children.some((v:any)=>v===label)).findByType("input");await act(async()=>{node.props.onChange({target:{checked:true}})});};
 const selectMode=async(mode:string)=>{await act(async()=>{tree.root.findAllByType("input").find((n:any)=>n.props.name==="pricing-mode"&&n.props.value===mode).props.onChange({target:{value:mode}})});};
 const submit=async()=>{await act(async()=>{tree.root.findByType("form").props.onSubmit({preventDefault(){}});await wait();});};
 assert.equal(field("Pays").props.value,"");assert.equal(field("Début prévu (heure locale)").props.value,"");assert.equal(field("Devise (code ISO facultatif)").props.value,"");
 await submit();assert.equal(sent.length,0);
 await change("Intitulé du besoin","Préparation du parc");await change("Pays","GN");await change("Ville / zone","Conakry");await change("Début prévu (heure locale)","2027-01-08T09:00");await change("Fin prévue (heure locale)","2027-01-09T17:00");await change("Description détaillée","Maintenance et préparation des véhicules du parc.");
 await change("Unité de durée","hour");await change("Nombre de ","8");await check("Mécanique rapide");await submit();
 assert.equal(sent.length,1);assert.equal(sent[0].path,"professionalMarketplace.missionCreate");assert.deepEqual(sent[0].input.pricing,{mode:"renfort",unit:"hour",quantity:8,services:["Mécanique rapide"],conditions:undefined});assert.equal(sent[0].input.rateUnit,"hour");assert.equal(sent[0].input.countryCode,"GN");assert.equal(sent[0].input.rateMin,undefined);assert.equal(sent[0].input.currency,undefined);assert.equal(sent[0].input.slots.length,1);assert.equal(missionInput.safeParse(sent[0].input).success,true);
 await selectMode("lot");await change("Prestation ","Vidange");await change("Quantité","12");await change("Prix unitaire (facultatif)","50");await submit();assert.deepEqual(sent[1].input.pricing.items,[{service:"Vidange",quantity:12,unitPrice:50}]);assert.equal(sent[1].input.rateUnit,"fixed");assert.equal(missionInput.safeParse(sent[1].input).success,true);
 await selectMode("devis");await change("Travail demandé (détail exact)","Remplacement moteur avec vérification.");await change("Marque","Toyota");await change("Modèle","Corolla");await change("Année","2020");await change("Motorisation","1.8 hybride");await submit();assert.equal(sent[2].input.pricing.mode,"devis");assert.equal(sent[2].input.pricing.vehicle.year,2020);assert.equal(missionInput.safeParse(sent[2].input).success,true);
 await change("Type","emploi");await submit();assert.equal(sent[3].input.missionType,"emploi");assert.equal(sent[3].input.pricing,undefined);assert.equal(sent[3].input.rateUnit,"month");assert.equal(missionInput.safeParse(sent[3].input).success,true);
 assert.equal(sent.every(s=>s.path==="professionalMarketplace.missionCreate"),true);
 tree.unmount();qc.clear();
});
test("stored detailed pricing renders safely; no amount guessed for legacy drafts",()=>{
 const html=renderToStaticMarkup(createElement(MissionDetails,{mission:{pricing:{mode:"lot",items:[{service:"Vidange",quantity:10}],conditions:"Matériel fourni"},currency:"GNF",rateUnit:"fixed",rateMin:null}}));
 assert.match(html,/Contrat par volume ou lot/);assert.match(html,/Vidange/);assert.match(html,/10 unité/);assert.match(html,/Montant à convenir/);assert.match(html,/Matériel fourni/);
});

test("unactivated company sees enrollment path only; no private mission or work order endpoints",async()=>{
 const paths:string[]=[];
 const qc=new QueryClient({defaultOptions:{queries:{retry:false}}});
 const client=trpc.createClient({links:[()=>({op})=>observable(observer=>{
   paths.push(op.path);
   observer.next({result:{data:op.path.endsWith("companyStatus")?{active:false}:[]}});observer.complete();
 })]});
 let tree:any;await act(async()=>{tree=create(createElement(trpc.Provider,{queryClient:qc,client,children:createElement(QueryClientProvider,{client:qc},createElement(MemoryRouter,{},createElement(CompanyDesk)))}));await wait();});
 assert.match(JSON.stringify(tree.toJSON()),/Activer mon espace entreprise/);
 assert.equal(tree.root.findAllByType("form").length,0);
 assert.deepEqual(paths,["professionalMarketplace.companyStatus"]);
 tree.unmount();qc.clear();
});
test("studio refuses cached professional profile owned by another user",async()=>{
 const paths:string[]=[];const qc=new QueryClient({defaultOptions:{queries:{retry:false}}});
 const client=trpc.createClient({links:[()=>({op})=>observable(observer=>{
  paths.push(op.path);observer.next({result:{data:{userId:999,cvUrl:"PRIVATE"}}});observer.complete();
 })]});
 let tree:any;await act(async()=>{tree=create(createElement(trpc.Provider,{queryClient:qc,client,children:createElement(QueryClientProvider,{client:qc},createElement(ProfessionalDesk,{userId:1}))}));await wait();});
 assert.match(JSON.stringify(tree.toJSON()),/ne correspond pas à la session actuelle/);assert.doesNotMatch(JSON.stringify(tree.toJSON()),/PRIVATE/);assert.deepEqual(paths,["professionalMarketplace.profileMine"]);tree.unmount();qc.clear();
});
