import test from "node:test";
import assert from "node:assert/strict";
import { montantSaisi,sousTotalPiecesMainOeuvre,devisPreparatoire,brouillonClient,comparablesExacts } from "./iaMetiers";
import { preparerBrouillonMetier,retirerBrouillonMetier } from "./iaMetiersDraft";
test("no quote amount or taxes invented; arithmetic only on supplied amounts",()=>{
 assert.equal(montantSaisi(""),null);assert.equal(montantSaisi("-10"),null);assert.equal(montantSaisi("1.234"),null);assert.equal(sousTotalPiecesMainOeuvre("10,25","20.50"),3075);
 const d=devisPreparatoire({vehicule:"Clio",intervention:"Vidange",pieces:"",main:"20",devise:"GNF"});assert.match(d,/À chiffrer/);assert.doesNotMatch(d,/Sous-total/);
});
test("market exact scope, same currency and city, no synthetic results",()=>{
 const c={marque:"Renault",modele:"Clio",pays:"GN",devise:"GNF",ville:"Conakry"};
 const row={id:1,...c,prix:"1000"};assert.deepEqual(comparablesExacts([row,{...row,id:2,pays:"FR"},{...row,id:3,devise:"EUR"},{...row,id:4,modele:"Clio II"},{...row,id:5,ville:"Boké"}],c),[row]);
});
test("client response uses only supplied facts, no payment or deadline promised",()=>{
 const d=brouillonClient("retard","Pièce indisponible","");assert.match(d,/Pièce indisponible/);assert.doesNotMatch(d,/24h|remboursé|garanti|€|%/);
});
test("handoff is one-use and owner scoped, expires",()=>{
 const id=preparerBrouillonMetier(42,"Brouillon test",1000);assert(id);
 assert.equal(retirerBrouillonMetier(id,43,1001),null);assert.equal(retirerBrouillonMetier(id,42,1002),null);
 const id2=preparerBrouillonMetier(42,"Texte privé",1000);assert(id2);assert.equal(retirerBrouillonMetier(id2,42,1001)?.texte,"Texte privé");assert.equal(retirerBrouillonMetier(id2,42,1002),null);
 const id3=preparerBrouillonMetier(42,"Ancien texte",1000);assert(id3);assert.equal(retirerBrouillonMetier(id3,42,62000),null);
});

test("accented exact comparables preserve model, city, currency, country",()=>{
 const c={marque:"citroen",modele:"C3",ville:"Saint Étienne",devise:"EUR",pays:"FR"};
 const a={id:1,marque:"Citroën",modele:" c3  ",ville:"Saint Etienne",devise:"EUR",pays:"FR"};
 assert.deepEqual(comparablesExacts([a,{...a,id:2,modele:"C3 Aircross"},{...a,id:3,pays:"GN"},{...a,id:4,devise:"GNF"},{...a,id:5,ville:"Paris"}],c),[a]);
});
