import { persistRequestWithReceipt } from "../notification-os/request-receipts.js";
import { z } from "zod";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { HOME_BANNER_KEYS, canActivateHomeBanner, homeBannerDraftSchema, homeBannerStateSchema, homeBannerTerritoriesSchema } from "../services/home-banner-rules.js";
import { router, publicProcedure, adminProcedure, directionProcedure, pdgProcedure } from "../trpc.js";
import { db } from "../db.js";
import { qrCodes, referralCodes, banners, pubRequests } from "../schema.js";
import { prepareCampaign, createCampaign, listCampaigns, confirmSend, refreshAudience, resumeCampaign } from "../services/campaign-engine.js";
import { requestNewsletter, confirmNewsletter, unsubscribeByToken } from "../services/newsletter-consent.js";
import { AUDIENCE_ROLES } from "../services/marketing-consent-policy.js";
import { isKnownCountryCode } from "../partner-engine/world-countries.js";
import { adTargetsMatch, isAdDestination } from "../../shared/home-ad-territories.js";
const segment=z.object({pays:z.string().length(2).refine(isKnownCountryCode).optional(),langue:z.string().regex(/^[a-z]{2,3}(?:-[a-zA-Z]{2,4})?$/).max(8).optional(),audienceRole:z.enum(AUDIENCE_ROLES).optional()});

// Marketing / QR codes / parrainage / bannières (Plan Partie 2 §18).
export const marketingRouter = router({
  // Demande de consentement explicite. Aucun ancien abonné n'est réactivé
  // par un formulaire public; seul le lien personnel à usage unique confirme.
  subscribeNewsletter: publicProcedure
    .input(segment.extend({email:z.string().email().max(190),source:z.string().max(64).default("footer"),consent:z.literal(true)}))
    .mutation(({ctx,input})=>requestNewsletter(input,ctx.req.ip??"unknown")),
  confirmNewsletter: publicProcedure.input(z.object({token:z.string().max(64)}))
    .mutation(async ({input})=>({ok:await confirmNewsletter(input.token)})),
  campaignAudience: pdgProcedure.input(segment.default({})).query(({input})=>prepareCampaign(input)),
  campaignList: pdgProcedure.query(()=>listCampaigns()),
  campaignCreate: pdgProcedure
    .input(segment.extend({subject:z.string().trim().min(1).max(200).refine(v=>!/[\r\n]/.test(v)),message:z.string().trim().min(1).max(20000)}))
    .mutation(({ctx,input})=>createCampaign({...input,createdBy:ctx.user.uid})),
  campaignRefreshAudience: pdgProcedure.input(z.object({campaignId:z.number().int().positive()}))
    .mutation(({input})=>refreshAudience(input.campaignId)),
  campaignConfirmSend: pdgProcedure
    .input(z.object({campaignId:z.number().int().positive(),expectedAudienceHash:z.string().regex(/^[a-f0-9]{64}$/)}))
    .mutation(({ctx,input})=>confirmSend(input.campaignId,input.expectedAudienceHash,ctx.user.uid)),
  campaignResume: pdgProcedure.input(z.object({campaignId:z.number().int().positive()}))
    .mutation(({ctx,input})=>resumeCampaign(input.campaignId,ctx.user.uid)),
  unsubscribe: publicProcedure.input(z.object({token:z.string().max(64)}))
    .mutation(async ({input})=>({ok:await unsubscribeByToken(input.token)})),

  banners: publicProcedure
    .input(z.object({ emplacement: z.string().optional(), destination: z.string().refine(isAdDestination).optional() }).strict().default({}))
    .query(async ({ input }) => {
      const conds = [eq(banners.active, true)];
      if (input.emplacement) conds.push(eq(banners.emplacement, input.emplacement));
      const rows = await db.select().from(banners).where(and(...conds)).orderBy(banners.ordre);
      return rows.filter(banner => adTargetsMatch(banner.countryTargets, input.destination));
    }),

  // Scan d'un QR code: incrémente le compteur et renvoie la cible.
  scan: publicProcedure.input(z.object({ code: z.string() })).mutation(async ({ input }) => {
    const [qr] = await db.select().from(qrCodes).where(eq(qrCodes.code, input.code)).limit(1);
    if (!qr || !qr.active) return null;
    await db.update(qrCodes).set({ scans: (qr.scans ?? 0) + 1 }).where(eq(qrCodes.id, qr.id));
    return { targetUrl: qr.targetUrl, type: qr.type };
  }),

  createQr: adminProcedure
    .input(
      z.object({
        type: z.enum(["depot_vehicule", "pro", "garage", "location", "pieces", "campagne"]),
        code: z.string().min(3),
        targetUrl: z.string().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const [qr] = await db.insert(qrCodes).values({ ...input, ownerId: ctx.user.uid }).returning();
      return qr;
    }),

  qrList: adminProcedure.query(async () => {
    return db.select().from(qrCodes).orderBy(desc(qrCodes.createdAt));
  }),

  createReferral: adminProcedure
    .input(z.object({ code: z.string().min(3), reward: z.string().optional(), maxUses: z.number().optional() }))
    .mutation(async ({ ctx, input }) => {
      const [r] = await db.insert(referralCodes).values({ ...input, ownerId: ctx.user.uid }).returning();
      return r;
    }),

  // L'approbation d'une demande de publicité ne publie jamais un visuel.
  // Seul le PDG crée un brouillon puis choisit explicitement sa mise en diffusion.
  homeBannerList: pdgProcedure.query(async () =>
    db.select().from(banners).where(inArray(banners.emplacement, HOME_BANNER_KEYS)).orderBy(banners.ordre, desc(banners.createdAt))),

  homeBannerActiveList: directionProcedure.query(async () =>
    db.select().from(banners).where(and(eq(banners.active,true),inArray(banners.emplacement,HOME_BANNER_KEYS))).orderBy(banners.ordre)),

  setHomeBannerTerritories: pdgProcedure.input(homeBannerTerritoriesSchema).mutation(async ({input}) => {
    const [updated] = await db.update(banners).set({countryTargets: input.countryTargets}).where(and(
      eq(banners.id,input.id), inArray(banners.emplacement,HOME_BANNER_KEYS), eq(banners.active,input.expectedActive),
      input.expectedTargets === null ? isNull(banners.countryTargets) : eq(banners.countryTargets,input.expectedTargets)
    )).returning();
    if (!updated) throw new TRPCError({code:"CONFLICT",message:"Le ciblage ou l’état de diffusion a changé. Actualisez la liste."});
    return updated;
  }),

  // Contrat historique conservé pour les autres supports. Aucune création
  // directe active n'est possible sur les emplacements du nouveau centre PDG.
  createBanner: adminProcedure
    .input(z.object({ titre: z.string().optional(), imageUrl: z.string().optional(), targetUrl: z.string().optional(), emplacement: z.string().optional(), ordre: z.number().default(0) }))
    .mutation(async ({ input }) => {
      if (HOME_BANNER_KEYS.some(key => key === input.emplacement)) throw new TRPCError({ code: "FORBIDDEN", message: "Utilisez le centre de diffusion PDG pour les écrans d'accueil." });
      const [banner] = await db.insert(banners).values(input).returning();
      return banner;
    }),

  createHomeBanner: pdgProcedure
    .input(homeBannerDraftSchema)
    .mutation(async ({ input }) => {
      const [banner] = await db.insert(banners).values({ ...input, active: false }).returning();
      return banner;
    }),

  setHomeBannerActive: pdgProcedure
    .input(homeBannerStateSchema)
    .mutation(async ({ input }) => {
      const [banner] = await db.select().from(banners).where(and(eq(banners.id, input.id), inArray(banners.emplacement, HOME_BANNER_KEYS))).limit(1);
      if (!banner) throw new TRPCError({ code: "NOT_FOUND", message: "Visuel d'accueil introuvable." });
      if (banner.active !== input.expectedActive) throw new TRPCError({ code: "CONFLICT", message: "L'état de diffusion a changé. Actualisez la liste." });
      if (input.active && !canActivateHomeBanner(banner)) throw new TRPCError({ code: "BAD_REQUEST", message: "Le visuel, son lien et ses destinations géographiques doivent être valides avant diffusion." });
      const [updated] = await db.update(banners).set({ active: input.active }).where(and(
        eq(banners.id, input.id), eq(banners.active, input.expectedActive), inArray(banners.emplacement, HOME_BANNER_KEYS),
        banner.countryTargets === null ? isNull(banners.countryTargets) : eq(banners.countryTargets,banner.countryTargets)
      )).returning();
      if (!updated) throw new TRPCError({ code: "CONFLICT", message: "L'état de diffusion a changé. Actualisez la liste." });
      return updated;
    }),

  // ── DEMANDE DE PUBLICITÉ (formulaire public /demande-publicite) ──────────
  // Persiste réellement la demande soumise par DemandePublicite.tsx. Le
  // moteur de revue (pubRequestsList/pubRequestDetail/decidePubRequest/
  // deletePubRequest, server/routers/admin.ts) existait déjà côté back-office
  // mais ne recevait jamais rien : le formulaire public simulait un succès
  // (setTimeout) sans jamais appeler le serveur. Ouvert (publicProcedure) :
  // le formulaire ne demande pas de connexion, il collecte lui-même nom/
  // email/téléphone — mais rattaché à l'utilisateur connecté quand il y en a
  // un. Pas de pays supposé par défaut : `pays` vient du contexte devise déjà
  // choisi par le visiteur (useCurrency()), jamais fixé à "FR".
  createPubRequest: publicProcedure
    .input(
      z
        .object({
          entreprise: z.string().min(1).max(200),
          type: z.string().min(1).max(100),
          emplacement: z.string().min(1).max(64),
          description: z.string().max(2000).optional(),
          contactName: z.string().min(1).max(128),
          contactEmail: z.string().email().max(255),
          contactPhone: z.string().min(1).max(32),
          budget: z.string().max(64).optional(),
          budgetAmountEur: z.number().min(0).optional(),
          duree: z.string().max(64).optional(),
          pays: z.string().length(2).optional(),
          contentType: z.enum(["photo", "video", "lien"]),
          mediaUrl: z.string().url().max(2000).optional(),
          linkUrl: z.string().url().max(2000).optional(),
        })
        .refine(
          (v) => (v.contentType === "lien" ? !!v.linkUrl : !!v.mediaUrl),
          { message: "Contenu manquant pour le type de publicité choisi." },
        ),
    )
    .mutation(async ({ ctx, input }) => {
      const {row:r}=await persistRequestWithReceipt({kind:"advertising",userId:ctx.user?.uid??null,guestEmail:input.contactEmail,language:ctx.req.cookies?.mkapms_lang,ip:ctx.req.ip,fingerprint:input},async tx=>{
      const [r] = await tx
        .insert(pubRequests)
        .values({
          entreprise: input.entreprise,
          type: input.type,
          emplacement: input.emplacement,
          description: input.description,
          contactName: input.contactName,
          contactEmail: input.contactEmail,
          contactPhone: input.contactPhone,
          budget: input.budget,
          budgetAmountEur: input.budgetAmountEur != null ? String(input.budgetAmountEur) : undefined,
          duree: input.duree,
          pays: input.pays,
          contentType: input.contentType,
          mediaUrl: input.contentType === "lien" ? null : input.mediaUrl,
          linkUrl: input.contentType === "lien" ? input.linkUrl : null,
          userId: ctx.user?.uid ?? null,
        })
        .returning();
      return r;
      },async(tx,id)=>(await tx.select().from(pubRequests).where(eq(pubRequests.id,id)).limit(1))[0],row=>({reference:`PUB-${row.id}`}));
      return r;
    }),
});
