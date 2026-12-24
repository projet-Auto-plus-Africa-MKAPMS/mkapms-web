import {test} from "node:test";
import assert from "node:assert/strict";
import {cataloguePourPays,ecranDemarche} from "../../modules/cartegrise-catalogue.js";
import {carteGriseRouter} from "../cartegrise.js";
import type {Context} from "../../trpc.js";
const caller=(role?:string)=>carteGriseRouter.createCaller({req:{} as never,res:{} as never,user:role?{uid:1,role,email:"fixture@example.test"}:null} as Context);
test("Dix services réels, W distinct du WW, variantes pays",async()=>{
 const fr=await caller().catalogue({countryCode:"FR"});
 const gn=await caller().catalogue({countryCode:"GN"});
 assert.equal(fr.demarches.length,10);
 assert.equal(gn.demarches.length,10);
 assert.ok(gn.countries.some(c=>c.code==="GN"));
 assert.equal(ecranDemarche(fr.demarches.find(d=>d.code==="ww-garage")!),"/demarches/w-w-garage");
 assert.equal(fr.demarches.find(d=>d.code==="ww-garage")?.type,"w_garage");
 assert.equal(fr.demarches.find(d=>d.code==="immatriculation-provisoire")?.type,"ww_cpi");
 assert.ok(fr.demarches.find(d=>d.code==="carte-grise-demarche")?.pieces.length);
 assert.ok(gn.demarches.every(d=>d.pieces.length===0));
 assert.ok(cataloguePourPays("GN").find(d=>d.code==="duplicata-demarche")?.champs.includes("vin"));
 assert.equal(cataloguePourPays("FR").find(d=>d.code==="plaques-immatriculation")?.options?.valeurs.includes("Luxe (fond noir)"),false);
});
test("Refus avant DB : pays inconnu, non connecté, W non pro, import sans origine et dépôt étranger de pièces",async()=>{
 await assert.rejects(caller().catalogue({countryCode:"ZZ"}));
 await assert.rejects(caller().deposerDemarche({code:"duplicata-demarche",countryCode:"GN",pieces:[]}));
 await assert.rejects(caller("user").deposerDemarche({code:"ww-garage",countryCode:"GN",notes:"Demande de circulation professionnelle",pieces:[]}));
 await assert.rejects(caller("user").deposerDemarche({code:"importation-vehicule",countryCode:"GN",originCountryCode:"GN",notes:"Demande de véhicule importé",marque:"TEST",pieces:[]}));
 await assert.rejects(caller("user").deposerDemarche({code:"duplicata-demarche",countryCode:"GN",notes:"Demande de remplacement du titre",immatriculation:"TEST",option:"Perte",pieces:[{code:"piece_identite",nom:"TEST",url:"test"}]}));
});
