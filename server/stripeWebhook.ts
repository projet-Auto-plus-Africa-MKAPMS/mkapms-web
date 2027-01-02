import { settleGuestSession } from "./parts-engine/guest-checkout.js";
import { settleBoostInDatabase } from "./modules/boost-settlement-db.js";
import type { BoostSettlement } from "./modules/boost-settlement.js";
import type { Request, Response } from "express";
import type Stripe from "stripe";
import { and, eq, sql } from "drizzle-orm";
import { db } from "./db.js";
import {
  payments,
  subscriptions,
  bookings,
  annonces,
  users,
  partsOrders,
  partsOrderTracking,
  wallets,
  payouts as ledgerPayouts,
  rentalApplications,
} from "./schema.js";
import { cgDossiers, cgEtapes } from "./modules/cartegrise.js";
import { notifications } from "./modules/core.js";
import { getStripe } from "./lib/stripe.js";
import { getPlan } from "@shared/plans.js";
import { awardPoints } from "./routers/operations.js";
import { logActivity } from "./smart-engine/services/activity-log.js";
import { env } from "./env.js";
import { emitSafe } from "./event-bus/service.js";
import { isVehicleOrderPayment, isLocalVehicleOrderPaymentId, settleSignedVehicleOrderPayment, publishVehicleOrderPaymentEvent } from "./order-engine/stripe-settlement.js";
import { resolveProduct } from "./payment-engine/products.js";
import { creditWallet } from "./ia-commerce/service.js";
import { derivePaidSubscriptionState, invoiceSubscriptionId, stripeObjectId } from "./lib/stripe-subscription-period.js";

/**
 * Supervision d'un paiement (§2) — fire-and-forget, jamais bloquant pour le
 * webhook : notifie le client en base, et enregistre l'événement au Journal du
 * Système Intelligent (visible dans le Control Center PDG). La validation
 * financière reste celle du webhook Stripe signé.
 */
async function superviserPaiement(opts: {
  userId: number | null;
  title: string;
  body: string;
  url?: string;
  action: string;
  targetType?: string;
  targetId?: number | null;
  data?: Record<string, unknown>;
  result?: string;
}) {
  try {
    if (opts.userId) {
      await db.insert(notifications).values({
        userId: opts.userId,
        type: "paiement",
        title: opts.title.slice(0, 160),
        body: opts.body,
        url: opts.url ?? "/compte",
      });
    }
  } catch (err) {
    console.error("[payment] notification client échouée:", (err as Error).message);
  }
  try {
    await logActivity({
      action: opts.action,
      userId: opts.userId ?? undefined,
      targetType: opts.targetType ?? "payment",
      targetId: opts.targetId ?? undefined,
      data: opts.data,
      result: opts.result ?? "success",
    });
  } catch (err) {
    console.error("[payment] journal Smart Engine échoué:", (err as Error).message);
  }
}


/**
 * Confirmation réelle d'un paiement de frais de dossier carte grise.
 * Idempotent : Stripe peut redélivrer le même événement (retry réseau, rejeu
 * manuel depuis le dashboard) — sans ce garde, chaque redélivrance ajouterait
 * une nouvelle étape "Paiement reçu" en double dans l'historique du dossier
 * et renotifierait le client. On ne traite que si le dossier n'est pas déjà
 * passé par cette transition précise. Exportée pour être vérifiable
 * directement par un test, sans dépendre d'une signature Stripe simulée.
 */
export async function confirmerPaiementCarteGrise(dossierId: number, userId: number | null): Promise<boolean> {
  const [dossierActuel] = await db.select({ status: cgDossiers.status }).from(cgDossiers).where(eq(cgDossiers.id, dossierId)).limit(1);
  if (!dossierActuel || dossierActuel.status === "en_traitement") return false;
  await db
    .update(cgDossiers)
    .set({ status: "en_traitement", updatedAt: new Date() })
    .where(eq(cgDossiers.id, dossierId));
  await db.insert(cgEtapes).values({
    dossierId,
    status: "en_traitement",
    statusLabel: "Paiement reçu — dossier en traitement",
  });
  await superviserPaiement({
    userId,
    title: "Paiement carte grise confirmé",
    body: "Votre paiement a été reçu : votre dossier est maintenant en traitement.",
    url: `/demarches/messagerie-demarches/${dossierId}`,
    action: "cg_dossier_paid",
    targetType: "cg_dossier",
    targetId: dossierId,
  });
  return true;
}

/**
 * Confirmation réelle du paiement d'un acompte de candidature de location
 * flotte. Le champ schéma s'appelle depositAmount/depositPaid, mais le
 * mécanisme réel (server/payment-engine/checkout.ts, mode "payment", aucune
 * capture manuelle) est un encaissement immédiat — jamais une simple
 * autorisation bancaire bloquée puis libérée. Le texte utilisateur dit donc
 * "acompte", jamais "caution", pour ne pas laisser croire à un blocage
 * réversible. Idempotent (voir confirmerPaiementCarteGrise ci-dessus) : ne
 * traite que si l'acompte n'est pas déjà marqué payé.
 */
export async function confirmerCautionLocation(applicationId: number, userId: number | null): Promise<boolean> {
  const [candidatureActuelle] = await db.select({ depositPaid: rentalApplications.depositPaid }).from(rentalApplications).where(eq(rentalApplications.id, applicationId)).limit(1);
  if (!candidatureActuelle || candidatureActuelle.depositPaid) return false;
  await db
    .update(rentalApplications)
    .set({ depositPaid: true, status: "paid", updatedAt: new Date() })
    .where(eq(rentalApplications.id, applicationId));
  await superviserPaiement({
    userId,
    title: "Acompte de location reçu",
    body: "Votre acompte a été encaissé : votre demande de location est confirmée.",
    url: "/location/mes-candidatures",
    action: "rental_deposit_paid",
    targetType: "rental_application",
    targetId: applicationId,
  });
  return true;
}

/**
 * Recurring plans use a signed checkout and authoritative current Stripe
 * subscription + paid invoice evidence. Serialize all local updates for a
 * Stripe subscription so reordered/replayed events cannot resurrect old status.
 * The Stripe retrieval is read-only and runs only after signature validation.
 */
async function settleRecurringCheckout(stripe:Stripe,session:Stripe.Checkout.Session) {
  const m=session.metadata??{},userId=Number(m.user_id),paymentId=Number(m.payment_id),planCode=m.plan_code;
  const subId=stripeObjectId(session.subscription),customerId=stripeObjectId(session.customer);
  const plan=planCode?getPlan(planCode):undefined;
  if(!subId||!customerId||!Number.isSafeInteger(userId)||userId<=0||!Number.isSafeInteger(paymentId)||paymentId<=0||!plan?.recurring||!planCode||
     session.payment_status!=="paid"||!Number.isSafeInteger(session.amount_total)||session.amount_total!<=0||!session.currency) return {invalid:true as const};
  const settled=await db.transaction(async tx=>{
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${"stripe-subscription:"+subId}))`);
    const [payment]=await tx.select().from(payments).where(eq(payments.id,paymentId)).for("update");
    const pm=payment?.metadata as {planCode?:string}|null|undefined;
    if(!payment||payment.userId!==userId||payment.type!=="pro_subscription"||
      pm?.planCode!==planCode||(payment.stripeSessionId&&payment.stripeSessionId!==session.id)||
      payment.currency.toLowerCase()!==session.currency!.toLowerCase()||
      Math.round(Number(payment.amount)*100)!==session.amount_total||["refunded","cancelled"].includes(payment.status))return {invalid:true as const};
    const remote=await stripe.subscriptions.retrieve(subId,{expand:["latest_invoice"]});
    if(remote.id!==subId||stripeObjectId(remote.customer)!==customerId)return {invalid:true as const};
    const evidence=derivePaidSubscriptionState(remote);
    const rows=await tx.select().from(subscriptions).where(eq(subscriptions.stripeSubscriptionId,subId)).for("update");
    if(rows.length>1)throw new Error("Abonnement Stripe à rapprocher (doublon historique).");
    const existing=rows[0];
    if(existing&&(existing.userId!==userId||existing.planCode!==planCode||(existing.stripeSessionId&&existing.stripeSessionId!==session.id)))return {invalid:true as const};
    if(payment.subscriptionId&&(!existing||payment.subscriptionId!==existing.id))return {invalid:true as const};
    // A paid historical checkout is safe to repair, without replaying rewards.
    // On missing evidence the timestamp is never cleared or guessed.
    const fields={status:evidence.status,...(evidence.currentPeriodEnd?{currentPeriodEnd:evidence.currentPeriodEnd}:{}),updatedAt:new Date()};
    let subscriptionId=existing?.id;
    if(existing){
      await tx.update(subscriptions).set(fields).where(eq(subscriptions.id,existing.id));
    }else{
      const [created]=await tx.insert(subscriptions).values({
        userId,planCode,category:plan.audience==="franchise"?"franchise_subscription":"pro_subscription",
        ...fields,stripeSessionId:session.id,stripeSubscriptionId:subId,
        amount:payment.amount,currency:payment.currency,quotaAnnonces:plan.quotas.maxAnnonces??null,quotaPhotos:plan.quotas.maxPhotos??null,
      }).returning({id:subscriptions.id});
      subscriptionId=created.id;
    }
    await tx.update(payments).set({status:"paid",subscriptionId,stripeSessionId:session.id,...(stripeObjectId(session.payment_intent)?{stripePaymentIntentId:stripeObjectId(session.payment_intent)}:{}),updatedAt:new Date()}).where(eq(payments.id,paymentId));
    await tx.update(users).set({stripeCustomerId:customerId,...(evidence.status==="active"&&(plan.audience==="pro"||plan.audience==="franchise")?{accountType:"professionnel" as const}:{})}).where(eq(users.id,userId));
    return {invalid:false as const,newlyPaid:payment.status!=="paid",activated:evidence.status==="active"&&(!existing||existing.status!=="active"||!existing.currentPeriodEnd),subscriptionId,needsProof:remote.status==="active"&&!evidence.currentPeriodEnd};
  });
  if(settled.invalid)return settled;
  if(settled.newlyPaid){
    const amount=Math.round(session.amount_total!/100);
    // Loyalty and supervision are downstream of the committed payment+subscription.
    // A failed ancillary effect must not undo the financial record or double-credit on retry.
    try{if(amount>0)await awardPoints(userId,amount,"paiement","payment",paymentId);}catch(err){console.error("[subscription] fidélité:",(err as Error).message);}
    await superviserPaiement({userId,title:"Paiement confirmé",body:"Votre paiement d’abonnement a bien été reçu.",url:"/compte",action:"payment_succeeded",targetId:paymentId,data:{kind:"subscription",amount,currency:session.currency}});
    await emitSafe({source:"payment",type:"paiement.reussi",payload:{reference:String(paymentId),montant:amount,devise:session.currency??"eur"}});
  }
  if(settled.activated)await superviserPaiement({userId,title:"Abonnement activé",body:`Votre abonnement ${plan.label} est maintenant actif.`,url:"/abonnements",action:"subscription_activated",targetType:"subscription",targetId:settled.subscriptionId,data:{planCode}});
  // The financial payment is already safely recorded; Stripe retries cannot
  // duplicate it but may fetch the exact period once remote data is consistent.
  if(settled.needsProof)throw new Error("Période payée de l’abonnement à confirmer.");
  return settled;
}

async function synchronizeRecurringSubscription(stripe:Stripe,subId:string,deleted=false,expectedPaidInvoiceId:string|null=null) {
  return db.transaction(async tx=>{
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${"stripe-subscription:"+subId}))`);
    const rows=await tx.select().from(subscriptions).where(eq(subscriptions.stripeSubscriptionId,subId)).for("update");
    if(!rows.length)return null; // checkout may arrive later; it retrieves the current state.
    if(rows.length!==1)throw new Error("Abonnement Stripe à rapprocher (doublon historique).");
    const current=rows[0];
    // Deletion is terminal for the Stripe subscription id; other lifecycle
    // events consult the current state rather than a potentially old snapshot.
    const remote=deleted?null:await stripe.subscriptions.retrieve(subId,{expand:["latest_invoice"]});
    if(remote&&remote.id!==subId)throw new Error("Abonnement Stripe inattendu.");
    const evidence=deleted?{status:"cancelled" as const}:derivePaidSubscriptionState(remote);
    const period="currentPeriodEnd" in evidence?evidence.currentPeriodEnd:undefined;
    if(remote?.status==="active"&&expectedPaidInvoiceId&&stripeObjectId(remote.latest_invoice)===expectedPaidInvoiceId&&!period)throw new Error("Période de facture Stripe payée à confirmer.");
    const changed=current.status!==evidence.status||(period&&current.currentPeriodEnd?.getTime()!==period.getTime());
    if(!changed)return null;
    const [updated]=await tx.update(subscriptions).set({status:evidence.status,...(period?{currentPeriodEnd:period}:{}),updatedAt:new Date()}).where(eq(subscriptions.id,current.id)).returning();
    return {updated,previous:current};
  });
}

/** Vehicle-on-order events must be matched to the local payment and order
 * before any paid flag or customer notification. Signed unpaid or inconsistent
 * checkout events never fall through to the generic payment branches. */
async function settleVehicleOrderWebhook(event:Stripe.Event,session:Stripe.Checkout.Session):Promise<boolean>{
  const result=await settleSignedVehicleOrderPayment(event,session);
  if(result.state==="invalid")return false;
  if(result.state!=="settled")return true;
  const {receipt:r}=result,deposit=r.kind==="vehicule_sur_commande_acompte",amount=r.amountMinor/100;
  // Financial rows and receipt have already committed atomically. Preserve
  // prior side effects without replaying them for an already settled event.
  try {if(Math.round(amount)>0)await awardPoints(r.userId,Math.round(amount),"paiement","payment",r.paymentId);}catch(err){console.error("[order payment] points:",(err as Error).message);}
  await superviserPaiement({userId:r.userId,title:"Paiement confirmé",body:`Votre paiement de ${amount.toLocaleString("fr-FR")} ${r.currency} a bien été reçu. Merci.`,url:"/compte",action:"payment_succeeded",targetId:r.paymentId,data:{kind:r.kind,amount:Math.round(amount),currency:r.currency}});
  await emitSafe({source:"payment",type:"paiement.reussi",payload:{reference:String(r.paymentId),montant:Math.round(amount),devise:r.currency.toLowerCase()}});
  await publishVehicleOrderPaymentEvent(r);
  // Existing customer-to-provider association only on exact paid events.
  if(session.customer){const customer=stripeObjectId(session.customer);if(customer)await db.update(users).set({stripeCustomerId:customer}).where(eq(users.id,r.userId));}
  await superviserPaiement({userId:r.userId,title:deposit?"Acompte reçu":"Solde reçu",body:deposit?"Votre acompte a été reçu : votre commande est en cours de traitement.":"Votre solde a été reçu : votre véhicule est prêt pour la suite.",url:"/compte/commandes",action:deposit?"vehicule_sur_commande_acompte_paid":"vehicule_sur_commande_solde_paid",targetType:"order_item",targetId:r.orderItemId});
  return true;
}

// Webhook Stripe — monté AVANT express.json() avec express.raw().
export async function handleStripeWebhook(req: Request, res: Response) {
  const stripe = getStripe();
  if (!stripe) {
    return res.status(200).json({ received: true, configured: false });
  }

  // Every financial mutation requires an authenticated Stripe event.
  // Never accept raw JSON when the webhook secret is absent.
  if(!env.STRIPE_WEBHOOK_SECRET)return res.status(503).json({received:false,configured:false});
  let event:Stripe.Event;
  try {
    const sig=req.headers["stripe-signature"] as string|undefined;
    if(!sig)return res.status(400).send("Webhook Error: signature Stripe absente.");
    event=stripe.webhooks.constructEvent(req.body,sig,env.STRIPE_WEBHOOK_SECRET);
  }catch(err){
    return res.status(400).send(`Webhook Error: ${(err as Error).message}`);
  }
  const isRecurringEvent=((event.type==="checkout.session.completed"||event.type==="checkout.session.async_payment_succeeded")&&(event.data.object as Stripe.Checkout.Session).mode==="subscription")||((event.type==="invoice.paid"||event.type==="invoice.payment_failed")&&!!invoiceSubscriptionId(event.data.object))||event.type.startsWith("customer.subscription.");
  try {
    switch (event.type) {
      case "checkout.session.async_payment_succeeded": {
        const session=event.data.object as Stripe.Checkout.Session;
        if(isVehicleOrderPayment(session.metadata?.payment_kind)){if(!await settleVehicleOrderWebhook(event,session))return res.status(400).send("Commande véhicule : paiement non rattaché ou non confirmé.");break;}
        if(await isLocalVehicleOrderPaymentId(session.metadata?.payment_id))return res.status(400).send("Commande véhicule : finalité du paiement manquante ou incohérente.");
        if(session.metadata?.guest_parts==="1"){
          if(!await settleGuestSession(session,"paid"))return res.status(400).send("Commande invitée : confirmation à rapprocher.");
          break;
        }
        if(session.mode!=="subscription")break;
        const result=await settleRecurringCheckout(stripe,session);
        if(result.invalid)return res.status(400).send("Abonnement : paiement non rattaché ou non confirmé.");
        break;
      }
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const m = session.metadata || {};
        const paymentId = m.payment_id ? Number(m.payment_id) : null;
        const userId = m.user_id ? Number(m.user_id) : null;
        const planCode = m.plan_code;
        if(isVehicleOrderPayment(m.payment_kind)){if(!await settleVehicleOrderWebhook(event,session))return res.status(400).send("Commande véhicule : paiement non rattaché ou non confirmé.");break;}
        if(await isLocalVehicleOrderPaymentId(m.payment_id))return res.status(400).send("Commande véhicule : finalité du paiement manquante ou incohérente.");
        if(m.guest_parts==="1"){
          if(session.payment_status!=="paid")break;
          if(!await settleGuestSession(session,"paid"))return res.status(400).send("Commande invitée : confirmation à rapprocher.");
          break;
        }
        if(session.mode==="subscription"){
          // Async payment remains pending until its signed success event.
          if(session.payment_status!=="paid")break;
          const result=await settleRecurringCheckout(stripe,session);
          if(result.invalid)return res.status(400).send("Abonnement : paiement non rattaché ou non confirmé.");
          break;
        }
        // Catalogue boosts have their own atomic settlement. The paid state
        // and the listing entitlement are committed together under row lock.
        // Old unsigned or mismatched events cannot grant paid visibility.
        const boostPlan = planCode ? getPlan(planCode) : undefined;
        let boostSettlement: BoostSettlement | null = null;
        if (boostPlan?.audience === "particulier" || m.payment_kind === "annonce_boost") {
          if (!env.STRIPE_WEBHOOK_SECRET || session.mode !== "payment" || session.payment_status !== "paid" ||
              !paymentId || !userId || !m.annonce_id || boostPlan?.audience !== "particulier" || !boostPlan.durationDays) {
            return res.status(400).send("Boost : confirmation de paiement non vérifiée.");
          }
          boostSettlement = await settleBoostInDatabase({
            paymentId,userId,annonceId:Number(m.annonce_id),planCode:boostPlan.code,durationDays:boostPlan.durationDays,
            metadataDurationDays:m.boost_duration_days,sessionId:session.id,
            paymentIntentId:typeof session.payment_intent==="string"?session.payment_intent:session.payment_intent?.id??null,
            amountTotal:session.amount_total,currency:session.currency,eventId:event.id,eventCreated:event.created,
          });
          if(boostSettlement.status==="invalid") return res.status(400).send("Boost : paiement non rattaché à cette annonce.");
          if(boostSettlement.status==="already_processed") break;
        }

        // Idempotence : Stripe peut redélivrer le même événement (retry réseau,
        // rejeu manuel depuis le dashboard). Sans ce garde, chaque redélivrance
        // réattribuerait les points fidélité, recréerait une ligne d'abonnement/
        // crédit IA, recréditerait le wallet et prolongerait un boost d'annonce
        // déjà actif — les effets d'un seul paiement payés plusieurs fois. On ne
        // traite ces effets qu'une seule fois par paiement (déjà 'paid' = ignoré).
        if (paymentId && !boostSettlement) {
          const [dejaPaye] = await db
            .select({ status: payments.status })
            .from(payments)
            .where(eq(payments.id, paymentId))
            .limit(1);
          if (dejaPaye?.status === "paid") break;
        }

        if (paymentId) {
          if (!boostSettlement) await db
            .update(payments)
            .set({
              status: "paid",
              stripePaymentIntentId: (session.payment_intent as string) || null,
              updatedAt: new Date(),
            })
            .where(eq(payments.id, paymentId));
          // Partie 18 — fidélité : 1 point MKA par euro payé.
          const amount = session.amount_total ? Math.round(session.amount_total / 100) : 0;
          if (userId && amount > 0) await awardPoints(userId, amount, "paiement", "payment", paymentId);
          // Supervision (§2) : notifier le client + journal Smart Engine.
          const montantTxt =
            session.amount_total != null
              ? `${(session.amount_total / 100).toLocaleString("fr-FR")} ${(session.currency ?? "eur").toUpperCase()}`
              : "";
          await superviserPaiement({
            userId,
            title: boostSettlement?.status==="requires_review"?"Paiement du boost à examiner":"Paiement confirmé",
            body: boostSettlement?.status==="requires_review" ? "Le paiement a été reçu, mais la mise en avant n’a pas pu être activée. Contactez l’assistance pour examiner votre dossier." : `Votre paiement${montantTxt ? ` de ${montantTxt}` : ""} a bien été reçu. Merci.`,
            url: "/compte",
            action: "payment_succeeded",
            targetId: paymentId,
            data: { kind: m.payment_kind ?? null, amount, currency: session.currency ?? null, ...(boostSettlement?{boostSettlement}: {}) },
          });
          await emitSafe({
            source: "payment",
            type: "paiement.reussi",
            payload: { reference: String(paymentId), montant: amount, devise: session.currency ?? "eur" },
          });
        }
        if (userId && session.customer) {
          await db
            .update(users)
            .set({ stripeCustomerId: session.customer as string })
            .where(eq(users.id, userId));
        }
        // A boost settlement cannot fall through to unrelated fulfilment handlers.
        if(boostSettlement) break;
        // AL-HOUDOUD·M — offre découverte 3 jours : accès limité, jamais reconduit tacitement.
        if (m.payment_kind === "ia_decouverte" && userId && paymentId) {
          const credits = m.credits_inclus ? Number(m.credits_inclus) : 0;
          await db.insert(subscriptions).values({
            userId,
            planCode: planCode ?? "ia_decouverte_3j",
            category: "ia_decouverte",
            status: "active",
            currentPeriodEnd: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
            amount: session.amount_total != null ? String(session.amount_total / 100) : null,
            currency: "EUR",
            quotaUnitesIa: credits,
          });
          if (credits > 0) await creditWallet(userId, credits, { type: "achat", paymentId, note: "Offre découverte 3 jours" });
        }
        // AL-HOUDOUD·M — recharge de crédits prépayés : jamais une seule table « wallets »
        // (sens inverse, argent dû à un pro) — crédite le portefeuille IA dédié.
        if (m.payment_kind === "ia_credits" && userId && paymentId) {
          const credits = m.credits_inclus ? Number(m.credits_inclus) : 0;
          if (credits > 0) await creditWallet(userId, credits, { type: "achat", paymentId, note: `Recharge ${planCode ?? ""}` });
        }
        // AL-HOUDOUD·M — période d'abonnement (hebdo/mensuel/annuel). Chaque période se
        // (re)souscrit explicitement via ce même checkout : aucun prélèvement automatique.
        if (m.payment_kind === "ia_abonnement" && userId && paymentId && planCode) {
          const credits = m.credits_inclus ? Number(m.credits_inclus) : 0;
          const produit = await resolveProduct(planCode).catch(() => null);
          const validityDays = produit?.validityDays || 30;
          await db.insert(subscriptions).values({
            userId,
            planCode,
            category: "ia_abonnement",
            status: "active",
            currentPeriodEnd: new Date(Date.now() + validityDays * 24 * 60 * 60 * 1000),
            amount: session.amount_total != null ? String(session.amount_total / 100) : null,
            currency: "EUR",
            quotaUnitesIa: credits,
          });
          if (credits > 0) await creditWallet(userId, credits, { type: "abonnement", paymentId, note: `Période ${planCode}` });
        }
        // Acompte réservation
        if (m.payment_kind === "reservation_acompte" && m.booking_id) {
          await db
            .update(bookings)
            .set({ status: "accepted", cautionStatus: "paid", updatedAt: new Date() })
            .where(eq(bookings.id, Number(m.booking_id)));
          await superviserPaiement({
            userId,
            title: "Réservation confirmée",
            body: "Votre acompte a été reçu : le véhicule est bloqué pour vous.",
            url: "/compte",
            action: "reservation_confirmed",
            targetType: "booking",
            targetId: Number(m.booking_id),
          });
        }
        // Commande de pièces : le paiement fait réellement avancer la commande.
        // Sans cela, une commande payée restait au statut « panier ».
        if (m.payment_kind === "pieces_order" && m.order_id) {
          const orderId = Number(m.order_id);
          const [order] = await db
            .update(partsOrders)
            .set({ status: "confirme", updatedAt: new Date() })
            .where(and(eq(partsOrders.id, orderId), eq(partsOrders.status, "panier")))
            .returning();
          if (order) {
            await db.insert(partsOrderTracking).values({
              orderId,
              status: "confirme",
              label: "Paiement reçu — commande confirmée",
              detail: `Référence ${order.reference ?? orderId}`,
            });
          }
          await superviserPaiement({
            userId,
            title: "Commande de pièces confirmée",
            body: "Votre paiement a été reçu : la boutique prépare votre commande.",
            url: `/pieces/commande/${orderId}`,
            action: "pieces_order_paid",
            targetType: "parts_order",
            targetId: orderId,
          });
        }
        // Frais de dossier carte grise : le paiement fait réellement avancer
        // le dossier. Gap découvert lors du chantier location (tâche #56) —
        // payerDossier (server/routers/cartegrise.ts) crée bien un vrai
        // checkout Stripe depuis PR #407, mais aucun gestionnaire ici ne
        // faisait jamais avancer le dossier à la confirmation du paiement :
        // il restait indéfiniment à son statut d'avant paiement.
        if (m.payment_kind === "carte_grise_service" && m.dossierId) {
          await confirmerPaiementCarteGrise(Number(m.dossierId), userId);
        }
        // Acompte de candidature de location flotte (tâche #56) :
        // le paiement fait réellement passer la candidature au statut payé,
        // jamais une simple redirection sans effet en base.
        if (m.payment_kind === "rental_deposit" && m.applicationId) {
          await confirmerCautionLocation(Number(m.applicationId), userId);
        }
        break;
      }
      case "charge.refunded": {
        const charge = event.data.object as Stripe.Charge;
        if (charge.payment_intent) {
          const [refunded] = await db
            .update(payments)
            .set({ status: "refunded", updatedAt: new Date() })
            .where(eq(payments.stripePaymentIntentId, charge.payment_intent as string))
            .returning();
          if (refunded) {
            await superviserPaiement({
              userId: refunded.userId ?? null,
              title: "Remboursement effectué",
              body: "Votre paiement a été remboursé.",
              url: "/compte",
              action: "payment_refunded",
              targetId: refunded.id,
              result: "success",
            });
            await emitSafe({
              source: "payment",
              type: "refund.completed",
              payload: { reference: String(refunded.id) },
            });
          }
        }
        break;
      }
      // LOT 5 du Plan Maître Fournisseurs — litiges (§28 PAYMENT ORCHESTRATOR
      // : "Litige"). `payments.status` n'est jamais modifié ici : son enum
      // (pending/paid/failed/refunded/cancelled) appartient à la table
      // historique, 100 % additive par doctrine du Payment Engine — un litige
      // est un fait à côté du statut d'encaissement, pas un nouveau statut de
      // paiement. Il est journalisé (Smart Engine + Event Bus) sans jamais
      // fabriquer une issue : "closed" ne dit "gagné/perdu" que si Stripe le
      // dit explicitement (`dispute.status`).
      case "charge.dispute.created": {
        const dispute = event.data.object as Stripe.Dispute;
        const [related] = dispute.payment_intent
          ? await db.select().from(payments).where(eq(payments.stripePaymentIntentId, dispute.payment_intent as string)).limit(1)
          : [];
        await superviserPaiement({
          userId: related?.userId ?? null,
          title: "Litige ouvert sur un paiement",
          body: "Un litige a été ouvert sur l'un de vos paiements par votre banque. La Direction a été informée.",
          url: "/compte",
          action: "payment_dispute_opened",
          targetId: related?.id ?? null,
          data: { disputeId: dispute.id, reason: dispute.reason ?? null, amount: dispute.amount },
          result: "failure",
        });
        await emitSafe({
          source: "payment",
          type: "dispute.opened",
          payload: { reference: String(related?.id ?? dispute.id) },
        });
        break;
      }
      case "charge.dispute.closed": {
        const dispute = event.data.object as Stripe.Dispute;
        const [related] = dispute.payment_intent
          ? await db.select().from(payments).where(eq(payments.stripePaymentIntentId, dispute.payment_intent as string)).limit(1)
          : [];
        const outcome = dispute.status; // "won" | "lost" | autre statut Stripe réel — jamais déduit.
        await superviserPaiement({
          userId: related?.userId ?? null,
          title: "Litige clos",
          body: `Le litige sur votre paiement est clos (issue : ${outcome}).`,
          url: "/compte",
          action: "payment_dispute_closed",
          targetId: related?.id ?? null,
          data: { disputeId: dispute.id, outcome },
          result: outcome === "won" ? "success" : "failure",
        });
        await emitSafe({
          source: "payment",
          type: "dispute.closed",
          payload: { reference: String(related?.id ?? dispute.id), outcome },
        });
        break;
      }
      // LOT 5 — reversements Stripe Connect vers les wallets fournisseur/
      // transporteur (Ledger, `payouts.stripePayoutId`). Sans transfert Stripe
      // réellement initié depuis ce payout (Sprint 2 : aucun connecteur
      // n'appelle encore `stripe.transfers.create`), ce cas ne trouve
      // honnêtement rien à mettre à jour — jamais un succès fabriqué.
      // Note : Stripe n'émet pas de "transfer.failed" — l'échec/l'annulation
      // d'un transfert existant est notifié par "transfer.reversed".
      case "transfer.created":
      case "transfer.reversed": {
        const transfer = event.data.object as Stripe.Transfer;
        const [related] = await db.select().from(ledgerPayouts).where(eq(ledgerPayouts.stripePayoutId, transfer.id)).limit(1);
        if (related) {
          const newStatus = event.type === "transfer.created" ? "paye" : "echoue";
          await db
            .update(ledgerPayouts)
            .set({ status: newStatus, processedAt: newStatus === "paye" ? new Date() : undefined, updatedAt: new Date() })
            .where(eq(ledgerPayouts.id, related.id));
          if (newStatus === "paye") {
            await db
              .update(wallets)
              .set({ totalVire: sql`${wallets.totalVire} + ${related.montant}`, updatedAt: new Date() })
              .where(eq(wallets.id, related.walletId));
          }
          await logActivity({
            action: newStatus === "paye" ? "payout_transfer_completed" : "payout_transfer_failed",
            targetType: "payout",
            targetId: related.id,
            data: { stripeTransferId: transfer.id },
            result: newStatus === "paye" ? "success" : "failure",
          });
        }
        break;
      }
      // Compte Stripe Connect d'un fournisseur/transporteur mis à jour
      // (KYC, capacités d'encaissement). Journalisé pour la Direction ;
      // aucune capacité de versement n'est activée automatiquement ici —
      // décision humaine (§32 "Validation humaine possible").
      case "account.updated": {
        const account = event.data.object as Stripe.Account;
        await logActivity({
          action: "stripe_connect_account_updated",
          targetType: "stripe_account",
          data: {
            accountId: account.id,
            chargesEnabled: account.charges_enabled ?? null,
            payoutsEnabled: account.payouts_enabled ?? null,
          },
          result: "success",
        });
        break;
      }
      case "checkout.session.expired": {
        const guestSession=event.data.object as Stripe.Checkout.Session;
        if(guestSession.metadata?.guest_parts==="1"){
          if(!await settleGuestSession(guestSession,"expired"))return res.status(400).send("Commande invitée : expiration à rapprocher.");
          break;
        }
        // Paiement abandonné/expiré → on repasse le payment en 'cancelled'
        // (jamais 'paid' sans confirmation signée) + journal Smart Engine.
        const session = event.data.object as Stripe.Checkout.Session;
        const m = session.metadata || {};
        const paymentId = m.payment_id ? Number(m.payment_id) : null;
        const userId = m.user_id ? Number(m.user_id) : null;
        if (paymentId) {
          await db
            .update(payments)
            .set({ status: "cancelled", updatedAt: new Date() })
            .where(and(eq(payments.id, paymentId),eq(payments.status,"pending")));
          await superviserPaiement({
            userId,
            title: "Paiement non finalisé",
            body: "Votre paiement n'a pas été finalisé. Vous pouvez réessayer quand vous le souhaitez.",
            url: "/compte",
            action: "payment_expired",
            targetId: paymentId,
            result: "failure",
          });
        }
        break;
      }
      case "payment_intent.payment_failed": {
        // Paiement refusé (carte, fonds…) → le payment ne doit plus rester
        // 'pending' : on le passe en 'failed' et on informe le client.
        const pi = event.data.object as Stripe.PaymentIntent;
        const m = pi.metadata || {};
        // Un refus de carte invité ne clôt pas une session Stripe encore ouverte.
        if(m.guest_parts==="1")break;
        const paymentId = m.payment_id ? Number(m.payment_id) : null;
        const userId = m.user_id ? Number(m.user_id) : null;
        let updatedUserId: number | null = userId;
        if (paymentId) {
          const [failed] = await db
            .update(payments)
            .set({ status: "failed", stripePaymentIntentId: pi.id, updatedAt: new Date() })
            .where(eq(payments.id, paymentId))
            .returning();
          updatedUserId = failed?.userId ?? userId;
        } else if (pi.id) {
          await db
            .update(payments)
            .set({ status: "failed", updatedAt: new Date() })
            .where(eq(payments.stripePaymentIntentId, pi.id));
        }
        const reason = pi.last_payment_error?.message ?? "Votre paiement a été refusé.";
        await superviserPaiement({
          userId: updatedUserId,
          title: "Paiement échoué",
          body: `${reason} Vous pouvez réessayer quand vous le souhaitez.`,
          url: "/compte",
          action: "payment_failed",
          targetId: paymentId,
          data: { kind: m.payment_kind ?? null },
          result: "failure",
        });
        await emitSafe({
          source: "payment",
          type: "paiement.echoue",
          payload: { reference: String(paymentId ?? pi.id), motif: reason },
        });
        break;
      }
      case "invoice.paid":
      case "invoice.payment_failed": {
        const subId=invoiceSubscriptionId(event.data.object);
        if(!subId)break;
        const change=await synchronizeRecurringSubscription(stripe,subId,false,event.type==="invoice.paid"?stripeObjectId(event.data.object):null);
        if(change&&event.type==="invoice.paid"&&change.updated.status==="active"&&change.updated.currentPeriodEnd&&
          change.previous.currentPeriodEnd?.getTime()!==change.updated.currentPeriodEnd.getTime()){
          await superviserPaiement({userId:change.updated.userId,title:"Abonnement renouvelé",body:"La nouvelle période de votre abonnement est confirmée.",url:"/abonnements",action:"subscription_renewed",targetType:"subscription",targetId:change.updated.id});
        }else if(change&&event.type==="invoice.payment_failed"&&change.updated.status==="past_due"){
          await superviserPaiement({userId:change.updated.userId,title:"Renouvellement d'abonnement échoué",body:"Le paiement de votre abonnement a échoué. Vérifiez votre moyen de paiement.",url:"/abonnements",action:"subscription_payment_failed",targetType:"subscription",targetId:change.updated.id,result:"failure"});
        }
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        const subId=stripeObjectId(event.data.object);
        if(subId)await synchronizeRecurringSubscription(stripe,subId,event.type==="customer.subscription.deleted");
        break;
      }
      default:
        break;
    }
  } catch (err) {
    if(isRecurringEvent){console.error("[subscription] webhook retry:",(err as Error).message);return res.status(503).json({received:true,processed:false});}
    return res.status(200).json({ received: true, processed: false, error: (err as Error).message });
  }
  return res.json({ received: true });
}
