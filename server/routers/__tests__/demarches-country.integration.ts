import assert from "node:assert/strict";
import {db,pool} from "../../db.js";
import {cgDossiers,serviceTracking} from "../../schema.js";
import {eq,and} from "drizzle-orm";
import {carteGriseRouter} from "../cartegrise.js";
import type {Context} from "../../trpc.js";
const url=new URL(process.env.DATABASE_URL||"http://invalid");
assert.ok(["localhost","127.0.0.1"].includes(url.hostname)&&(url.port==="55432"||(url.port==="5432"&&url.username==="univers_test"&&url.password==="disposable_ci_fixture"&&url.pathname==="/univers_test")),"Test requires isolated fixture");
const call=(uid:number,role:string)=>carteGriseRouter.createCaller({req:{} as never,res:{} as never,user:{uid,role,email:"demarches-test@example.test"}} as Context);
const client=call(900733,"user"),other=call(900734,"user"),admin=call(900735,"admin"),pro=call(900736,"pro");
try{
 const cat=await client.catalogue({countryCode:"GN"});
 for(const d of cat.demarches){
  const who=d.proUniquement?pro:client;
  const r=await who.deposerDemarche({code:d.code,countryCode:"GN",originCountryCode:d.code==="importation-vehicule"?"BE":undefined,immatriculation:d.proUniquement?undefined:"TEST-LOCAL",marque:d.proUniquement?undefined:"TEST",option:d.options?.valeurs[0],notes:"Demande fictive de test en Guinée",pieces:[]});
  const det=await who.detail({id:r.id});
  assert.equal(det.dossier.countryCode,"GN");assert.equal(det.dossier.demarcheCode,d.code);assert.equal(det.dossier.type,d.type);assert.equal(det.dossier.status,"en_verification");assert.equal(det.documents.length,0);
  assert.match(det.etapes[0].statusLabel,/orientation/);
  const [track]=await db.select().from(serviceTracking).where(and(eq(serviceTracking.serviceType,"carte_grise"),eq(serviceTracking.serviceId,r.id)));
  assert.equal(track.status,"en_verification");
  await assert.rejects(other.detail({id:r.id}));
  await assert.rejects(who.payerDossier({dossierId:r.id}),/orientation internationale/);
  await assert.rejects(admin.affecterAgence({dossierId:r.id,agenceId:1}),/Aucune agence/);
  await assert.rejects(admin.updateStatus({id:r.id,status:"accepte"}),/Statut administratif/);
  if(d.code==="importation-vehicule")assert.equal(det.dossier.originCountryCode,"BE");
 }
 const fr=await client.catalogue({countryCode:"FR"});
 const def=fr.demarches.find(d=>d.code==="duplicata-demarche")!;
 const fakePiece=(code:string)=>({code,nom:"DOCUMENT FICTIF.pdf",url:"data:application/pdf;base64,JVBERg==",mimeType:"application/pdf"});
 const pieces=def.pieces.filter(p=>p.obligatoire).map(p=>fakePiece(p.code));
 await assert.rejects(client.deposerDemarche({code:def.code,countryCode:"FR",immatriculation:"TEST-FR",option:"Vol",pieces}),/Déclaration de vol/);
 const result=await client.deposerDemarche({code:def.code,countryCode:"FR",immatriculation:"TEST-FR",option:"Vol",pieces:[...pieces,fakePiece("declaration_perte_vol")]});
 const detail=await client.detail({id:result.id});assert.equal(detail.dossier.status,"documents_a_verifier");assert.equal(detail.documents.length,pieces.length+1);
 console.log("PASS : 10 démarches GN persistées, motif, pays, droits et suivi vérifiés ; duplicata FR avec justificatifs de test.");
}finally{await pool.end();}
