import { z } from "zod";
import { HELP_ARTICLES, HELP_TOPICS, HELP_REQUEST_KINDS, HELP_KIND_LABEL } from "@shared/help-center.js";
import { WORLD_COUNTRIES, countryName } from "@shared/countries.js";
import { TRPCError } from "@trpc/server";
import { desc, eq } from "drizzle-orm";
import { router, publicProcedure, protectedProcedure, adminProcedure } from "../trpc.js";
import { db } from "../db.js";
import { notifyEvent } from "../notification-os/triggers.js";
import { supportTickets } from "../schema.js";
import { logAction, clientMeta } from "../audit.js";

// Centre d'aide / contact + messagerie support (§11.4)
export const supportRouter = router({
  submit: publicProcedure
    .input(
      z.object({
        contactNom: z.string().trim().min(1).max(128),
        contactEmail: z.string().trim().email().max(255),
        sujet: z.string().trim().min(1).max(255),
        message: z.string().trim().min(1).max(6000),
        contexte: z.object({
          topic: z.string().refine(v => HELP_TOPICS.some(t => t.id === v)),
          kind: z.enum(HELP_REQUEST_KINDS),
          country: z.string().refine(v => v === "" || WORLD_COUNTRIES.some(c => c.code === v)),
          reference: z.string().trim().max(120).optional(),
        }).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const details = input.contexte;
      const topic = details && HELP_TOPICS.find(t => t.id === details.topic);
      const sujet = details && topic ? `[${HELP_KIND_LABEL[details.kind]} · ${topic.title}] ${input.sujet}`.slice(0,255) : input.sujet;
      const message = details ? [
        `Motif : ${HELP_KIND_LABEL[details.kind]}`,
        `Service : ${topic?.title}`,
        `Pays concerné : ${countryName(details.country) || "Non précisé"}`,
        details.reference ? `Référence : ${details.reference}` : "",
        "", input.message,
      ].filter((line, i) => line || i === 4).join("\n") : input.message;
      const [t] = await db
        .insert(supportTickets)
        .values({
          userId: ctx.user?.uid ?? null,
          contactNom: input.contactNom,
          contactEmail: ctx.user?.email ?? input.contactEmail,
          sujet,
          message,
          priority: details?.kind === "securite" ? "elevee" : "normale",
          status: "ouvert",
        })
        .returning();
      return { id: t.id };
    }),

  // Historique des messages de l'utilisateur connecté (messagerie support).
  myTickets: protectedProcedure.query(async ({ ctx }) => {
    return db
      .select()
      .from(supportTickets)
      .where(eq(supportTickets.userId, ctx.user.uid))
      .orderBy(desc(supportTickets.createdAt));
  }),

  // Réponse de la Direction à un message (back-office). Notifie le client.
  respond: adminProcedure
    .input(
      z.object({
        id: z.number().int().positive(),
        response: z.string().trim().min(1).max(12000),
        status: z.enum(["ouvert", "en_cours", "resolu", "ferme"]).default("resolu"),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const [t] = await db
        .update(supportTickets)
        .set({
          response: input.response,
          respondedAt: new Date(),
          status: input.status,
          assignedTo: ctx.user.uid,
          updatedAt: new Date(),
        })
        .where(eq(supportTickets.id, input.id))
        .returning();
      if (!t) throw new TRPCError({ code:"NOT_FOUND", message:"Dossier introuvable" });
      if (t.userId) {
        await notifyEvent({
          userId: t.userId,
          event: "support_reponse",
          vars: { sujet: t.sujet, extrait: input.response.slice(0, 80) },
          url: "/aide#mes-demandes",
        });
      }
      await logAction(ctx.user.uid, "support.respond", "support_ticket", input.id, { status: input.status }, clientMeta(ctx.req));
      return { ok: true };
    }),

  // Mise à jour du statut sans réponse (back-office).
  setStatus: adminProcedure
    .input(z.object({ id: z.number(), status: z.enum(["ouvert", "en_cours", "resolu", "ferme"]) }))
    .mutation(async ({ ctx, input }) => {
      await db
        .update(supportTickets)
        .set({ status: input.status, updatedAt: new Date() })
        .where(eq(supportTickets.id, input.id));
      await logAction(ctx.user.uid, "support.status", "support_ticket", input.id, { status: input.status }, clientMeta(ctx.req));
      return { ok: true };
    }),

  // Contrat historique conservé pour les clients existants, source unique.
  faq: publicProcedure.query(() => HELP_ARTICLES.map(({ q, a }) => ({ q, a }))),
});
