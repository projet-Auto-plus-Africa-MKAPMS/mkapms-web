/**
 * Suppression de compte — service.
 *
 * Un seul moteur pour tous les chemins : bouton du compte, lien reçu par e-mail,
 * décision de la direction, suppression depuis l'administration. Chacun fait donc
 * exactement la même chose, dans le même ordre :
 *
 *  1. refuser si un engagement est en cours (engagements.ts), en disant lequel ;
 *  2. résilier l'abonnement chez le prestataire de paiement. S'il ne répond pas,
 *     rien n'est supprimé : un compte effacé ne doit jamais continuer d'être débité ;
 *  3. appliquer le registre (registre.ts) et effacer l'identité, en une seule
 *     transaction : tout, ou rien ;
 *  4. effacer les moyens de paiement enregistrés et confirmer par e-mail.
 *
 * La ligne du compte reste, vidée de toute identité : les factures et les contrats
 * qui portent ce numéro deviendraient sinon invérifiables.
 */
import { and, eq, inArray, isNotNull, ne, or, sql } from "drizzle-orm";
import jwt from "jsonwebtoken";
import { TRPCError } from "@trpc/server";
import { isAdmin } from "@shared/roles.js";
import { db } from "../db.js";
import { env } from "../env.js";
import { getStripe } from "../lib/stripe.js";
import { subscriptions, users } from "../schema.js";
import { logAction } from "../audit.js";
import { notifyDirection } from "../notification-os/triggers.js";
import { emailCompteSupprime, emailConfirmerSuppression, sendEmail } from "../services/email.js";
import { adRequests, type AdOrigine, type AdStatut } from "./schema.js";
import { engagementsEnCours } from "./engagements.js";
import { REGLES_ACTIVITE, REGLES_PERSONNE } from "./registre.js";
import {developerGithubConnections} from "../connectors/developer-consent/schema.js";
import {githubConfig,revokeGithub} from "../connectors/developer-consent/github.js";
import {cleMaitre,dechiffrer} from "../intelligences/coffre.js";

/** Inventaire de ce qui a réellement été fait, conservé avec la demande. */
export interface EffetsSuppression {
  lignesSupprimees: number;
  lignesAnonymisees: number;
  /** Nombre de lignes touchées, table par table. */
  detail: Record<string, number>;
  abonnementsResilies: number;
  /** Faux si le prestataire de paiement a refusé : la direction doit le faire à la main. */
  moyensDePaiementEffaces: boolean;
  /** null sans autorisation; false si révocation distante non confirmée (local toujours supprimé). */
  connecteurGithubRevoque?: boolean|null;
}

/** Ce que le moteur utilise du prestataire de paiement (remplaçable dans les essais). */
export interface PrestatairePaiement {
  subscriptions: { cancel(id: string): Promise<{ customer: string | { id: string } }> };
  customers: { del(id: string): Promise<unknown> };
}

const DOMAINE_EFFACE = "@compte-supprime.invalid";
/** Adresse qui remplace la vraie : unique, et impossible à joindre ou à revendiquer. */
const adresseEffacee = (userId: number) => `supprime-${userId}${DOMAINE_EFFACE}`;

const introuvable = (err: unknown) => (err as { code?: string }).code === "resource_missing";

/** Résilie les abonnements actifs. Lève une erreur si l'un d'eux continue d'être débité. */
async function resilierAbonnements(
  userId: number,
  prestataire: PrestatairePaiement | null,
): Promise<{ resilies: number; clients: string[] }> {
  const actifs = await db
    .select({ id: subscriptions.stripeSubscriptionId })
    .from(subscriptions)
    .where(
      and(
        eq(subscriptions.userId, userId),
        inArray(subscriptions.status, ["pending", "active", "past_due"]),
        isNotNull(subscriptions.stripeSubscriptionId),
      ),
    );
  const clients: string[] = [];
  for (const { id } of actifs) {
    try {
      if (!prestataire) throw new Error("prestataire de paiement non configuré");
      const { customer } = await prestataire.subscriptions.cancel(id!);
      clients.push(typeof customer === "string" ? customer : customer.id);
    } catch (err) {
      if (introuvable(err)) continue;
      console.error(`[suppression] compte ${userId} : résiliation impossible :`, (err as Error).message);
      throw new TRPCError({
        code: "BAD_GATEWAY",
        message:
          "Votre abonnement n'a pas pu être résilié : rien n'a été supprimé, pour ne pas vous débiter sans compte. Réessayez dans quelques minutes ou écrivez-nous.",
      });
    }
  }
  return { resilies: actifs.length, clients };
}

/** Efface les cartes enregistrées. Le compte est déjà supprimé : un échec se signale, il n'annule rien. */
async function effacerMoyensDePaiement(clients: string[], prestataire: PrestatairePaiement | null): Promise<boolean> {
  let tout = true;
  for (const client of new Set(clients)) {
    try {
      if (!prestataire) throw new Error("prestataire de paiement non configuré");
      await prestataire.customers.del(client);
    } catch (err) {
      if (introuvable(err)) continue;
      console.error(`[suppression] client de paiement ${client} non effacé :`, (err as Error).message);
      tout = false;
    }
  }
  return tout;
}

/**
 * Exécute la suppression. Idempotent : un compte déjà supprimé rend `null`.
 * Lève une erreur lisible quand la suppression n'est pas possible.
 */
export async function executerSuppression(
  userId: number,
  actorId: number | null,
  prestataire: PrestatairePaiement | null = getStripe(),
): Promise<EffetsSuppression | null> {
  const [compte] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!compte || compte.email.endsWith(DOMAINE_EFFACE)) return null;
  if (compte.role === "super_admin") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Le compte du PDG ne peut pas être supprimé : la plateforme n'aurait plus de responsable." });
  }

  const engagements = await engagementsEnCours(userId);
  if (engagements.length > 0) {
    throw new TRPCError({
      code: "CONFLICT",
      message: `Suppression impossible pour l'instant : ${engagements
        .map((e) => `${e.libelle} (${e.nombre})`)
        .join(", ")}. Elle le sera dès que ce sera terminé. Rien n'a été supprimé.`,
    });
  }

  const { resilies, clients } = await resilierAbonnements(userId, prestataire);
  if (compte.stripeCustomerId) clients.push(compte.stripeCustomerId);

  const cible = { id: userId, email: compte.email };
  // Les fiches saisies par un membre de l'équipe appartiennent à MKA.P-MS : seules ses données à lui partent.
  const regles = isAdmin(compte.role) ? REGLES_PERSONNE : [...REGLES_PERSONNE, ...REGLES_ACTIVITE];

  const effets = await db.transaction(async (tx) => {
    // Verrou : deux demandes simultanées ne s'exécutent pas deux fois.
    const [verrou] = await tx.select({ email: users.email }).from(users).where(eq(users.id, userId)).for("update");
    if (!verrou || verrou.email.endsWith(DOMAINE_EFFACE)) return null;

    const { rows } = await tx.execute<{ nom: string }>(
      sql`SELECT table_name AS nom FROM information_schema.tables WHERE table_schema = 'public'`,
    );
    const presentes = new Set(rows.map((r) => r.nom));
    let connecteurGithubRevoque:boolean|null=null;
    // The owner row is locked above; new grants take this same lock before
    // persistence. Remote revocation is best effort, never blocks local purge.
    if(presentes.has("developer_github_connections")){
      const [grant]=await tx.select({token:developerGithubConnections.token,expiresAt:developerGithubConnections.expiresAt}).from(developerGithubConnections).where(eq(developerGithubConnections.ownerId,userId)).for("update");
      if(grant){
        connecteurGithubRevoque=false;
        if(grant.expiresAt<=new Date())connecteurGithubRevoque=true;
        else try{
          const config=githubConfig(),key=cleMaitre();
          if(config&&key)connecteurGithubRevoque=await revokeGithub(config,dechiffrer(key,userId,grant.token));
        }catch{/* no secret or upstream error logged */}
      }
    }
    const detail: Record<string, number> = {};
    let lignesSupprimees = 0;
    let lignesAnonymisees = 0;

    for (const regle of regles) {
      if (!presentes.has(regle.table)) continue;
      const table = sql.identifier(regle.table);
      const requete =
        regle.sort === "supprimer"
          ? sql`DELETE FROM ${table} WHERE ${regle.lignes(cible)}`
          : sql`UPDATE ${table} SET ${sql.join(
              Object.entries(regle.champs).map(([champ, valeur]) => sql`${sql.identifier(champ)} = ${valeur}`),
              sql`, `,
            )} WHERE ${regle.lignes(cible)}`;
      const touchees = (await tx.execute(requete)).rowCount ?? 0;
      if (touchees === 0) continue;
      detail[regle.table] = (detail[regle.table] ?? 0) + touchees;
      if (regle.sort === "supprimer") lignesSupprimees += touchees;
      else lignesAnonymisees += touchees;
    }

    await tx
      .update(users)
      .set({
        email: adresseEffacee(userId),
        passwordHash: null,
        googleId: null,
        name: "Compte supprimé",
        firstName: null,
        lastName: null,
        phone: null,
        avatarUrl: null,
        logoUrl: null,
        companyName: null,
        companySiret: null,
        companySiren: null,
        vatNumber: null,
        addressLine: null,
        city: null,
        postalCode: null,
        horaires: null,
        role: "user",
        staffPosition: null,
        coffreAcces: false,
        isReviewDemoAccount: false,
        // Refusé à chaque requête (server/trpc.ts) : les appareils encore connectés perdent l'accès aussitôt.
        status: "deleted",
        emailVerified: false,
        phoneVerified: false,
        twoFactorEnabled: false,
        twoFactorCode: null,
        twoFactorExpiresAt: null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));

    // La trace des demandes garde sa date et son numéro, plus l'adresse.
    await tx
      .update(adRequests)
      .set({ userId, email: adresseEffacee(userId), motif: "" })
      .where(or(eq(adRequests.userId, userId), sql`lower(${adRequests.email}) = lower(${compte.email})`));

    return { lignesSupprimees, lignesAnonymisees, detail, abonnementsResilies: resilies,connecteurGithubRevoque };
  });
  if (!effets) return null;

  const moyensDePaiementEffaces = await effacerMoyensDePaiement(clients, prestataire);
  if (moyensDePaiementEffaces && compte.stripeCustomerId) {
    await db.update(users).set({ stripeCustomerId: null }).where(eq(users.id, userId));
  }
  const complet: EffetsSuppression = { ...effets, moyensDePaiementEffaces };
  await logAction(actorId, "account.deleted", "user", userId, { ...complet });

  const { subject, html } = emailCompteSupprime();
  void sendEmail(compte.email, subject, html);
  return complet;
}

/** Demande déjà ouverte pour ce compte ou cette adresse : une seule à la fois, quel que soit le nombre d'essais. */
async function demandeOuverte(userId: number | null, email: string) {
  const [r] = await db
    .select()
    .from(adRequests)
    .where(
      and(
        inArray(adRequests.statut, ["recue", "en_verification"]),
        userId ? or(eq(adRequests.userId, userId), eq(adRequests.email, email)) : eq(adRequests.email, email),
      ),
    )
    .limit(1);
  return r ?? null;
}

/**
 * Exécute une demande et y inscrit le résultat. Quand un engagement l'empêche, la
 * demande reste ouverte avec la raison : la direction la voit, la personne garde sa date.
 */
async function executerDemande(
  demandeId: number,
  userId: number,
  actorId: number,
  decision: string,
): Promise<EffetsSuppression | null> {
  let effets: EffetsSuppression | null;
  try {
    effets = await executerSuppression(userId, actorId);
  } catch (err) {
    if (err instanceof TRPCError) {
      await db.update(adRequests).set({ decision: err.message }).where(eq(adRequests.id, demandeId));
    }
    throw err;
  }
  await db
    .update(adRequests)
    .set({ statut: "effectuee", decision, effets, traiteePar: actorId, traiteeLe: new Date() })
    .where(eq(adRequests.id, demandeId));
  return effets;
}

/** Demande du titulaire connecté : son identité est prouvée, elle s'exécute aussitôt. */
export async function supprimerCompteConnecte(input: {
  userId: number;
  email: string;
  motif: string;
}): Promise<{ statut: AdStatut; effets: EffetsSuppression | null }> {
  const email = input.email.toLowerCase();
  const id =
    (await demandeOuverte(input.userId, email))?.id ??
    (
      await db
        .insert(adRequests)
        .values({ userId: input.userId, email, origine: "compte_connecte" satisfies AdOrigine, statut: "recue", motif: input.motif })
        .returning({ id: adRequests.id })
    )[0].id;
  const effets = await executerDemande(id, input.userId, input.userId, "Demande confirmée par le titulaire connecté.");
  return { statut: "effectuee", effets };
}

// ─── Demande sans connexion ─────────────────────────────────────────────────

/** Clé propre à ces liens : un lien de suppression n'ouvre jamais une session. */
const CLE_LIEN = `${env.JWT_SECRET}:suppression-compte`;
const VALIDITE_LIEN = "7d";
/** Un même compte ne reçoit pas un nouveau lien à chaque clic sur « Envoyer ». */
const DELAI_ENTRE_ENVOIS_MS = 10 * 60 * 1000;

/**
 * Demande faite sans être connecté. Une adresse e-mail n'est pas une preuve
 * d'identité : on envoie à cette adresse un lien de confirmation, et rien n'est
 * supprimé avant. La réponse est la même que le compte existe ou non.
 */
export async function demanderSansConnexion(input: { email: string; motif: string }): Promise<void> {
  const email = input.email.trim().toLowerCase();
  const [compte] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(sql`lower(${users.email}) = ${email}`, ne(users.status, "deleted")))
    .limit(1);

  let demande = await demandeOuverte(compte?.id ?? null, email);
  const nouvelle = !demande;
  if (!demande) {
    [demande] = await db
      .insert(adRequests)
      .values({ userId: compte?.id ?? null, email, origine: "formulaire_public", statut: "en_verification", motif: input.motif })
      .returning();
  }
  if (nouvelle) {
    await notifyDirection("suppression_compte_demandee", { reference: demande.id }, "/admin/demandes-suppression");
  }

  const dernierEnvoi = Date.parse((demande.effets as { lienEnvoyeLe?: string } | null)?.lienEnvoyeLe ?? "");
  if (!compte || Date.now() - dernierEnvoi < DELAI_ENTRE_ENVOIS_MS) return;
  // Sans attendre l'envoi : la durée de la réponse ne doit pas trahir l'existence du compte.
  void envoyerLien(demande.id, email);
}

async function envoyerLien(demandeId: number, email: string): Promise<void> {
  const jeton = jwt.sign({ demande: demandeId }, CLE_LIEN, { expiresIn: VALIDITE_LIEN });
  const { subject, html } = emailConfirmerSuppression(`${env.PUBLIC_URL}/suppression-compte?jeton=${jeton}`);
  if (!(await sendEmail(email, subject, html))) return;
  await db
    .update(adRequests)
    .set({ effets: { lienEnvoyeLe: new Date().toISOString() } })
    .where(eq(adRequests.id, demandeId));
}

/** Clic sur le lien reçu par e-mail : l'adresse est prouvée, la suppression s'exécute. */
export async function confirmerParLien(jeton: string): Promise<EffetsSuppression | null> {
  let demandeId: number;
  try {
    demandeId = (jwt.verify(jeton, CLE_LIEN) as { demande: number }).demande;
  } catch {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Ce lien n'est plus valable. Refaites la demande ci-dessous pour en recevoir un nouveau." });
  }
  const [demande] = await db.select().from(adRequests).where(eq(adRequests.id, demandeId)).limit(1);
  if (!demande || !demande.userId || demande.statut === "refusee") {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Cette demande est close. Refaites-la ci-dessous si besoin." });
  }
  if (demande.statut === "effectuee") return null;
  return executerDemande(demande.id, demande.userId, demande.userId, "Adresse confirmée par le lien envoyé par e-mail.");
}

/** File des demandes pour la direction. */
export async function listerDemandes(): Promise<
  {
    id: number;
    email: string;
    origine: string;
    statut: string;
    motif: string;
    decision: string;
    createdAt: Date;
    traiteeLe: Date | null;
    compteExiste: boolean;
  }[]
> {
  const rows = await db
    .select({
      id: adRequests.id,
      userId: adRequests.userId,
      email: adRequests.email,
      origine: adRequests.origine,
      statut: adRequests.statut,
      motif: adRequests.motif,
      decision: adRequests.decision,
      createdAt: adRequests.createdAt,
      traiteeLe: adRequests.traiteeLe,
    })
    .from(adRequests)
    .orderBy(sql`${adRequests.createdAt} desc`)
    .limit(500);

  const emails = rows.map((r) => r.email);
  const comptes = emails.length
    ? await db.select({ id: users.id, email: users.email }).from(users).where(inArray(users.email, emails))
    : [];
  const connus = new Set(comptes.map((c) => c.email));

  return rows.map((r) => ({
    id: r.id,
    email: r.email,
    origine: r.origine,
    statut: r.statut,
    motif: r.motif,
    decision: r.decision,
    createdAt: r.createdAt,
    traiteeLe: r.traiteeLe,
    compteExiste: connus.has(r.email),
  }));
}

/** Décision de la direction sur une demande venue du formulaire public. */
export async function traiterDemande(input: {
  id: number;
  action: "effectuer" | "refuser";
  decision: string;
  actorId: number;
}): Promise<{ statut: AdStatut; effets: EffetsSuppression | null } | null> {
  const [r] = await db.select().from(adRequests).where(eq(adRequests.id, input.id)).limit(1);
  if (!r || r.statut === "effectuee") return null;

  if (input.action === "refuser") {
    await db
      .update(adRequests)
      .set({ statut: "refusee", decision: input.decision, traiteePar: input.actorId, traiteeLe: new Date() })
      .where(eq(adRequests.id, input.id));
    return { statut: "refusee", effets: null };
  }

  const [compte] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(sql`lower(${users.email}) = lower(${r.email})`, ne(users.status, "deleted")))
    .limit(1);
  if (!compte) {
    // Refuser en le disant vaut mieux que marquer « effectuée » sans rien faire.
    await db
      .update(adRequests)
      .set({
        statut: "refusee",
        decision: `Aucun compte ne correspond à cette adresse. ${input.decision}`.trim(),
        traiteePar: input.actorId,
        traiteeLe: new Date(),
      })
      .where(eq(adRequests.id, input.id));
    return { statut: "refusee", effets: null };
  }

  const effets = await executerDemande(r.id, compte.id, input.actorId, input.decision);
  return { statut: "effectuee", effets };
}
