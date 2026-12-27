/**
 * MKA.P-MS Investissement — routeur tRPC.
 *
 * Nom "investment" (jamais "investor"/"investisseur" seuls) pour ne jamais
 * entrer en collision avec investorRouter (server/routers/operations.ts),
 * déjà existant et sans rapport (tableau de bord croissance/valorisation
 * pour investisseurs en capital).
 *
 * Isolation stricte, vérifiée côté serveur : un investisseur ne voit jamais
 * ses propres données via un investorId fourni par le client — toujours
 * dérivé de ctx.user.uid.
 */
import { z } from "zod";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "../db.js";
import { adminProcedure, directionProcedure, protectedProcedure, router } from "../trpc.js";
import { getCountry } from "../country-os/index.js";
import { logAction, clientMeta } from "../audit.js";
import { users } from "../schema.js";
import { reviewMarker } from "@shared/review-scope.js";
import { partnerApplications } from "../partner-engine/schema.js";
import {
  INVESTABLE_UNIVERSES,
  investments,
  investmentStatusHistory,
  investorLedger,
  investorPayouts,
  investors,
} from "./schema.js";
import { activer, expirerSiEcheance, transitionner } from "./contrat.js";
import { verifierConflit } from "./ownership.js";
import { verificationInvestisseur } from "./kyc.js";
import { confirmerVersement, creerPayoutPourPeriode, historiquePayout, marquerEchec, ouvrirLitige, reessayer } from "./payout.js";
import { poserQuestion } from "./assistant.js";

async function investisseurDeUtilisateur(userId: number) {
  const [inv] = await db.select().from(investors).where(eq(investors.userId, userId)).limit(1);
  return inv ?? null;
}

export const investmentRouter = router({
  /**
   * Compte de revue Google Play Console (application Investisseur) : attache
   * un profil investisseur + UN contrat fictif à un compte EXISTANT, pour
   * que le tableau de bord/revenus/versements/assistant/KYC soient tous
   * accessibles sans que le relecteur n'ait à cliquer « Créer mon profil
   * investisseur ». Jamais un droit économique réel : le contrat créé est
   * toujours exclusive=false (ownership.ts ne regarde que exclusive=true),
   * donc il ne peut jamais intercepter une vraie attribution de revenu ni
   * bloquer un vrai contrat concurrent sur le même périmètre. Idempotent :
   * ne duplique jamais si déjà attaché (relance sans risque).
   */
  attacherProfilDemo: adminProcedure
    .input(z.object({ email: z.string().trim().toLowerCase().email() }))
    .mutation(async ({ ctx, input }) => {
      const [compte] = await db.select({ id: users.id, email: users.email, name: users.name, reviewScope:users.reviewScope, isReviewDemoAccount:users.isReviewDemoAccount }).from(users).where(eq(users.email, input.email)).limit(1);
      if (!compte) throw new Error(`Aucun compte MKA.P-MS avec l'adresse ${input.email}.`);
      if(reviewMarker(compte))throw new Error("Ce compte de revue est isolé ; aucun profil ou contrat réel ne doit lui être attaché.");

      let inv = await investisseurDeUtilisateur(compte.id);
      let profilCree = false;
      if (!inv) {
        [inv] = await db.insert(investors).values({ userId: compte.id, investorType: "PASSIVE_INVESTOR" }).returning();
        profilCree = true;
        await logAction(ctx.user.uid, "investment.attacher_profil_demo", "investor", inv.id, { email: compte.email }, clientMeta(ctx.req));
      }

      const dejaPresents = await db.select({ id: investments.id }).from(investments).where(eq(investments.investorId, inv.id)).limit(1);
      let contratDemoCree = false;
      if (dejaPresents.length === 0) {
        await db.insert(investments).values({
          investorId: inv.id,
          universeId: "garage",
          countryCode: "FR",
          status: "ACTIVE",
          exclusive: false,
          pricingModel: "fixed_price",
          fixedPrice: "1.00",
          currency: "EUR",
          payoutSchedule: "mensuel",
          startAt: new Date(),
          isDemo: true,
          createdBy: ctx.user.uid,
        });
        contratDemoCree = true;
        await logAction(ctx.user.uid, "investment.creer_contrat_demo", "investor", inv.id, { email: compte.email }, clientMeta(ctx.req));
      }

      return { investorId: inv.id, email: compte.email, nom: compte.name, profilCree, contratDemoCree };
    }),

  /** Onboarding en libre-service : une identité MKA.P-MS existante devient aussi investisseur, sans perdre son rôle de base. */
  devenirInvestisseur: protectedProcedure
    .input(z.object({ investorType: z.enum(["PASSIVE_INVESTOR", "OPERATOR_INVESTOR", "STRATEGIC_PARTNER"]).default("PASSIVE_INVESTOR") }))
    .mutation(async ({ ctx, input }) => {
      const existant = await investisseurDeUtilisateur(ctx.user.uid);
      if (existant) return existant;
      const [inv] = await db.insert(investors).values({ userId: ctx.user.uid, investorType: input.investorType }).returning();
      await logAction(ctx.user.uid, "investment.devenir_investisseur", "investor", inv.id, { investorType: input.investorType }, clientMeta(ctx.req));
      return inv;
    }),

  /** Candidature liée au compte au moment de l'envoi. Pas de recherche par
   * référence ou e-mail : un dossier anonyme ne peut pas être revendiqué ici. */
  mineCandidatures: protectedProcedure.query(({ctx})=>
    db.select({reference:partnerApplications.reference,countryCode:partnerApplications.countryCode,
      status:partnerApplications.status,createdAt:partnerApplications.createdAt,reviewedAt:partnerApplications.reviewedAt})
      .from(partnerApplications)
      .where(and(eq(partnerApplications.userId,ctx.user.uid),eq(partnerApplications.profession,"investisseur")))
      .orderBy(desc(partnerApplications.createdAt)).limit(100)),
  /** Registre de lecture Direction/comptabilité, séparé du cycle des contrats.
   * Aucun montant, coordonnées, note interne ou document privé dans cette projection. */
  candidaturesDirection: directionProcedure
    .input(z.object({status:z.enum(["recue","en_examen","acceptee","refusee"]).optional()}).optional())
    .query(({input})=>db.select({reference:partnerApplications.reference,companyName:partnerApplications.companyName,
      countryCode:partnerApplications.countryCode,city:partnerApplications.city,status:partnerApplications.status,
      createdAt:partnerApplications.createdAt,reviewedAt:partnerApplications.reviewedAt})
      .from(partnerApplications)
      .where(and(eq(partnerApplications.profession,"investisseur"),input?.status?eq(partnerApplications.status,input.status):undefined))
      .orderBy(desc(partnerApplications.createdAt)).limit(300)),

  /** Tableau de bord : uniquement les investissements de l'appelant, jamais un investorId fourni par le client. */
  mesInvestissements: protectedProcedure.query(async ({ ctx }) => {
    const inv = await investisseurDeUtilisateur(ctx.user.uid);
    if (!inv) return [];
    return db.select().from(investments).where(eq(investments.investorId, inv.id)).orderBy(investments.createdAt);
  }),

  /** Ledger : idem, filtré côté serveur sur l'identité de l'appelant, jamais sur un paramètre client. */
  monLedger: protectedProcedure.query(async ({ ctx }) => {
    const inv = await investisseurDeUtilisateur(ctx.user.uid);
    if (!inv) return [];
    return db.select().from(investorLedger).where(eq(investorLedger.investorId, inv.id)).orderBy(investorLedger.createdAt);
  }),

  mesVersements: protectedProcedure.query(async ({ ctx }) => {
    const inv = await investisseurDeUtilisateur(ctx.user.uid);
    if (!inv) return [];
    return db.select().from(investorPayouts).where(eq(investorPayouts.investorId, inv.id)).orderBy(investorPayouts.periodeDebut);
  }),

  /** Statut KYC/KYB réel (kycProfiles) — jamais un statut dupliqué. */
  monStatutKyc: protectedProcedure.query(async ({ ctx }) => {
    const inv = await investisseurDeUtilisateur(ctx.user.uid);
    if (!inv) return null;
    return verificationInvestisseur(inv.id);
  }),

  /** MKA.P-MS AI, cloisonné aux seules données de l'appelant. */
  poserQuestion: protectedProcedure
    .input(z.object({ question: z.string().min(1).max(2000) }))
    .mutation(async ({ ctx, input }) => {
      const inv = await investisseurDeUtilisateur(ctx.user.uid);
      if (!inv) return { ok: false, reponse: "", motif: "Devenez investisseur avant de poser une question." };
      const res = await poserQuestion(inv.id, input.question);
      await logAction(ctx.user.uid, "investment.poser_question", "investor", inv.id, { ok: res.ok }, clientMeta(ctx.req));
      return res;
    }),

  historiquePayout: directionProcedure
    .input(z.object({ payoutId: z.number().int().positive() }))
    .query(({ input }) => historiquePayout(input.payoutId)),

  creerPayoutPourPeriode: adminProcedure
    .input(
      z.object({
        investmentId: z.number().int().positive(),
        investorId: z.number().int().positive(),
        contractDocumentId: z.number().int().positive().optional(),
        periodeDebut: z.coerce.date(),
        periodeFin: z.coerce.date(),
        datePrevue: z.coerce.date(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const res = await creerPayoutPourPeriode(input.investmentId, input.investorId, input.contractDocumentId ?? null, input.periodeDebut, input.periodeFin, input.datePrevue);
      await logAction(ctx.user.uid, "investment.creer_payout", "investment", input.investmentId, { ok: res.ok }, clientMeta(ctx.req));
      return res;
    }),

  confirmerVersement: adminProcedure
    .input(z.object({ payoutId: z.number().int().positive(), reference: z.string().min(1).max(128), preuveUrl: z.string().max(512).optional() }))
    .mutation(async ({ ctx, input }) => {
      const res = await confirmerVersement(input.payoutId, input.reference, input.preuveUrl ?? null, ctx.user.uid);
      await logAction(ctx.user.uid, "investment.confirmer_versement", "payout", input.payoutId, { ok: res.ok }, clientMeta(ctx.req));
      return res;
    }),

  marquerEchecVersement: adminProcedure
    .input(z.object({ payoutId: z.number().int().positive(), motifEchec: z.string().min(1).max(255) }))
    .mutation(({ ctx, input }) => marquerEchec(input.payoutId, input.motifEchec, ctx.user.uid)),

  reessayerVersement: adminProcedure
    .input(z.object({ payoutId: z.number().int().positive() }))
    .mutation(({ ctx, input }) => reessayer(input.payoutId, ctx.user.uid)),

  ouvrirLitigeVersement: adminProcedure
    .input(z.object({ payoutId: z.number().int().positive(), motif: z.string().min(1).max(255) }))
    .mutation(({ ctx, input }) => ouvrirLitige(input.payoutId, input.motif, ctx.user.uid)),

  universUnivestissables: directionProcedure.query(() => INVESTABLE_UNIVERSES),

  /**
   * Vue d'ensemble PDG/comptabilité : la plateforme n'exposait aucune liste
   * (le tableau de bord investisseur n'affiche que ses propres données). Lit
   * les vraies tables investors/investments/users — aucun chiffre inventé.
   */
  investisseurs: directionProcedure.query(async () => {
    const lignes = await db.select().from(investors).orderBy(desc(investors.createdAt));
    if (!lignes.length) return [];
    const userIds = [...new Set(lignes.map((i) => i.userId))];
    const comptes = await db.select({ id: users.id, name: users.name, email: users.email }).from(users).where(inArray(users.id, userIds));
    const compteParId = new Map(comptes.map((c) => [c.id, c]));
    return lignes.map((i) => ({ ...i, utilisateur: compteParId.get(i.userId) ?? null }));
  }),

  investissements: directionProcedure
    .input(z.object({ investorId: z.number().int().positive().optional() }).optional())
    .query(({ input }) =>
      db.select().from(investments)
        .where(input?.investorId ? eq(investments.investorId, input.investorId) : undefined)
        .orderBy(desc(investments.createdAt)),
    ),

  versementsDe: directionProcedure
    .input(z.object({ investmentId: z.number().int().positive() }))
    .query(({ input }) =>
      db.select().from(investorPayouts).where(eq(investorPayouts.investmentId, input.investmentId)).orderBy(desc(investorPayouts.periodeDebut)),
    ),

  /** Vérifie l'exclusivité avant de créer/approuver un contrat — jamais deviné. */
  verifierConflit: directionProcedure
    .input(z.object({ countryCode: z.string().length(2), universeId: z.string(), startAt: z.coerce.date(), endAt: z.coerce.date().nullable(), excludeInvestmentId: z.number().int().positive().optional() }))
    .query(({ input }) => verifierConflit(input)),

  /** Création du brouillon : staff MKA.P-MS uniquement (workflow de revue/approbation, jamais un auto-service investisseur). */
  creerBrouillon: adminProcedure
    .input(
      z.object({
        investorId: z.number().int().positive(),
        organizationId: z.number().int().positive().optional(),
        universeId: z.enum(INVESTABLE_UNIVERSES),
        countryCode: z.string().length(2),
        startAt: z.coerce.date().optional(),
        endAt: z.coerce.date().optional(),
        exclusive: z.boolean().default(true),
        pricingModel: z.enum(["fixed_price", "revenue_share", "hybrid"]).default("fixed_price"),
        fixedPrice: z.number().nonnegative().optional(),
        revenueShare: z.number().min(0).max(1).optional(),
        currency: z.string().length(3).default("EUR"),
        payoutSchedule: z.enum(["hebdomadaire", "mensuel", "autre"]).default("mensuel"),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const pays = await getCountry(input.countryCode.toUpperCase());
      if (!pays || !pays.active) {
        throw new Error(`Pays ${input.countryCode.toUpperCase()} non ouvert au Country Engine : aucun investissement ne peut y être créé.`);
      }
      const [inv] = await db
        .insert(investments)
        .values({
          investorId: input.investorId,
          organizationId: input.organizationId ?? null,
          universeId: input.universeId,
          countryCode: input.countryCode.toUpperCase(),
          startAt: input.startAt ?? null,
          endAt: input.endAt ?? null,
          exclusive: input.exclusive,
          pricingModel: input.pricingModel,
          fixedPrice: input.fixedPrice != null ? String(input.fixedPrice) : null,
          revenueShare: input.revenueShare != null ? String(input.revenueShare) : null,
          currency: input.currency.toUpperCase(),
          payoutSchedule: input.payoutSchedule,
          createdBy: ctx.user.uid,
        })
        .returning();
      await logAction(ctx.user.uid, "investment.creer_brouillon", "investment", inv.id, { universeId: input.universeId, countryCode: input.countryCode }, clientMeta(ctx.req));
      return inv;
    }),

  transitionner: adminProcedure
    .input(z.object({ investmentId: z.number().int().positive(), vers: z.enum(["UNDER_REVIEW", "APPROVED", "AWAITING_SIGNATURE", "AWAITING_PAYMENT", "CANCELLED", "SUSPENDED", "TERMINATED"]), motif: z.string().min(1).max(255) }))
    .mutation(async ({ ctx, input }) => {
      const res = await transitionner(input.investmentId, input.vers, input.motif, ctx.user.uid);
      await logAction(ctx.user.uid, "investment.transitionner", "investment", input.investmentId, { vers: input.vers, ok: res.ok }, clientMeta(ctx.req));
      return res;
    }),

  /** Seule voie vers ACTIVE — exige un paiement réellement confirmé côté serveur. */
  activer: adminProcedure
    .input(z.object({ investmentId: z.number().int().positive(), paymentId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const res = await activer(input.investmentId, input.paymentId, ctx.user.uid);
      await logAction(ctx.user.uid, "investment.activer", "investment", input.investmentId, { ok: res.ok, motif: res.motif }, clientMeta(ctx.req));
      return res;
    }),

  expirerSiEcheance: adminProcedure
    .input(z.object({ investmentId: z.number().int().positive() }))
    .mutation(({ input }) => expirerSiEcheance(input.investmentId)),

  historiqueStatuts: directionProcedure
    .input(z.object({ investmentId: z.number().int().positive() }))
    .query(({ input }) =>
      db.select().from(investmentStatusHistory).where(eq(investmentStatusHistory.investmentId, input.investmentId)).orderBy(investmentStatusHistory.changedAt),
    ),
});
