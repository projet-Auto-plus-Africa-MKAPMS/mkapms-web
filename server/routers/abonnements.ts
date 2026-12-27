import {scheduleOwnedSubscriptionCancellation} from "../lib/subscription-cancellation.js";
import {assertDigitalWebPurchase} from "../lib/native-digital-commerce.js";
import { boostCheckoutRecord, boostCheckoutMetadata } from "@shared/boost-checkout.js";
import { z } from "zod";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { router, publicProcedure, protectedProcedure, adminProcedure, directionProcedure } from "../trpc.js";
import { db } from "../db.js";
import { subscriptions, payments, kycProfiles, users, annonces } from "../schema.js";
import { ALL_PLANS, getPlan } from "@shared/plans.js";
import { getStripe, requireSignedCheckout } from "../lib/stripe.js";
import { safeCheckoutSession } from "../lib/payment-errors.js";
import { env } from "../env.js";
import {SUBSCRIPTION_CHECKOUT_RETURN,subscriptionPortalReturn} from "@shared/subscription-account-navigation.js";

export const abonnementsRouter = router({
  // Catalogue d'offres (page /abonnements)
  listPlans: publicProcedure.query(() => ALL_PLANS),

  // Mes abonnements
  mine: protectedProcedure.query(async ({ ctx }) => {
    return db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, ctx.user.uid))
      .orderBy(desc(subscriptions.createdAt));
  }),

  // Crée une session Stripe Checkout pour un plan
  createCheckout: protectedProcedure
    .input(z.object({ planCode: z.string(), annonceId: z.number().optional() }))
    .mutation(async ({ ctx, input }) => {
      assertDigitalWebPurchase(ctx.req?.headers?.["user-agent"]);
      const plan = getPlan(input.planCode);
      if (!plan) throw new TRPCError({ code: "BAD_REQUEST", message: "Plan inconnu" });
      if (plan.priceEur == null) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Offre sur demande : contactez la Direction" });
      }
      // Règle Partie A §2 : SEUL blocage conservé = KYC manquant pour un compte pro.
      // Aucun autre blocage (les dépassements de quota sont facturés, jamais bloqués).
      if (plan.audience === "pro" || plan.audience === "franchise") {
        const [kyc] = await db
          .select()
          .from(kycProfiles)
          .where(eq(kycProfiles.userId, ctx.user.uid))
          .orderBy(desc(kycProfiles.createdAt))
          .limit(1);
        if (!kyc || kyc.status !== "valide") {
          throw new TRPCError({
            code: "FORBIDDEN",
            message:
              "Documents non validés : finalisez votre vérification (KYC) avant de souscrire un abonnement professionnel.",
          });
        }
      }
      // A boost is a one-off service attached to a published listing owned by
      // the payer. Never create an orphan checkout or accept another owner's ID.
      if (plan.audience === "particulier") {
        if (!input.annonceId) throw new TRPCError({ code:"BAD_REQUEST", message:"Choisissez une annonce publiée à promouvoir." });
        const [listing] = await db.select({id:annonces.id}).from(annonces).where(and(eq(annonces.id,input.annonceId),eq(annonces.ownerId,ctx.user.uid),eq(annonces.status,"publiee"))).limit(1);
        if (!listing) throw new TRPCError({code:"FORBIDDEN",message:"Cette annonce publiée ne vous appartient pas ou n'est plus disponible."});
      }
      const price = plan.priceEur;
      // No pending local payment or payable session without a signed webhook.
      const stripe = requireSignedCheckout();

      const boostRecord = plan.audience === "particulier" && input.annonceId && plan.durationDays ? boostCheckoutRecord(plan.code,input.annonceId,plan.durationDays) : null;
      if(plan.audience === "particulier" && !boostRecord) throw new TRPCError({code:"BAD_REQUEST",message:"Durée de mise en avant indisponible."});
      // Enregistre un paiement "pending" (référence locale)
      const [pay] = await db
        .insert(payments)
        .values({
          userId: ctx.user.uid,
          type: plan.audience === "particulier" ? "vehicle_boost" : "pro_subscription",
          amount: String(price),
          currency: "EUR",
          status: "pending",
          metadata: boostRecord ?? { planCode: plan.code, annonceId: input.annonceId },
        })
        .returning();

      const boostMetadata = boostRecord ? boostCheckoutMetadata(ctx.user.uid,pay.id,boostRecord) : null;
      const session = await safeCheckoutSession(
        stripe,
        {
        mode: plan.recurring ? "subscription" : "payment",
        client_reference_id: String(ctx.user.uid),
        metadata: boostMetadata ?? {
          user_id: String(ctx.user.uid),
          plan_code: plan.code,
          payment_id: String(pay.id),
          annonce_id: input.annonceId ? String(input.annonceId) : "",
        },
        // Pour un boost à l'unité (mode payment), propage les métadonnées au
        // PaymentIntent afin de rattacher un éventuel échec de paiement.
        ...(plan.recurring
          ? {}
          : {
              payment_intent_data: {
                metadata: boostMetadata ?? {
                  user_id: String(ctx.user.uid),
                  plan_code: plan.code,
                  payment_id: String(pay.id),
                },
              },
            }),
        line_items: [
          {
            price_data: {
              currency: "eur",
              product_data: { name: `MKA.P-MS — ${plan.label}` },
              unit_amount: Math.round(price * 100),
              ...(plan.recurring ? { recurring: { interval: "month" } } : {}),
            },
            quantity: 1,
          },
        ],
        success_url: new URL(SUBSCRIPTION_CHECKOUT_RETURN,env.PUBLIC_URL).href,
        cancel_url: `${env.PUBLIC_URL}/abonnements?canceled=1`,
        },
        {
          operation: `checkout:abonnement:${plan.code}`,
          userId: ctx.user.uid,
          onFailure: async () => {
            await db.update(payments).set({ status: "failed" }).where(eq(payments.id, pay.id));
          },
        },
      );

      await db
        .update(payments)
        .set({ stripeSessionId: session.id })
        .where(eq(payments.id, pay.id));

      return { url: session.url, configured: true, paymentId: pay.id };
    }),

  // ─── Customer Portal Stripe ────────────────────────────────────
  // Ouvre le portail client Stripe où l'abonné gère seul son
  // abonnement (changement de plan, annulation, mise à jour carte,
  // téléchargement des factures). Retourne l'URL du portail.
  openPortal: protectedProcedure
    .input(z.object({ returnUrl: z.string().optional() }).optional())
    .mutation(async ({ ctx, input }) => {
      assertDigitalWebPurchase(ctx.req?.headers?.["user-agent"]);
      const stripe = getStripe();
      if (!stripe) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "Stripe n'est pas encore configuré sur ce déploiement.",
        });
      }
      // L'identifiant client Stripe est stocké sur l'utilisateur (renseigné par
      // le webhook `checkout.session.completed`), pas sur la subscription.
      const [u] = await db
        .select({ stripeCustomerId: users.stripeCustomerId })
        .from(users)
        .where(eq(users.id, ctx.user.uid))
        .limit(1);
      const customerId = u?.stripeCustomerId ?? undefined;
      if (!customerId) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message:
            "Aucun abonnement actif à gérer. Souscrivez d'abord une offre depuis le catalogue.",
        });
      }
      const returnUrl=subscriptionPortalReturn(env.PUBLIC_URL,input?.returnUrl);
      if(!returnUrl)throw new TRPCError({code:"BAD_REQUEST",message:"Destination de retour non autorisée."});
      const session = await stripe.billingPortal.sessions.create({
        customer: customerId,
        return_url: returnUrl,
      });
      return { url: session.url };
    }),

  // Self-service cancellation with no new purchase, no Stripe portal navigation and no local activation/status mutation.
  cancelRenewal: protectedProcedure
    .input(z.object({subscriptionId:z.number().int().positive(),confirmEndOfPeriod:z.literal(true)}))
    .mutation(async ({ctx,input})=>{
      const [own]=await db.select({id:subscriptions.id,remoteId:subscriptions.stripeSubscriptionId}).from(subscriptions).where(and(eq(subscriptions.id,input.subscriptionId),eq(subscriptions.userId,ctx.user.uid))).limit(1);
      if(!own?.remoteId)throw new TRPCError({code:"NOT_FOUND",message:"Abonnement récurrent de votre compte non confirmé."});
      const matching=await db.select({id:subscriptions.id}).from(subscriptions).where(eq(subscriptions.stripeSubscriptionId,own.remoteId)).limit(2);
      if(matching.length!==1)throw new TRPCError({code:"PRECONDITION_FAILED",message:"Abonnement à rapprocher avec le support."});
      const [u]=await db.select({customerId:users.stripeCustomerId}).from(users).where(eq(users.id,ctx.user.uid)).limit(1);
      const stripe=getStripe();
      if(!stripe||!u?.customerId)throw new TRPCError({code:"PRECONDITION_FAILED",message:"Prestataire indisponible. Demandez la résiliation au support."});
      try{return await scheduleOwnedSubscriptionCancellation({retrieve:id=>stripe.subscriptions.retrieve(id),schedule:id=>stripe.subscriptions.update(id,{cancel_at_period_end:true,proration_behavior:"none"})},own.remoteId,u.customerId);}
      catch(error){if(error instanceof TRPCError)throw error;throw new TRPCError({code:"PRECONDITION_FAILED",message:"Le prestataire n’a pas confirmé le renouvellement. Vérifiez le statut ou demandez l’aide du support."});}
    }),

  // ─── Back-office (superadmin/AdminAbonnements.tsx) ─────────────────────
  // Changer un statut ou un montant ici modifierait la base sans jamais
  // toucher le vrai abonnement Stripe — la gestion (annulation, changement
  // de plan) reste au client via openPortal, jamais imitée côté admin.
  adminList: directionProcedure
    .input(z.object({status:z.enum(["pending","active","cancelled","past_due","expired"]).optional(),limit:z.number().int().min(1).max(200).default(200),offset:z.number().int().min(0).max(1000000).default(0)}).default({}))
    .query(async ({ input }) => {
      const conds = input.status ? [eq(subscriptions.status, input.status)] : [];
      return db
        .select({
          id: subscriptions.id,
          userId: subscriptions.userId,
          userName: users.name,
          userEmail: users.email,
          planCode: subscriptions.planCode,
          category: subscriptions.category,
          status: subscriptions.status,
          amount: subscriptions.amount,
          currency: subscriptions.currency,
          currentPeriodEnd: subscriptions.currentPeriodEnd,
          createdAt: subscriptions.createdAt,
          quotaAnnonces: subscriptions.quotaAnnonces,
          quotaPhotos: subscriptions.quotaPhotos,
          quotaVehicules: subscriptions.quotaVehicules,
          quotaEmployes: subscriptions.quotaEmployes,
        })
        .from(subscriptions)
        .leftJoin(users, eq(users.id, subscriptions.userId))
        .where(conds.length ? and(...conds) : undefined)
        .orderBy(desc(subscriptions.createdAt),desc(subscriptions.id))
        .limit(input.limit).offset(input.offset);
    }),

  adminCount:directionProcedure.input(z.object({status:z.enum(["pending","active","cancelled","past_due","expired"]).optional()}).default({})).query(async({input})=>{const [r]=await db.select({n:sql<number>`count(*)::int`}).from(subscriptions).where(input.status?eq(subscriptions.status,input.status):undefined);return r?.n??0;}),
  adminStats: directionProcedure.query(async () => {
    const debutMois = new Date();
    debutMois.setDate(1);
    debutMois.setHours(0, 0, 0, 0);
    const [actifs] = await db.select({ n: sql<number>`count(*)::int` }).from(subscriptions).where(eq(subscriptions.status, "active"));
    const [expires] = await db.select({ n: sql<number>`count(*)::int` }).from(subscriptions).where(eq(subscriptions.status, "expired"));
    const [nouveaux] = await db.select({ n: sql<number>`count(*)::int` }).from(subscriptions).where(gte(subscriptions.createdAt, debutMois));
    const mrrParDevise = await db
      .select({ currency: subscriptions.currency, total: sql<string>`coalesce(sum(${subscriptions.amount}), 0)` })
      .from(subscriptions)
      .where(eq(subscriptions.status, "active"))
      .groupBy(subscriptions.currency);
    return { actifs: actifs?.n ?? 0, expires: expires?.n ?? 0, nouveauxCeMois: nouveaux?.n ?? 0, mrrParDevise };
  }),

  // Historique de facturation réel d'un abonnement — jamais un montant recalculé.
  adminHistory: directionProcedure
    .input(z.object({ subscriptionId: z.number() }))
    .query(async ({ input }) => {
      return db
        .select({
          id: payments.id,
          amount: payments.amount,
          currency: payments.currency,
          status: payments.status,
          createdAt: payments.createdAt,
        })
        .from(payments)
        .where(eq(payments.subscriptionId, input.subscriptionId))
        .orderBy(desc(payments.createdAt));
    }),
});
