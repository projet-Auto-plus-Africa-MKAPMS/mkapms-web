/** Real portal / order lists with isolated fixture data; no real submissions or purchases. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { build } from "esbuild";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const root=process.cwd(),repo=process.env.QA_ASSET_ROOT||root;
const plugin={name:"order-fixture",setup(b){
 b.onResolve({filter:/^@shared\//},a=>({path:resolve(root,"shared",a.path.slice(8)+".ts")}));
 b.onResolve({filter:/^\.\.\/\.\.\/lib\/(auth|trpc|annonceUrl)$/},a=>({path:a.path,namespace:"fixture"}));
 b.onLoad({filter:/.*/,namespace:"fixture"},a=>{
 if(a.path.endsWith("auth"))return{contents:'export const useAuth=()=>({user:window.mockUser||null,isSessionLoading:false})'};
 if(a.path.endsWith("annonceUrl"))return{contents:'export const getAnnonceUrl=(id,category)=>"/acheter/"+(category==="officielle"?"mkapms-officiel":"professionnel")+"/vehicule/"+id'};
 return{contents:`
 import {useState} from "react";
 const query=(data,enabled=true)=>({data:enabled?data:undefined,isLoading:false,isError:false,refetch:()=>Promise.resolve()});
 const listing={id:1,titre:"Véhicule fictif sur commande",marque:"Test",modele:"Modèle",annee:2024,kilometrage:12345,carburant:"Essence",ville:"Conakry",pays:"GN",prix:50000,devise:"GNF",categorieAnnonce:"professionnelle",photoPrincipale:"/categories/cover_encheres.jpg"};
 window.fixtureRequests=[];window.fixtureActions=[];window.fixtureSearches=[];
 export const trpc={admin:{staffList:{useQuery:()=>query([])}},useUtils:()=>({orderEngine:{fileAttributions:{invalidate:async()=>{}},mesVehiculesAttribues:{invalidate:async()=>{}},mesRecherchesVehicule:{invalidate:async()=>{}}},support:{myTickets:{invalidate:async()=>{}}}}),annonces:{list:{useQuery:i=>{window.fixtureRequests.push(["public",i]);return query(window.emptyFixture?{items:[],total:0}:{items:[listing],total:1});}}},country:{list:{useQuery:()=>query([{code:"GN",nameFr:"Guinée"}])}},orderEngine:{
 mesCommandes:{useQuery:(_,o)=>{if(o?.enabled)window.fixtureRequests.push(["customer"]);return query([{id:7,reference:"CMD-FICTIVE",createdAt:new Date(),statutClient:"vehicule_reserve"}],o?.enabled);}},
 mesRecherchesVehicule:{useQuery:(_,o)=>query(window.fixtureSearches.map(()=>({id:42,status:"ouvert",createdAt:new Date(),updatedAt:new Date()})),o?.enabled)},
 demanderRechercheVehicule:{useMutation:opts=>{const [data,setData]=useState(null);return {isPending:false,isError:false,isSuccess:!!data,data,reset:()=>setData(null),mutate:input=>{window.fixtureSearches.push(input);setData({id:42,reference:"SUP-42",status:"ouvert"});opts.onSuccess?.();}};}},
 mesVehiculesAttribues:{useQuery:(_,o)=>{if(o?.enabled)window.fixtureRequests.push(["staff"]);return query([],o?.enabled);}},
 fileAttributions:{useQuery:(_,o)=>{if(o?.enabled)window.fixtureRequests.push(["file"]);return query([{id:9,reference:"CMD-À-ATTRIBUER",updatedAt:new Date(),createdAt:new Date(),status:"vehicule_selectionne",assignedEmployeeId:null}],o?.enabled);}},
 attribuerEmploye:{useMutation:opts=>({isPending:false,isError:false,isSuccess:false,mutate:input=>{window.fixtureActions.push(input);opts.onSuccess?.();}})}
 }};
 `,resolveDir:root};
 });
}};
const built=await build({stdin:{contents:'import React from "react";import{createRoot}from"react-dom/client";import{BrowserRouter,Routes,Route}from"react-router-dom";import Portail from "./client/src/pages/vehicule-sur-commande/Portail";import MesCommandes from "./client/src/pages/vehicule-sur-commande/MesCommandes";import MesVehicules from "./client/src/pages/vehicule-sur-commande/MesVehiculesEmploye";createRoot(document.getElementById("root")).render(<BrowserRouter><Routes><Route path="/vehicule-sur-commande" element={<Portail/>}/><Route path="/vehicule-sur-commande/mes-commandes" element={<MesCommandes/>}/><Route path="/vehicule-sur-commande/mes-vehicules" element={<MesVehicules/>}/></Routes></BrowserRouter>);',resolveDir:root,loader:"tsx"},bundle:true,external:["/pubs/*"],jsx:"automatic",platform:"browser",write:false,outdir:"output",plugins:[plugin]});
const styled=await postcss([tailwindcss(resolve(repo,"tailwind.config.js"))]).process(await readFile(resolve(repo,"client/src/index.css"),"utf8"),{from:resolve(repo,"client/src/index.css")});
const js=built.outputFiles.find(f=>f.path.endsWith(".js")).text,css=built.outputFiles.find(f=>f.path.endsWith(".css")).text;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
const start="https://qa.mkapms.site/vehicule-sur-commande";
try{
 for(const width of [320,390,768,1440]){
  const page=await browser.newPage({viewport:{width,height:900},reducedMotion:"reduce"});
  await page.route("**/*",async route=>{
   const u=new URL(route.request().url());assert.equal(u.hostname,"qa.mkapms.site");
   if(u.pathname==="/fixture.js")return route.fulfill({contentType:"application/javascript",body:js});
   if(u.pathname==="/fixture.css")return route.fulfill({contentType:"text/css",body:styled.css+"\n"+css});
   if(u.pathname.endsWith(".mp4"))return route.fulfill({status:204});
   if(/\.(jpg|png)$/.test(u.pathname))return route.fulfill({body:await readFile(resolve(repo,"client/public"+u.pathname)),contentType:u.pathname.endsWith(".jpg")?"image/jpeg":"image/png"});
   return route.fulfill({contentType:"text/html",body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/fixture.css"><div id="root"></div><script src="/fixture.js"></script>'});
  });
  await page.goto(start);const portal=page.getByTestId("order-portal");await portal.waitFor();
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"page overflow "+width);
  assert.equal(await page.getByRole("heading",{name:"Un véhicule précis en tête ?"}).count(),0,"ordinary site untouched");
  assert.equal(await page.locator(".order-steps article").count(),3);
  assert.equal(await page.locator(".order-hero video source").getAttribute("src"),"/videos/home/home_finance.mp4");
  assert.equal(await page.locator(".order-hero video").evaluate(el=>getComputedStyle(el).visibility),"hidden");
  assert.equal(await page.getByRole("link",{name:/Déposer un véhicule/}).count(),0);
  assert.equal(await page.getByRole("link",{name:/Fournisseurs/}).count(),0);
  assert.equal(await page.getByRole("link",{name:/Véhicule fictif sur commande/}).getAttribute("href"),"/acheter/professionnel/vehicule/1");
  await page.getByLabel("Rechercher un véhicule").fill("Test");await page.getByLabel("Pays",{exact:true}).selectOption("GN");await page.getByLabel("Type",{exact:true}).selectOption("auto");await page.getByRole("button",{name:"Rechercher",exact:true}).click();
  assert.deepEqual(await page.evaluate(()=>window.fixtureRequests.at(-1)),["public",{type:"vente",ownership:"partenaire",q:"Test",pays:"GN",famille:"auto",limit:12,offset:0}]);
  assert(await page.evaluate(()=>window.fixtureRequests.every(x=>x[0]==="public")));
  await page.addInitScript(()=>{window.mockUser={id:8,role:"employee"};window.emptyFixture=true;});
  await page.goto(start);
  assert(await page.getByText("Aucun véhicule sur commande publié actuellement.").isVisible());
  assert(await page.getByRole("link",{name:/Déposer un véhicule/}).isVisible());
  assert.equal(await page.getByRole("link",{name:/Journal d'activité/}).count(),0);
  await page.getByRole("link",{name:/Dossiers à prendre en charge/}).click();
  await page.waitForURL("**/mes-vehicules?vue=attributions");
  assert(await page.getByText("CMD-À-ATTRIBUER").isVisible());
  await page.getByRole("button",{name:"Prendre en charge",exact:true}).click();
  assert.equal(await page.evaluate(()=>window.fixtureActions.length),0);
  await page.getByRole("button",{name:"Annuler"}).click();
  assert.equal(await page.evaluate(()=>window.fixtureActions.length),0);
  await page.getByRole("button",{name:"Prendre en charge",exact:true}).click();
  await page.getByRole("button",{name:"Confirmer"}).click();
  assert.deepEqual(await page.evaluate(()=>window.fixtureActions),[{orderItemId:9,employeeId:8}]);
  // User's own orders, no private staff call.
  await page.addInitScript(()=>{window.mockUser={id:7,role:"user"};});
  await page.goto(start);
  assert.equal(await page.getByRole("link",{name:/Déposer un véhicule/}).count(),0);
  await page.locator(".order-hero__actions").getByRole("link",{name:"Mes commandes"}).click();
  await page.waitForURL("**/mes-commandes");
  assert(await page.getByText("CMD-FICTIVE").isVisible());
  assert.equal(await page.evaluate(()=>window.fixtureRequests.filter(x=>x[0]==="staff"||x[0]==="file").length),0);
  // Same actual component inside the installed MAIN shell; no network submission.
  await page.addInitScript(()=>{window.mockUser={id:7,role:"user"};window.emptyFixture=true;Object.defineProperty(navigator,"userAgent",{get:()=>"Fixture Browser MKAPMSApp/1.7.37 (grandpublic)"});});
  await page.goto(start);
  await page.getByRole("link",{name:"Déposer une demande de recherche"}).click();
  assert(await page.getByRole("heading",{name:"Un véhicule précis en tête ?"}).isVisible());
  await page.getByLabel("Type de véhicule *").selectOption("moto");
  await page.getByLabel("Marque recherchée *").fill("Fixture marque");
  await page.getByLabel("Pays de destination *").selectOption("GN");
  await page.getByLabel("Ville de destination *").fill("Conakry");
  await page.getByLabel("Budget indicatif (facultatif)").fill("1000000");
  await page.getByLabel("Devise du budget (code ISO)").fill("GNF");
  await page.getByRole("button",{name:"Déposer ma demande de recherche"}).click();
  assert(await page.getByText("Demande enregistrée · SUP-42").isVisible());
  assert.equal(await page.getByRole("link",{name:"Suivre ma demande"}).getAttribute("href"),"/aide/dossier/42");
  assert.deepEqual(await page.evaluate(()=>window.fixtureSearches[0]),{category:"moto",make:"Fixture marque",model:undefined,country:"GN",city:"Conakry",budget:"1000000",currency:"GNF",details:undefined});
  await page.locator(".order-hero__actions").getByRole("link",{name:"Mes commandes"}).click();
  assert(await page.getByRole("heading",{name:"Mes demandes de recherche"}).isVisible());
  assert.equal(await page.getByRole("link",{name:/SUP-42/}).getAttribute("href"),"/aide/dossier/42");
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"app search overflow "+width);
  console.log(width,"public catalogue/filters/empty; staff explicit claim; customer own orders; installed MAIN search brief and direct dossier PASS");
  await page.close();
 }
}finally{await browser.close();}
