import test from "node:test";
import assert from "node:assert/strict";
import { propositionFactuelle } from "../annonce-assistance-preview.js";
test("no preview without make and model",()=>assert.equal(propositionFactuelle("vente",{marque:"",modele:"X"},[]),null));
test("unconfirmed prefilled fields omitted, exact user-confirmed facts retained",()=>{
  const vehicule={marque:"Renault",modele:"Clio",annee:"2024",carburant:"essence",kilometrage:"42000",description:"Rayure sur le pare-chocs."};
  const p=propositionFactuelle("vente",vehicule,["kilometrage"])!;
  assert.match(p.description,/42000 km/);assert.match(p.description,/Rayure/);assert.doesNotMatch(p.description,/2024|essence|certifi|garantie/);
  assert.match(p.titre,/Vente/);
});
test("rental never adds price, insurance or availability",()=>{
  const p=propositionFactuelle("location",{marque:"Honda",modele:"Jazz",version:"Hybrid"},["version"])!;
  assert.match(p.description,/proposé à la location/);assert.match(p.titre,/Honda Jazz Hybrid/);assert.doesNotMatch(p.description,/€|assurance|disponible/);
});
import { appliquerStyleIA } from "../annonce-assistance-preview.js";
test("IA cannot invent facts: style only, rejects free text, unknown keys and duplicate order",()=>{
 const faits={marque:"Renault",modele:"Clio",kilometrage:"42000",ville:"Paris"};
 const p=appliquerStyleIA("location",faits,{ordre:["ville","kilometrage","annee"],titre:"ville",intro:"presentation"})!;
 assert.match(p.titre,/Paris/);assert.match(p.description,/Localisation : Paris[\s\S]*42000 km/);
 assert.doesNotMatch(p.description,/Année|assurance|disponible/);
 assert.equal(appliquerStyleIA("vente",faits,{ordre:[],titre:"vehicule",intro:"direct",description:"2025, état parfait"}),null);
 assert.equal(appliquerStyleIA("vente",faits,{ordre:["ville","ville"],titre:"vehicule",intro:"direct"}),null);
});
import { vendeurAutorise, unitesApprouvees } from "../annonce-assistance-preview.js";
test("no paid capability unless explicitly activated and unit cost approved",()=>{
 assert.equal(unitesApprouvees(null),null);
 assert.equal(unitesApprouvees({creditsInclus:150}),null);
 assert.equal(unitesApprouvees({annonceAssisteeActive:true}),null);
 assert.equal(unitesApprouvees({annonceAssisteeActive:false,annonceAssisteeUnites:2}),null);
 assert.equal(unitesApprouvees({annonceAssisteeActive:true,annonceAssisteeUnites:0}),null);
 assert.equal(unitesApprouvees({annonceAssisteeActive:true,annonceAssisteeUnites:0.29}),0.29);
});
test("role policy for sale and professional rental, no backoffice/supplier",()=>{
 assert.equal(vendeurAutorise("user","vente"),true);
 assert.equal(vendeurAutorise("user","location"),false);
 assert.equal(vendeurAutorise("pro","location"),true);
 for(const role of ["employee","admin","super_admin","supplier","carrier"])assert.equal(vendeurAutorise(role,"vente"),false);
});
