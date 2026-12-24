import {test} from "node:test";
import assert from "node:assert/strict";
import {officialQuality} from "../official-vehicle-quality.js";
test("la catégorie officielle n'est pas une certification",()=>{
  assert.equal(officialQuality({id:1},false).certified,false);
  assert.equal(officialQuality({id:1,selectionMka:true},false).certified,true);
  assert.equal(officialQuality({id:8001,selectionMka:true},true).certified,false);
});
test("la batterie absente ou invalide n'est jamais estimée; zéro est conservé",()=>{
  const base={id:1,carburant:"hybride_rechargeable"};
  assert.equal(officialQuality(base,false).batteryPercent,null);
  assert.equal(officialQuality({...base,etatBatterie:101},false).batteryPercent,null);
  assert.equal(officialQuality({...base,etatBatterie:0},false).batteryPercent,0);
  assert.equal(officialQuality({...base,etatBatterie:84},false).batteryPercent,84);
  assert.equal(officialQuality({id:1,carburant:"diesel",etatBatterie:95},false).batteryPercent,null);
  assert.equal(officialQuality({id:1,carburant:"Électrique"},false).electrified,true);
});
test("seuls les champs publiés alimentent les valeurs",()=>{
  const q=officialQuality({id:44,etat:"occasion",carburant:"diesel",kilometrage:0,garanties:[{type:"Moteur"},{type:""},null]},false);
  assert.equal(q.mileage,"0 km");
  assert.equal(q.state,"Occasion");
  assert.equal(q.fuel,"Diesel");
  assert.equal(q.warrantyCount,1);
  assert.equal(q.reference,"#44");
  assert.equal(officialQuality({id:44},false).state,"État non renseigné");
});
