import test from "node:test";
import assert from "node:assert/strict";
import {createElement} from "react";
import {MemoryRouter} from "react-router-dom";
import {QueryClient,QueryClientProvider} from "@tanstack/react-query";
import {observable} from "@trpc/server/observable";
// @ts-ignore Existing renderer package has no optional declarations in the project.
import {create,act} from "react-test-renderer";
import {trpc} from "../../lib/trpc";
import {ShopDirectory,ShopDirectoryView} from "../pieces/ShopDirectory";
import {partsShopId,partsShopHref,partsShopContactHref,safePublicPartImage,PARTS_SHOP_TYPES} from "@shared/parts-shop-public";
import {publicPartsShopFields} from "@server/parts-engine/public-shop";

const shop={id:37,nom:"Magasin test international",type:"grossiste" as const,description:"Description réelle ligne 1.\nLigne 2.",adresse:"Adresse commerciale",ville:"Conakry",codePostal:null,countryCode:"GN",logoUrl:"/uploads/test-logo.png"};
const part={id:89,shopId:37,nom:"Filtre test",referenceInterne:"REF-TEST",prixHt:"100",prixTtc:null,currency:"GNF",photoUrl:"/uploads/test-part.png"};
const wait=()=>new Promise(resolve=>setTimeout(resolve,30));
async function render(element:any,respond:(path:string,input:any)=>any){
 const paths:{path:string;input:any}[]=[];
 const qc=new QueryClient({defaultOptions:{queries:{retry:false}}});
 const client=trpc.createClient({links:[()=>({op})=>observable(observer=>{
   paths.push({path:op.path,input:op.input});
   observer.next({result:{data:respond(op.path,op.input)}});observer.complete();
 })]});
 let tree:any;await act(async()=>{tree=create(createElement(trpc.Provider,{queryClient:qc,client,children:createElement(QueryClientProvider,{client:qc},createElement(MemoryRouter,{},element))}));await wait();});
 await act(async()=>{await wait();});
 return {paths,tree,html:()=>JSON.stringify(tree.toJSON()),close:()=>{tree.unmount();qc.clear();}};
}
test("public route and mediated contact use the MAIN parts portal only",()=>{
 assert.equal(partsShopHref(37),"/pieces?onglet=boutique&magasin=37");
 for(const bad of ["0","-2","37abc","../../", "2147483648","1e2","037"])assert.equal(partsShopId(bad),null);
 assert.equal(partsShopId("37"),37);
 const url=new URL(partsShopContactHref(37,"Entreprise & Cie"),"https://www.mkapms.fr");
 assert.equal(url.pathname,"/aide");assert.equal(url.searchParams.get("topic"),"pieces-shop");assert.equal(url.searchParams.get("reference"),"Magasin 37");assert.equal(url.searchParams.get("sujet"),"Demande concernant Entreprise & Cie");assert.equal(url.hash,"#contact");
 assert.equal(Object.keys(PARTS_SHOP_TYPES).length,6);
 assert.equal(safePublicPartImage("javascript:alert(1)"),null);assert.equal(safePublicPartImage("//untrusted.test/logo"),null);assert.equal(safePublicPartImage("https://cdn.example/logo.png"),"https://cdn.example/logo.png");
});
test("public projection lists business fields and never owner ID, contact, legal IDs or internal flags",()=>{
 assert.deepEqual(Object.keys(publicPartsShopFields).sort(),["adresse","codePostal","countryCode","description","id","logoUrl","nom","type","ville"].sort());
});
test("real directory is neutral by default; exact filters query the same existing engine and real detail URL",async()=>{
 const result=await render(createElement(ShopDirectory),path=>path==="pieces.shops"?{total:1,items:[shop]}:null);
 assert.equal(result.paths[0].path,"pieces.shops");assert.equal(result.paths[0].input.country,undefined);assert.match(result.html(),/Magasin test international/);assert.match(result.html(),/\/pieces\?onglet=boutique&magasin=37/);assert.match(result.html(),/Ajouter ma boutique/);
 assert.doesNotMatch(result.html(),/Pièces Auto Express|Oscaro Pro|24-48h/);
 const labels=result.tree.root.findAllByType("label");
 const get=(name:string)=>labels.find((l:any)=>l.children[0]===name);
 assert.equal(get("Pays").findByType("select").props.value,"");
 await act(async()=>{get("Pays").findByType("select").props.onChange({target:{value:"GN"}});});
 await act(async()=>{get("Ville").findByType("input").props.onChange({target:{value:"Conakry"}});get("Type").findByType("select").props.onChange({target:{value:"grossiste"}});});
 await act(async()=>{result.tree.root.findByType("form").props.onSubmit({preventDefault(){}});await wait();});
 const filtered=result.paths.at(-1)!;assert.equal(filtered.input.country,"GN");assert.equal(filtered.input.city,"Conakry");assert.deepEqual(filtered.input.types,["grossiste"]);result.close();
});
test("active fiche renders real public logo, full description, exact shop catalogue, real reviews and actual support CTA",async()=>{
 const result=await render(createElement(ShopDirectoryView,{rawId:"37"}),(path)=>{
  if(path==="pieces.shop")return shop;
  if(path==="pieces.catalog")return {total:1,items:[part]};
  if(path==="reputationEngine.reputation")return {totalReviews:0,averageRating:null,raison:"Aucun avis publié."};
  if(path==="reviewsV2.list")return [];
  return [];
 });
 assert.match(result.html(),/Magasin test international/);assert.match(result.html(),/\/uploads\/test-logo.png/);assert.match(result.html(),/Ligne 2/);assert.match(result.html(),/Filtre test/);assert.match(result.html(),/"100"," ","GNF"," ","HT"/);assert.doesNotMatch(result.html(),/"100"," ","GNF"," ","TTC"|tel:|mailto:/);
 assert.match(result.html(),/Aucun avis publié/);assert.match(result.html(),/Contacter via MKA.P-MS/);assert.match(result.html(),/\/pieces\/produit\/89/);
 assert.ok(result.paths.some(p=>p.path==="pieces.catalog"&&p.input.shopId===37&&p.input.country===undefined));
 assert.ok(result.paths.some(p=>p.path==="reputationEngine.reputation"&&p.input.targetType==="boutique_pieces"&&p.input.targetId===37));
 result.close();
});
test("unregistered or inactive shop does not render catalogue or reviews; malformed ID doesn't query at all",async()=>{
 const absent=await render(createElement(ShopDirectoryView,{rawId:"37"}),()=>null);assert.match(absent.html(),/Magasin indisponible/);assert.deepEqual(absent.paths.map(p=>p.path),["pieces.shop"]);absent.close();
 const invalid=await render(createElement(ShopDirectoryView,{rawId:"x"}),()=>null);assert.match(invalid.html(),/Magasin indisponible/);assert.equal(invalid.paths.length,0);invalid.close();
});
test("legacy supplier view uses actual grossistes and distributeurs without fabricated metrics",async()=>{
 const result=await render(createElement(ShopDirectory,{fournisseursOnly:true}),()=>({total:0,items:[]}));assert.deepEqual(result.paths[0].input.types,["grossiste","distributeur"]);assert.match(result.html(),/Aucun magasin référencé/);assert.match(result.html(),/Espace fournisseur/);result.close();
});
