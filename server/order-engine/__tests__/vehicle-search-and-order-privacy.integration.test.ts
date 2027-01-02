/** Local disposable PostgreSQL only. No provider, email, real supplier, payment
 * or announcement requests. Real schema, router and transaction constraints. */
import assert from "node:assert/strict";
import { and,eq } from "drizzle-orm";
import { db,pool } from "../../db.js";
import { annonces,users,supportTickets } from "../../schema.js";
import { supportRouter } from "../../routers/support.js";
import { orderEngineRouter } from "../index.js";
import { orderItems,orderListings,orderDocuments,orderStatusHistory } from "../schema.js";
import { createDocument,listDocuments,documentOsRouter } from "../../document-os/index.js";
import { avancerStatut, genererDocumentCommande } from "../service.js";
import { resumeService } from "../../../shared/serviceNavigation.js";
import { readVerifiedOrderActivation } from "../activation-proof.js";
import { readBusinessActivationProof } from "../../engine-registry/business-activation-proof.js";
const url=new URL(process.env.DATABASE_URL??"postgres://invalid.invalid/no_database");
assert.ok(["localhost","127.0.0.1"].includes(url.hostname)&&url.pathname==="/test_order_search_privacy"&&process.env.ORDER_ENGINE_TEST_DB==="disposable","Disposable PostgreSQL fixture only");
assert.notEqual(process.env.NODE_ENV,"production");
const ctx=(id:number|null,role="user",email="fixture@example.invalid")=>({req:{headers:{},cookies:{},ip:"127.0.0.1"} as never,res:{} as never,user:id?{uid:id,role,email}:null});
async function main(){
 const [employee,customer,other]=await db.insert(users).values([{email:"staff-privacy@example.invalid",name:"Fixture staff",role:"employee",status:"active"},{email:"customer-request@example.invalid",name:"Fixture customer",role:"user",status:"active"},{email:"other-request@example.invalid",name:"Fixture other",role:"user",status:"active"}]).returning({id:users.id});
 const client=orderEngineRouter.createCaller(ctx(customer.id)),otherClient=orderEngineRouter.createCaller(ctx(other.id)),guest=orderEngineRouter.createCaller(ctx(null));
 const data={category:"auto" as const,make:"Toyota",model:"RAV4",country:"GN",city:"Conakry",budget:"200000000",currency:"GNF",details:"Fixture locale uniquement"};
 await assert.rejects(()=>guest.demanderRechercheVehicule(data));
 await assert.rejects(()=>client.demanderRechercheVehicule({...data,country:"ZZ"}));
 await assert.rejects(()=>client.demanderRechercheVehicule({...data,currency:undefined}));
 const search=await client.demanderRechercheVehicule(data);
 assert.equal(search.status,"ouvert");assert.match(search.reference,/^SUP-\d+$/);assert.equal((await client.demanderRechercheVehicule(data)).id,search.id,"same retry must recover dossier");
 assert.equal((await client.mesRecherchesVehicule()).length,1);assert.equal((await otherClient.mesRecherchesVehicule()).length,0);
 const [ticket]=await db.select().from(supportTickets).where(eq(supportTickets.id,search.id));assert.equal(ticket.userId,customer.id);assert.equal(ticket.contactEmail,"customer-request@example.invalid");assert.match(ticket.message,/Conakry.*GN/);assert.match(ticket.message,/200000000 GNF/);assert.match(ticket.message,/aucune commande/i);
 const support=supportRouter.createCaller(ctx(customer.id));await support.myDetail({id:search.id});await assert.rejects(()=>supportRouter.createCaller(ctx(other.id)).myDetail({id:search.id}));
 assert.equal((await db.select().from(orderItems)).length,0,"search must not create order");assert.equal((await db.select().from(annonces)).length,0,"search must not create announcement");
 const [offer]=await db.insert(annonces).values({ownerId:employee.id,titre:"Fixture vente sur commande",marque:"Toyota",modele:"RAV4",type:"vente",status:"publiee",ownership:"partenaire",prix:"200000000",devise:"GNF"}).returning({id:annonces.id});
 await assert.rejects(()=>client.creerCommande({annonceId:offer.id}),/vérifiée/);
 await db.insert(orderListings).values({annonceId:offer.id,supplierProfileId:930001,creationMode:"manuelle",createdByEmployeeId:employee.id,exactPickupAddress:"Adresse fictive réservée"});
 await assert.rejects(()=>client.creerCommande({annonceId:offer.id,currency:"EUR"}),/devise/);
 await db.update(annonces).set({status:"archivee"}).where(eq(annonces.id,offer.id));await assert.rejects(()=>client.creerCommande({annonceId:offer.id}),/disponible/);await db.update(annonces).set({status:"publiee"}).where(eq(annonces.id,offer.id));
 const race=await Promise.allSettled([client.creerCommande({annonceId:offer.id}),otherClient.creerCommande({annonceId:offer.id})]);assert.equal(race.filter(r=>r.status==="fulfilled").length,1);assert.equal(race.filter(r=>r.status==="rejected").length,1);
 const [order]=await db.select().from(orderItems).where(eq(orderItems.annonceId,offer.id));assert.equal(order.currency,"GNF");const winner=race.find(r=>r.status==="fulfilled");assert.ok(winner?.status==="fulfilled");assert.equal(Object.keys(winner.value).sort().join(","),"id,reference");
 const owner=order.customerId===customer.id?client:otherClient,outsider=order.customerId===customer.id?otherClient:client;
 assert.equal(resumeService("/vehicule-sur-commande?vue=demande"),"/vehicule-sur-commande?vue=demande");assert.equal(resumeService("/vehicule-sur-commande?vue=demande&next=https://evil.invalid"),undefined);
 await assert.rejects(()=>owner.creerCheckoutAcompte({orderItemId:order.id,successPath:"/vehicule-sur-commande",cancelPath:"/vehicule-sur-commande"}),/indisponible pour cette devise/);
 assert.equal((await owner.detailCommandeClient({orderItemId:order.id})).paiementPossible,false);
 assert.equal((await owner.detailCommandeClient({orderItemId:order.id})).exactPickupAddress,null);await assert.rejects(()=>outsider.detailCommandeClient({orderItemId:order.id}));
 const step={orderItemId:order.id,to:"disponibilite_confirmee" as const,actorType:"employe" as const,actorId:employee.id};
 const steps=await Promise.allSettled([avancerStatut(step),avancerStatut(step)]);assert.equal(steps.filter(r=>r.status==="fulfilled").length,1);assert.equal((await db.select().from(orderStatusHistory).where(and(eq(orderStatusHistory.orderItemId,order.id),eq(orderStatusHistory.status,"disponibilite_confirmee")))).length,1);
 assert.equal((await owner.detailCommandeClient({orderItemId:order.id})).exactPickupAddress,"Adresse fictive réservée");
 const ownDoc=await genererDocumentCommande({orderItemId:order.id,documentType:"devis",actorId:employee.id});
 const internalDoc=await genererDocumentCommande({orderItemId:order.id,documentType:"bon_commande",actorId:employee.id});
 const historic=await createDocument({typeCode:"ordre_mission_transporteur",ownerUserId:order.customerId,linkedEntityType:"order_item",linkedEntityId:order.id});
 await db.insert(orderDocuments).values({orderItemId:order.id,documentType:"ordre_mission_transporteur",docDocumentId:historic.id,generatedBy:employee.id});
 const external=await createDocument({typeCode:"attestation",ownerUserId:other.id===order.customerId?customer.id:other.id,linkedEntityType:"external",linkedEntityId:9999});
 await db.insert(orderDocuments).values({orderItemId:order.id,documentType:"controle_technique",docDocumentId:external.id,generatedBy:employee.id});
 const detail=await owner.detailCommandeClient({orderItemId:order.id});assert.deepEqual(detail.documents.map(d=>d.documentType),["devis"]);assert.equal(detail.documents[0].status,"brouillon");assert.ok(!("generatedBy" in detail.documents[0])&&!("docDocumentId"in detail.documents[0]));
 const mine=await listDocuments(order.customerId);assert.ok(mine.some(d=>d.id===ownDoc.docDocumentId));assert.ok(!mine.some(d=>d.id===historic.id||d.id===internalDoc.docDocumentId));
 await assert.rejects(()=>documentOsRouter.createCaller(ctx(order.customerId)).documents.updateStatus({id:historic.id,status:"annule"}));
 await avancerStatut({orderItemId:order.id,to:"annulee",actorType:"employe",actorId:employee.id});assert.equal((await owner.detailCommandeClient({orderItemId:order.id})).exactPickupAddress,null);
 // Deliberately incomplete local fixture: a sold status without linked payment,
 // decision/history and official docs must never constitute production proof.
 await db.update(orderItems).set({status:"vendue",totalAmount:"200000000",depositAmount:"0",balanceAmount:"200000000"}).where(eq(orderItems.id,order.id));
 await db.update(annonces).set({status:"vendue"}).where(eq(annonces.id,offer.id));
 assert.equal(await readVerifiedOrderActivation(db),null,"A sold status by itself cannot activate the motor");
 assert.equal(await readBusinessActivationProof("order_engine",db),null,"No production assertion in fixtures");
 console.log("PASS search brief, ownership, receipt replay, real order transaction concurrency, currency, private document isolation, address and proof guard (isolated fixtures only)");
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>pool.end());
