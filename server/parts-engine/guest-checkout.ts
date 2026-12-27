/** Guest parts orders: real shop pickup only. Existing users are never reset.
 * Payment service and existing parts order/stock records remain canonical. */
import { createHash, randomBytes } from "node:crypto";
import { and, eq, inArray, sql, isNotNull } from "drizzle-orm";
import type Stripe from "stripe";
import { TRPCError } from "@trpc/server";
import { db } from "../db.js";
import { env } from "../env.js";
import { partsCatalog, partsShops, partsStock, partsOrders, partsOrderItems, partsOrderTracking, partsGuestOrders, partsInvoices, payments, serviceTracking, users } from "../schema.js";
import { createPaymentCheckout, paymentTypeForKind } from "../payment-engine/checkout.js";
import { paymentBusinessMetadata } from "../modules/payment-admin-review.js";
import { hasSignedCheckoutConfiguration } from "../lib/stripe.js";
import { selectProvider } from "../payment-orchestrator/service.js";
import { transactionalMailConfig } from "../services/transactional-mail.js";
import { sendEmail } from "../services/email.js";
import { identities,identityEmailVerifications } from "../identity-os/schema.js";
import { guestPickupQuote, guestOrderInput, guestQuoteInput } from "./guest-quote.js";
import type { z } from "zod";
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
type Guest=typeof partsGuestOrders.$inferSelect;
const digest=(s:string)=>createHash("sha256").update(s).digest("hex");
const bad=(message:string)=>new TRPCError({code:"BAD_REQUEST",message});
const unavailable=()=>new TRPCError({code:"PRECONDITION_FAILED",message:"Commande sans compte temporairement indisponible. Vous pouvez utiliser votre compte."});
const euro=(cents:number)=>(cents/100).toFixed(2);
/** Store IDs require explicit Direction verification of pickup, seller and actual stock. */
export function guestPickupStores(vars:NodeJS.ProcessEnv=process.env){
 const raw=vars.PIECES_GUEST_PICKUP_SHOP_IDS??"";
 if(!/^\d+(?:,\d+)*$/.test(raw))return new Set<number>();
 const ids=raw.split(",").map(Number);
 return ids.every(id=>Number.isSafeInteger(id)&&id>0&&id<=2147483647)?new Set(ids):new Set<number>();
}
export function guestEnabled(){return process.env.PIECES_GUEST_CHECKOUT_ENABLED==="true"&&guestPickupStores().size>0&&hasSignedCheckoutConfiguration(env)&&transactionalMailConfig().available}
const authorisedPickup=(shopId:number)=>guestPickupStores().has(shopId);
export async function getGuestQuote(input:z.infer<typeof guestQuoteInput>){
 if(!guestEnabled()||!authorisedPickup(input.shopId))throw unavailable();
 const [shop]=await db.select().from(partsShops).where(eq(partsShops.id,input.shopId)).limit(1);
 const ids=input.items.map(i=>i.catalogId);
 const parts=await db.select().from(partsCatalog).where(inArray(partsCatalog.id,ids));
 const stocks=await db.select().from(partsStock).where(inArray(partsStock.catalogId,ids));
 try {const {allocations,...quote}=guestPickupQuote(input,shop,parts,stocks);return quote;}catch(e){throw bad((e as Error).message);}
}
export async function guestCheckout(input:z.infer<typeof guestOrderInput>,deps={enabled:guestEnabled,authorisedPickup,provider:selectProvider,checkout:createPaymentCheckout}){
 if(!deps.enabled()||!deps.authorisedPickup(input.shopId))throw unavailable();
 const provider=await deps.provider({countryCode:"FR",currency:"EUR",service:"pieces_order",method:"card"});
 if(provider.providerCode!=="stripe")throw unavailable();
 const attemptHash=digest(input.attempt);
 const requestHash=digest(JSON.stringify({shopId:input.shopId,items:input.items.slice().sort((a,b)=>a.catalogId-b.catalogId),acceptedCents:input.acceptedCents,email:input.email}));
 const reserved=await db.transaction(async tx=>{
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${"parts-guest:"+attemptHash}))`);
  const [existing]=await tx.select().from(partsGuestOrders).where(eq(partsGuestOrders.attemptHash,attemptHash)).limit(1);
  if(existing){
   if(existing.requestHash!==requestHash||existing.state!=="pending")throw bad("Cette tentative de paiement n’est plus disponible.");
   return existing;
  }
  // Bounded pending reservations per contact, serialized separately from attempt ID.
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${"parts-guest-email:"+digest(input.email)}))`);
  const [count]=await tx.select({count:sql<number>`count(*)::int`}).from(partsGuestOrders).where(and(eq(partsGuestOrders.contactEmail,input.email),eq(partsGuestOrders.state,"pending")));
  if(count.count>=2)throw bad("Une commande est déjà en attente. Réutilisez votre panier ou contactez l’assistance.");
  const ids=input.items.map(i=>i.catalogId);
  const [shop]=await tx.select().from(partsShops).where(eq(partsShops.id,input.shopId)).for("update");
  if(!shop)throw unavailable();
  const [seller]=await tx.select({status:users.status}).from(users).where(eq(users.id,shop.ownerId)).limit(1);
  if(!seller||seller.status!=="active")throw unavailable();
  const parts=await tx.select().from(partsCatalog).where(inArray(partsCatalog.id,ids)).orderBy(partsCatalog.id).for("update");
  const stocks=await tx.select().from(partsStock).where(inArray(partsStock.catalogId,ids)).orderBy(partsStock.id).for("update");
  let quote:ReturnType<typeof guestPickupQuote>;
  try{quote=guestPickupQuote(input,shop,parts,stocks)}catch(e){throw bad((e as Error).message);}
  if(quote.totalCents!==input.acceptedCents)throw bad("Le montant a changé. Vérifiez le panier.");
  // A non-login technical ledger actor, no customer account or credentials.
  const [actor]=await tx.insert(users).values({email:`pieces-guest-${randomBytes(24).toString("hex")}@guest.invalid`,name:"Client invité (technique)",status:"suspended",role:"user",accountType:"particulier",passwordHash:null,country:"FR",currency:"EUR"}).returning({id:users.id});
  const reference="MKA-PG-"+randomBytes(9).toString("hex").toUpperCase();
  const [order]=await tx.insert(partsOrders).values({reference,shopId:input.shopId,buyerId:actor.id,status:"panier",modeRetrait:"retrait",totalHt:euro(quote.netCents),totalTtc:euro(quote.totalCents),livraisonTarif:"0"}).returning();
  for(const item of quote.items)await tx.insert(partsOrderItems).values({orderId:order.id,catalogId:item.catalogId,quantite:item.quantite,prixUnitaireHt:euro(item.netCents),totalHt:euro(item.netCents*item.quantite)});
  for(const a of quote.allocations)await tx.update(partsStock).set({quantiteReservee:sql`${partsStock.quantiteReservee}+${a.quantity}`,updatedAt:new Date()}).where(eq(partsStock.id,a.stockId));
  await tx.insert(partsOrderTracking).values({orderId:order.id,status:"panier",label:"Commande invitée créée, paiement en attente"});
  const [payment]=await tx.insert(payments).values({userId:actor.id,type:paymentTypeForKind("pieces_order") as "vehicle_purchase",amount:euro(quote.totalCents),currency:"EUR",metadata:paymentBusinessMetadata("pieces_order",{order_id:order.id}),status:"pending"}).returning();
  const [guest]=await tx.insert(partsGuestOrders).values({orderId:order.id,technicalBuyerId:actor.id,paymentId:payment.id,attemptHash,requestHash,contactEmail:input.email,allocations:quote.allocations,expiresAt:new Date(Date.now()+60*60*1000)}).returning();
  return guest;
 });
 const [pay]=await db.select().from(payments).where(eq(payments.id,reserved.paymentId)).limit(1);
 const [order]=await db.select().from(partsOrders).where(eq(partsOrders.id,reserved.orderId)).limit(1);
 if(!pay||!order||!reserved.contactEmail||reserved.expiresAt.getTime()<Date.now()+30*60*1000&&!pay.stripeSessionId)throw bad("Cette tentative est expirée. Contactez l’assistance pour vérifier son état.");
 const result=await deps.checkout({userId:reserved.technicalBuyerId,kind:"pieces_order",amount:Number(pay.amount),currency:"EUR",countryCode:"FR",label:`Pièces auto — Commande ${order.reference}`,metadata:{order_id:order.id,guest_parts:"1"},successPath:"/pieces?invite=retour&reference="+encodeURIComponent(order.reference??""),cancelPath:"/pieces?panier=1&invite=annulation",guestParts:{paymentId:pay.id,email:reserved.contactEmail,expiresAt:Math.floor(reserved.expiresAt.getTime()/1000)}});
 return {url:result.url};
}
export function guestSessionMatches(session:Pick<Stripe.Checkout.Session,"id"|"metadata"|"mode"|"amount_total"|"currency">,guest:Pick<Guest,"paymentId"|"technicalBuyerId"|"orderId">,pay:{stripeSessionId:string|null;userId:number;amount:string;currency:string}){
 const m=session.metadata||{};
 return session.mode==="payment"&&session.id===pay.stripeSessionId&&m.guest_parts==="1"&&m.payment_kind==="pieces_order"&&Number(m.order_id)===guest.orderId&&Number(m.payment_id)===guest.paymentId&&Number(m.user_id)===guest.technicalBuyerId&&pay.userId===guest.technicalBuyerId&&session.currency==="eur"&&pay.currency==="EUR"&&session.amount_total===Math.round(Number(pay.amount)*100);
}
async function release(tx:Tx,guest:Guest,consume=false){
 for(const a of guest.allocations){
  const [s]=await tx.select().from(partsStock).where(eq(partsStock.id,a.stockId)).for("update");
  if(!s||s.quantiteReservee<a.quantity||(consume&&s.quantite<a.quantity))throw new Error("Réservation à rapprocher.");
  await tx.update(partsStock).set({quantiteReservee:s.quantiteReservee-a.quantity,...(consume?{quantite:s.quantite-a.quantity}:{}),updatedAt:new Date()}).where(eq(partsStock.id,s.id));
 }
}
const claimLink=(token:string)=>{let base:URL;try{base=new URL(env.PUBLIC_URL)}catch{base=new URL("https://www.mkapms.fr")}if(base.protocol!=="https:"||base.username||base.password)base=new URL("https://www.mkapms.fr");const url=new URL("/pieces?invite=suivi",base);url.hash=new URLSearchParams({commande:token}).toString();return url.toString()};
async function sendGuestLink(result:{email:string;token:string;orderId:number;reference:string;amount:string},mail=sendEmail){
 const link=claimLink(result.token);
 let sent=false;
 try {sent=await mail(result.email,"Votre commande MKA.P-MS — paiement reçu",`<p>Votre paiement de ${result.amount} EUR pour la commande ${result.reference} a été reçu.</p><p>Pour suivre votre retrait en magasin, <a href="${link}">activez votre accès à la commande</a> avec votre adresse email vérifiée. Le lien est valable 30 jours. Si vous avez déjà un compte, connectez-vous : aucun mot de passe n’a été modifié.</p><p>Il ne s’agit pas d’une facture fiscale ; le vendeur fournit ses documents.</p>`)}catch{}
 await db.update(partsGuestOrders).set({emailState:sent?"sent":"failed"}).where(eq(partsGuestOrders.orderId,result.orderId));
}
export async function settleGuestSession(session:Stripe.Checkout.Session,kind:"paid"|"expired",mail=sendEmail){
 const result=await db.transaction(async tx=>{
  const [guest]=await tx.select().from(partsGuestOrders).where(eq(partsGuestOrders.paymentId,Number(session.metadata?.payment_id)||0)).for("update");
  if(!guest)return {valid:false as const};
  const [pay]=await tx.select().from(payments).where(eq(payments.id,guest.paymentId)).for("update");
  if(!pay||!guestSessionMatches(session,guest,pay))return {valid:false as const};
  if(guest.state==="expired")return {valid:kind==="expired"};
  if(guest.state==="paid"||guest.state==="claimed")return {valid:true as const};
  if(guest.state!=="pending"||pay.status!=="pending")return {valid:false as const};
  if(kind==="expired"){
   if(session.status!=="expired"||session.payment_status==="paid")return {valid:false as const};
   await release(tx,guest);
   await tx.update(partsGuestOrders).set({state:"expired",contactEmail:null}).where(eq(partsGuestOrders.orderId,guest.orderId));
   await tx.update(partsOrders).set({status:"annule",updatedAt:new Date()}).where(eq(partsOrders.id,guest.orderId));
   await tx.update(payments).set({status:"cancelled",updatedAt:new Date()}).where(eq(payments.id,pay.id));
   return {valid:true as const};
  }
  if(session.payment_status!=="paid"||!session.payment_intent||!guest.contactEmail)return {valid:false as const};
  const token=randomBytes(32).toString("base64url");
  // Convert the held stock at confirmed payment. Later pickup cannot debit it twice.
  await release(tx,guest,true);
  await tx.update(payments).set({status:"paid",stripePaymentIntentId:typeof session.payment_intent==="string"?session.payment_intent:session.payment_intent.id,updatedAt:new Date()}).where(eq(payments.id,pay.id));
  const [order]=await tx.update(partsOrders).set({status:"confirme",updatedAt:new Date()}).where(and(eq(partsOrders.id,guest.orderId),eq(partsOrders.status,"panier"))).returning();
  if(!order)throw new Error("Commande invitée à rapprocher.");
  await tx.insert(partsOrderTracking).values({orderId:order.id,status:"confirme",label:"Paiement reçu — commande confirmée"});
  await tx.update(partsGuestOrders).set({state:"paid",claimHash:digest(token),claimExpiresAt:new Date(Date.now()+30*86400000),emailState:"sending"}).where(eq(partsGuestOrders.orderId,guest.orderId));
  return {valid:true as const,email:guest.contactEmail,token,orderId:order.id,reference:order.reference!,amount:pay.amount};
 });
 if(result.valid&&"token" in result&&result.token)await sendGuestLink({email:result.email!,token:result.token,orderId:result.orderId!,reference:result.reference!,amount:result.amount!},mail);
 return result.valid;
}
export async function resendGuestLink(email:string,reference:string,mail=sendEmail){
 const result=await db.transaction(async tx=>{
  const [order]=await tx.select().from(partsOrders).where(eq(partsOrders.reference,reference)).limit(1);
  if(!order)return null;
  const [guest]=await tx.select().from(partsGuestOrders).where(eq(partsGuestOrders.orderId,order.id)).for("update");
  if(!guest||guest.state!=="paid"||guest.contactEmail!==email||guest.emailState==="sending"||!guest.claimExpiresAt||guest.claimExpiresAt.getTime()<Date.now())return null;
  const [pay]=await tx.select().from(payments).where(eq(payments.id,guest.paymentId)).limit(1);
  if(!pay||pay.status!=="paid")return null;
  // Do not invalidate an already delivered order link until a fresh one is accepted: 
  // instead allow a new explicit recovery only if the previous delivery failed.
  if(guest.emailState!=="failed")return null;
  const token=randomBytes(32).toString("base64url");
  await tx.update(partsGuestOrders).set({claimHash:digest(token),emailState:"sending"}).where(eq(partsGuestOrders.orderId,order.id));
  return {email,token,orderId:order.id,reference:order.reference!,amount:pay.amount};
 });
 if(result)await sendGuestLink(result,mail);
 return {ok:true};
}
async function attachGuest(tx:Tx,guest:Guest,userId:number){
 const [order]=await tx.update(partsOrders).set({buyerId:userId,updatedAt:new Date()}).where(and(eq(partsOrders.id,guest.orderId),eq(partsOrders.buyerId,guest.technicalBuyerId))).returning();
 if(!order)throw bad("Commande indisponible.");
 await tx.update(partsInvoices).set({buyerId:userId}).where(and(eq(partsInvoices.orderId,order.id),eq(partsInvoices.buyerId,guest.technicalBuyerId)));
 await tx.update(partsGuestOrders).set({state:"claimed",claimedUserId:userId,claimHash:null,claimExpiresAt:null,contactEmail:null}).where(eq(partsGuestOrders.orderId,order.id));
 await tx.insert(serviceTracking).values({userId,serviceType:"commande_pieces",serviceId:order.id,reference:order.reference,titre:`Commande pièces ${order.reference}`,status:order.status,statusLabel:"Commande rattachée"});
 // Keep the historical provider actor in the immutable financial journal.
 return {orderId:order.id};
}
export async function claimGuestOrder(userId:number,token:string){
 const hash=digest(token);
 return db.transaction(async tx=>{
  const [guest]=await tx.select().from(partsGuestOrders).where(eq(partsGuestOrders.claimHash,hash)).for("update");
  const [owner]=await tx.select({email:users.email,verified:users.emailVerified,status:users.status}).from(users).where(eq(users.id,userId)).for("update");
  if(!guest||guest.state!=="paid"||!guest.claimExpiresAt||guest.claimExpiresAt.getTime()<Date.now()||!owner||owner.status!=="active"||!owner.verified||owner.email.toLowerCase()!==guest.contactEmail)throw bad("Lien indisponible. Connectez-vous avec l’adresse email vérifiée correspondant à la commande.");
  return attachGuest(tx,guest,userId);
 });
}
/** Recovery when delivery of the order link failed: an authenticated account,
 * same canonical email with actual verification evidence, and exact order reference.
 * No public order lookup, password reset or account creation by this endpoint. */
export async function claimGuestByReference(userId:number,reference:string){
 return db.transaction(async tx=>{
  const [order]=await tx.select({id:partsOrders.id}).from(partsOrders).where(eq(partsOrders.reference,reference)).limit(1);
  const [guest]=order?await tx.select().from(partsGuestOrders).where(eq(partsGuestOrders.orderId,order.id)).for("update"):[];
  const [owner]=await tx.select({email:users.email,verified:users.emailVerified,status:users.status,googleId:users.googleId}).from(users).where(eq(users.id,userId)).for("update");
  const invalid=()=>bad("Commande indisponible. Vérifiez la référence et l’adresse email vérifiée de votre compte.");
  if(!guest||guest.state!=="paid"||!owner||owner.status!=="active"||!owner.verified||owner.email.toLowerCase()!==guest.contactEmail)throw invalid();
  // Real email verification evidence binds the same address to this identity.
  const [proof]=await tx.select({id:identityEmailVerifications.id}).from(identityEmailVerifications).innerJoin(identities,eq(identities.id,identityEmailVerifications.identityId)).where(and(eq(identities.legacyUserId,userId),eq(identityEmailVerifications.email,owner.email.toLowerCase()),isNotNull(identityEmailVerifications.verifiedAt))).limit(1);
  // OAuth also verifies the canonical email at account linking, see auth-google.ts.
  if(!proof&&!owner.googleId)throw invalid();
  return attachGuest(tx,guest,userId);
 });
}
export async function updateGuestOrderStatus(user:{uid:number;role:string},orderId:number,status:string){
 return db.transaction(async tx=>{
  const [guest]=await tx.select().from(partsGuestOrders).where(eq(partsGuestOrders.orderId,orderId)).for("update");
  if(!guest)return null;
  const [order]=await tx.select().from(partsOrders).where(eq(partsOrders.id,orderId)).for("update");
  const [shop]=await tx.select({owner:partsShops.ownerId}).from(partsShops).where(eq(partsShops.id,order.shopId));
  const {isAdmin}=await import("@shared/roles.js");
  if(!shop||(!isAdmin(user.role)&&shop.owner!==user.uid))throw new TRPCError({code:"FORBIDDEN",message:"Commande inaccessible."});
  if(guest.state!=="paid"&&guest.state!=="claimed")throw bad("Paiement invité non confirmé.");
  if(order.status===status)return order;
  const allowed:Record<string,string[]>={confirme:["preparation","livre"],preparation:["livre"],livre:["termine"],termine:[]};
  if(!(allowed[order.status]||[]).includes(status))throw bad("Pour une annulation ou un remboursement, contactez la Direction.");
  const [updated]=await tx.update(partsOrders).set({status:status as typeof order.status,updatedAt:new Date(),...(status==="livre"?{deliveredAt:new Date()}: {})}).where(eq(partsOrders.id,order.id)).returning();
  await tx.insert(partsOrderTracking).values({orderId,status,label:status==="preparation"?"En préparation":status==="livre"?"Retirée en magasin":"Terminée"});
  // Stock was consumed once by the signed settlement, never by these transitions.
  if(guest.claimedUserId)await tx.insert(serviceTracking).values({userId:guest.claimedUserId,serviceType:"commande_pieces",serviceId:orderId,reference:order.reference,titre:`Commande pièces ${order.reference}`,status,statusLabel:status});
  return updated;
 });
}
