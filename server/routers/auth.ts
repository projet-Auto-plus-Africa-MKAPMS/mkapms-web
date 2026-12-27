import { z } from "zod";
import { eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { router, publicProcedure, protectedProcedure } from "../trpc.js";
import { db } from "../db.js";
import { env } from "../env.js";
import { users } from "../schema.js";
import { getProfile } from "@shared/profiles.js";
import { makeReference } from "../reference.js";
import { logAction, clientMeta } from "../audit.js";
import { logActivity } from "../smart-engine/services/activity-log.js";
import {
  signToken,
  hashPassword,
  comparePassword,
  verifyGoogleIdToken,
} from "../auth.js";
import { requestEmailVerification } from "../identity-os/complete.js";
import { resolveIdentityForUser } from "../identity-os/index.js";
import { compteDepuisGoogle, consommerTicketApplication, googleApplicationConfiguree, googleSiteParRedirection } from "../auth-google.js";

import {createPasswordAccount,findUniquePasswordAccount} from "../auth-account-lock.js";
import {connectVerifiedGoogleOwner,googleOwnerLinkOriginAllowed} from "../auth-google-owner-link.js";
import { reviewMarker } from "@shared/review-scope.js";

function publicUser(u: typeof users.$inferSelect) {
  const reviewScope = reviewMarker(u);
  if(reviewScope) return {
    id:u.id,email:u.email,name:u.name,firstName:null,lastName:null,phone:null,avatarUrl:null,logoUrl:null,role:"user",staffPosition:null,proCategory:null,reference:null,accountType:"particulier",companyName:null,companySiret:null,companySiren:null,hasVat:false,vatNumber:null,addressLine:null,postalCode:null,city:null,country:null,currency:null,emailVerified:u.emailVerified,googleLinked:false,twoFactorEnabled:false,isReviewDemoAccount:reviewScope==="command",reviewScope,
  };
  // Utiliser try/catch sur les champs nouveaux pour éviter tout crash
  // si la migration n'a pas encore été appliquée en production.
  const safeGet = (key: string, fallback: unknown = null) => {
    try { return (u as any)[key] ?? fallback; } catch { return fallback; }
  };
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    firstName: u.firstName,
    lastName: u.lastName,
    phone: u.phone,
    avatarUrl: u.avatarUrl,
    logoUrl: safeGet("logoUrl"),
    role: u.role,
    staffPosition: u.staffPosition,
    // Métier professionnel : l'Account Routing Engine en a besoin pour
    // ramener le compte dans le bon univers dès la connexion.
    proCategory: safeGet("proCategory"),
    reference: u.reference,
    accountType: u.accountType,
    companyName: u.companyName,
    companySiret: u.companySiret,
    companySiren: safeGet("companySiren"),
    hasVat: safeGet("hasVat", false),
    vatNumber: safeGet("vatNumber"),
    addressLine: u.addressLine,
    postalCode: u.postalCode,
    city: u.city,
    country: u.country,
    currency: u.currency,
    emailVerified: u.emailVerified,
    googleLinked: !!u.googleId,
    twoFactorEnabled: safeGet("twoFactorEnabled", false),
    // Compte de démonstration pour une revue Google Play (COMMAND) — jamais
    // un droit d'accès, juste un aiguillage client vers un écran statique
    // (voir server/schema.ts::isReviewDemoAccount).
    isReviewDemoAccount: safeGet("isReviewDemoAccount", false),
    reviewScope: null,
  };
}

export const authRouter = router({
  register: publicProcedure
    .input(
      z.object({
        email: z.string().email(),
        password: z.string().min(6),
        name: z.string().min(1),
        phone: z.string().optional(),
        accountType: z.enum(["particulier", "professionnel"]).default("particulier"),
        // Profil d'inscription (parcours §1-§7) : détermine rôle + documents.
        profileType: z
          .enum(["particulier", "pro_vente", "garage", "location", "vtc_taxi", "pieces", "livraison"])
          .optional(),
      }),
    )
    .mutation(async ({ input }) => {
      const profile = input.profileType ? getProfile(input.profileType) : undefined;
      const accountType = profile?.accountType ?? input.accountType;
      const role = profile?.role ?? (accountType === "professionnel" ? "pro" : "user");
      const passwordHash = await hashPassword(input.password);
      const created = await createPasswordAccount({
          email: input.email.toLowerCase(),
          passwordHash,
          name: input.name,
          phone: input.phone,
          accountType,
          role,
      });
      const reference = makeReference("U", created.id);
      await db.update(users).set({ reference }).where(eq(users.id, created.id));
      created.reference = reference;
      const token = signToken({ uid: created.id, role: created.role, email: created.email, authSessionVersion: created.authSessionVersion });
      // Smart Engine — hook inscription (fire-and-forget)
      logActivity({ action: "user.registered", userId: created.id, targetType: "user", targetId: created.id, data: { accountType, role }, result: "success" }).catch(() => {});
      // Email de vérification — fire-and-forget (ne bloque pas l'inscription)
      resolveIdentityForUser(created.id, { email: created.email, name: created.name })
        .then((identity: { id: number } | null | undefined) => {
          if (identity) {
            requestEmailVerification(identity.id, created.email, {}).catch(() => {});
          }
        })
        .catch(() => {});
      return { token, user: publicUser(created), profileType: input.profileType ?? "particulier" };
    }),

  login: publicProcedure
    .input(z.object({ email: z.string().email(), password: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const u = await findUniquePasswordAccount(input.email);
      if (!u || !u.passwordHash) {
        await logAction(u?.id ?? null, "auth.login_failed", "user", u?.id ?? null, { email: input.email }, clientMeta(ctx.req));
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Identifiants invalides" });
      }
      const ok = await comparePassword(input.password, u.passwordHash);
      if (!ok) {
        await logAction(u.id, "auth.login_failed", "user", u.id, undefined, clientMeta(ctx.req));
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Identifiants invalides" });
      }
      if (u.status !== "active") {
        await logAction(u.id, "auth.login_blocked_status", "user", u.id, { status: u.status }, clientMeta(ctx.req));
        throw new TRPCError({ code: "FORBIDDEN", message: u.status === "suspended" ? "Ce compte a été suspendu." : "Ce compte n'est plus actif." });
      }
      if(reviewMarker(u)==="blocked")throw new TRPCError({code:"FORBIDDEN",message:"Ce compte de démonstration a été révoqué."});
      const token = signToken({ uid: u.id, role: reviewMarker(u) ? "user" : u.role, email: u.email, authSessionVersion: u.authSessionVersion });
      await logAction(u.id, "auth.login", "user", u.id, undefined, clientMeta(ctx.req));
      // Smart Engine — hook connexion (fire-and-forget)
      if (!reviewMarker(u)) logActivity({ action: "user.login", userId: u.id, targetType: "user", targetId: u.id, data: { role: u.role }, result: "success" }).catch(() => {});
      return { token, user: publicUser(u) };
    }),

  logout: protectedProcedure.mutation(async ({ ctx }) => {
    await logAction(ctx.user.uid, "auth.logout", "user", ctx.user.uid, undefined, clientMeta(ctx.req));
    return { ok: true };
  }),

  /**
   * Identifiant client Google (public par nature : il figure dans la page de connexion de n'importe quel site). Lu à
   * l'exécution côté serveur pour que le bouton Google ne dépende pas d'une variable de construction du site.
   */
  googleConfig: publicProcedure.query(({ ctx }) => ({
    clientId: env.GOOGLE_CLIENT_ID || null,
    application: googleApplicationConfiguree(),
    site: googleSiteParRedirection(ctx.req),
    ownerLink: googleOwnerLinkOriginAllowed(ctx.req.get("host"),ctx.req.get("origin"),env.GOOGLE_LINK_BROWSER_ORIGINS,env.GOOGLE_CLIENT_ID),
  })),

  /** Applications Android : échange le ticket à usage unique rendu par /api/auth/google/app/retour. */
  googleTicket: publicProcedure
    .input(z.object({ ticket: z.string().min(10).max(2000) }))
    .mutation(async ({ input }) => {
      const ticket = consommerTicketApplication(input.ticket);
      if (!ticket) throw new TRPCError({ code: "UNAUTHORIZED", message: "Connexion Google expirée. Recommencez." });
      const [u] = await db.select().from(users).where(eq(users.id, ticket.uid)).limit(1);
      if (!u || u.authSessionVersion !== ticket.authSessionVersion) throw new TRPCError({ code: "UNAUTHORIZED", message: "Connexion Google expirée. Recommencez." });
      if(reviewMarker(u))throw new TRPCError({code:"UNAUTHORIZED",message:"Connexion de démonstration par identifiants uniquement."});
      if (u.status !== "active") {
        throw new TRPCError({ code: "FORBIDDEN", message: u.status === "suspended" ? "Ce compte a été suspendu." : "Ce compte n'est plus actif." });
      }
      const token = signToken({ uid: u.id, role: reviewMarker(u) ? "user" : u.role, email: u.email, authSessionVersion: u.authSessionVersion });
      return { token, user: publicUser(u) };
    }),

  googleLogin: publicProcedure
    .input(z.object({ idToken: z.string() }))
    .mutation(async ({ input }) => {
      if (!env.GOOGLE_CLIENT_ID) {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "La connexion Google n'est pas configurée sur ce site. Utilisez votre adresse email." });
      }
      const profile = await verifyGoogleIdToken(input.idToken);
      if (!profile) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Google non vérifié" });
      }
      const u = await compteDepuisGoogle(profile);
      if (u.status !== "active") {
        throw new TRPCError({ code: "FORBIDDEN", message: u.status === "suspended" ? "Ce compte a été suspendu." : "Ce compte n'est plus actif." });
      }
      const token = signToken({ uid: u.id, role: reviewMarker(u) ? "user" : u.role, email: u.email, authSessionVersion: u.authSessionVersion });
      return { token, user: publicUser(u) };
    }),

  // Explicit personal account linking. No automatic association based on the e-mail address.
  connectGoogle: protectedProcedure
    .input(z.object({idToken:z.string().min(20).max(20000),password:z.string().min(1).max(128),mfaCode:z.string().min(1).max(64).optional()}).strict())
    .mutation(async({ctx,input})=>{
      if(!googleOwnerLinkOriginAllowed(ctx.req.get("host"),ctx.req.get("origin"),env.GOOGLE_LINK_BROWSER_ORIGINS,env.GOOGLE_CLIENT_ID))throw new TRPCError({code:"PRECONDITION_FAILED",message:"Liaison Google indisponible sur ce portail."});
      const profile=await verifyGoogleIdToken(input.idToken);
      if(!profile)throw new TRPCError({code:"UNAUTHORIZED",message:"Identité Google non vérifiée."});
      const meta=clientMeta(ctx.req);
      return connectVerifiedGoogleOwner({uid:ctx.user.uid,authSessionVersion:ctx.user.authSessionVersion??0,profile,password:input.password,mfaCode:input.mfaCode,ipAddress:meta.ipAddress,userAgent:meta.userAgent});
    }),

  me: publicProcedure.query(async ({ ctx }) => {
    if (!ctx.user) return null;
    const [u] = await db.select().from(users).where(eq(users.id, ctx.user.uid)).limit(1);
    return u ? publicUser(u) : null;
  }),

  updateProfile: protectedProcedure
    .input(
      z.object({
        name: z.string().optional(),
        firstName: z.string().optional(),
        lastName: z.string().optional(),
        phone: z.string().optional(),
        addressLine: z.string().optional(),
        postalCode: z.string().optional(),
        city: z.string().optional(),
        country: z.string().optional(),
        companyName: z.string().optional(),
        companySiret: z.string().optional(),
        companySiren: z.string().optional(),
        hasVat: z.boolean().optional(),
        vatNumber: z.string().optional(),
        avatarUrl: z.string().optional(),
        logoUrl: z.string().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      // Filtrer les champs undefined pour ne pas écraser des valeurs existantes
      const patch: Record<string, unknown> = { updatedAt: new Date() };
      for (const [k, v] of Object.entries(input)) {
        if (v !== undefined) patch[k] = v;
      }
      const [u] = await db
        .update(users)
        .set(patch as any)
        .where(eq(users.id, ctx.user.uid))
        .returning();
      return publicUser(u);
    }),
});
