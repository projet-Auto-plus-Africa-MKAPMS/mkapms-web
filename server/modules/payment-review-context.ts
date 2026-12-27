import {and,desc,eq} from "drizzle-orm";
import {db} from "../db.js";
import {annonces,auditLogs,bookings,devisGarageRequests,payments,partsOrders,partsGuestOrders,rentalApplications,subscriptions} from "../schema.js";
import {orderItems} from "../order-engine/schema.js";
import {cgDossiers} from "./cartegrise.js";
import {deliveryMissions} from "./livraison.js";
import {paymentTransactions} from "../payment-engine/schema.js";
import {getPlan} from "@shared/plans.js";
import {positiveId,PAYMENT_REVIEW_OUTCOMES,type PaymentReviewOutcome} from "./payment-admin-review.js";

type Payment=Pick<typeof payments.$inferSelect,"id"|"userId"|"bookingId"|"vehicleId"|"rentalApplicationId"|"subscriptionId"|"stripeSessionId"|"metadata">;
type BusinessRecord={kind:string;id:number;label:string;status:string;reference:string;route?:string;routeLabel?:string};
type ReviewRecord={id:number;actorId:number|null;createdAt:Date;outcome:PaymentReviewOutcome;note:string};
const obj=(x:unknown):Record<string,unknown>=>x&&typeof x==="object"?x as Record<string,unknown>:{};
const isOutcome=(x:unknown):x is PaymentReviewOutcome=>(PAYMENT_REVIEW_OUTCOMES as readonly unknown[]).includes(x);
export async function paymentReviewContext(p:Payment){
 const records:BusinessRecord[]=[],warnings:string[]=[];
 let reviews:ReviewRecord[]|null=null,pendingNoticeAt:Date|null=null,noticeAvailable=true;
 const m=obj(p.metadata),kind=typeof m.payment_kind==="string"?m.payment_kind:"";
 // Metadata is never returned raw; each ID must be an allowlisted server
 // context and independently match the actual local owner.
 const add=async(label:string,load:()=>Promise<BusinessRecord|undefined>)=>{
   try{const row=await load();if(row)records.push(row);else warnings.push(label+" : dossier lié non retrouvé ou propriétaire différent.");}
   catch{warnings.push(label+" : vérification indisponible.");}
 };
 if(p.bookingId)await add("Réservation",async()=>{
  const [r]=await db.select({id:bookings.id,type:bookings.type,status:bookings.status}).from(bookings).where(and(eq(bookings.id,p.bookingId!),eq(bookings.userId,p.userId))).limit(1);
  return r?{kind:"booking",id:r.id,label:"Réservation",status:r.status,reference:r.type,route:"/admin#admin-dernieres-reservations",routeLabel:"Registre des réservations"}:undefined;
 });
 const rentalId=p.rentalApplicationId??(kind==="rental_deposit"?positiveId(m.applicationId):null);
 if(rentalId)await add("Candidature location",async()=>{
  const [r]=await db.select({id:rentalApplications.id,status:rentalApplications.status}).from(rentalApplications).where(and(eq(rentalApplications.id,rentalId),eq(rentalApplications.userId,p.userId))).limit(1);
  return r?{kind:"rental",id:r.id,label:"Candidature location",status:r.status,reference:"#"+r.id,...(r.status==="submitted"?{route:"/admin#admin-candidatures-de-location-flotte",routeLabel:"Candidatures soumises"}:r.status==="paid"?{route:"/admin#admin-candidatures-payees-creer-le-contrat",routeLabel:"Candidatures avec acompte enregistré"}:{})}:undefined;
 });
 if(p.subscriptionId||p.stripeSessionId)try{
  const criteria=p.subscriptionId?eq(subscriptions.id,p.subscriptionId):eq(subscriptions.stripeSessionId,p.stripeSessionId!);
  const [r]=await db.select({id:subscriptions.id,status:subscriptions.status,planCode:subscriptions.planCode}).from(subscriptions).where(and(criteria,eq(subscriptions.userId,p.userId))).limit(1);
  if(r)records.push({kind:"subscription",id:r.id,label:"Abonnement enregistré",status:r.status,reference:r.planCode,route:"/comptabilite/abonnements",routeLabel:"Registre des abonnements"});
  else if(p.subscriptionId)warnings.push("Abonnement lié non retrouvé ou propriétaire différent.");
 }catch{warnings.push("Abonnement : vérification indisponible.");}
 const devisId=kind==="garage_prestation"?positiveId(m.devisId):null;
 if(devisId)await add("Demande de devis",async()=>{
  const [r]=await db.select({id:devisGarageRequests.id,status:devisGarageRequests.status,type:devisGarageRequests.typeIntervention}).from(devisGarageRequests).where(and(eq(devisGarageRequests.id,devisId),eq(devisGarageRequests.userId,p.userId))).limit(1);
  return r?{kind:"devis",id:r.id,label:"Demande de devis",status:r.status,reference:r.type,route:"/admin#admin-devis-kpi",routeLabel:"Indicateurs des devis (pas la fiche individuelle)"}:undefined;
 });
 const orderId=["vehicule_sur_commande_acompte","vehicule_sur_commande_solde"].includes(kind)?positiveId(m.orderItemId):null;
 if(orderId)await add("Commande véhicule",async()=>{
  const [r]=await db.select({id:orderItems.id,status:orderItems.status,reference:orderItems.reference}).from(orderItems).where(and(eq(orderItems.id,orderId),eq(orderItems.customerId,p.userId))).limit(1);
  return r?{kind:"order",id:r.id,label:"Commande véhicule",status:r.status,reference:r.reference,route:"/admin/commandes",routeLabel:"Centre des commandes"}:undefined;
 });
 const partsId=kind==="pieces_order"?positiveId(m.order_id):null;
 if(partsId)await add("Commande pièces",async()=>{
  const [guest]=await db.select({state:partsGuestOrders.state,emailState:partsGuestOrders.emailState,expiresAt:partsGuestOrders.expiresAt}).from(partsGuestOrders).where(and(eq(partsGuestOrders.orderId,partsId),eq(partsGuestOrders.paymentId,p.id),eq(partsGuestOrders.technicalBuyerId,p.userId))).limit(1);
  if(guest?.state==="pending"&&!p.stripeSessionId&&guest.expiresAt.getTime()<Date.now())warnings.push("Commande invitée : ouverture non résolue, rapprochement nécessaire avant libération du stock ou nouvelle tentative.");
  if(guest?.state==="paid"&&guest.emailState==="failed")warnings.push("Commande invitée payée : lien de suivi non remis, assistance nécessaire.");
  if(guest?.state==="paid"&&guest.emailState==="sending")warnings.push("Commande invitée payée : remise de l’email incertaine, vérifier avant tout renvoi.");
  let [r]=await db.select({id:partsOrders.id,status:partsOrders.status,reference:partsOrders.reference}).from(partsOrders).where(and(eq(partsOrders.id,partsId),eq(partsOrders.buyerId,p.userId))).limit(1);
  if(!r){
    [r]=await db.select({id:partsOrders.id,status:partsOrders.status,reference:partsOrders.reference}).from(partsOrders).innerJoin(partsGuestOrders,eq(partsGuestOrders.orderId,partsOrders.id)).where(and(eq(partsOrders.id,partsId),eq(partsGuestOrders.paymentId,p.id),eq(partsGuestOrders.technicalBuyerId,p.userId))).limit(1);
  }
  return r?{kind:"parts",id:r.id,label:"Commande pièces",status:r.status,reference:r.reference??"#"+r.id,route:"/superadmin/admin-pieces",routeLabel:"Registre des pièces"}:undefined;
 });
 const dossierId=kind==="carte_grise_service"?positiveId(m.dossierId):null;
 if(dossierId)await add("Démarche",async()=>{
  const [r]=await db.select({id:cgDossiers.id,status:cgDossiers.status,reference:cgDossiers.reference}).from(cgDossiers).where(and(eq(cgDossiers.id,dossierId),eq(cgDossiers.clientId,p.userId))).limit(1);
  return r?{kind:"demarches",id:r.id,label:"Démarche administrative",status:r.status,reference:r.reference,route:"/superadmin/admin-demarches",routeLabel:"Registre des démarches"}:undefined;
 });
 const missionId=kind==="livraison_mission"?positiveId(m.missionId):null;
 if(missionId)await add("Livraison",async()=>{
  const [r]=await db.select({id:deliveryMissions.id,status:deliveryMissions.status}).from(deliveryMissions).where(and(eq(deliveryMissions.id,missionId),eq(deliveryMissions.clientId,p.userId))).limit(1);
  return r?{kind:"delivery",id:r.id,label:"Mission livraison",status:r.status,reference:"LIV-"+r.id,route:"/livraison#livraison-direction",routeLabel:"Direction livraison"}:undefined;
 });
 if(p.vehicleId)await add("Véhicule",async()=>{
  const [r]=await db.select({id:annonces.id,status:annonces.status,titre:annonces.titre,type:annonces.type}).from(annonces).where(eq(annonces.id,p.vehicleId!)).limit(1);
  return r?{kind:"vehicle",id:r.id,label:"Véhicule référencé",status:r.status,reference:r.titre,route:r.type==="location"?"/superadmin/admin-location":"/superadmin/admin-vente",routeLabel:"Registre des annonces"}:undefined;
 });
 // This is a separate internal ledger. Never infer correspondence by equal
 // amount or an identical numerical ID alone.
 let internalTransactions:{id:number;reference:string;status:string;amount:string;currency:string;service:string|null}[]|null=null;
 try{internalTransactions=p.id>2147483647?[]:await db.select({id:paymentTransactions.id,reference:paymentTransactions.reference,status:paymentTransactions.status,amount:paymentTransactions.amount,currency:paymentTransactions.currency,service:paymentTransactions.service}).from(paymentTransactions).where(and(eq(paymentTransactions.legacyPaymentId,p.id),eq(paymentTransactions.userId,p.userId))).orderBy(desc(paymentTransactions.createdAt)).limit(20);}
 catch{warnings.push("Moteur de paiement interne : lecture du lien indisponible.");}
 try{
  const log=await db.select({id:auditLogs.id,actorId:auditLogs.actorId,metadata:auditLogs.metadata,createdAt:auditLogs.createdAt}).from(auditLogs).where(and(eq(auditLogs.entityType,"payment"),eq(auditLogs.entityId,p.id),eq(auditLogs.action,"payment.review"))).orderBy(desc(auditLogs.createdAt),desc(auditLogs.id)).limit(20);
  reviews=log.flatMap(r=>{const x=obj(r.metadata);return isOutcome(x.outcome)&&typeof x.note==="string"?[{id:r.id,actorId:r.actorId,createdAt:r.createdAt,outcome:x.outcome,note:x.note}]:[];});
 }catch{warnings.push("Journal interne des vérifications indisponible.");}
 try{const [latest]=await db.select({createdAt:auditLogs.createdAt}).from(auditLogs).where(and(eq(auditLogs.entityType,"payment"),eq(auditLogs.entityId,p.id),eq(auditLogs.action,"payment.pending.notice"))).orderBy(desc(auditLogs.createdAt),desc(auditLogs.id)).limit(1);pendingNoticeAt=latest?.createdAt??null;}
 catch{noticeAvailable=false;}
 const planCode=typeof m.planCode==="string"?m.planCode:typeof m.plan_code==="string"?m.plan_code:null;
 const plan=planCode?getPlan(planCode):undefined;
 return {records,warnings,internalTransactions,reviews,pendingNoticeAt,noticeAvailable,referencedPlan:plan?{code:plan.code,label:plan.label}:null};
}
