/**
 * Points 104-107 — Event Bus central (accès PDG / Direction).
 */
import { z } from "zod";
import { router, directionProcedure, pdgProcedure } from "../trpc.js";
import { MANUAL_DIAGNOSTIC_EVENT } from "./manual-diagnostic.js";
import { EVENT_TYPES, SUBSCRIPTIONS } from "./catalog.js";
import {
  dispatchHistory,
  dispatchPending,
  emit,
  observability,
  queueDiagnostics,
  recentDeliveries,
  setSubscriptionActive,
} from "./service.js";

export const eventBusRouter = router({
  /** Contrat du bus : ce qui peut être publié et qui l'écoute. */
  catalogue: directionProcedure.query(() => ({ types: EVENT_TYPES, abonnements: SUBSCRIPTIONS })),

  /** Point 107 — ce qui circule, ce qui arrive, ce qui n'arrive pas. */
  observabilite: directionProcedure.query(async ({ctx}) => {
    const data = await observability();
    if (ctx.user.role === "super_admin") return data;
    return { ...data, enSouffrance: data.enSouffrance.map(event => ({ ...event, erreur: event.erreur ? "Détail technique réservé au PDG." : "" })) };
  }),

  /** File agrégée, lecture indépendante même si la projection des abonnements échoue. */
  diagnosticFile: pdgProcedure.query(() => queueDiagnostics()),

  remises: pdgProcedure
    .input(z.object({ limit: z.number().int().min(1).max(200).default(50) }).optional())
    .query(({ input }) => recentDeliveries(input?.limit ?? 50)),

  passes: directionProcedure
    .input(z.object({ limit: z.number().int().min(1).max(100).default(20) }).optional())
    .query(async ({ input,ctx }) => {
      const rows = await dispatchHistory(input?.limit ?? 20);
      return ctx.user.role === "super_admin" ? rows : rows.map(row => ({ ...row, requestedBy: null, detail: [] }));
    }),

  /** Reprise humaine limitée aux diagnostics récents du bus, jamais métier. */
  distribuer: pdgProcedure
    .input(z.object({ limit: z.number().int().min(1).max(500).default(100) }).optional())
    .mutation(({ input, ctx }) =>
      dispatchPending({
        limit: input?.limit ?? 100,
        trigger: "manuel_diagnostic",
        requestedBy: ctx.user?.uid,
      }),
    ),

  /** Seul le PDG peut demander un test technique sans effet métier. */
  publier: pdgProcedure
    .input(z.object({
      type: z.literal(MANUAL_DIAGNOSTIC_EVENT),
      payload: z.object({}).strict().default({}),
    }).strict())
    .mutation(() => emit({ source: "pdg", type: "bus.diagnostic.manuel", payload: {} })),

  basculerAbonnement: pdgProcedure
    .input(z.object({ id: z.number().int().positive(), actif: z.boolean() }))
    .mutation(({ input }) => setSubscriptionActive(input.id, input.actif)),
});
