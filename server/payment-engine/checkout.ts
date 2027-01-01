/**
 * Payment Engine — helper Checkout unifié.
 *
 * Une seule fonction pour brancher n'importe quel moteur métier
 * (dépannage, livraison, pièces, dépôt-vente, annonces, garages…)
 * au flow de paiement Stripe.
 *
 * Utilisation type :
 *   const { url } = await createPaymentCheckout({
 *     userId: ctx.user.uid,
 *     kind: "depannage_mission",
 *     amount: 149.90,
 *     currency: "EUR",
 *     label: "Dépannage véhicule — 15 avenue Foch",
 *     metadata: { missionId },
 *     successPath: `/depannage/mission/${missionId}?paid=1`,
 *     cancelPath: `/depannage/mission/${missionId}?canceled=1`,
 *   });
 *   return { url };
 *
 * En cas de non-configuration Stripe, retourne un
 * refus explicite en l’absence de confirmation signée. Le webhook Stripe (server/stripeWebhook.ts)
 * marquera le payment 'succeeded' à la confirmation.
 */
import type Stripe from "stripe";
import { db } from "../db.js";
import { payments } from "../schema.js";
import { requireSignedCheckout } from "../lib/stripe.js";
import { providerTrpcError } from "../lib/payment-errors.js";
import { env } from "../env.js";
import { and,desc,eq,sql } from "drizzle-orm";
import {orderCheckoutIdentity,hostedOrderSessionState} from "./order-checkout-resume.js";
import { resolveProduct, computePrice } from "./products.js";
import { routePayment, NO_PROVIDER_REASON } from "../payment-orchestrator/service.js";
import {paymentBusinessMetadata} from "../modules/payment-admin-review.js";

/** Types de paiement supportés — reflet des kinds acceptés par le webhook. */
export type PaymentKind =
  | "depannage_mission"      // mission de dépannage payée par le client
  | "livraison_mission"      // livraison payée par le client
  | "pieces_order"           // commande de pièces auto
  | "depotvente_frais"       // frais de dépôt-vente
  | "annonce_boost"          // mise en avant d'une annonce
  | "garage_prestation"      // prestation garage payée en ligne
  | "kyc_verification"       // vérification KYC payante
  | "carte_grise_service"    // service carte grise
  | "reservation_acompte"    // acompte d'une réservation déjà ouverte
  | "rental_deposit"         // acompte d'une candidature de location flotte — encaissement immédiat (mode "payment"), jamais une simple autorisation bloquée
  | "vehicule_sur_commande_acompte" // Order Engine — acompte d'une commande « véhicule sur commande »
  | "vehicule_sur_commande_solde"  // Order Engine — solde d'une commande « véhicule sur commande »
  | "ia_decouverte"          // AL-HOUDOUD·M — offre découverte 3 jours
  | "ia_abonnement"          // AL-HOUDOUD·M — période d'abonnement (hebdo/mensuel/annuel)
  | "ia_credits";            // AL-HOUDOUD·M — recharge de crédits prépayés

export interface CheckoutInput {
  userId: number;
  kind: PaymentKind;
  /**
   * Code produit du registre central (Phase 24). Si fourni, le montant, la
   * devise et le libellé sont résolus CÔTÉ SERVEUR depuis le registre — le prix
   * du navigateur est ignoré. À privilégier pour tout nouveau flux.
   */
  productCode?: string;
  quantity?: number;
  /** Montant (déprécié pour les nouveaux flux : préférer productCode). */
  amount?: number;
  currency?: string;
  label?: string;
  /** Métadonnées propagées à Stripe et au webhook. */
  metadata?: Record<string, string | number>;
  /** Chemin de succès (relatif à PUBLIC_URL). */
  successPath: string;
  /** Chemin d'annulation (relatif à PUBLIC_URL). */
  cancelPath: string;
  /** Type SQL du payment (fk vers l'énumération DB). */
  paymentTypeSql?: string;
  /** ID facultatif du véhicule ou de la réservation liés. */
  vehicleId?: number | null;
  bookingId?: number | null;
  /** Pays de l'acheteur : détermine le prestataire retenu par l'orchestrateur. */
  countryCode?: string | null;
  /** Prestataire souhaité par l'utilisateur, respecté s'il est utilisable. */
  preferredProvider?: string | null;
  /** Réservation de paiement déjà persistée par le parcours invité pièces. Interne uniquement. */
  guestParts?: {paymentId:number;email:string;expiresAt:number};
}

export interface CheckoutResult {
  /** URL de redirection (Stripe Checkout signé). */
  url: string;
  /** Vrai si Stripe est actif et a créé une vraie session. */
  configured: boolean;
  /** ID du payment créé en base (utile pour debug / lien back). */
  paymentId: number;
  /** Prestataire retenu par l'orchestrateur pour cet encaissement. */
  provider?: string;
}

export function paymentTypeForKind(kind:PaymentKind,override?:string) {
  const sqlTypeMap: Record<PaymentKind, string> = {
    depannage_mission: "vehicle_boost",
    livraison_mission: "vehicle_boost",
    pieces_order: "vehicle_purchase",
    depotvente_frais: "vehicle_boost",
    annonce_boost: "vehicle_boost",
    garage_prestation: "vehicle_boost",
    kyc_verification: "vehicle_boost",
    carte_grise_service: "vehicle_boost",
    reservation_acompte: "society_acompte",
    rental_deposit: "society_acompte",
    vehicule_sur_commande_acompte: "society_acompte",
    vehicule_sur_commande_solde: "vehicle_purchase",
    ia_decouverte: "vehicle_boost",
    ia_abonnement: "vehicle_boost",
    ia_credits: "vehicle_boost",
  };
  return override ?? sqlTypeMap[kind] ?? "vehicle_boost";

}

export async function createPaymentCheckout(input: CheckoutInput): Promise<CheckoutResult> {
  const identity=input.guestParts?null:orderCheckoutIdentity(input.kind,input.metadata);
  if(!identity)return createPaymentCheckoutImpl(input);
  // Serialize the same authenticated business payment across all app instances.
  // The actual payment row remains independently committed before calling Stripe.
  const orderPath=identity.kind==="reservation_acompte"?`/compte?tab=reservations&reservation=${identity.id}`:identity.kind==="pieces_order"?`/pieces/commande/${identity.id}`:`/vehicule-sur-commande/mes-commandes/${identity.id}`;
  return db.transaction(async tx=>{await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`mkapms-checkout:${input.userId}:${identity.kind}:${identity.id}`}))`);return createPaymentCheckoutImpl({...input,successPath:orderPath+(orderPath.includes("?")?"&":"?")+"paid=1",cancelPath:orderPath+(orderPath.includes("?")?"&":"?")+"canceled=1"},identity);});
}
async function createPaymentCheckoutImpl(input:CheckoutInput,identity:ReturnType<typeof orderCheckoutIdentity>=null):Promise<CheckoutResult>{
  const stripe=requireSignedCheckout();
  // Résolution du prix côté serveur depuis le registre central (Phase 24).
  // Si un productCode est fourni, le prix du navigateur est totalement ignoré.
  let amount: number;
  let currency: string;
  let label: string;
  if (input.productCode) {
    const product = await resolveProduct(input.productCode);
    const priced = computePrice(product, input.quantity ?? 1);
    amount = priced.total;
    currency = priced.currency.toUpperCase();
    label = input.label ?? product.name;
  } else {
    if (typeof input.amount !== "number" || !(input.amount > 0)) {
      throw new Error("Montant de paiement invalide");
    }
    amount = input.amount;
    currency = (input.currency || "EUR").toUpperCase();
    label = input.label ?? "Paiement MKA.P-MS";
  }
  // Les produits gratuits (prix 0) ne passent pas par le paiement.
  if (!(amount > 0)) {
    throw new Error("Ce produit est gratuit — aucun paiement requis");
  }

  // 3. Orchestrateur : quel prestataire encaisse ce paiement ?
  // Le checkout ne présume plus d'un prestataire unique ; ajouter un
  // connecteur ne demandera pas de réécrire ce parcours.
  const decision = await routePayment({
    countryCode: (input.countryCode || "FR").toUpperCase(),
    currency,
    service: input.kind,
    preferred: input.preferredProvider ?? null,
    ...(input.guestParts?{method:"card"}:{}),
    userId: input.userId,
  });
  if (!decision.providerCode) {
    throw new Error(
      `${NO_PROVIDER_REASON} — pays ${(input.countryCode || "FR").toUpperCase()}, devise ${currency}`,
    );
  }

  // 1. Enregistrement du paiement en base (statut pending)
  // Note : l'enum paymentTypeEnum en DB est limité à certaines valeurs.
  // Les nouveaux kinds (depannage, livraison, etc.) sont mappés vers
  // vehicle_boost (service ponctuel) ou vehicle_purchase (achat), la
  // vraie nature reste dans metadata.payment_kind pour le webhook.
  const paymentTypeSql = paymentTypeForKind(input.kind,input.paymentTypeSql);

  const guest=input.guestParts;
  if(guest && (input.kind!=="pieces_order"||currency!=="EUR"||!input.metadata?.order_id))throw new Error("Contexte de paiement invité invalide.");
  let reusable:typeof payments.$inferSelect|undefined;
  if(identity){
   const rows=await db.select().from(payments).where(and(eq(payments.userId,input.userId),...(identity.kind==="reservation_acompte"?[eq(payments.bookingId,identity.id),eq(payments.type,"society_acompte")]:[sql`${payments.metadata}->>'payment_kind' = ${identity.kind}`,sql`${payments.metadata}->>${identity.key} = ${String(identity.id)}`]))).orderBy(desc(payments.id));
   if(rows.some(r=>r.status==="paid"||r.status==="refunded"))throw Error("Un paiement est déjà confirmé ou remboursé pour cette commande. Consultez le suivi.");
   let open:{url:string;paymentId:number}|null=null;
   for(const p of rows){
    if(p.stripeSessionId){const previous=await stripe.checkout.sessions.retrieve(p.stripeSessionId);const state=hostedOrderSessionState(previous,{...identity,paymentId:p.id,userId:input.userId,amount,currency});if(state==="reuse"&&p.status!=="cancelled"){if(open)throw Error("Plusieurs paiements ouverts : vérification nécessaire.");open={url:previous.url!,paymentId:p.id};continue;}if(state!=="expired")throw Error("Le prestataire doit confirmer le paiement existant. Ne recommencez pas un deuxième paiement.");}
    else if(p.status==="pending"||p.status==="failed"){
     const m=p.metadata as Record<string,unknown>|null;
     // Only attempts created by this exact idempotent implementation can be resumed safely after an uncertain API response.
     if(m?.order_checkout_reusable_v1===true&&Number(p.amount)===amount&&p.currency===currency&&Date.now()-p.createdAt.getTime()<23*60*60*1000&&!reusable)reusable=p;
     else throw Error("Un paiement est en cours de vérification. Contactez l’assistance avant de réessayer.");
    }
   }
   if(open&&reusable)throw Error("Plusieurs tentatives à rapprocher. Contactez l’assistance.");
   if(open)return {...open,configured:true,provider:decision.providerCode};
  }
  const [pay] = reusable?[reusable]:guest ? await db.select().from(payments).where(eq(payments.id,guest.paymentId)).limit(1) : await db
    .insert(payments)
    .values({
      userId: input.userId,
      type: paymentTypeSql as any,
      amount: String(amount),
      currency,
      status: "pending",
      metadata:{...paymentBusinessMetadata(input.kind,input.metadata),...(identity?{order_checkout_reusable_v1:true}:{})},
      vehicleId: input.vehicleId ?? undefined,
      bookingId: input.bookingId ?? undefined,
    })
    .returning();

  if(guest && (!pay||pay.userId!==input.userId||pay.status!=="pending"||pay.currency!==currency||Number(pay.amount)!==amount||
      Number((pay.metadata as Record<string,unknown>)?.order_id)!==Number(input.metadata?.order_id)))throw new Error("Réservation de paiement invité invalide.");
  if(guest && pay.stripeSessionId){
    const previous=await stripe.checkout.sessions.retrieve(pay.stripeSessionId);
    if(previous.status!=="open"||previous.payment_status!=="unpaid"||!previous.url||previous.metadata?.payment_id!==String(pay.id)||previous.amount_total!==Math.round(amount*100)||previous.currency!=="eur")throw new Error("Ce paiement n’est plus ouvert.");
    return {url:previous.url,configured:true,paymentId:pay.id,provider:decision.providerCode};
  }
  // 4. Création de la session Stripe Checkout
  const stringifiedMeta: Record<string, string> = {
    user_id: String(input.userId),
    payment_id: String(pay.id),
    payment_kind: input.kind,
  };
  if (input.metadata) {
    for (const [k, v] of Object.entries(input.metadata)) {
      stringifiedMeta[k] = String(v);
    }
  }

  let session: Stripe.Checkout.Session;
  try {
    session = await stripe.checkout.sessions.create({
      mode: "payment",
      ...(guest?{customer_email:guest.email,expires_at:guest.expiresAt}:{}),
      // Paiement par carte uniquement : Visa, Mastercard, CB, Amex, etc.
      // Évite que Stripe affiche des moyens externes (Klarna, Bancontact, Amazon Pay...).
      payment_method_types: ["card"],
      client_reference_id: String(input.userId),
      metadata: stringifiedMeta,
      // Propage les métadonnées au PaymentIntent : indispensable pour rattacher
      // l'événement `payment_intent.payment_failed` au bon paiement en base.
      payment_intent_data: { metadata: stringifiedMeta },
      line_items: [
        {
          price_data: {
            currency: currency.toLowerCase(),
            product_data: { name: label.slice(0, 200) },
            unit_amount: Math.round(amount * 100),
          },
          quantity: 1,
        },
      ],
      success_url: `${env.PUBLIC_URL}${input.successPath}`,
      cancel_url: `${env.PUBLIC_URL}${input.cancelPath}`,
    },guest?{idempotencyKey:`mkapms-pieces-invite-${pay.id}`}:identity?{idempotencyKey:`mkapms-order-checkout-${pay.id}`}:undefined);
  } catch (err) {
    if(!guest&&!identity) await db.update(payments).set({ status: "failed" }).where(eq(payments.id, pay.id));
    throw await providerTrpcError(err, {
      provider: decision.providerCode,
      operation: `checkout:${input.kind}`,
      userId: input.userId,
    });
  }

  await db
    .update(payments)
    .set({ stripeSessionId: session.id })
    .where(eq(payments.id, pay.id));

  if(guest&&!session.url)throw new Error("Session de paiement non ouverte.");
  return {
    url: session.url as string,
    configured: true,
    paymentId: pay.id,
    provider: decision.providerCode,
  };
}
