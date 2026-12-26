/** Real portal + operations UI, intercepted tRPC hooks and static assets only. No bids. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { build } from "esbuild";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const root=process.cwd(),repo=process.env.QA_ASSET_ROOT||root;
const plugin={name:"auction-fixture",setup(b){
 b.onResolve({filter:/^@shared\//},a=>({path:resolve(root,"shared",a.path.slice(8)+".ts")}));
 b.onResolve({filter:/^\.\.\/(lib\/(auth|trpc|documents|annonceUrl)|components\/(MetaSEO|DocumentPDF))$/},a=>({path:a.path,namespace:"fixture"}));
 b.onLoad({filter:/.*/,namespace:"fixture"},a=>{
  if(a.path.endsWith("auth"))return{contents:'export const useAuth=()=>({user:window.mockUser||null})'};
  if(a.path.endsWith("MetaSEO"))return{contents:'export default ()=>null'};
  if(a.path.endsWith("DocumentPDF"))return{contents:'export const DocumentView=()=>null,buildFactureData=()=>({})'};
  if(a.path.endsWith("documents"))return{contents:'export const imprimerFeuille=()=>false'};
  if(a.path.endsWith("annonceUrl"))return{contents:'export const getAnnonceUrl=id=>"/acheter/mkapms-officiel/vehicule/"+id'};
  return{contents:`
  const query=data=>({data,isLoading:false,isError:false,refetch:()=>Promise.resolve()});
  const lot=(id,title,category,status)=>({id,title,category,status,audience:"professionnel",currency:"GNF",reference:"ENC-"+id,description:"Fiche test",lotDetails:{},startPrice:"20000",currentPrice:20000,increment:"1000",bidCount:0,bidderCount:0,startsAt:new Date(),endsAt:new Date(Date.now()+3600000),photos:["/categories/cover_encheres.jpg"],city:"Conakry",countryCode:"GN",allowedProfiles:["marchand"],sellerId:100});
  const lots=[lot(1,"Lot fictif reprise","reprise","en_cours"),lot(2,"Lot fictif flotte","flotte","en_cours")],upcoming=[lot(3,"Lot fictif à venir","stock","programmee")];
  const result=input=>window.emptyFixture?[]:input?.status==="programmee"?upcoming:lots;
  const blocked={allowed:false,profiles:[],reason:"Dossier KYC à valider"};
  export const trpc={auctionEngine:{list:{useQuery:i=>query(result(i))},detail:{useQuery:i=>query({auction:[...lots,...upcoming].find(l=>l.id===i.id),bids:[],history:[]})},buyerAccess:{useQuery:()=>query(window.mockAccess||blocked)},myWonAuctions:{useQuery:()=>query([])},myBids:{useQuery:()=>query([])},bid:{useMutation:()=>({mutate:()=>{throw new Error("NO BIDS IN FIXTURE")},isPending:false})}},annonces:{list:{useQuery:i=>{window.lastOrderInput=i;return query(window.emptyFixture?{items:[],total:0}:{items:[{id:30,titre:"Véhicule fictif sur commande",prix:"20000",devise:"GNF",categorieAnnonce:"officielle",vendeurType:"professionnel",photoPrincipale:"/categories/cover_mkapms.jpg",ville:"Conakry",pays:"GN"}],total:1})}}}};
  `};
 });
}};
const built=await build({stdin:{contents:'import React from "react";import{createRoot}from"react-dom/client";import{BrowserRouter,Routes,Route}from"react-router-dom";import EncheresAccueil from "./client/src/pages/EncheresAccueil";import VenteEncheres from "./client/src/pages/VenteEncheres";createRoot(document.getElementById("root")).render(<BrowserRouter><Routes><Route path="/acheter/encheres" element={<EncheresAccueil/>}/><Route path="/acheter/encheres/operations" element={<VenteEncheres/>}/></Routes></BrowserRouter>);',resolveDir:root,loader:"tsx"},bundle:true,external:["/pubs/*"],jsx:"automatic",platform:"browser",write:false,outdir:"output",plugins:[plugin]});
const styled=await postcss([tailwindcss(resolve(repo,"tailwind.config.js"))]).process(await readFile(resolve(repo,"client/src/index.css"),"utf8"),{from:resolve(repo,"client/src/index.css")});
const js=built.outputFiles.find(f=>f.path.endsWith(".js")).text,css=built.outputFiles.find(f=>f.path.endsWith(".css")).text;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
try{
 for(const width of [320,390,768,1440]){
  const page=await browser.newPage({viewport:{width,height:900},reducedMotion:"reduce"});
  await page.route("**/*",async route=>{
   const u=new URL(route.request().url());if(u.hostname!=="qa.mkapms.site")throw new Error("External fixture request "+u.href);
   if(u.pathname==="/fixture.js")return route.fulfill({contentType:"application/javascript",body:js});
   if(u.pathname==="/fixture.css")return route.fulfill({contentType:"text/css",body:styled.css+"\n"+css});
   if(u.pathname.endsWith(".mp4"))return route.fulfill({status:204});
   if(/\.(jpg|png)$/.test(u.pathname))return route.fulfill({body:await readFile(resolve(repo,"client/public"+u.pathname)),contentType:u.pathname.endsWith(".jpg")?"image/jpeg":"image/png"});
   return route.fulfill({contentType:"text/html",body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/fixture.css"><div id="root"></div><script src="/fixture.js"></script>'});
  });
  const start="https://qa.mkapms.site/acheter/encheres";
  await page.goto(start);
  await page.getByTestId("auction-home").waitFor();
  const hero=await page.locator(".auction-hero").boundingBox();assert(hero.height<600);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"page overflow "+width);
  assert.equal(await page.locator(".auction-category-grid a").count(),10);
  assert.equal(await page.locator(".auction-profiles > div").count(),6);
  assert.equal(await page.locator(".auction-hero video source").getAttribute("src"),"/videos/home/home_finance.mp4");
  assert.equal(await page.locator(".auction-hero video").evaluate(el=>getComputedStyle(el).visibility),"hidden");
  assert.equal(await page.getByText("Véhicule fictif sur commande").count(),1);
  assert.deepEqual(await page.evaluate(()=>window.lastOrderInput),{type:"vente",ownership:"partenaire",categorieAnnonce:"officielle",limit:12,offset:0});
  assert.equal(await page.getByRole("link",{name:/Véhicule fictif sur commande/}).getAttribute("href"),"/acheter/mkapms-officiel/vehicule/30");
  assert.equal(await page.getByRole("link",{name:/Présenter une publicité/}).getAttribute("href"),"/demande-publicite");
  await page.getByLabel("Catégorie de lot").selectOption("reprise");assert.equal(await page.locator(".auction-lot").filter({hasText:"Lot fictif flotte"}).count(),0);
  await page.locator(".auction-category-grid").getByRole("link",{name:/Flottes/}).click();
  await page.waitForURL("**/operations?vue=lots&categorie=flotte");
  assert(await page.getByText("Lot fictif flotte",{exact:true}).isVisible());
  assert.equal(await page.getByText("Lot fictif reprise",{exact:true}).count(),0);
  await page.goto(start);
  await page.locator(".auction-shortcuts").getByRole("link",{name:/Prochaines ventes/}).click();
  await page.waitForURL("**/operations?vue=prochaines");
  assert(await page.getByText("Lot fictif à venir",{exact:true}).isVisible());
  await page.goto(start);
  await page.locator(".auction-lot").filter({hasText:"Lot fictif reprise"}).click();
  await page.waitForURL("**/operations?vue=detail&lot=1");
  assert.equal(await page.getByRole("button",{name:"Enchérir",exact:true}).count(),0);
  assert(await page.getByText("Réservé aux professionnels validés",{exact:true}).isVisible());
  console.log(width,"hero",Math.round(hero.height),"portal, category route, upcoming, real lot detail, denied anonymous bid PASS");
  if(width===390){
    await page.addInitScript(()=>{window.mockUser={accountType:"professionnel"};window.mockAccess={allowed:true,profiles:["marchand","pro_valide"],reason:null};});
    await page.goto(start+"/operations?vue=detail&lot=1");await page.getByRole("button",{name:"Enchérir",exact:true}).waitFor(); assert(await page.getByRole("button",{name:"Enchérir",exact:true}).isDisabled());
    await page.addInitScript(()=>{window.emptyFixture=true;});
    await page.goto(start);
    assert(await page.getByText("Aucun lot en cours actuellement.",{exact:true}).isVisible());
    assert(await page.getByText("Aucune offre sur commande affichée actuellement.",{exact:true}).isVisible());
    console.log("qualified UI + empty real data PASS (no offer)");
  }
  await page.close();
 }
}finally{await browser.close();}
