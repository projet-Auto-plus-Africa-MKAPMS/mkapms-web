import { isDirection } from "@shared/roles.js";
import { z } from "zod";
import { and, desc, eq, inArray, isNotNull } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { router, publicProcedure, protectedProcedure, directionProcedure } from "../trpc.js";
import { db } from "../db.js";
import { breakdownProviders, breakdownRequests, breakdownQuotes, breakdownMissions } from "../schema.js";
import { requestReviewAfterCompletion } from "../reputation-engine/service.js";
import { isKnownCountryCode } from "../partner-engine/world-countries.js";
import { notifyEvent } from "../notification-os/triggers.js";
import { persistRequestWithReceipt } from "../notification-os/request-receipts.js";

async function notifierClient(requestId: number, event: "depannage_devis_recu" | "depannage_intervention", vars: Record<string, string | number>) {
  const [r] = await db.select({ clientId: breakdownRequests.clientId }).from(breakdownRequests).where(eq(breakdownRequests.id, requestId)).limit(1);
  if (!r?.clientId) return;
  await notifyEvent({ userId: r.clientId, event, vars, url: `/depannage?request=${requestId}` }).catch(() => undefined);
}

// Univers Dépannage / Assistance (Plan Partie 2 §8).
/** Dépanneur titulaire de la fiche prestataire, ou back-office. */
async function assertPrestataireDepannage(user: { uid: number; role: string }, providerId: number) {
  if (isDirection(user.role)) return;
  const [p] = await db.select({ userId: breakdownProviders.userId }).from(breakdownProviders).where(eq(breakdownProviders.id, providerId)).limit(1);
  if (!p || p.userId !== user.uid) throw new TRPCError({ code: "FORBIDDEN", message: "Cette fiche dépanneur ne vous appartient pas" });
}

export const depannageRouter = router({
  providers: publicProcedure
    .input(z.object({ country: z.string().optional(), limit: z.number().min(1).max(100).default(30) }).default({}))
    .query(async ({ input }) => {
      const conds = [eq(breakdownProviders.active, true)];
      if (input.country) conds.push(eq(breakdownProviders.countryCode, input.country.toUpperCase()));
      return db.select({ id: breakdownProviders.id, nom: breakdownProviders.nom, zone: breakdownProviders.zone, countryCode: breakdownProviders.countryCode, rating: breakdownProviders.rating }).from(breakdownProviders).where(and(...conds)).orderBy(desc(breakdownProviders.rating)).limit(input.limit);
    }),

  registerProvider: protectedProcedure
    .input(
      z.object({
        nom: z.string().trim().min(2).max(160),
        kbis: z.string().trim().min(2).max(64),
        assurance: z.string().trim().min(2).max(96),
        zone: z.string().optional(),
        countryCode: z.string().regex(/^[A-Z]{2}$/).refine(isKnownCountryCode),
        tarifBase: z.number().nonnegative().max(9999999999).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const [p] = await db.insert(breakdownProviders).values({
        userId: ctx.user.uid,
        nom: input.nom,
        kbis: input.kbis, assurance: input.assurance, active: false,
        zone: input.zone,
        countryCode: input.countryCode,
        tarifBase: input.tarifBase != null ? String(input.tarifBase) : undefined,
      }).returning();
      return p;
    }),

  createRequest: protectedProcedure
    .input(
      z.object({
        countryCode: z.string().regex(/^[A-Z]{2}$/).refine(isKnownCountryCode),
        typePanne: z.string().max(128).optional(),
        description: z.string().max(5000).optional(),
        vehicule: z.string().max(160).optional(),
        adresse: z.string().optional(),
        lat: z.number().min(-90).max(90).optional(),
        lng: z.number().min(-180).max(180).optional(),
        urgent: z.boolean().default(false),
        // URLs déjà uploadées (voir FileUpload côté client) — jamais un fichier brut ici.
        photos: z.array(z.string()).max(10).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const {row:r}=await persistRequestWithReceipt({kind:"breakdown",userId:ctx.user.uid,language:ctx.req.cookies?.mkapms_lang,fingerprint:input},async tx=>{
      const [r] = await tx.insert(breakdownRequests).values({
        clientId: ctx.user.uid,
        countryCode: input.countryCode,
        typePanne: input.typePanne,
        description: input.description,
        vehicule: input.vehicule,
        adresse: input.adresse,
        lat: input.lat != null ? String(input.lat) : undefined,
        lng: input.lng != null ? String(input.lng) : undefined,
        urgent: input.urgent,
        photos: input.photos && input.photos.length > 0 ? JSON.stringify(input.photos) : undefined,
        status: "demande",
      }).returning();
      return r;
      },async(tx,id)=>(await tx.select().from(breakdownRequests).where(and(eq(breakdownRequests.id,id),eq(breakdownRequests.clientId,ctx.user.uid))).limit(1))[0],row=>({reference:`DEP-${row.id}`}));
      return r;
    }),

  myRequests: protectedProcedure.query(async ({ ctx }) => {
    return db.select().from(breakdownRequests).where(eq(breakdownRequests.clientId, ctx.user.uid)).orderBy(desc(breakdownRequests.createdAt));
  }),

  adminRequests: directionProcedure.input(z.object({ offset: z.number().int().min(0).default(0) }).default({})).query(async ({ input }) => {
    return db.select().from(breakdownRequests).orderBy(desc(breakdownRequests.id)).limit(50).offset(input.offset);
  }),
  adminProviders: directionProcedure.query(async () => db.select().from(breakdownProviders).orderBy(desc(breakdownProviders.id)).limit(200)),
  adminMissions: directionProcedure.input(z.object({requestId:z.number().int().positive()})).query(async ({input}) => db.select().from(breakdownMissions).where(eq(breakdownMissions.requestId,input.requestId))),
  setProviderActive: directionProcedure.input(z.object({providerId:z.number().int().positive(),active:z.boolean()})).mutation(async ({input}) => {
    const [p] = await db.select().from(breakdownProviders).where(eq(breakdownProviders.id,input.providerId));
    if (!p) throw new TRPCError({code:"NOT_FOUND"});
    if (input.active && (!p.kbis || !p.assurance || !p.countryCode)) throw new TRPCError({code:"BAD_REQUEST",message:"Justificatifs professionnels, assurance et pays requis."});
    await db.update(breakdownProviders).set({active:input.active,updatedAt:new Date()}).where(eq(breakdownProviders.id,p.id));
    return {ok:true};
  }),
  sendQuote: directionProcedure
    .input(z.object({ requestId: z.number().int().positive(), providerId: z.number().int().positive(), montant: z.number().positive().max(9999999999), currency: z.string().regex(/^[A-Z]{3}$/).default("EUR"), description: z.string().trim().min(10).max(5000) }))
    .mutation(async ({ input }) => {
      const q = await db.transaction(async tx => {
        const [r] = await tx.select().from(breakdownRequests).where(eq(breakdownRequests.id,input.requestId)).for("update");
        const [p] = await tx.select().from(breakdownProviders).where(eq(breakdownProviders.id,input.providerId));
        if (!r || !["demande","en_recherche","devis_envoye"].includes(r.status)) throw new TRPCError({code:"CONFLICT",message:"Demande non ouverte aux devis."});
        if (!p?.active || !p.countryCode || !r.countryCode || p.countryCode !== r.countryCode) throw new TRPCError({code:"BAD_REQUEST",message:"Professionnel actif du même pays requis. Dossier ancien : vérifier les paiements et compléter le dossier manuellement."});
        const [q] = await tx.insert(breakdownQuotes).values({...input,montant:input.montant.toFixed(2)}).returning();
        await tx.update(breakdownRequests).set({status:"devis_envoye",updatedAt:new Date()}).where(eq(breakdownRequests.id,r.id));
        return q;
      });
      await notifierClient(input.requestId, "depannage_devis_recu", { montant: `${q.montant} ${q.currency}`, reference: input.requestId });
      return q;
    }),

  quotes: protectedProcedure.input(z.object({ requestId: z.number().int().positive() })).query(async ({ ctx,input }) => {
    const [r] = await db.select({clientId:breakdownRequests.clientId}).from(breakdownRequests).where(eq(breakdownRequests.id,input.requestId));
    if (!r || (r.clientId!==ctx.user.uid && !isDirection(ctx.user.role))) throw new TRPCError({code:"NOT_FOUND"});
    return db.select().from(breakdownQuotes).where(eq(breakdownQuotes.requestId,input.requestId)).orderBy(desc(breakdownQuotes.createdAt));
  }),
  acceptQuote: protectedProcedure.input(z.object({quoteId:z.number().int().positive()})).mutation(async ({ctx,input}) => {
    return db.transaction(async tx=>{
      const [q]=await tx.select().from(breakdownQuotes).where(eq(breakdownQuotes.id,input.quoteId));
      if (!q) throw new TRPCError({code:"NOT_FOUND"});
      const [r]=await tx.select().from(breakdownRequests).where(eq(breakdownRequests.id,q.requestId)).for("update");
      if (!r || r.clientId!==ctx.user.uid) throw new TRPCError({code:"NOT_FOUND"});
      if (!r.countryCode || r.status!=="devis_envoye") throw new TRPCError({code:"CONFLICT",message:"Ce devis ne peut plus être accepté ici. Contactez l’assistance."});
      const [p]=await tx.select().from(breakdownProviders).where(eq(breakdownProviders.id,q.providerId));
      if (!p?.active || p.countryCode!==r.countryCode) throw new TRPCError({code:"CONFLICT",message:"Le prestataire n’est plus disponible dans cet annuaire."});
      await tx.update(breakdownQuotes).set({accepte:true}).where(eq(breakdownQuotes.id,q.id));
      await tx.update(breakdownRequests).set({status:"acceptee",providerId:q.providerId,updatedAt:new Date()}).where(eq(breakdownRequests.id,r.id));
      return {ok:true};
    });
  }),
  cancelRequest: protectedProcedure.input(z.object({requestId:z.number().int().positive()})).mutation(async ({ctx,input})=>{
    const [r]=await db.update(breakdownRequests).set({status:"annulee",updatedAt:new Date()}).where(and(eq(breakdownRequests.id,input.requestId),eq(breakdownRequests.clientId,ctx.user.uid),inArray(breakdownRequests.status,["demande","en_recherche","devis_envoye"]),isNotNull(breakdownRequests.countryCode))).returning();
    if (!r) throw new TRPCError({code:"CONFLICT",message:"Annulation directe indisponible pour cette demande. Contactez l’assistance."});
    return {ok:true};
  }),
  startMission: protectedProcedure
    .input(z.object({ requestId: z.number().int().positive(), providerId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      await assertPrestataireDepannage(ctx.user, input.providerId);
      const m = await db.transaction(async tx => {
        const [r] = await tx.select().from(breakdownRequests).where(eq(breakdownRequests.id,input.requestId)).for("update");
        if (!r || r.providerId!==input.providerId || r.status!=="acceptee") throw new TRPCError({code:"CONFLICT",message:"Un devis accepté et attribué est nécessaire."});
        const [q]=await tx.select().from(breakdownQuotes).where(and(eq(breakdownQuotes.requestId,r.id),eq(breakdownQuotes.providerId,input.providerId),eq(breakdownQuotes.accepte,true)));
        if (!q) throw new TRPCError({code:"CONFLICT",message:"Aucun devis accepté."});
        const [m] = await tx.insert(breakdownMissions).values({...input,status:"en_intervention",startedAt:new Date()}).returning();
        await tx.update(breakdownRequests).set({status:"en_intervention",updatedAt:new Date()}).where(eq(breakdownRequests.id,r.id));
        return m;
      });
      await notifierClient(input.requestId, "depannage_intervention", { statut: "intervention en cours", detail: `Intervention déclarée en cours pour votre demande #${input.requestId}.` });
      return m;
    }),

  // Clôture d'une intervention de dépannage. Elle n'existait pas : une mission
  // restait « en intervention » indéfiniment, donc aucune prestation dépannage
  // ne pouvait donner lieu à un avis vérifié (point 48).
  completeMission: protectedProcedure
    .input(z.object({ missionId: z.number(), montantFinal: z.number().positive().optional() }))
    .mutation(async ({ ctx, input }) => {
      const [mission] = await db
        .select()
        .from(breakdownMissions)
        .where(eq(breakdownMissions.id, input.missionId))
        .limit(1);
      if (!mission) throw new TRPCError({ code: "NOT_FOUND", message: "Mission introuvable" });
      await assertPrestataireDepannage(ctx.user, mission.providerId);

      await db.transaction(async tx=>{
        const [r]=await tx.select().from(breakdownRequests).where(eq(breakdownRequests.id,mission.requestId)).for("update");
        if (!r || r.status!=="en_intervention" || (r.providerId!==null && r.providerId!==mission.providerId) || mission.status!=="en_intervention") throw new TRPCError({code:"CONFLICT",message:"Intervention non ouverte."});
        const [updated]=await tx.update(breakdownMissions).set({status:"terminee",finishedAt:new Date(),montantFinal:input.montantFinal!=null?String(input.montantFinal):mission.montantFinal,updatedAt:new Date()}).where(and(eq(breakdownMissions.id,mission.id),eq(breakdownMissions.status,"en_intervention"))).returning();
        if (!updated) throw new TRPCError({code:"CONFLICT"});
        await tx.update(breakdownRequests).set({status:"terminee",updatedAt:new Date()}).where(eq(breakdownRequests.id,r.id));
      });

      const [request] = await db
        .select({ clientId: breakdownRequests.clientId })
        .from(breakdownRequests)
        .where(eq(breakdownRequests.id, mission.requestId))
        .limit(1);
      const [provider] = await db
        .select({ nom: breakdownProviders.nom, countryCode: breakdownProviders.countryCode })
        .from(breakdownProviders)
        .where(eq(breakdownProviders.id, mission.providerId))
        .limit(1);

      if (request) {
        await requestReviewAfterCompletion({
          userId: request.clientId,
          targetType: "depanneur",
          targetId: mission.providerId,
          univers: "depannage",
          transactionType: "mission_depannage",
          transactionId: mission.id,
          countryCode: provider?.countryCode ?? null,
          triggerReason: "prestation_terminee",
          libelle: `Votre dépannage${provider?.nom ? ` par ${provider.nom}` : ""} est terminé.`,
        }).catch(() => {});
      }

      return { ok: true, missionId: mission.id };
    }),

  // L'ancien checkout n'était relié ni à l'autorisation du client ni à la
  // confirmation de mission. Ne jamais encaisser sans réconciliation vérifiée.
  payQuote: protectedProcedure.input(z.object({quoteId:z.number().int().positive()})).mutation(async () => {
    throw new TRPCError({code:"PRECONDITION_FAILED",message:"Paiement en ligne temporairement indisponible. Aucun débit : acceptez le devis et confirmez les modalités avec le prestataire."});
  }),
});
