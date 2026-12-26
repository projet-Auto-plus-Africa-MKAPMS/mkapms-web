import test from "node:test";
import assert from "node:assert/strict";
import { empreinteAnnonceIA, rejouerAnnonceIA, type RequeteAnnonceIA } from "./annonce-assistance-rejeu.js";
const input:RequeteAnnonceIA={sessionUserId:42,requete:"f5cc20fd-42d1-4abd-8306-e098e02886fc",type:"vente",faits:{marque:"Renault",modele:"Clio",kilometrage:"42000"},unitesConfirmees:2};
const style={ordre:["kilometrage"],titre:"vehicule",intro:"direct"};
const ligne={userId:42,unites:"-2.00",metadata:{requeteAnnonce:input.requete,empreinteAnnonce:empreinteAnnonceIA(input),versionAnnonce:1,styleAnnonce:style}};
test("same paid request reconstructs exact draft without provider or raw facts in ledger",()=>{
 const r=rejouerAnnonceIA(input,ligne);
 assert.ok(r);assert.equal(r.unitesConsommees,2);assert.match(r.proposition.description,/42000 km/);
 assert.doesNotMatch(JSON.stringify(ligne.metadata),/Renault|Clio|42000/);
 assert.deepEqual(rejouerAnnonceIA({...input,faits:{kilometrage:"42000",modele:"Clio",marque:"Renault"}},ligne),r);
});
test("different owner, facts, intent, agreed units, request ID or malformed style cannot replay",()=>{
 for(const demande of [{...input,sessionUserId:43},{...input,faits:{...input.faits,modele:"Megane"}},{...input,type:"location" as const},{...input,unitesConfirmees:3},{...input,requete:"other"}])assert.equal(rejouerAnnonceIA(demande,ligne),null);
 assert.equal(rejouerAnnonceIA(input,{...ligne,unites:"-3"}),null);
 assert.equal(rejouerAnnonceIA(input,{...ligne,metadata:{...ligne.metadata,styleAnnonce:{...style,texte:"new fact"}}}),null);
});
