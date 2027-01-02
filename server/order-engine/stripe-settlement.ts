/** Server-only settlement for vehicle-on-order. Caller must have verified the
 * Stripe webhook signature. No client route; no payment/provider request.
 * Receipt proves a matched signed event, not a completed sale or activation. */
import type Stripe from "stripe";
import { and, eq, isNull, or } from "drizzle-orm";
import { db } from "../db.js";
import { payments, users } from "../schema.js";
import { orderItems, orderEngineAuditLog, orderStripePaymentReceipts } from "./schema.js";
import { emitSafe } from "../event-bus/service.js";
import { ORDER_ENGINE_META, TERMINAL_INTERNAL_STATUSES, type InternalOrderStatus } from "./contract.js";
import { matchesOrderPayment,orderCheckoutCurrencySupported } from "../../shared/order-sale-readiness.js";

export const vehicleOrderKinds=["vehicule_sur_commande_acompte","vehicule_sur_commande_solde"] as const;
type VehicleOrderKind=(typeof vehicleOrderKinds)[number];
export const isVehicleOrderPayment=(kind:unknown):kind is VehicleOrderKind=>vehicleOrderKinds.includes(kind as VehicleOrderKind);
const intId=(value:unknown)=>typeof value==="string"&&/^[1-9][0-9]{0,9}$/.test(value)&&Number(value)<=2147483647?Number(value):null;
const providerRef=(value:unknown,prefix:string)=>typeof value==="string"&&value.startsWith(prefix)&&/^[A-Za-z0-9_]{5,256}$/.test(value)?value:null;
/** Prevent signed events with missing or different purpose metadata from
 * bypassing the order-specific boundary via the historical generic handler. */
export async function isLocalVehicleOrderPaymentId(value:unknown):Promise<boolean>{
  const id=typeof value==="string"&&/^[1-9][0-9]{0,15}$/.test(value)?Number(value):0;if(!Number.isSafeInteger(id)||id<1)return false;
  const [payment]=await db.select({metadata:payments.metadata}).from(payments).where(eq(payments.id,id)).limit(1);
  return isVehicleOrderPayment((payment?.metadata as Record<string,unknown>|null)?.payment_kind);
}
export type VehicleOrderSignedReceipt={kind:VehicleOrderKind;orderItemId:number;paymentId:number;userId:number;stripeSessionId:string;stripeIntentId:string;stripeEventId:string;eventCreated:number;amountMinor:number;currency:string;liveMode:boolean};
export type VehicleOrderSettlement={state:"unpaid"|"invalid"|"already_processed"}|{state:"settled";receipt:VehicleOrderSignedReceipt};

/** Parse only events accepted by the signed webhook. The checkout currently
 * sends amounts in cents; preserve that contract and don't guess other minor units. */
export function parseVehicleOrderStripeEvent(event:Pick<Stripe.Event,"id"|"type"|"created"|"livemode">,session:Pick<Stripe.Checkout.Session,"id"|"mode"|"payment_status"|"status"|"metadata"|"client_reference_id"|"amount_total"|"currency"|"payment_intent"|"livemode">):VehicleOrderSignedReceipt|null {
  const m=session.metadata||{},kind=m.payment_kind;
  if(!isVehicleOrderPayment(kind)||!["checkout.session.completed","checkout.session.async_payment_succeeded"].includes(event.type)||session.mode!=="payment"||session.status!=="complete"||session.payment_status!=="paid")return null;
  const orderItemId=intId(m.orderItemId),paymentId=intId(m.payment_id),userId=intId(m.user_id);
  const stripeSessionId=providerRef(session.id,"cs_"),stripeIntentId=providerRef(typeof session.payment_intent==="string"?session.payment_intent:session.payment_intent?.id,"pi_"),stripeEventId=providerRef(event.id,"evt_");
  const amountMinor=session.amount_total,currency=session.currency?.toUpperCase();
  if(!orderItemId||!paymentId||!userId||session.client_reference_id!==String(userId)||!stripeSessionId||!stripeIntentId||!stripeEventId||!Number.isSafeInteger(amountMinor)||!amountMinor||amountMinor<1||!currency||!orderCheckoutCurrencySupported(currency)||!Number.isSafeInteger(event.created)||event.created<1||typeof event.livemode!=="boolean"||event.livemode!==session.livemode)return null;
  return {kind,orderItemId,paymentId,userId,stripeSessionId,stripeIntentId,stripeEventId,eventCreated:event.created,amountMinor,currency,liveMode:event.livemode};
}

/** Payment + exact order reference + immutable signed receipt commit together.
 * No status history transition: an employee still decides the next business
 * step. Lock ordering is payments followed by the order, matching checkout. */
export async function settleSignedVehicleOrderPayment(event:Pick<Stripe.Event,"id"|"type"|"created"|"livemode">,session:Stripe.Checkout.Session):Promise<VehicleOrderSettlement>{
  if(session.payment_status!=="paid")return {state:"unpaid"};
  const receipt=parseVehicleOrderStripeEvent(event,session);
  if(!receipt||(process.env.NODE_ENV==="production"&&!receipt.liveMode))return {state:"invalid"};
  const r=receipt,deposit=r.kind==="vehicule_sur_commande_acompte",kindType=deposit?"society_acompte":"vehicle_purchase";
  return db.transaction(async tx=>{
    const [payment]=await tx.select().from(payments).where(eq(payments.id,r.paymentId)).for("update").limit(1);
    if(!payment||payment.userId!==r.userId||payment.type!==kindType||payment.stripeSessionId!==r.stripeSessionId||payment.stripePaymentIntentId&&payment.stripePaymentIntentId!==r.stripeIntentId)return {state:"invalid" as const};
    const stored=payment.metadata as Record<string,unknown>|null;
    if(stored?.payment_kind!==r.kind||String(stored.orderItemId)!==String(r.orderItemId)||!matchesOrderPayment(payment.amount,payment.currency,r.amountMinor/100,r.currency))return {state:"invalid" as const};
    const [order]=await tx.select().from(orderItems).where(eq(orderItems.id,r.orderItemId)).for("update").limit(1);
    if(!order||order.customerId!==r.userId||!matchesOrderPayment(deposit?order.depositAmount:order.balanceAmount,order.currency,r.amountMinor/100,r.currency))return {state:"invalid" as const};
    const attached=deposit?order.depositPaymentRef:order.balancePaymentRef;
    // Legacy already-paid rows are never retrospectively marked as proved.
    if(payment.status==="paid")return {state:attached===r.paymentId?"already_processed":"invalid" as const};
    if(!["pending","failed"].includes(payment.status)||attached!==null||TERMINAL_INTERNAL_STATUSES.includes(order.status as InternalOrderStatus))return {state:"invalid" as const};
    if(!deposit&&order.depositPaymentRef===null&&(order.depositAmount===null||Number(order.depositAmount)!==0))return {state:"invalid" as const};
    const [collision]=await tx.select({id:orderStripePaymentReceipts.id}).from(orderStripePaymentReceipts).where(or(eq(orderStripePaymentReceipts.stripeEventId,r.stripeEventId),eq(orderStripePaymentReceipts.stripeIntentId,r.stripeIntentId),eq(orderStripePaymentReceipts.stripeSessionId,r.stripeSessionId),eq(orderStripePaymentReceipts.paymentId,r.paymentId),and(eq(orderStripePaymentReceipts.orderItemId,r.orderItemId),eq(orderStripePaymentReceipts.kind,r.kind)))).limit(1);
    if(collision)return {state:"invalid" as const};
    const [owner]=await tx.select({id:users.id,isReviewDemoAccount:users.isReviewDemoAccount,reviewScope:users.reviewScope}).from(users).where(eq(users.id,r.userId)).limit(1);
    if(!owner)return {state:"invalid" as const};
    await tx.update(payments).set({status:"paid",stripePaymentIntentId:r.stripeIntentId,updatedAt:new Date()}).where(eq(payments.id,r.paymentId));
    const [changed]=await tx.update(orderItems).set(deposit?{depositPaymentRef:r.paymentId,updatedAt:new Date()}:{balancePaymentRef:r.paymentId,updatedAt:new Date()}).where(and(eq(orderItems.id,r.orderItemId),isNull(deposit?orderItems.depositPaymentRef:orderItems.balancePaymentRef))).returning({id:orderItems.id});
    if(!changed)throw Error("Order payment changed concurrently");
    await tx.insert(orderStripePaymentReceipts).values({...r,isReviewAccount:owner.isReviewDemoAccount||owner.reviewScope!==null});
    await tx.insert(orderEngineAuditLog).values({orderItemId:r.orderItemId,actorId:r.userId,action:deposit?"commande.acompte_recu":"commande.solde_recu",detail:{paymentId:r.paymentId,amount:r.amountMinor/100,currency:r.currency,source:"stripe_signed_checkout",liveMode:r.liveMode}});
    return {state:"settled" as const,receipt:r};
  });
}

/** Post-commit event for the existing subscriber contract. A duplicate
 * settlement never calls this function. */
export async function publishVehicleOrderPaymentEvent(r:VehicleOrderSignedReceipt){
  const payload={orderItemId:r.orderItemId,amount:r.amountMinor/100,currency:r.currency};
  if(r.kind==="vehicule_sur_commande_acompte")await emitSafe({source:ORDER_ENGINE_META.name,type:"commande.acompte_recu",payload});
  else await emitSafe({source:ORDER_ENGINE_META.name,type:"commande.solde_recu",payload});
}
