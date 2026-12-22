/**
 * Suppression de compte — surface tRPC.
 *
 * Trois niveaux d'accès, contrôlés côté serveur :
 *  - `publicProcedure` : formulaire public, exigé quand la personne n'a plus
 *    accès à son application. Enregistre la demande et envoie un lien de
 *    confirmation à l'adresse du compte ; seul ce lien supprime.
 *  - `protectedProcedure` : le titulaire connecté supprime son propre compte.
 *  - `directionProcedure` : traitement des demandes que le lien n'a pas réglées.
 */
import { z } from "zod";
import { directionProcedure, protectedProcedure, publicProcedure, router } from "../trpc.js";
import { db } from "../db.js";
import { env } from "../env.js";
import { eq } from "drizzle-orm";
import { users } from "../schema.js";
import { comparePassword } from "../auth.js";
import { TRPCError } from "@trpc/server";
import { isAdmin } from "@shared/roles.js";
import { dureesEnClair } from "./conservation.js";
import { engagementsEnCours } from "./engagements.js";
import { RAISONS } from "./registre.js";
import { confirmerParLien, demanderSansConnexion, listerDemandes, supprimerCompteConnecte, traiterDemande } from "./service.js";

export const accountDeletionRouter = router({
  /** Ce que la suppression retire et ce qu'elle conserve, affiché avant de cliquer. */
  conditions: publicProcedure.query(() => ({
    supprime: [
      "Votre identité : nom, e-mail, téléphone, adresse, photo, mot de passe et connexion Google.",
      "Vos pièces d'identité, vos justificatifs et les documents de votre compte.",
      "Vos conversations, fichiers, projets et souvenirs avec AL-HUDHUD·M.",
      "Vos annonces, retirées aussitôt, avec leurs photos, votre contact, votre plaque et votre numéro de châssis.",
      "Vos coordonnées bancaires et les cartes enregistrées. Vos abonnements sont résiliés.",
      "Vos positions et adresses de dépannage, de livraison et de transport.",
      "Vos favoris, alertes, recherches, préférences, notifications et votre historique d'utilisation.",
    ],
    conserve: Object.values(RAISONS),
    /** Durées réellement appliquées par le serveur, affichées par toutes les pages publiques. */
    durees: dureesEnClair(),
    /** Usage de vos échanges par les prestataires d'IA, selon le réglage confirmé par la direction. */
    entrainementIa:
      env.IA_ENTRAINEMENT_REFUSE.trim().toLowerCase() === "oui"
        ? "Ils ne s'en servent pas pour entraîner leurs modèles."
        : "Selon leurs conditions, ils peuvent aussi s'en servir pour améliorer leurs services.",
    aSavoir: [
      "Les crédits d'intelligence artificielle restants et la période d'abonnement entamée ne sont pas remboursés.",
      "Une commande payée, une location, un litige, un contrat ou un virement en cours doit d'abord se terminer : la page vous dit alors lequel.",
      "Une copie peut subsister dans les sauvegardes de la base jusqu'à leur remplacement ; elle ne sert jamais à rétablir un compte supprimé.",
    ],
    delai:
      "Depuis votre compte : immédiat. Sans accès à votre compte : immédiat aussi, dès que vous confirmez par le lien envoyé à votre adresse. Si vous n'avez plus cette adresse, notre équipe vérifie votre identité et répond sous 30 jours.",
  })),

  /** Ce qui empêche la suppression aujourd'hui, montré avant de confirmer. */
  mesEngagements: protectedProcedure.query(({ ctx }) => engagementsEnCours(ctx.user.uid)),

  /** Demande publique — sans preuve d'identité, elle n'exécute rien. */
  demanderPublique: publicProcedure
    .input(
      z.object({
        email: z.string().email().max(255),
        motif: z.string().max(1000).optional(),
      }),
    )
    .mutation(async ({ input }) => {
      await demanderSansConnexion({ email: input.email, motif: input.motif ?? "" });
      return {
        message:
          "Demande enregistrée. Si un compte existe à cette adresse, vous y recevez un lien : cliquez dessus pour confirmer la suppression. Vous n'avez plus accès à cette adresse ? Écrivez-nous, nous vérifierons votre identité autrement.",
      };
    }),

  /** Clic sur le lien reçu par e-mail. */
  confirmerPublique: publicProcedure
    .input(z.object({ jeton: z.string().min(20).max(1000) }))
    .mutation(async ({ input }) => {
      await confirmerParLien(input.jeton);
      return { ok: true };
    }),

  /** Suppression par le titulaire connecté : identité déjà prouvée. */
  supprimerMonCompte: protectedProcedure
    .input(
      z.object({
        confirmation: z.literal("SUPPRIMER"),
        motDePasse: z.string().optional(),
        motif: z.string().max(1000).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const [u] = await db.select().from(users).where(eq(users.id, ctx.user.uid)).limit(1);
      if (!u) throw new TRPCError({ code: "NOT_FOUND", message: "Compte introuvable" });

      // Un compte avec mot de passe le redemande : un téléphone laissé ouvert
      // ne doit pas permettre d'effacer le compte de son propriétaire.
      if (u.passwordHash) {
        if (!input.motDePasse) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Mot de passe requis pour supprimer le compte" });
        }
        const ok = await comparePassword(input.motDePasse, u.passwordHash);
        if (!ok) throw new TRPCError({ code: "UNAUTHORIZED", message: "Mot de passe incorrect" });
      }

      if (isAdmin(u.role)) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Ce compte appartient à l'équipe MKA.P-MS : demandez sa fermeture à la direction.",
        });
      }
      return supprimerCompteConnecte({ userId: u.id, email: u.email, motif: input.motif ?? "" });
    }),

  /** File des demandes, côté direction. */
  demandes: directionProcedure.query(() => listerDemandes()),

  traiter: directionProcedure
    .input(
      z.object({
        id: z.number().int().positive(),
        action: z.enum(["effectuer", "refuser"]),
        decision: z.string().max(1000).default(""),
      }),
    )
    .mutation(({ ctx, input }) =>
      traiterDemande({ id: input.id, action: input.action, decision: input.decision, actorId: ctx.user.uid }),
    ),
});
