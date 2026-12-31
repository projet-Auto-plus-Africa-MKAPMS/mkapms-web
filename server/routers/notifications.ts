import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { and, desc, eq, ne, sql } from "drizzle-orm";
import { router, protectedProcedure } from "../trpc.js";
import { db } from "../db.js";
import { notifications, savedSearches } from "../schema.js";

// Le paramètre d'identité distingue les caches du client ; il n’accorde
// aucun droit et ne remplace jamais l’identité authentifiée côté serveur.
const sessionUserIdSchema = z.number().int().positive().optional();
function verifierSessionNotification(uid: number, sessionUserId?: number) {
  if (sessionUserId !== undefined && sessionUserId !== uid) {
    throw new TRPCError({ code: "FORBIDDEN", message: "La session de notification ne correspond pas au compte connecté." });
  }
}

// Hide historical Smart-control notifications after PDG access is revoked.
// This neither deletes old records nor changes other account notifications.
const advisoryVisibility=(role:string)=>role==="super_admin"?undefined:and(ne(notifications.type,"supervision_consultative"),sql`coalesce(${notifications.url},'') !~ '^/(superadmin/smart-engine|admin/systeme-intelligent|admin/actions)([?#]|$)'`);

/** Native generalist app receives its own real activity, currently private
 * reminders emitted by notifyPersonalReminderInApp. No PDG
 * alerts, even for an owner with a privileged role. Other clients unchanged. */
const notificationScopeSchema = z.literal("intelligence").optional();
const iaVisibility=(scope:string|undefined)=>scope==="intelligence"?and(
  eq(notifications.type,"systeme"),
  eq(notifications.url,"/intelligence?rappels=1")
):undefined;

// Notifications utilisateur (transverse, base unique). Alimentées par les alertes
// de recherche sauvegardée, réservations, messages, validations, etc.
export const notificationsRouter = router({
  list: protectedProcedure
    .input(z.object({ limit: z.number().min(1).max(100).default(30), sessionUserId: sessionUserIdSchema, scope:notificationScopeSchema }).optional())
    .query(async ({ ctx, input }) => {
      verifierSessionNotification(ctx.user.uid, input?.sessionUserId);
      return db
        .select()
        .from(notifications)
        .where(and(eq(notifications.userId, ctx.user.uid),advisoryVisibility(ctx.user.role),iaVisibility(input?.scope)))
        .orderBy(desc(notifications.createdAt))
        .limit(input?.limit ?? 30);
    }),

  unreadCount: protectedProcedure
    .input(z.object({ sessionUserId: sessionUserIdSchema, scope:notificationScopeSchema }).optional())
    .query(async ({ ctx, input }) => {
    verifierSessionNotification(ctx.user.uid, input?.sessionUserId);
    const [r] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(notifications)
      .where(and(eq(notifications.userId, ctx.user.uid), eq(notifications.read, false),advisoryVisibility(ctx.user.role),iaVisibility(input?.scope)));
    return r?.count ?? 0;
  }),

  markRead: protectedProcedure
    .input(z.object({ id: z.number(), sessionUserId: sessionUserIdSchema, scope:notificationScopeSchema }))
    .mutation(async ({ ctx, input }) => {
      verifierSessionNotification(ctx.user.uid, input.sessionUserId);
      await db
        .update(notifications)
        .set({ read: true })
        .where(and(eq(notifications.id, input.id), eq(notifications.userId, ctx.user.uid),advisoryVisibility(ctx.user.role),iaVisibility(input?.scope)));
      return { ok: true };
    }),

  markAllRead: protectedProcedure
    .input(z.object({ sessionUserId: sessionUserIdSchema, scope:notificationScopeSchema }).optional())
    .mutation(async ({ ctx, input }) => {
    verifierSessionNotification(ctx.user.uid, input?.sessionUserId);
    await db
      .update(notifications)
      .set({ read: true })
      .where(and(eq(notifications.userId, ctx.user.uid), eq(notifications.read, false),advisoryVisibility(ctx.user.role),iaVisibility(input?.scope)));
    return { ok: true };
  }),
});

const filtersSchema = z.object({
  q: z.string().optional(),
  marque: z.string().optional(),
  modele: z.string().optional(),
  categorie: z.string().optional(),
  famille: z.enum(["auto", "moto", "engin"]).optional(),
  categories: z.array(z.string()).min(1).max(44).optional(),
  categorieAnnonce: z.enum(["officielle","professionnelle","particulier"]).optional(),
  pays: z.string().max(4).optional(),
  codePostal: z.string().max(16).optional(),
  villeExacte: z.boolean().optional(),
  etat: z.string().optional(),
  devise: z.string().regex(/^[A-Z]{3}$/).optional(),
  vendeurType: z.string().optional(),
  prixMax: z.number().optional(),
  ville: z.string().optional(),
});

// Recherches sauvegardées + alertes (Partie 6). L'utilisateur enregistre un
// filtre ; les nouvelles annonces correspondantes créent une notification.
export const searchesRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => {
    return db
      .select()
      .from(savedSearches)
      .where(eq(savedSearches.userId, ctx.user.uid))
      .orderBy(desc(savedSearches.createdAt));
  }),

  create: protectedProcedure
    .input(
      z.object({
        label: z.string().trim().min(1).max(128),
        univers: z.string().default("vente"),
        filters: filtersSchema,
        alertEnabled: z.boolean().default(true),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const [created] = await db
        .insert(savedSearches)
        .values({
          userId: ctx.user.uid,
          label: input.label,
          univers: input.univers,
          filters: input.filters,
          alertEnabled: input.alertEnabled,
        })
        .returning();
      return created;
    }),

  setAlert: protectedProcedure
    .input(z.object({ id: z.number(), alertEnabled: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const changed = await db
        .update(savedSearches)
        .set({ alertEnabled: input.alertEnabled })
        .where(and(eq(savedSearches.id, input.id), eq(savedSearches.userId, ctx.user.uid)))
        .returning({ id: savedSearches.id });
      if (!changed.length) throw new TRPCError({ code: "NOT_FOUND", message: "Alerte introuvable." });
      return { ok: true };
    }),

  remove: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      await db
        .delete(savedSearches)
        .where(and(eq(savedSearches.id, input.id), eq(savedSearches.userId, ctx.user.uid)));
      return { ok: true };
    }),
});
