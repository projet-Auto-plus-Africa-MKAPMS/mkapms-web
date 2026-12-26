import { z } from "zod";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { HOME_BANNER_KEYS, canActivateHomeBanner, homeBannerDraftSchema, homeBannerStateSchema } from "../services/home-banner-rules.js";
import { router, publicProcedure, adminProcedure, pdgProcedure } from "../trpc.js";
import { db } from "../db.js";
import { qrCodes, referralCodes, banners, newsletterSubscribers, pubRequests } from "../schema.js";
import { prepareCampaign, createCampaign, listCampaigns, confirmSend, unsubscribeByToken } from "../services/campaign-engine.js";

// Marketing / QR codes / parrainage / bannières (Plan Partie 2 §18).
export const marketingRouter = router({
  /**
   * Inscription à la lettre d'information depuis le pied de page.
   * Ré-inscrire une adresse déjà connue la réactive au lieu d'échouer.
   */
  subscribeNewsletter: publicProcedure
    .input(
      z.object({
        email: z.string().email().max(190),
        pays: z.string().length(2).optional(),
        langue: z.string().max(8).optional(),
        source: z.string().max(64).default("footer"),
      }),
    )
    .mutation(async ({ input }) => {
      const email = input.email.trim().toLowerCase();
      await db
        .insert(newsletterSubscribers)
        .values({ ...input, email })
        .onConflictDoUpdate({
          target: newsletterSubscribers.email,
          set: { active: true, updatedAt: new Date() },
        });
      return { ok: true as const, email };
    }),

  // ── CAMPAGNES E-MAIL (lettre d'information) — réservé PDG ─────────────────
  // La base d'abonnés consentants et l'envoi transactionnel existaient déjà
  // séparément (voir server/services/campaign-engine.ts) ; rien ne les reliait.
  // Jamais d'envoi en un seul geste : prepareAudience() compte sans envoyer,
  // confirmSend() déclenche l'envoi réel après validation explicite.
  campaignAudience: pdgProcedure
    .input(z.object({ pays: z.string().length(2).optional() }).default({}))
    .query(async ({ input }) => prepareCampaign(input.pays)),

  campaignList: pdgProcedure.query(async () => listCampaigns()),

  campaignCreate: pdgProcedure
    .input(
      z.object({
        subject: z.string().min(1).max(200),
        message: z.string().min(1).max(20000),
        pays: z.string().length(2).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => createCampaign({ ...input, createdBy: ctx.user.uid })),

  // Deuxième étape explicite, distincte de campaignCreate : rien n'est envoyé
  // avant cet appel-ci, qui ne peut démarrer un envoi qu'une seule fois par
  // campagne (transition draft→sending atomique, server/services/campaign-engine.ts).
  campaignConfirmSend: pdgProcedure
    .input(z.object({ campaignId: z.number().int().positive() }))
    .mutation(async ({ input }) => confirmSend(input.campaignId)),

  // Désabonnement — public, sans connexion requise, un jeton propre à chaque abonné.
  unsubscribe: publicProcedure
    .input(z.object({ token: z.string().min(1) }))
    .mutation(async ({ input }) => ({ ok: await unsubscribeByToken(input.token) })),

  banners: publicProcedure
    .input(z.object({ emplacement: z.string().optional() }).default({}))
    .query(async ({ input }) => {
      const conds = [eq(banners.active, true)];
      if (input.emplacement) conds.push(eq(banners.emplacement, input.emplacement));
      return db.select().from(banners).where(conds.length > 1 ? sql`${conds[0]} AND ${conds[1]}` : conds[0]).orderBy(banners.ordre);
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
      if (input.active && !canActivateHomeBanner(banner)) throw new TRPCError({ code: "BAD_REQUEST", message: "Le visuel et sa destination doivent être valides avant diffusion." });
      const [updated] = await db.update(banners).set({ active: input.active }).where(and(
        eq(banners.id, input.id), eq(banners.active, input.expectedActive), inArray(banners.emplacement, HOME_BANNER_KEYS)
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
      const [r] = await db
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
    }),
});
