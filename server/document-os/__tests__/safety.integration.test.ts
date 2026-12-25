/** Régressions Document OS : uniquement sur PostgreSQL local jetable. */
import assert from "node:assert/strict";
import {eq} from "drizzle-orm";
import {db,pool} from "../../db.js";
import {
 createDocument,docDocuments,documentOsRouter,updateDocumentStatus,signDocument,
 upsertLegalEntity,verifyDocument,ensureDefaultLegalEntities,renderDocumentPourEntite
} from "../index.js";
import type {Context} from "../../trpc.js";
import {signerAttestation} from "../../vo-espaces/attestations.js";

const url=new URL(process.env.DATABASE_URL||"http://invalid");
assert.ok(["localhost","127.0.0.1"].includes(url.hostname)&&["/test_document","/univers_test"].includes(url.pathname),"Test requires isolated fixture");
const ctx=(uid:number|null,role="user")=>({req:{headers:{}} as never,res:{} as never,user:uid?{uid,role,email:"document-test@example.invalid"}:null}) as Context;
const owner=documentOsRouter.createCaller(ctx(912301));
const other=documentOsRouter.createCaller(ctx(912302));
const admin=documentOsRouter.createCaller(ctx(912303,"admin"));
const employee=documentOsRouter.createCaller(ctx(912304,"employee"));
const guest=documentOsRouter.createCaller(ctx(null));
try{
 await ensureDefaultLegalEntities();
 await upsertLegalEntity({code:"test-doc-complet",countryCode:"GN",legalName:"Émetteur TEST",registrationNumber:"RCCM-TEST",taxId:"NIF-TEST",address:"Adresse fictive TEST"});
 await upsertLegalEntity({code:"test-doc-inactif",countryCode:"GN",active:false,legalName:"Émetteur TEST",registrationNumber:"RCCM-TEST",taxId:"NIF-TEST",address:"Adresse fictive"});
 await upsertLegalEntity({code:"test-doc-placeholder",countryCode:"FR",legalName:"Démo",registrationNumber:"123 456 789 00012",taxId:"FR 12 345678901",address:"12 Avenue des Champs-Élysées, 75008 Paris"});
 const legacy=await renderDocumentPourEntite("{{issuer_name}} | {{issuer_address}} | {{issuer_legal_line}}",{},"test-doc-placeholder");
 assert.ok(legacy.includes("[À COMPLÉTER]"));
 assert.doesNotMatch(legacy,/Champs-Élysées|123 456 789|FR 12 345678901/);
 for(const legalEntityCode of [null,"inconnu_fixture","guinee","test-doc-inactif","test-doc-placeholder"]){
  const doc=await createDocument({typeCode:"facture",amountTtc:120,currency:"EUR",legalEntityCode});
  assert.equal((await updateDocumentStatus(doc.id,"emis"))?.status,"brouillon");
  assert.equal((await signDocument(doc.id,{name:"Test"}))?.status,"brouillon");
  assert.deepEqual(await verifyDocument(doc.reference),{valid:false});
 }
 const facture=await createDocument({typeCode:"facture",ownerUserId:912301,amountHt:100,amountTtc:120,currency:"EUR",legalEntityCode:"test-doc-complet"});
 const avoir=await createDocument({typeCode:"facture_avoir",amountTtc:12,currency:"EUR",legalEntityCode:"test-doc-complet"});
 assert.match(facture.reference,/^FAC-/);
 assert.match(avoir.reference,/^AVO-/);
 const refs=await Promise.all(Array.from({length:12},(_,i)=>createDocument({typeCode:i%2?"facture":"facture_avoir",currency:"EUR",amountTtc:1})));
 assert.equal(new Set(refs.map(d=>d.reference)).size,refs.length);
 const old=refs.at(-1)!;
 await db.delete(docDocuments).where(eq(docDocuments.id,old.id));
 const next=await createDocument({typeCode:old.typeCode});
 assert.notEqual(next.reference,old.reference);
 for(const caller of [owner,other,employee]){
  await assert.rejects(caller.documents.updateStatus({id:facture.id,status:"emis"}),/autorisé/);
  await assert.rejects(caller.documents.sign({id:facture.id,name:"TEST"}),/autorisé/);
 }
 assert.equal((await owner.documents.mine()).some(d=>d.id===facture.id),true);
 assert.equal((await other.documents.mine()).some(d=>d.id===facture.id),false);
 const contrat=await createDocument({typeCode:"contrat_vente",ownerUserId:912301,counterpartyUserId:912302,legalEntityCode:"test-doc-complet"});
 await assert.rejects(owner.documents.sign({id:contrat.id,name:"TEST"}),/autorisé/);
 assert.equal((await admin.documents.updateStatus({id:contrat.id,status:"emis"}))?.status,"emis");
 await assert.rejects(employee.documents.sign({id:contrat.id,name:"TEST"}),/autorisé/);
 assert.equal((await owner.documents.sign({id:contrat.id,name:"Signature TEST"}))?.status,"signe");
 const contratCo=await createDocument({typeCode:"contrat_location",ownerUserId:912301,counterpartyUserId:912302,legalEntityCode:"test-doc-complet"});
 assert.equal((await admin.documents.updateStatus({id:contratCo.id,status:"emis"}))?.status,"emis");
 assert.equal((await other.documents.sign({id:contratCo.id,name:"Contrepartie TEST"}))?.status,"signe");
 const attestationInvalide=await createDocument({typeCode:"attestation",ownerUserId:912301,legalEntityCode:"guinee"});
 const refus=await signerAttestation({uid:912301},attestationInvalide.id,"TEST");
 assert.equal(refus.ok,false);assert.equal(refus.blocked,true);assert.equal(refus.signeeLe,null);
 const attestationComplete=await createDocument({typeCode:"attestation",ownerUserId:912301,legalEntityCode:"test-doc-complet"});
 assert.equal((await updateDocumentStatus(attestationComplete.id,"emis"))?.status,"emis");
 assert.equal((await signerAttestation({uid:912302},attestationComplete.id,"TEST")).ok,false);
 assert.equal((await signerAttestation({uid:912301},attestationComplete.id,"TEST")).ok,true);

 const draft=await owner.documents.create({typeCode:"facture",legalEntityCode:"test-doc-complet",amountTtc:1});
 assert.equal(draft.legalEntityCode,null);
 await assert.rejects(other.documents.updateStatus({id:draft.id,status:"archive"}),/autorisé/);
 assert.equal((await owner.documents.updateStatus({id:draft.id,status:"archive"}))?.status,"archive");
 assert.equal((await admin.documents.updateStatus({id:facture.id,status:"emis"}))?.status,"emis");
 assert.equal((await verifyDocument(facture.reference)).valid,true);
 assert.equal((await owner.documents.mineOfficialInvoices()).some(d=>d.reference===facture.reference),true);
 assert.equal((await other.documents.mineOfficialInvoices()).some(d=>d.reference===facture.reference),false);

 assert.equal((await admin.documents.updateStatus({id:facture.id,status:"annule"}))?.status,"annule");
 assert.equal((await verifyDocument(facture.reference)).valid,false);
 assert.equal((await owner.documents.mineOfficialInvoices()).some(d=>d.reference===facture.reference),false);
 // Les impressions anonymes ou client ne génèrent jamais une facture officielle.
 const trace=await guest.editions.record({typeCode:"facture",canal:"impression",ecran:"test",titre:"Facture TEST",amountTtc:50,currency:"EUR",legalEntityCode:"test-doc-complet"});
 assert.equal(trace.ok,true);
 assert.equal((await verifyDocument(trace.reference!)).valid,false);
 const [row]=await db.select().from(docDocuments).where(eq(docDocuments.reference,trace.reference!)).limit(1);
 assert.equal(row.status,"brouillon");
 assert.equal((await admin.documents.updateStatus({id:row.id,status:"emis"}))?.status,"brouillon");
 console.log("PASS : 5 émetteurs non valides, émission locale complète, 12 références concurrentes, aucune réutilisation, émission direction, signatures propriétaire/contrepartie, brouillons isolés, mine isolé, QR et éditions publiques.");
}finally{await pool.end();}
