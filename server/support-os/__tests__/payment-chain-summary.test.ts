import test from "node:test";
import assert from "node:assert/strict";
import {summarizePaymentChain} from "../payment-chain-summary.js";
import {conclure} from "../diagnostic.js";
import type {ChainLink,LinkState} from "../../payment-engine/chain-audit.js";

const link=(state:LinkState,label:string=state):ChainLink=>({step:state,label,state,evidence:"Fixture de "+label});
const dossier=(paymentChain:ReturnType<typeof summarizePaymentChain>,transactions=1)=>conclure({domaine:"paiement",aCompte:true,echecs:0,derniereErreur:"",alertes:0,transactions,paymentChain});

test("unknown and partial evidence are not failures and never certify the chain",()=>{
 const s=summarizePaymentChain([link("non_verifiable","Historique"),link("partiel","Prestataire")]);
 assert.equal(s.etat,"partiel");
 assert.deepEqual(s.counts,{conforme:0,defaillant:0,partiel:1,non_verifiable:1});
 assert.match(s.constat,/Aucun défaut constaté dans les éléments lus/);
 assert.match(s.constat,/1 maillon\(s\) partiellement vérifié/);
 assert.match(s.constat,/1 maillon\(s\) non vérifiable/);
 assert.doesNotMatch(s.constat,/maillon\(s\) en défaut constaté|Toute la chaîne|propre à ce client/);
 assert.equal(s.manques.length,2);
 assert.match(dossier(s).cause,/Cause non établie/);
 assert.match(dossier(s,0).cause,/Cela ne prouve pas/);
});
test("only actual defective links counted as defects; unresolved links stay distinct",()=>{
 const s=summarizePaymentChain([link("defaillant","Configuration"),link("partiel","Facture"),link("non_verifiable","Journal"),link("conforme","Produit")]);
 assert.equal(s.etat,"defaillant");
 assert.match(s.constat,/^1 maillon\(s\) en défaut constaté : Configuration/);
 assert.match(s.constat,/1 maillon\(s\) partiellement vérifié\(s\) : Facture/);
 assert.match(s.constat,/1 maillon\(s\) non vérifiable\(s\) : Journal/);
 assert.equal(s.manques.length,2);
 assert.match(dossier(s).cause,/lien avec le dossier du client n’est pas établi/);
});
test("unknown only, empty, and all conform remain distinct without claiming live payment",()=>{
 assert.equal(summarizePaymentChain([]).etat,"non_verifiable");
 const unknown=summarizePaymentChain([link("non_verifiable")]);
 assert.equal(unknown.etat,"non_verifiable");
 assert.equal(unknown.counts.defaillant,0);
 const conform=summarizePaymentChain([link("conforme")]);
 assert.equal(conform.etat,"conforme");
 assert.match(conform.constat,/observation locale conforme/);
 assert.match(conform.constat,/lien avec la réclamation.*reste à établir/);
 assert.match(dossier(conform).cause,/Cause non établie/);
 assert.equal(dossier(conform).action,null);
});
test("observed local failure remains visible without attributing it to a provider",()=>{
 const x=conclure({domaine:"paiement",aCompte:true,echecs:1,derniereErreur:"événement fixture",alertes:0,transactions:1,paymentChain:summarizePaymentChain([link("non_verifiable")])});
 assert.match(x.cause,/Transaction locale en échec/);
 assert.match(x.cause,/Attribution au prestataire à confirmer/);
 assert.equal(x.action?.executee,false);
});
