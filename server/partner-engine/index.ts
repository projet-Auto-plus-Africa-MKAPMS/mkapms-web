/**
 * Partner Engine (points 36-37) — router tRPC.
 *
 * « Devenir partenaire MKA.P-MS » est publique : c'est une entrée commerciale,
 * elle ne doit pas exiger un compte. Tout le reste (décisions, contrats,
 * opportunités, préparation des actions d'acquisition) est réservé à
 * l'administration ou à la direction, car ce sont des engagements.
 */
import { z } from "zod";
import { isDirection } from "@shared/roles.js";
import { adminProcedure, directionProcedure, publicProcedure, protectedProcedure, router } from "../trpc.js";
import { INVESTABLE_UNIVERSES } from "../investment/schema.js";
import {readDossier,directionEntry,ownerCorrection,ownerMessage,dossierReference,dossierBody,correctionValues,operationalSchema} from "./dossier.js";
import { networkDetail, opportunityDetail } from "./dossiers.js";
import { WORLD_COUNTRIES } from "./world-countries.js";
import {
  applyAsPartner,
  createContract,
  detectOpportunities,
  listApplications,
  listMyApplications,
  listOpportunities,
  partnerEngineHealth,
  partnerNetwork,
  partnerServiceCatalog,
  prepareAcquisitionActions,
  registerLead,
  reviewApplication,
  setContractStatus,
  setOpportunityStatus,
  updateLeadStatus,
} from "./service.js";

export const PARTNER_ENGINE_META = {
  code: "partner_engine",
  name: "Partner Engine",
  role: "Réseau partenaires (pays, métier, zone, contrat, leads, performance) et acquisition des professionnels manquants.",
} as const;

export const partnerEngineRouter = router({
  services: publicProcedure.query(() => partnerServiceCatalog()),

  /**
   * Univers investissables (server/investment/schema.ts) exposés publiquement
   * pour la candidature « Devenir investisseur » — même liste que celle déjà
   * utilisée par le contrat réel, jamais une liste dupliquée ou inventée.
   * L'admin dispose déjà de investmentEngine.universUnivestissables (réservé) ;
   * celle-ci est la même donnée, non sensible, ouverte au formulaire public.
   */
  investorUniverses: publicProcedure.query(() => INVESTABLE_UNIVERSES),

  /**
   * Liste mondiale des pays (world-countries.ts), pour la sélection dans la
   * candidature « Devenir investisseur ». Distincte de countryOs.list : un
   * investisseur doit pouvoir choisir n'importe quel pays du monde, pas
   * seulement les ~20 pays où MKA.P-MS opère déjà commercialement.
   */
  worldCountries: publicProcedure.query(() => WORLD_COUNTRIES),

  /** Point 36 — entrée commerciale « Devenir partenaire MKA.P-MS ». */
  candidater: publicProcedure
    .input(
      z.object({
        companyName: z.string().min(2).max(180),
        profession: z.string().min(2).max(48),
        countryCode: z.string().min(2).max(4),
        city: z.string().max(120).optional(),
        zoneRadiusKm: z.number().int().min(1).max(500).optional(),
        services: z.array(z.string().max(48)).max(20).default([]),
        contactName: z.string().max(160).optional(),
        contactEmail: z.string().email().max(255).optional(),
        contactPhone: z.string().max(32).optional(),
        message: z.string().max(2000).optional(),
        /**
         * Détails propres au métier candidat — voir schema.ts. Pour
         * profession="investisseur" : investorType, universesInteret,
         * montantEnvisageEur, horizonMois (projet) ; hasCompany, legalForm,
         * registrationNumber, vatNumber, addressLine, postalCode, website
         * (société représentée) ; wantsCompanyCreationHelp, accountingNote
         * (candidat sans société, orienté vers la comptabilité).
         */
        details: z
          .record(
            z.string().max(40),
            z.union([
              z.string().max(500),
              z.number(),
              z.boolean(),
              z.array(z.string().max(120)).max(20),
            ]),
          )
          .optional(),
        opportunityId: z.number().int().positive().optional(),
        requestHomeMechanicListing: z.boolean().optional(),
      }),
    )
    .mutation(({ ctx, input }) => applyAsPartner({ ...input, userId: ctx.user?.uid ?? null },{language:ctx.req.cookies?.mkapms_lang,ip:ctx.req.ip})),

  applications: adminProcedure
    .input(z.object({ status: z.string().max(16).optional(),profession:z.literal("investisseur").optional(),reference:z.string().regex(/^PART-[A-Z0-9]+-[A-Z0-9]{1,5}$/).max(24).optional() }).optional())
    .query(({ input,ctx }) => listApplications(input?.status,isDirection(ctx.user.role),input?.profession,input?.reference)),

  mineApplications: protectedProcedure
    .input(z.object({reference:z.string().regex(/^PART-[A-Z0-9]+-[A-Z0-9]{1,5}$/).max(24).optional()}).optional())
    .query(({ctx,input})=>listMyApplications(ctx.user.uid,input?.reference)),

  dossier: adminProcedure.input(z.object({reference:dossierReference})).query(({ctx,input})=>readDossier(input.reference,{userId:ctx.user.uid,admin:true,direction:isDirection(ctx.user.role)})),
  myDossier: protectedProcedure.input(z.object({reference:dossierReference})).query(({ctx,input})=>readDossier(input.reference,{userId:ctx.user.uid})),
  dossierEntry: directionProcedure.input(z.object({ref:dossierReference,kind:z.enum(["internal_note","response","request","operational"]),body:dossierBody,fields:z.array(z.string().max(80)).max(20).optional(),operational:operationalSchema.optional()}).strict()).mutation(({ctx,input})=>directionEntry({...input,actorId:ctx.user.uid})),
  correctDossier: protectedProcedure.input(z.object({ref:dossierReference,requestId:z.number().int().positive(),values:correctionValues,body:dossierBody}).strict()).mutation(({ctx,input})=>ownerCorrection({...input,actorId:ctx.user.uid})),
  messageDossier: protectedProcedure.input(z.object({ref:dossierReference,body:dossierBody}).strict()).mutation(({ctx,input})=>ownerMessage({...input,actorId:ctx.user.uid})),
  review: directionProcedure
    .input(
      z.object({
        id: z.number().int().positive(),
        decision: z.enum(["en_examen", "acceptee", "refusee"]),
        note: z.string().max(2000).optional(),
        inAppOnly: z.literal(true).optional(),
      }),
    )
    .mutation(({ ctx, input }) =>
      reviewApplication({ ...input, reviewerId: ctx.user.uid }),
    ),

  network: adminProcedure
    .input(z.object({ countryCode: z.string().min(2).max(4).optional() }).optional())
    .query(({ input }) => partnerNetwork(input?.countryCode)),

  networkDetail: adminProcedure.input(z.object({id:z.number().int().positive()})).query(({ctx,input})=>networkDetail(input.id,isDirection(ctx.user.role))),

  createContract: directionProcedure
    .input(
      z.object({
        partnerId: z.number().int().positive(),
        kind: z.enum(["apporteur_affaires", "prestataire", "distribution", "cadre"]),
        commissionRate: z.number().min(0).max(100).optional(),
        currency: z.string().min(3).max(8).optional(),
        startsAt: z.coerce.date().optional(),
        endsAt: z.coerce.date().optional(),
        terms: z.string().max(8000).optional(),
      }),
    )
    .mutation(({ input }) => createContract(input)),

  setContractStatus: directionProcedure
    .input(
      z.object({
        id: z.number().int().positive(),
        status: z.enum(["brouillon", "en_signature", "actif", "expire", "resilie"]),
      }),
    )
    .mutation(({ ctx, input }) => setContractStatus(input.id, input.status, ctx.user.uid)),

  registerLead: adminProcedure
    .input(
      z.object({
        partnerId: z.number().int().positive().optional(),
        service: z.string().min(2).max(48),
        countryCode: z.string().min(2).max(4),
        city: z.string().max(120).optional(),
        source: z.enum(["recherche", "demande_devis", "reservation", "campagne", "manuel"]).optional(),
        detail: z.string().max(2000).optional(),
      }),
    )
    .mutation(({ ctx, input }) => registerLead({ ...input, userId: ctx.user?.uid ?? null })),

  updateLeadStatus: adminProcedure
    .input(
      z.object({
        id: z.number().int().positive(),
        status: z.enum(["nouveau", "accepte", "refuse", "conclu", "perdu"]),
        amount: z.number().min(0).optional(),
      }),
    )
    .mutation(({ input }) => updateLeadStatus(input.id, input.status, input.amount ?? null)),

  /** Point 37 — détection du manque d'offre à partir des recherches réelles. */
  detect: adminProcedure
    .input(z.object({ periodDays: z.number().int().min(7).max(365).optional() }).optional())
    .mutation(({ input }) => detectOpportunities(input?.periodDays ?? 30)),

  opportunities: adminProcedure
    .input(z.object({ status: z.string().max(16).optional() }).optional())
    .query(({ input }) => listOpportunities(input?.status)),

  opportunityDetail: adminProcedure.input(z.object({id:z.number().int().positive()})).query(({ctx,input})=>opportunityDetail(input.id,isDirection(ctx.user.role))),

  /** Prépare page SEO, contenus et campagne — tout reste en brouillon. */
  prepareActions: directionProcedure
    .input(z.object({ opportunityId: z.number().int().positive() }))
    .mutation(({ input }) => prepareAcquisitionActions(input.opportunityId)),

  setOpportunityStatus: directionProcedure
    .input(
      z.object({
        id: z.number().int().positive(),
        status: z.enum(["ouverte", "en_cours", "pourvue", "abandonnee"]),
      }),
    )
    .mutation(({ input }) => setOpportunityStatus(input.id, input.status)),

  health: adminProcedure.query(() => partnerEngineHealth()),
});
