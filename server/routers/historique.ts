import { persistRequestWithReceipt } from "../notification-os/request-receipts.js";
import { isDirection } from "@shared/roles.js";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { and, desc, eq, lt, isNull } from "drizzle-orm";
import { router, publicProcedure, protectedProcedure, adminProcedure, directionProcedure } from "../trpc.js";
import { db } from "../db.js";
import { vehicleReports, suggestions, signalements } from "../schema.js";
import { raiseAlert } from "../smart-engine/services/alert-engine.js";
import { prepareReportReview, publicReportResultData, reportReviewInput } from "@shared/vehicle-report-review.js";
import { isKnownCountryCode } from "../partner-engine/world-countries.js";

const SIGNALEMENT_LABELS: Record<string, string> = {
  bug: "Bug signalé",
  fraude: "Fraude signalée",
  annonce_suspecte: "Annonce suspecte signalée",
  paiement: "Problème de paiement signalé",
  compte: "Problème de compte signalé",
  comportement: "Comportement signalé",
};

// Historique véhicule (demandes de rapports) + Suggestions/Signalements
// (Plan Partie 2 §9/§19 + Partie 3 §12/§20).
export const historiqueRouter = router({
  // Demande de rapport (recherche plaque ou VIN), sans facturation.
  requestReport: protectedProcedure
    .input(z.object({
      searchType: z.enum(["plate", "vin"]),
      searchValue: z.string().trim().min(2).max(64),
      countryCode: z.string().length(2).transform(v=>v.toUpperCase()).refine(isKnownCountryCode,"Pays inconnu").optional(),
      vehicleType: z.enum(["voiture","moto","scooter","utilitaire","camion"]).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const {row:r}=await persistRequestWithReceipt({kind:"history",userId:ctx.user.uid,language:ctx.req.cookies?.mkapms_lang,fingerprint:input},async tx=>{
      const [r] = await tx.insert(vehicleReports).values({
        userId: ctx.user.uid,
        searchType: input.searchType,
        searchValue: input.searchValue,
        countryCode: input.countryCode,
        vehicleType: input.vehicleType,
        status: "en_attente",
        paid: false,
      }).returning();
      return r;
      },async(tx,id)=>(await tx.select().from(vehicleReports).where(and(eq(vehicleReports.id,id),eq(vehicleReports.userId,ctx.user.uid))).limit(1))[0],row=>({reference:`HIST-${row.id}`}));
      return r;
    }),

  myReports: protectedProcedure.query(async ({ ctx }) => {
    const rows = await db.select().from(vehicleReports).where(eq(vehicleReports.userId, ctx.user.uid)).orderBy(desc(vehicleReports.createdAt));
    return rows.map(r => ({ ...r, resultData: publicReportResultData(r.resultData) }));
  }),

  report: protectedProcedure.input(z.object({ id: z.number() })).query(async ({ ctx, input }) => {
    const [r] = await db.select().from(vehicleReports).where(eq(vehicleReports.id, input.id)).limit(1);
    if (r && r.userId !== ctx.user.uid && !isDirection(ctx.user.role)) throw new TRPCError({ code: "FORBIDDEN", message: "Ce rapport ne vous appartient pas" });
    return r ? { ...r, resultData: publicReportResultData(r.resultData) } : null;
  }),

  // Revue manuelle : direction uniquement, dossiers existants, sans facturation.
  listReportsForReview: directionProcedure.input(z.object({
    status: z.enum(["en_attente", "pret", "echec"]).optional(),
    beforeId: z.number().int().positive().optional(),
  }).strict()).query(async ({ input }) => {
    return db.select().from(vehicleReports).where(and(
      input.status ? eq(vehicleReports.status, input.status) : undefined,
      input.beforeId ? lt(vehicleReports.id, input.beforeId) : undefined,
    )).orderBy(desc(vehicleReports.id)).limit(50);
  }),

  reviewReport: directionProcedure.input(reportReviewInput).mutation(async ({ ctx, input }) => {
    const update = prepareReportReview(input, ctx.user.uid, new Date());
    // Une mise à jour concurrente, un dossier déjà traité ou inexistant ne doit jamais être écrasé.
    const [r] = await db.update(vehicleReports).set(update).where(and(
      eq(vehicleReports.id, input.id), eq(vehicleReports.status, "en_attente"),
      isNull(vehicleReports.resultData), isNull(vehicleReports.kilometrage),
      isNull(vehicleReports.controlesTechniques), isNull(vehicleReports.sinistres),
      isNull(vehicleReports.proprietaires), isNull(vehicleReports.entretien),
      isNull(vehicleReports.rappelsConstructeur), isNull(vehicleReports.scoreConfiance),
    )).returning({ id: vehicleReports.id, status: vehicleReports.status });
    if (!r) throw new TRPCError({ code: "CONFLICT", message: "Dossier introuvable, déjà traité ou contenant des données antérieures. Aucun écrasement effectué." });
    return r;
  }),

  // Suggestions privées (visibles admin uniquement).
  suggest: publicProcedure
    .input(z.object({ type: z.enum(["idee", "amelioration", "difficulte"]).default("idee"), contenu: z.string().min(2) }))
    .mutation(async ({ ctx, input }) => {
      const [s] = await db.insert(suggestions).values({ userId: ctx.user?.uid ?? null, type: input.type, contenu: input.contenu }).returning();
      return { id: s.id };
    }),

  // Signalements -> ticket automatique côté admin.
  report_signal: publicProcedure
    .input(
      z.object({
        type: z.enum(["bug", "fraude", "annonce_suspecte", "paiement", "compte", "comportement"]),
        description: z.string().optional(),
        refType: z.string().optional(),
        refId: z.number().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const [s] = await db.insert(signalements).values({
        userId: ctx.user?.uid ?? null,
        type: input.type,
        description: input.description,
        refType: input.refType,
        refId: input.refId,
        status: "ouvert",
      }).returning();
      await raiseAlert({
        category: "signalement",
        level: input.type === "fraude" || input.type === "annonce_suspecte" ? "critical" : "important",
        title: `${SIGNALEMENT_LABELS[input.type] ?? "Signalement"} #${s.id}`,
        description: input.description,
        targetType: input.refType,
        targetId: input.refId,
        signature: `signalement:${input.type}:${input.refType ?? "-"}:${input.refId ?? s.id}`,
        lastOccurredAt: new Date(),
      }).catch(() => undefined);
      return { id: s.id };
    }),

  // Back-office
  listSuggestions: adminProcedure.query(async () => {
    return db.select().from(suggestions).orderBy(desc(suggestions.createdAt)).limit(200);
  }),
  listSignalements: adminProcedure.query(async () => {
    return db.select().from(signalements).orderBy(desc(signalements.createdAt)).limit(200);
  }),
});
