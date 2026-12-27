import test from "node:test";
import assert from "node:assert/strict";
import { guestPickupQuote,guestOrderInput } from "./guest-quote.js";
const shop={id:1,nom:"Magasin test",active:true,countryCode:"FR",adresse:"10 rue de test",ville:"Paris",codePostal:"75001"};
const item={id:2,shopId:1,nom:"Fixt",active:true,fournisseurId:null,currency:"EUR",prixHt:"10.01",prixTtc:"12.01"};
const stocks=[{id:2,catalogId:2,quantite:3,quantiteReservee:2,siteId:null},{id:3,catalogId:2,quantite:5,quantiteReservee:1,siteId:null}];
const input={shopId:1,items:[{catalogId:2,quantite:3}]};
test("TTC exact et allocation sur plusieurs lignes dans l’ordre",()=>{
 const q=guestPickupQuote(input,shop,[item],stocks);
 assert.equal(q.totalCents,3603);assert.equal(q.netCents,3003);
 assert.deepEqual(q.allocations,[{stockId:2,quantity:1},{stockId:3,quantity:2}]);
});
test("prix, stock et vendeur non éligibles refusés",()=>{
 for(const patch of [{active:false},{prixTtc:null},{currency:"GNF"},{shopId:99},{fournisseurId:10}])assert.throws(()=>guestPickupQuote(input,shop,[{...item,...patch}],stocks));
 assert.throws(()=>guestPickupQuote(input,{...shop,adresse:null},[item],stocks));
 assert.throws(()=>guestPickupQuote(input,shop,[item],stocks.map(s=>({...s,siteId:9}))));
});
test("quantité, doublons et livraison non prises pour acquises",()=>{
 assert.throws(()=>guestPickupQuote({...input,items:[...input.items,...input.items]},shop,[item],stocks));
 assert.throws(()=>guestPickupQuote({...input,items:[{catalogId:2,quantite:6}]},shop,[item],stocks));
 assert.equal(guestOrderInput.safeParse({...input,items:[{catalogId:2,quantite:1.5}],email:"guest@example.test",attempt:"a".repeat(64),acceptedCents:3603}).success,false);
});
