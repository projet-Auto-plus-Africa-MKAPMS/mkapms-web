import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {DocumentView,buildFactureData,buildDevisData,buildContratData} from '../DocumentPDF.js';

test('payment amount remains as provided; no inferred VAT, fake identity, payment receipt or signature URL',()=>{
 const doc=buildFactureData({ref:'TEST-PAY',objet:'Paiement test',client:'Client TEST',montant:'-120 GNF',date:'25/12/2026',statut:'Remboursé',type:'Test'});
 assert.equal(doc.montantDeclare,'-120 GNF');assert.deepEqual(doc.lignes,[]);assert.equal(doc.client.email,undefined);assert.equal(doc.client.adresse,undefined);
 const html=renderToStaticMarkup(createElement(DocumentView,{doc,onClose:()=>{}}));
 assert.match(html,/BROUILLON/);assert.match(html,/document-brand\/brand-compact\.png/);assert.match(html,/document-brand\/brand-watermark\.png/);assert.match(html,/width:72mm/);assert.match(html,/width:148mm/);assert.match(html,/-120 GNF/);assert.match(html,/À confirmer/);
 assert.doesNotMatch(html,/123 456 789|FR 12 345678901|Champs-Elysees|Signe electroniquement|mkapms\.co\/doc|TVA \(20%\)/);
});
test('quote and contract drafts do not invent line items, fees or terms',()=>{
 const quote=buildDevisData({type:'Projet TEST',montant:'100 XOF',date:'25/12/2026'});
 const contrat=buildContratData({client:'Test',prix:'100 CHF'});
 for(const doc of [quote,contrat]){assert.deepEqual(doc.lignes,[]);assert.equal(doc.conditions,undefined);assert.equal(doc.client.adresse,undefined);}
 assert.equal(contrat.dureeContrat,undefined);
});
