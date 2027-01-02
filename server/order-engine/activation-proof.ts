/** Read-only production evidence for the order engine. A complete workflow
 * must bind EVERY piece of evidence to the same actual order; no staging,
 * provider call, test evidence, manually marked paid flag or generic audit. */
import type { db } from "../db.js";
import { and,desc,eq,inArray,isNull } from "drizzle-orm";
import { annonces,payments,users } from "../schema.js";
import { docDocuments,verifyDocument } from "../document-os/index.js";
import { orderDecisions,orderDocuments,orderEngineAuditLog,orderItems,orderListings,orderStatusHistory,orderStripePaymentReceipts } from "./schema.js";
import { matchesOrderPayment,validOrderPaymentTerms,orderCheckoutCurrencySupported } from "../../shared/order-sale-readiness.js";
import { isAdmin } from "../../shared/roles.js";
import type { VerifiedProductionEvidence } from "../engine-registry/business-capabilities.js";

type Read=Pick<typeof db,"select">;
const chain=["vehicule_selectionne","disponibilite_confirmee","documents_controles","prix_marge_valides","commande_fournisseur_creee","vehicule_en_preparation","transport_organise","inspection_realisee","pret_visite_livraison","decision_finale","vendue"];
export function completedOrderHistory(statuses:readonly string[]){let index=0;for(const value of statuses)if(value===chain[index])index++;return index===chain.length&&statuses.at(-1)==="vendue";}
export function matchedOrderReceipt(order:typeof orderItems.$inferSelect,receipt:typeof orderStripePaymentReceipts.$inferSelect,payment:typeof payments.$inferSelect,kind:"vehicule_sur_commande_acompte"|"vehicule_sur_commande_solde"){
 const deposit=kind==="vehicule_sur_commande_acompte", expected=deposit?order.depositAmount:order.balanceAmount,ref=deposit?order.depositPaymentRef:order.balancePaymentRef;
 const metadata=payment.metadata as Record<string,unknown>|null;
 return orderCheckoutCurrencySupported(order.currency)&&receipt.kind===kind&&receipt.liveMode&&!receipt.isReviewAccount&&receipt.orderItemId===order.id&&receipt.userId===order.customerId&&receipt.paymentId===ref&&payment.id===ref&&payment.userId===order.customerId&&payment.status==="paid"&&payment.type===(deposit?"society_acompte":"vehicle_purchase")&&receipt.stripeSessionId.startsWith("cs_live_")&&receipt.stripeSessionId===payment.stripeSessionId&&receipt.stripeIntentId===payment.stripePaymentIntentId&&metadata?.payment_kind===kind&&String(metadata?.orderItemId)===String(order.id)&&matchesOrderPayment(expected,order.currency,receipt.amountMinor/100,receipt.currency)&&matchesOrderPayment(payment.amount,payment.currency,receipt.amountMinor/100,receipt.currency);
}
const docRequirements={contrat:"contrat_vente",pv_inspection:"proces_verbal",pv_remise:"proces_verbal",facture_finale:"facture",recu_acompte:"recu",facture_solde:"facture"} as const;
export async function readVerifiedOrderActivation(read:Read):Promise<VerifiedProductionEvidence|null>{
 // Bounded newest histories first; no result is a lack of proof, never a failure-to-active override.
 const orders=await read.select().from(orderItems).where(eq(orderItems.status,"vendue")).orderBy(desc(orderItems.updatedAt)).limit(50);
 for(const o of orders){
  if(!validOrderPaymentTerms(o))continue;
  const [owner]=await read.select({id:users.id,isReviewDemoAccount:users.isReviewDemoAccount,reviewScope:users.reviewScope,email:users.email}).from(users).where(eq(users.id,o.customerId)).limit(1);
  if(!owner||owner.isReviewDemoAccount||owner.reviewScope||/\.invalid$/i.test(owner.email))continue;
  const [listing]=await read.select({id:orderListings.id}).from(orderListings).innerJoin(annonces,eq(orderListings.annonceId,annonces.id)).where(and(eq(orderListings.annonceId,o.annonceId),eq(orderListings.supplierProfileId,o.supplierProfileId),o.vehicleItemId===null?isNull(orderListings.vehicleItemId):eq(orderListings.vehicleItemId,o.vehicleItemId),eq(annonces.type,"vente"),eq(annonces.ownership,"partenaire"),eq(annonces.status,"vendue"))).limit(1);
  if(!listing)continue;
  const [decision]=await read.select().from(orderDecisions).where(and(eq(orderDecisions.orderItemId,o.id),eq(orderDecisions.decision,"accepte"))).limit(1);
  if(!decision)continue;
  const [actor]=await read.select({role:users.role,isReviewDemoAccount:users.isReviewDemoAccount,reviewScope:users.reviewScope,email:users.email}).from(users).where(eq(users.id,decision.decidedBy)).limit(1);
  if(!actor||!isAdmin(actor.role)||actor.isReviewDemoAccount||actor.reviewScope||/\.invalid$/i.test(actor.email))continue;
  const history=await read.select({id:orderStatusHistory.id,status:orderStatusHistory.status,actorId:orderStatusHistory.actorId}).from(orderStatusHistory).where(eq(orderStatusHistory.orderItemId,o.id)).orderBy(orderStatusHistory.createdAt,orderStatusHistory.id);
  if(!completedOrderHistory(history.map(h=>h.status))||history.at(-1)?.actorId!==decision.decidedBy)continue;
  const [audit]=await read.select({id:orderEngineAuditLog.id,detail:orderEngineAuditLog.detail}).from(orderEngineAuditLog).where(and(eq(orderEngineAuditLog.orderItemId,o.id),eq(orderEngineAuditLog.action,"commande.decision_prise"),eq(orderEngineAuditLog.actorId,decision.decidedBy))).limit(1);
  if(audit?.detail?.decision!=="accepte")continue;
  const due=[{amount:o.depositAmount,ref:o.depositPaymentRef,kind:"vehicule_sur_commande_acompte" as const},{amount:o.balanceAmount,ref:o.balancePaymentRef,kind:"vehicule_sur_commande_solde" as const}].filter(p=>Number(p.amount)>0);
  if(!due.length)continue;
  const paymentRefs:number[]=[];
  for(const p of due){if(!p.ref)break;const [payment]=await read.select().from(payments).where(eq(payments.id,p.ref)).limit(1);const [receipt]=await read.select().from(orderStripePaymentReceipts).where(and(eq(orderStripePaymentReceipts.paymentId,p.ref),eq(orderStripePaymentReceipts.orderItemId,o.id),eq(orderStripePaymentReceipts.kind,p.kind))).limit(1);if(!payment||!receipt||receipt.createdAt>decision.createdAt||receipt.eventCreated*1000<o.createdAt.getTime()-60_000||!matchedOrderReceipt(o,receipt,payment,p.kind))break;paymentRefs.push(receipt.id);}
  if(paymentRefs.length!==due.length)continue;
  const required:(keyof typeof docRequirements)[]=["contrat","pv_inspection","pv_remise","facture_finale",...(Number(o.depositAmount)>0?["recu_acompte" as const]:[]),...(Number(o.balanceAmount)>0?["facture_solde" as const]:[])];
  const docs=await read.select({type:orderDocuments.documentType,doc:docDocuments}).from(orderDocuments).innerJoin(docDocuments,eq(orderDocuments.docDocumentId,docDocuments.id)).where(and(eq(orderDocuments.orderItemId,o.id),inArray(orderDocuments.documentType,required),eq(docDocuments.ownerUserId,o.customerId),eq(docDocuments.linkedEntityType,"order_item"),eq(docDocuments.linkedEntityId,o.id),isNull(docDocuments.cancelledAt)));
  const docRefs:number[]=[];
  for(const type of required){
   const signRequired=["contrat","pv_inspection","pv_remise"].includes(type);
   const amount=type==="facture_finale"?o.totalAmount:type==="recu_acompte"?o.depositAmount:type==="facture_solde"?o.balanceAmount:null;
   let found=false;
   for(const {doc} of docs.filter(d=>d.type===type)){
    if(docRefs.includes(doc.id)||doc.typeCode!==docRequirements[type]||!doc.issuedAt||!doc.legalEntityCode||!doc.authorUserId||signRequired&&(doc.status!=="signe"||!doc.signedAt||!doc.signatureName)||amount!==null&&!matchesOrderPayment(amount,o.currency,Number(doc.amountTtc),doc.currency??""))continue;
    const [author]=await read.select({role:users.role,isReviewDemoAccount:users.isReviewDemoAccount,reviewScope:users.reviewScope,email:users.email}).from(users).where(eq(users.id,doc.authorUserId)).limit(1);
    if(!author||!isAdmin(author.role)||author.isReviewDemoAccount||author.reviewScope||/\.invalid$/i.test(author.email))continue;
    // Canonical Document OS verifies real issuer, current status and rejects browser edition traces.
    if(!(await verifyDocument(doc.reference)).valid)continue;
    docRefs.push(doc.id);found=true;break;
   }
   if(!found)break;
  }
  if(docRefs.length!==required.length)continue;
  return {engine:"order_engine",environment:"production",checkedAt:new Date().toISOString(),references:[{kind:"completed_order",ref:`order:${o.id}`},{kind:"confirmed_matching_payment",ref:`stripe-receipts:${paymentRefs.join(",")}`},{kind:"order_decision_history",ref:`decision:${decision.id}:audit:${audit.id}:step:${history.at(-1)?.id}`},{kind:"required_documents",ref:`document-os:${docRefs.join(",")}`}]};
 }
 return null;
}
