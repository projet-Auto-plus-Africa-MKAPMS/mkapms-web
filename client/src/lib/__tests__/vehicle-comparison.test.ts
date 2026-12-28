import test from "node:test";
import assert from "node:assert/strict";
import { comparableBestPrice, declaredPrice, displayedPrice, equipment, MISSING, publicVehicles, scalar, suggestedVehicles, toggleComparison, type CompareVehicle } from "../vehicleComparison";
const fixture=(id:number, override:Partial<CompareVehicle>={}):CompareVehicle=>({id,titre:"Fixture "+id,marque:"Test",modele:"Test",type:"vente",status:"publiee",prix:1000+id,devise:"EUR",pays:"FR",...override});
test("public results and suggestions respect sale/rental, country and published state, with no duplicates",()=>{
 const data=[fixture(1),fixture(1),fixture(2,{pays:"DE"}),fixture(3,{type:"location"}),fixture(4,{status:"brouillon"}),fixture(5),fixture(6)];
 assert.deepEqual(publicVehicles(data,"vente","FR").map(v=>v.id),[1,5,6]);
 assert.deepEqual(publicVehicles(data,"location","FR").map(v=>v.id),[3]);
 assert.equal(publicVehicles(data,"location","GN").length,0);
 assert.deepEqual(suggestedVehicles(publicVehicles(data,"vente","FR")).map(v=>v.id),[1,5]);
 assert.equal(suggestedVehicles([fixture(1)]).length,1);
});
test("add/remove: no duplicates, max four, empty selection supported",()=>{
 let selected:CompareVehicle[]=[];
 for(let i=1;i<=5;i++) selected=toggleComparison(selected,fixture(i));
 assert.equal(selected.length,4);assert(!selected.some(v=>v.id===5));
 selected=toggleComparison(selected,fixture(2));assert.equal(selected.length,3);
 selected=toggleComparison(selected,fixture(5));assert.equal(selected.length,4);
 for(const v of [...selected]) selected=toggleComparison(selected,v);
 assert.equal(selected.length,0);
});
test("prices in native currency, strict comparable price and rental period",()=>{
 assert.equal(comparableBestPrice([fixture(1),fixture(2)],"achat"),1001);
 assert.equal(comparableBestPrice([fixture(1),fixture(2,{devise:"USD"})],"achat"),null);
 assert.equal(comparableBestPrice([fixture(1),fixture(2,{prix:0})],"achat"),null);
 assert.equal(comparableBestPrice([fixture(1)],"achat"),null);
 const rental=fixture(1,{type:"location",prixJour:null,prixSemaine:100,prixMois:350});
 assert.equal(declaredPrice(rental,"jour"),null);
 assert.match(displayedPrice(rental,"semaine"),/100.*EUR/);
 assert.equal(comparableBestPrice([rental,fixture(2,{type:"location",prixJour:20})],"jour"),null);
 assert.equal(displayedPrice(fixture(1,{devise:null}),"achat"),"Prix sur demande");
});
test("equipment and optional values aren't fabricated",()=>{
 assert.deepEqual(equipment(fixture(1,{equipements:["GPS",null," GPS "],confort:["Sièges"],securite:null})),["GPS","Sièges"]);
 assert.deepEqual(equipment(fixture(1)),[]);
 assert.equal(scalar(undefined),MISSING);assert.equal(scalar(0," km"),"0 km");
});

