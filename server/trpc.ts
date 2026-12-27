import { initTRPC, TRPCError } from "@trpc/server";
import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import superjson from "superjson";
import { ZodError } from "zod";
import { inspectSession } from "./auth.js";
import { reviewTrpcAllowed, type ReviewMarker } from "@shared/review-scope.js";
import { isAdmin, isDirection, isPro, isSupplierOrCarrier } from "@shared/roles.js";

export interface AuthUser {
  uid: number;
  role: string;
  email: string;
  /** Accès au coffre (server/intelligences/coffre.ts) attribué par le PDG. Sans effet
   * pour super_admin, déjà toujours autorisé — voir requireCoffreAcces ci-dessous.
   * Facultatif : de nombreuses fixtures de tests construisent un AuthUser directement
   * sans passer par createContext ; absent vaut toujours "non accordé", jamais "accordé". */
  coffreAcces?: boolean;
  /** Génération lue par sessionActive ; absente uniquement des anciens JWT/fixtures (0). */
  authSessionVersion?: number;
  /** Read from database during sessionActive, never JWT/user input. */
  reviewScope?: ReviewMarker;
}

export async function createContext({ req, res }: CreateExpressContextOptions):Promise<{req:CreateExpressContextOptions["req"];res:CreateExpressContextOptions["res"];user:AuthUser|null;reviewBlocked?:boolean}> {
  const header = req.headers.authorization;
  const bearer = header?.startsWith("Bearer ") ? header.slice(7) : null;
  const token = bearer || (req.cookies?.token as string | undefined) || null;
  const {user,reviewBlocked}=await inspectSession(token);
  return {req,res,user,reviewBlocked};
}

export type Context = Awaited<ReturnType<typeof createContext>>;

const t = initTRPC.context<Context>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      data: {
        ...shape.data,
        zod:
          error.cause instanceof ZodError ? error.cause.flatten() : null,
      },
    };
  },
});

export const router = t.router;
// Even public mutations honour the reviewer boundary. Ordinary and corporate
// identities keep exactly their existing procedures and role checks.
const enforceReviewBoundary = t.middleware(({ctx,path,type,next})=>{
  if(ctx.reviewBlocked)throw new TRPCError({code:"UNAUTHORIZED",message:"Session de démonstration révoquée."});
  if(!reviewTrpcAllowed(ctx.user?.reviewScope??null,path,type))throw new TRPCError({code:"FORBIDDEN",message:"Accès de démonstration isolé."});
  return next();
});
export const publicProcedure = t.procedure.use(enforceReviewBoundary);

const requireAuth = t.middleware(({ ctx, next }) => {
  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Connexion requise" });
  }
  return next({ ctx: { ...ctx, user: ctx.user } });
});

const requireAdmin = t.middleware(({ ctx, next }) => {
  if (!ctx.user || !isAdmin(ctx.user.role)) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Accès back-office requis" });
  }
  return next({ ctx: { ...ctx, user: ctx.user } });
});

const requireDirection = t.middleware(({ ctx, next }) => {
  if (!ctx.user || !isDirection(ctx.user.role)) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Accès direction requis" });
  }
  return next({ ctx: { ...ctx, user: ctx.user } });
});

const requirePro = t.middleware(({ ctx, next }) => {
  if (!ctx.user || (!isPro(ctx.user.role) && !isAdmin(ctx.user.role))) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Accès professionnel requis" });
  }
  return next({ ctx: { ...ctx, user: ctx.user } });
});

const requirePdg = t.middleware(({ ctx, next }) => {
  if (!ctx.user || ctx.user.role !== "super_admin") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Accès PDG requis" });
  }
  return next({ ctx: { ...ctx, user: ctx.user } });
});

/**
 * Coffre de secrets (server/intelligences/coffre.ts) : le PDG l'a toujours,
 * un employé seulement si le PDG l'y a explicitement habilité
 * (users.coffreAcces, server/routers/admin.ts: assignCoffreAcces) — jamais
 * automatique pour le seul fait d'être "admin" ou "employee".
 */
const requireCoffreAcces = t.middleware(({ ctx, next }) => {
  if (!ctx.user || (ctx.user.role !== "super_admin" && !ctx.user.coffreAcces)) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Accès au coffre non autorisé pour ce compte" });
  }
  return next({ ctx: { ...ctx, user: ctx.user } });
});

// LOT 7 (suite) — RBAC Fournisseur/Transporteur : porte d'accès isolée,
// jamais cumulée avec requireAdmin/requireDirection/requirePro. Un
// fournisseur ou un transporteur n'accède qu'aux procédures qui l'exigent
// explicitement, jamais aux procédures back-office/direction/pro.
const requireSupplierOrCarrier = t.middleware(({ ctx, next }) => {
  if (!ctx.user || !isSupplierOrCarrier(ctx.user.role)) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Accès fournisseur/transporteur requis" });
  }
  return next({ ctx: { ...ctx, user: ctx.user } });
});

export const protectedProcedure = publicProcedure.use(requireAuth);
export const adminProcedure = publicProcedure.use(requireAdmin);
export const directionProcedure = publicProcedure.use(requireDirection);
export const proProcedure = publicProcedure.use(requirePro);
export const pdgProcedure = publicProcedure.use(requirePdg);
export const coffreProcedure = publicProcedure.use(requireCoffreAcces);
export const supplierCarrierProcedure = publicProcedure.use(requireSupplierOrCarrier);
