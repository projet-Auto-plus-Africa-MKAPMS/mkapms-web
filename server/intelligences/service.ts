import type { CauseEchecEchange } from "./diagnostic-echange.js";
import { accesDeveloppeur } from "./acces-developpeur.js";
import {assistantLanguageInstruction} from "@shared/interface-language.js";
/**
 * MKA.P-MS AI — service.
 *
 * Ce moteur n'est pas un second cerveau : il donne enfin la parole à ce qui
 * existe déjà. Le Système Intelligent observe, le registre connaît les moteurs,
 * le relevé de code connaît les fichiers, le Centre de Commandes trace les
 * ordres, la Fabrique Intelligence choisit le fournisseur. Intelligence les interroge,
 * appelle réellement le modèle, et rend une réponse utilisable.
 *
 * Deux côtés :
 *  - direction (PDG seul) : contexte interne complet, commandes, code ;
 *  - public : assistant automobile, sans aucun accès interne.
 */
import { isAdmin } from "@shared/roles.js";
import { and, desc, eq, gte, isNotNull, sql } from "drizzle-orm";
import { db } from "../db.js";
import { inActions, inConversationResume, inDomaines, inMemoireUtilisateur, inMessages, inSessions, inUsage } from "./schema.js";
import { DOMAINE_DEFAUT, DOMAINES, domaine as specDomaine, type DomaineSpec } from "./domaines.js";
import {
  COMMANDES,
  CONSIGNE_COMPTE,
  CONSIGNE_DIRECTION,
  CONSIGNE_MODE_CHAT,
  CONSIGNE_MODE_TRAVAIL,
  CONSIGNE_PUBLIC, CONSIGNE_PUBLIC_STANDALONE,
  NOM_MOTEUR, NOM_ASSISTANT_AUTONOME,
  PLAFOND_JOUR,
  REGLES,
  type Cote,
} from "./regles.js";
import { appeler, verifierAcces, TARIFS_TEXTE_CENTS_PAR_1000_JETONS, invaliderPreuvePublique } from "./provider.js";
import { walletBalanceIfExists, debitWallet, coutCentsVersUnites } from "../ia-commerce/service.js";
import { UNITE_COUT_REEL_EUR } from "../ia-commerce/catalog.js";
import { lireRegistre, reponseCourtoisie,reponseCourtoisieAutonome } from "./registre.js";
import { TRPCError } from "@trpc/server";
import { domainePublicAutorise,domainePublicPayant, type PorteeAssistantPublic } from "@shared/public-assistant-policy.js";
import { accesPublicProfessionnel } from "./acces-public-pro.js";
import { engineRegistry } from "../engine-registry/schema.js";
import { smartAlerts } from "../smart-engine/schema.js";
import { emitSafe } from "../event-bus/service.js";
import { executerAvecOutils, type AppelOutilEnDirect } from "./outils/boucle.js";
import { listerActifsPourMode, listerParCategorie } from "./outils/registre.js";
import { randomUUID } from "node:crypto";
import { resumerSiNecessaire, souvenirsRecentsUtilisateur, synchroniserConversationsUtilisateur } from "./conversation-resume.js";
import { memoriserTravail } from "./apprentissage-travail.js";
import { nommerSiPremierEchange, titreProvisoire } from "./conversation-titre.js";
import { rechercherGlobale } from "./recherche-globale.js";
import { lireFichier } from "./fichiers.js";

/**
 * Outils proposés côté public : volontairement limités à la famille
 * "vehicules" (dépôt d'annonce assisté par IA) — jamais le registre complet
 * utilisé côté direction (chantier, github, railway, coffre...), qui n'a
 * aucun sens pour un visiteur. `enabled && implementationStatus ===
 * "IMPLEMENTED"` exclut automatiquement tout outil non connecté : un
 * visiteur ne voit jamais un outil que le moteur ne peut pas réellement
 * exécuter. Évolue seul si de nouveaux outils "vehicules" IMPLEMENTED
 * s'ajoutent — rien à recâbler ici.
 */
const OUTILS_PUBLICS = listerParCategorie("vehicules")
  .filter((o) => o.enabled && o.implementationStatus === "IMPLEMENTED")
  .map((o) => o.toolId);

/** Projection historique privée : aucune trace d'un outil de Direction ni son motif détaillé. */
export function tracesCompteVisibles(lignes:readonly string[]):string[]{
  return lignes.flatMap(l=>{const match=/^Outil appelé : ([^ ]+) — /.exec(l);return match&&OUTILS_PUBLICS.includes(match[1])?[`Outil appelé : ${match[1]}`]:[];});
}

function jourCourant(): string {
  return new Date().toISOString().slice(0, 10);
}

async function compter(cote: Cote, ok: boolean, jetons: number): Promise<void> {
  const jour = jourCourant();
  const [ligne] = await db
    .select()
    .from(inUsage)
    .where(and(eq(inUsage.jour, jour), eq(inUsage.cote, cote)))
    .limit(1);
  if (!ligne) {
    await db.insert(inUsage).values({
      jour,
      cote,
      appels: 1,
      echecs: ok ? 0 : 1,
      jetons,
    });
    return;
  }
  await db
    .update(inUsage)
    .set({
      appels: ligne.appels + 1,
      echecs: ligne.echecs + (ok ? 0 : 1),
      jetons: ligne.jetons + jetons,
    })
    .where(eq(inUsage.id, ligne.id));
}

async function appelsDuJour(cote: Cote): Promise<number> {
  const [ligne] = await db
    .select({ appels: inUsage.appels })
    .from(inUsage)
    .where(and(eq(inUsage.jour, jourCourant()), eq(inUsage.cote, cote)))
    .limit(1);
  return ligne?.appels ?? 0;
}

/**
 * Point 7 (LOT IA02B) — contexte utilisateur réel injecté via le Context
 * Engine (server/intelligences/contexte/service.ts, LOT IA01) : qui demande,
 * avec quel rôle, pays, permissions, projet Chantier actif et univers résolu
 * pour la route /intelligence. Jamais une seconde lecture de ces mêmes
 * informations : ce fichier appelle le Context Engine, il ne le duplique pas.
 */
async function contexteUtilisateur(input: {
  userId?: number | null;
  role?: string | null;
  countryCode?: string | null;
  sessionId: number;
}): Promise<string[]> {
  try {
    const ctxEngine = await import("./contexte/service.js");
    const c = await ctxEngine.resoudreContexte({
      userId: input.userId ?? null,
      role: input.role ?? null,
      application: "intelligence",
      route: "/intelligence",
      countryCode: input.countryCode ?? null,
      sessionId: input.sessionId,
    });
    return [
      `Utilisateur : id ${c.utilisateur.id ?? "inconnu"}, rôle ${c.utilisateur.role ?? "aucun"}, pays ${c.pays.code ?? "non renseigné"}${c.pays.motif ? ` (${c.pays.motif})` : ""}.`,
      `Modules accessibles à ce rôle : ${c.permissionsModules.join(", ") || "aucun"}.`,
      c.projetActif
        ? `Projet Chantier actif : « ${c.projetActif.nom} » (statut ${c.projetActif.statut}).`
        : "Aucun projet Chantier actif rattaché à cette session.",
      c.univers.resolu
        ? `Univers résolu pour /intelligence : ${c.univers.resolu.nom} (${c.univers.resolu.statut}).`
        : `Univers non résolu : ${c.univers.motif}`,
      // LOT IA02F — Memory Router : additif, jamais un remplacement des lignes ci-dessus.
      ...c.conversationResume,
      ...(c.memoireUtilisateur.length ? [`Mémoire utilisateur : ${c.memoireUtilisateur.join(" | ")}`] : []),
      ...(c.memoireProjetActif.length ? [`Mémoire du projet actif : ${c.memoireProjetActif.join(" | ")}`] : []),
    ];
  } catch (e) {
    const motif = e instanceof Error ? e.message : "erreur inconnue";
    if (input.role !== "super_admin") {
      console.error("[intelligences] Context Engine illisible :", motif);
      return ["Contexte du compte momentanément indisponible."];
    }
    return [`Context Engine illisible : ${motif}.`];
  }
}

/**
 * Relie la conversation direction à la mémoire et aux connaissances déjà
 * indexées. Le retrieval reste additif et non bloquant : chaque source garde
 * ses filtres dans recherche-globale.ts, et aucune connaissance n'est inventée
 * si la base ne contient rien de pertinent.
 */
/**
 * Séparation des mémoires : la base de connaissances « pdg_uniquement » et la
 * mémoire d'entreprise (memoriserTravail) restent au seul PDG ; un autre
 * compte ne lit et n'alimente que sa propre mémoire.
 */
export function visibilitesConnaissancePour(role: string | null | undefined): string[] {
  if (role === "super_admin") return ["interne", "pdg_uniquement"];
  // La base de connaissances est écrite par le PDG pour l'entreprise
  // (architecture, règles, procédures) : jamais injectée chez un client.
  return isAdmin(role) ? ["interne"] : [];
}

export function alimenteMemoireEntreprise(role: string | null | undefined): boolean {
  return role === "super_admin";
}

async function contexteMemoire(input: {
  question: string;
  userId?: number | null;
  role?: string | null;
  sessionId: number;
}): Promise<string[]> {
  if (!input.userId) return [];
  try {
    // Les résumés d'anciens fils sont indexés au compte (et non dans une
    // mémoire globale) avant le retrieval. Ainsi une conversation rouverte ou
    // un nouveau fil peut rappeler un sujet même avec une question très courte.
    await synchroniserConversationsUtilisateur(input.userId);
    const [sujetsRecents, resultats] = await Promise.all([
      souvenirsRecentsUtilisateur(input.userId, input.sessionId),
      rechercherGlobale(input.question, input.userId, {
      // Pas de mémoire d'entreprise ici : les conversations et préférences
      // sont strictement privées au compte connecté.
      sources: visibilitesConnaissancePour(input.role).length
        ? ["memoire", "conversation", "fichier", "connaissance"]
        : ["memoire", "conversation", "fichier"],
      visibiliteConnaissance: visibilitesConnaissancePour(input.role),
      sessionId: input.sessionId,
      limit: 4,
      }),
    ]);
    if (resultats.length === 0 && sujetsRecents.length === 0) return [];
    return [
      ...(sujetsRecents.length ? ["Sujets mémorisés dans les conversations antérieures de ce compte :", ...sujetsRecents.map((s) => `- ${s}`)] : []),
      "Mémoire et connaissances pertinentes (retrieval lexical, sources existantes uniquement) :",
      ...resultats.slice(0, 8).map((r) => `- [${r.source}:${r.id}] ${r.titre} — ${r.extrait}`),
    ];
  } catch (e) {
    return [`Mémoire et connaissances illisibles : ${e instanceof Error ? e.message : "erreur inconnue"}.`];
  }
}

/**
 * Contexte réel injecté au côté direction. Chaque ligne vient d'une lecture en
 * base ou d'un relevé, jamais d'une estimation.
 */
async function contexteDirection(question: string): Promise<string[]> {
  const lignes: string[] = [];

  try {
    const moteurs = await db
      .select({
        name: engineRegistry.name,
        label: engineRegistry.label,
        state: engineRegistry.state,
        health: engineRegistry.health,
      })
      .from(engineRegistry);
    const degrades = moteurs.filter((m) => m.health === "degraded" || m.health === "down");
    lignes.push(
      `Moteurs inscrits au registre : ${moteurs.length}. En défaut : ${
        degrades.length === 0
          ? "aucun"
          : degrades.map((m) => `${m.label} (${m.health})`).join(", ")
      }.`,
    );
  } catch (e) {
    lignes.push(`Registre des moteurs illisible : ${e instanceof Error ? e.message : "erreur"}.`);
  }

  try {
    const alertes = await db
      .select({
        title: smartAlerts.title,
        severity: smartAlerts.severity,
        category: smartAlerts.category,
      })
      .from(smartAlerts)
      .where(eq(smartAlerts.status, "open"))
      .orderBy(desc(smartAlerts.createdAt))
      .limit(12);
    lignes.push(
      alertes.length === 0
        ? "Aucune alerte ouverte."
        : `Alertes ouvertes (${alertes.length} dernières) : ${alertes
            .map((a) => `[${a.severity}] ${a.category} — ${a.title}`)
            .join(" | ")}`,
    );
  } catch (e) {
    lignes.push(`Alertes illisibles : ${e instanceof Error ? e.message : "erreur"}.`);
  }

  try {
    const completion = await import("../completion/service.js");
    const dernier = await completion.dernier();
    if (dernier) {
      lignes.push(
        `Avancement calculé : ${dernier.avancement}% de maillons prouvés, ${dernier.domaines} domaines évalués, ${dernier.domaines - dernier.termines} domaines pas terminés. Reste à faire : ${dernier.resteAFaire
          .slice(0, 10)
          .map((r) => `${r.label} — ${r.tache}`)
          .join(" | ")}`,
      );
    } else {
      lignes.push("Aucune évaluation d'avancement enregistrée : le Completion Center n'a pas encore tourné.");
    }
  } catch (e) {
    lignes.push(`Avancement illisible : ${e instanceof Error ? e.message : "erreur"}.`);
  }

  try {
    const graphe = await import("../code-graph/service.js");
    const trouve = await graphe.recherche(question, 12);
    if (trouve.length > 0) {
      lignes.push(
        `Relevé de code rapproché de la demande : ${trouve
          .map((t) => `${t.type}:${t.key}`)
          .join(", ")}`,
      );
    }
    const memoire = await graphe.reconnaitre(question);
    if (memoire.verdict) lignes.push(`Mémoire des anomalies : ${memoire.verdict}`);
  } catch (e) {
    lignes.push(`Relevé de code indisponible : ${e instanceof Error ? e.message : "erreur"}.`);
  }

  return lignes;
}

export interface DomaineEtat extends DomaineSpec {
  actif: boolean;
  motif: string;
}

/**
 * État réel des domaines : catalogue complet, avec l'interrupteur tel qu'il est
 * en base. Aucun domaine n'est présenté ouvert parce qu'il est codé.
 */
export async function domaines(): Promise<DomaineEtat[]> {
  const lignes = await db.select().from(inDomaines);
  const parCode = new Map(lignes.map((l) => [l.code, l]));
  return DOMAINES.map((d) => {
    const l = parCode.get(d.code);
    return {
      ...d,
      actif: l ? l.actif : d.actifParDefaut,
      motif: l?.motif ?? "",
    };
  });
}

/**
 * Activité réelle de l'assistant AL-HOUDOUD·M côté public — jamais la plateforme
 * entière : comptes distincts, visiteurs anonymes, sessions/messages, répartition
 * par domaine d'usage (vie quotidienne/automobile/professionnel/santé/technique),
 * et comptes ayant utilisé l'agent développeur (Chantier, `projetActifId`).
 * Chaque chiffre vient de in_sessions, jamais déduit ni estimé.
 */
export async function activiteAssistant(jours = 30): Promise<{
  comptesUniques: number;
  visiteursAnonymes: number;
  sessionsTotal: number;
  messagesTotal: number;
  parDomaine: { domaine: string; libelle: string; sessions: number }[];
  agentDeveloppeurComptes: number;
}> {
  const since = new Date(Date.now() - jours * 24 * 60 * 60 * 1000);
  const [base] = await db
    .select({
      comptesUniques: sql<number>`count(distinct ${inSessions.userId}) filter (where ${inSessions.userId} is not null)::int`,
      visiteursAnonymes: sql<number>`count(distinct ${inSessions.visiteur}) filter (where ${inSessions.userId} is null and ${inSessions.visiteur} is not null)::int`,
      sessionsTotal: sql<number>`count(*)::int`,
      messagesTotal: sql<number>`coalesce(sum(${inSessions.messages}), 0)::int`,
    })
    .from(inSessions)
    .where(and(eq(inSessions.cote, "public"), gte(inSessions.createdAt, since)));

  const parDomaineRows = await db
    .select({ domaine: inSessions.domaine, sessions: sql<number>`count(*)::int` })
    .from(inSessions)
    .where(and(eq(inSessions.cote, "public"), gte(inSessions.createdAt, since)))
    .groupBy(inSessions.domaine)
    .orderBy(sql`count(*) desc`);

  const [agent] = await db
    .select({ comptes: sql<number>`count(distinct ${inSessions.userId})::int` })
    .from(inSessions)
    .where(and(isNotNull(inSessions.projetActifId), gte(inSessions.createdAt, since)));

  return {
    comptesUniques: base?.comptesUniques ?? 0,
    visiteursAnonymes: base?.visiteursAnonymes ?? 0,
    sessionsTotal: base?.sessionsTotal ?? 0,
    messagesTotal: base?.messagesTotal ?? 0,
    parDomaine: parDomaineRows.map((r) => ({
      domaine: r.domaine,
      libelle: specDomaine(r.domaine)?.libelle ?? r.domaine,
      sessions: r.sessions,
    })),
    agentDeveloppeurComptes: agent?.comptes ?? 0,
  };
}

/** Le PDG ouvre ou ferme un domaine ; la décision est datée et motivée. */
export async function reglerDomaine(input: {
  code: string;
  actif: boolean;
  motif?: string;
  actorId?: number;
}): Promise<DomaineEtat | null> {
  const spec = specDomaine(input.code);
  if (!spec) return null;

  const [existante] = await db
    .select({ id: inDomaines.id })
    .from(inDomaines)
    .where(eq(inDomaines.code, input.code))
    .limit(1);

  const valeurs = {
    actif: input.actif,
    motif: (input.motif ?? "").slice(0, 500),
    actorId: input.actorId ?? null,
    updatedAt: new Date(),
  };

  if (existante) {
    await db.update(inDomaines).set(valeurs).where(eq(inDomaines.id, existante.id));
  } else {
    await db.insert(inDomaines).values({ code: input.code, ...valeurs });
  }

  await emitSafe({
    source: "intelligences",
    type: "intelligences.domaine",
    payload: { code: input.code, actif: input.actif },
  });

  return { ...spec, actif: input.actif, motif: valeurs.motif };
}

async function domaineOuvert(code: string): Promise<{ spec: DomaineSpec; actif: boolean } | null> {
  const spec = specDomaine(code);
  if (!spec) return null;
  const [ligne] = await db
    .select({ actif: inDomaines.actif })
    .from(inDomaines)
    .where(eq(inDomaines.code, code))
    .limit(1);
  return { spec, actif: ligne ? ligne.actif : spec.actifParDefaut };
}

export interface DemandeInput {
  question: string;
  /** Titre déjà fourni par un dossier personnel, sans appel de nommage supplémentaire. Interne uniquement. */
  titreFixe?: string;
  cote: Cote;
  domaine?: string | null;
  portee?: PorteeAssistantPublic;
  sessionId?: number | null;
  userId?: number | null;
  /** Rôle réel de l'appelant — gouverne la boucle d'outils des deux côtés (permissions, autonomie). */
  role?: string | null;
  visiteur?: string | null;
  countryCode?: string | null;
  langue?: string | null;
  /** Photos/documents joints en data URI — voir provider.ts pour la limite réelle (4). */
  images?: string[];
  photoPiece?: boolean;
  /** Fichiers privés déjà déposés dans le RAG, explicitement joints à ce tour. */
  fichierIds?: number[];
  /**
   * Préférence PDG d'intensité de réflexion du modèle (« minimal » à « high »,
   * voir provider.ts reasoningEffortPrefere) — jamais un choix de modèle,
   * un seul est configuré par fournisseur. Côté direction uniquement.
   */
  effort?: string;
  /**
   * Choix manuel explicite de modèle (voir provider.ts, MODELES_SELECTIONNABLES)
   * — côté direction uniquement, comme `effort`. Absent ou "auto" = la
   * sélection automatique actuelle, inchangée. Jamais imposé sur le côté
   * public : `fournisseur`/`modele` y restent nuls dans la réponse, qu'un
   * choix soit fourni ou non.
   */
  modele?: string;
  /**
   * Environnement (décision du PDG, 2 octobre 2026) : « chat » renseigne et planifie sans agir ; « travail » exécute avec
   * tous les outils actifs. Même mémoire, même conversation, même consigne des deux côtés. Défaut : chat.
   */
  mode?: "chat" | "travail";
  /** Suivi en direct des outils appelés (côté direction), relu par l'écran pendant la réponse. */
  onOutil?: (evt: AppelOutilEnDirect) => void;
}

export interface DemandeResultat {
  sessionId: number;
  /** Référence de la seule réponse réellement sauvegardée ; nonce pour invité public. */
  responseId?: number;
  reportRef?: string;
  ok: boolean;
  reponse: string;
  motif: string;
  /** LOT IA02B — motif générique sans détail fournisseur, pour toute surface conversationnelle. */
  motifPublic: string;
  fournisseur: string | null;
  modele: string | null;
  contexte: string[];
  jetons: number;
  dureeMs: number;
  /** Outils réellement demandés par le modèle pendant cette réponse (vide sinon). */
  appelsOutils: { toolId: string; verdictPolitique: string; statutExecution: string | null; motif: string }[];
}

/**
 * Point 12 (LOT IA02B) — propriétaire réel d'une conversation, pour que
 * chaque appelant (fil, demander, renommer, supprimer) puisse refuser l'accès
 * à la conversation d'un autre compte avant de lire ou d'écrire quoi que ce
 * soit. `userId: null` couvre les sessions créées avant le suivi par compte
 * (public, ou anciennes) : elles restent lisibles, jamais celles d'un tiers.
 */
export async function proprietaireSession(
  sessionId: number,
): Promise<{ userId: number | null; cote: Cote } | null> {
  const [ligne] = await db
    .select({ userId: inSessions.userId, cote: inSessions.cote })
    .from(inSessions)
    .where(eq(inSessions.id, sessionId))
    .limit(1);
  return ligne ? { userId: ligne.userId, cote: ligne.cote as Cote } : null;
}

/**
 * Point 12 — vérification testable indépendamment du transport (tRPC) qui
 * l'appelle : `server/intelligences/index.ts` la traduit en refus HTTP,
 * les tests l'appellent directement sur la vraie base.
 */
export async function verifierProprieteConversation(
  sessionId: number,
  userId: number,
  role?: string | null,
): Promise<{ ok: boolean; motif: string }> {
  const proprietaire = await proprietaireSession(sessionId);
  if (!proprietaire) return { ok: false, motif: "Conversation introuvable." };
  // Hors PDG, une conversation sans titulaire (publique, ancienne) n'est
  // lisible par aucun compte : chaque compte ne voit que les siennes.
  const strict = role !== undefined && role !== "super_admin";
  if (strict && proprietaire.userId !== userId) {
    return { ok: false, motif: "Cette conversation appartient à un autre compte." };
  }
  if (proprietaire.userId !== null && proprietaire.userId !== userId) {
    return { ok: false, motif: "Cette conversation appartient à un autre compte." };
  }
  return { ok: true, motif: "" };
}

/** Une conversation publique anonyme reste liée à l'empreinte qui l'a créée. */
export async function verifierProprieteConversationPublique(
  sessionId: number,
  visiteur: string,
): Promise<{ ok: boolean; motif: string }> {
  const [ligne] = await db
    .select({ cote: inSessions.cote, visiteur: inSessions.visiteur })
    .from(inSessions)
    .where(eq(inSessions.id, sessionId))
    .limit(1);
  if (!ligne || ligne.cote !== "public") return { ok: false, motif: "Conversation introuvable." };
  if (!ligne.visiteur || ligne.visiteur !== visiteur) {
    return { ok: false, motif: "Cette conversation appartient à un autre visiteur." };
  }
  return { ok: true, motif: "" };
}

/** Renomme une conversation — la propriété a déjà été vérifiée par l'appelant. */
export async function renommerConversation(sessionId: number, titre: string): Promise<{ ok: boolean; detail: string }> {
  const propre = titre.trim().slice(0, 180);
  if (propre.length < 1) return { ok: false, detail: "Titre vide." };
  await db.update(inSessions).set({ titre: propre }).where(eq(inSessions.id, sessionId));
  return { ok: true, detail: "Conversation renommée." };
}

/**
 * Supprime réellement une conversation et ses messages — pas un simple
 * masquage. La propriété a déjà été vérifiée par l'appelant.
 */
export async function supprimerConversation(sessionId: number): Promise<{ ok: boolean; detail: string }> {
  // Le résumé et la mémoire privée tirés de cette conversation
  // (conversation-resume.ts) partent avec elle : rien ne doit en ressortir.
  const proprietaire = await proprietaireSession(sessionId);
  if (proprietaire?.userId != null) {
    await db
      .delete(inMemoireUtilisateur)
      .where(and(eq(inMemoireUtilisateur.userId, proprietaire.userId), eq(inMemoireUtilisateur.cle, `conversation-${sessionId}`)));
  }
  await db.delete(inConversationResume).where(eq(inConversationResume.sessionId, sessionId));
  await db.delete(inMessages).where(eq(inMessages.sessionId, sessionId));
  await db.delete(inSessions).where(eq(inSessions.id, sessionId));
  return { ok: true, detail: "Conversation et messages supprimés." };
}

async function session(input: DemandeInput): Promise<number> {
  if (input.sessionId) {
    const [existante] = await db
      .select({ id: inSessions.id, cote: inSessions.cote, userId: inSessions.userId, visiteur: inSessions.visiteur, domaine: inSessions.domaine })
      .from(inSessions)
      .where(eq(inSessions.id, input.sessionId))
      .limit(1);
    const memeProprietaire =
      input.cote === "direction"
        ? existante?.userId === (input.userId ?? null)
        : Boolean(input.visiteur && existante?.visiteur === input.visiteur);
    if (existante && existante.cote === input.cote && memeProprietaire && (input.cote!=="public"||existante.domaine===(input.domaine??DOMAINE_DEFAUT))) return existante.id;
  }
  const [creee] = await db
    .insert(inSessions)
    .values({
      cote: input.cote,
      titre: input.titreFixe?.trim().slice(0,180) || titreProvisoire(input.question),
      userId: input.userId ?? null,
      visiteur: input.visiteur ?? null,
      countryCode: input.countryCode ?? null,
      langue: input.langue ?? "fr",
      domaine: input.domaine ?? DOMAINE_DEFAUT,
    })
    .returning({ id: inSessions.id });
  return creee?.id ?? 0;
}

/** Enregistre un tour déjà produit par la session Realtime, sans le rejouer. */
export async function enregistrerEchangeVocal(input: {
  question: string;
  reponse: string;
  sessionId?: number | null;
  userId: number;
  langue?: string | null;
}): Promise<{ sessionId: number; responseId?: number }> {
  const question = input.question.trim().slice(0, 8000);
  const reponse = input.reponse.trim().slice(0, 20_000);
  if (!question || !reponse) throw new Error("ECHANGE_VOCAL_VIDE");
  const sessionId = await session({
    question,
    cote: "direction",
    sessionId: input.sessionId,
    userId: input.userId,
    langue: input.langue ?? "fr",
  });
  const traceId = randomUUID();
  const enregistres=await db.insert(inMessages).values([
    { sessionId, cote: "direction", role: "utilisateur", contenu: question, traceId },
    {
      sessionId,
      cote: "direction",
      role: "moteur",
      contenu: reponse,
      fournisseur: "realtime",
      modele: "gpt-realtime",
      traceId,
    },
  ]).returning({id:inMessages.id,role:inMessages.role});
  await db.update(inSessions)
    .set({ messages: sql`${inSessions.messages} + 2`, dernierAt: new Date() })
    .where(eq(inSessions.id, sessionId));
  await emitSafe({ source: "intelligences", type: "intelligences.echange", payload: { sessionId, cote: "direction", ok: true, fournisseur: "realtime" } });
  return { sessionId, responseId: enregistres.find(m=>m.role==="moteur")?.id };
}

/** Une question, une réponse réelle — ou le motif exact de l'absence de réponse. */
export async function demander(input: DemandeInput): Promise<DemandeResultat> {
  const question = input.question.trim();
  const domainePublic=input.domaine??DOMAINE_DEFAUT;
  const standalone=input.cote==="public"&&input.portee==="standalone";
  if(input.cote==="public"){
    // Avant création/session, conservation ou appel de modèle : aucun droit
    // n'est déduit de l'interface ni d'un ancien identifiant de conversation.
    if(!domainePublicAutorise(domainePublic,input.portee))throw new TRPCError({code:"FORBIDDEN",message:"Ce domaine n’est pas disponible dans l’assistant public."});
    if(domainePublicPayant(domainePublic)){
      const acces=await accesPublicProfessionnel(input.userId);
      if(!acces.disponible)throw new TRPCError({code:"FORBIDDEN",message:"Un abonnement IA professionnel actif et des crédits disponibles sont requis."});
    }
    const etat=await domaineOuvert(domainePublic);
    if(!etat?.actif||!etat.spec.cotes.includes(standalone?"standalone":"public"))throw new TRPCError({code:"FORBIDDEN",message:"Ce domaine n’est pas actuellement ouvert."});
  }
  const travailPersonnel=input.cote==="direction" && input.mode==="travail" && input.role!=="super_admin";
  if(travailPersonnel && !(await accesDeveloppeur(input.userId)).disponible) throw new TRPCError({code:"FORBIDDEN",message:"Un abonnement développeur payé, actif et des crédits disponibles sont requis."});
  const sessionId = await session(input);
  const traceId = randomUUID();

  await db.insert(inMessages).values({
    sessionId,
    cote: input.cote,
    role: "utilisateur",
    contenu: question.slice(0, 8000),
    traceId,
  });

  const echec = async (motif: string): Promise<DemandeResultat> => {
    // Ces motifs sont des règles métier (question vide, domaine fermé, plafond
    // atteint) — jamais un détail fournisseur : sûrs à renvoyer tels quels aux
    // deux côtés, contrairement au motif d'un appel de modèle qui échoue.
    await db.insert(inMessages).values({
      sessionId,
      cote: input.cote,
      role: "moteur",
      contenu: "",
      ok: false,
      motif,
      motifPublic: motif,
      traceId,
    });
    if(input.cote==="public"&&domainePublicAutorise(domainePublic,input.portee))invaliderPreuvePublique(domainePublic);
    await compter(input.cote, false, 0);
    return {
      sessionId,
      ok: false,
      reponse: "",
      motif,
      motifPublic: motif,
      fournisseur: null,
      modele: null,
      contexte: [],
      jetons: 0,
      dureeMs: 0,
      appelsOutils: [],
    };
  };

  if (question.length < 2) return echec("Question vide.");

  let consigneDomaine = "";
  if (input.cote === "public" || input.domaine) {
    const code = input.domaine ?? DOMAINE_DEFAUT;
    const etat = await domaineOuvert(code);
    if (!etat) return echec(`Domaine d'assistance inconnu : ${code}.`);
    if (!etat.spec.cotes.includes(input.cote === "public" ? (standalone?"standalone":"public") : "direction")) {
      return echec(
        `Le domaine « ${etat.spec.libelle} » n'est pas servi du côté ${input.cote === "public" ? "public" : "direction"} : il est réservé à la direction.`,
      );
    }
    if (!etat.actif) {
      return echec(
        `Le domaine « ${etat.spec.libelle} » est construit mais fermé. Seul le PDG peut l'ouvrir depuis le centre MKA.P-MS AI ; tant qu'il est fermé, aucune réponse n'est produite dans ce domaine.`,
      );
    }
    consigneDomaine = etat.spec.consigne + (input.cote==="public" && code==="automobile" ? "\nPérimètre automobile strict : automobile et utilisation réelle de la plateforme. Ne réponds à aucun travail général, santé, vie quotidienne ou autre sujet extérieur. Oriente vers l’espace adapté en une phrase sans prétendre qu’il est activé." : "");
  }

  // Lecture du registre : comment le visiteur parle décide du ton de la réponse.
  // Une pure politesse (merci, salut, au revoir) reçoit l'honneur qu'elle mérite
  // directement du moteur, sans consommer le plafond ni dépendre du fournisseur.
  const lecture = input.cote === "public" ? lireRegistre(question,standalone) : null;
  const courtoisie = lecture ? (standalone?reponseCourtoisieAutonome(lecture,NOM_ASSISTANT_AUTONOME,question,input.langue):reponseCourtoisie(lecture,NOM_MOTEUR,question)) : null;
  if (lecture && courtoisie) {
    const [reponseEnregistree]=await db.insert(inMessages).values({
      sessionId,
      cote: input.cote,
      role: "moteur",
      contenu: courtoisie,
      fournisseur: "moteur",
      modele: `registre:${lecture.intention}/${lecture.registre}`,
      ok: true,
      motif: "",
      jetonsEntree: 0,
      jetonsSortie: 0,
      dureeMs: 0,
      contexte: [],
      traceId,
    }).returning({id:inMessages.id});
    await db
      .update(inSessions)
      .set({ messages: sql`${inSessions.messages} + 2`, dernierAt: new Date() })
      .where(eq(inSessions.id, sessionId));
    return {
      sessionId,
      responseId: reponseEnregistree?.id,
      ...(input.cote==="public"&&!input.userId&&reponseEnregistree?{reportRef:traceId}:{}),
      ok: true,
      reponse: courtoisie,
      motif: "",
      motifPublic: "",
      fournisseur: standalone?null:"moteur",
      modele: standalone?null:`registre:${lecture.intention}/${lecture.registre}`,
      contexte: [],
      jetons: 0,
      dureeMs: 0,
      appelsOutils: [],
    };
  }

  const consommes = await appelsDuJour(input.cote);
  if (consommes >= PLAFOND_JOUR[input.cote]) {
    return echec(
      `Plafond journalier atteint pour le côté ${input.cote} (${PLAFOND_JOUR[input.cote]} appels). Le plafond protège la facture : il est relevé volontairement, pas dépassé silencieusement.`,
    );
  }

  /**
   * Protection de rentabilité (instruction PDG, activation de la grille tarifaire) :
   * un compte qui a rejoint le commerce IA (portefeuille existant) ne peut pas
   * consommer au-delà de son solde — jamais une consommation payante non financée.
   * `walletBalanceIfExists` renvoie `null` pour tout compte n'ayant jamais touché
   * le commerce IA : son comportement reste strictement inchangé (gratuit, soumis
   * uniquement au plafond journalier global existant ci-dessus).
   */
  if (input.userId) {
    const solde = await walletBalanceIfExists(input.userId).catch(() => null);
    if (solde !== null && solde <= 0) {
      return echec(
        "Crédits IA insuffisants. Rechargez votre portefeuille AL-HOUDOUD·M pour continuer (vos échanges précédents restent conservés).",
      );
    }
  }

  const fichiersJoints: string[] = [];
  if (input.cote === "direction" && input.userId && input.fichierIds?.length) {
    let caracteres = 0;
    for (const id of [...new Set(input.fichierIds)].slice(0, 4)) {
      const fichier = await lireFichier(id, input.userId);
      if (fichier.resume.statutPipeline !== "ready_for_rag" || !fichier.contenuTexte) {
        fichiersJoints.push(`Fichier joint « ${fichier.resume.nom} » : non lisible par le RAG (${fichier.resume.statutPipeline}).`);
        continue;
      }
      const restant = Math.max(0, 24_000 - caracteres);
      if (restant === 0) break;
      const contenu = fichier.contenuTexte.slice(0, restant);
      caracteres += contenu.length;
      fichiersJoints.push(`Fichier privé joint « ${fichier.resume.nom} » (accès limité au propriétaire) :\n${contenu}`);
    }
  }

  // Registre des moteurs, alertes, avancement et code : lecture interne réservée
  // au PDG. Un compte client sur /intelligence ne reçoit que son propre contexte.
  const estPdg = input.role === "super_admin";
  const contexte =
    input.cote === "direction"
      ? [
          ...(estPdg ? await contexteDirection(question) : []),
          ...(!travailPersonnel ? await contexteUtilisateur({
            userId: input.userId,
            role: input.role,
            countryCode: input.countryCode,
            sessionId,
          }) : []),
          ...(await contexteMemoire({ question, userId: input.userId, role: travailPersonnel ? "user" : input.role, sessionId })),
          ...fichiersJoints,
        ]
      : [];
  const historique = await db
    .select({ role: inMessages.role, contenu: inMessages.contenu })
    .from(inMessages)
    .where(and(eq(inMessages.sessionId, sessionId), eq(inMessages.ok, true)))
    .orderBy(desc(inMessages.id))
    .limit(8);
  const nomConversation=standalone||(input.cote==="direction"&&!estPdg)?NOM_ASSISTANT_AUTONOME:NOM_MOTEUR;
  const fil = historique
    .reverse()
    .filter((m) => m.contenu.trim().length > 0)
    .map((m) => `${m.role === "moteur" ? nomConversation : "Demande"} : ${m.contenu.slice(0, 1500)}`)
    .join("\n");

  const message =
    input.cote === "direction"
      ? [
          estPdg ? `Demande du PDG : ${question}` : `Demande du titulaire du compte : ${question}`,
          "",
          fil ? `Échanges précédents :\n${fil}\n` : "",
          "Contexte de référence (lecture réelle en base) — ne consulte ce bloc que si la demande ci-dessus s'y rapporte ; pour une salutation, un remerciement ou une question de vie courante, ignore-le et réponds normalement :",
          ...contexte.map((l) => `- ${l}`),
        ]
          .filter((l) => l.length > 0)
          .join("\n")
      : [fil ? `Échanges précédents :\n${fil}\n` : "", `Question du visiteur : ${question}`]
          .filter((l) => l.length > 0)
          .join("\n");

  // LOT IA02B, point 6 — côté direction, la conversation passe par la même
  // boucle d'outils que le Chantier de développement (server/intelligences/
  // outils/boucle.ts) : les outils réellement implémentés et actifs
  // deviennent utilisables selon permission, sans qu'aucune seconde boucle ne
  // soit créée pour cette page. Côté public, aucun changement : appel direct
  // inchangé depuis le LOT IA02A, pour ne rien régresser sur son gate de
  // fuites fournisseurs déjà vérifié.
  let appelsOutilsTrace: { toolId: string; verdictPolitique: string; statutExecution: string | null; motif: string }[] = [];
  let r: {
    causeEchec?: CauseEchecEchange;
    ok: boolean;
    texte: string;
    fournisseur: string | null;
    modele: string | null;
    motif: string;
    motifPublic: string;
    jetonsEntree: number;
    jetonsSortie: number;
    dureeMs: number;
  };

  if (input.cote === "direction") {
    // Correction de portail (demande PDG, 30/10) : /intelligence accueille
    // désormais tout compte authentifié, pas seulement le PDG — mais
    // CONSIGNE_DIRECTION (nomme le PDG, droits d'analyse interne/code) et le
    // registre complet des outils (chantier/github/railway/coffre...)
    // restent strictement réservés à "super_admin", jamais élargis par ce
    // changement : c'est exactement le même rôle que pdgProcedure exige déjà
    // pour chaque module (Projets, Agents, Historique...) resté inchangé —
    // un rôle "admin" qui ne peut déjà pas les atteindre ne doit pas non
    // plus obtenir leurs outils par la conversation. Tout autre rôle reçoit
    // CONSIGNE_COMPTE et la même famille d'outils déjà sûre côté public
    // (OUTILS_PUBLICS, catégorie "vehicules").
    const estDirection = estPdg;
    const outilsProposes = estDirection
      ? listerActifsPourMode(input.mode ?? "chat").map((o) => o.toolId)
      : travailPersonnel ? [] : OUTILS_PUBLICS;
    const boucle = await executerAvecOutils({
      moteur: "intelligences",
      role: input.role ?? null,
      systeme: `${estDirection ? CONSIGNE_DIRECTION : travailPersonnel ? `Tu es ${NOM_ASSISTANT_AUTONOME}, assistant personnel généraliste du titulaire de ce compte. Réponds dans sa langue. Ne consulte aucune donnée d’un autre compte, aucune mémoire d’entreprise, aucun registre ni code interne. Utilise uniquement le contexte personnel autorisé fourni ; ne révèle jamais de modèle, fournisseur ou secret. Donne des propositions claires, cite les limites et ne fabrique pas d’information.` : CONSIGNE_COMPTE}\n${estDirection ? (input.mode === "travail" ? CONSIGNE_MODE_TRAVAIL : CONSIGNE_MODE_CHAT) : travailPersonnel ? "TRAVAIL personnel : prépare, explique, analyse et rédige du code fourni ou demandé, revue et plans de tests. Tu n’as aucun accès aux dépôts, au code interne, aux outils de direction ni à des exécuteurs. N’affirme jamais avoir exécuté des tests, modifié un dépôt ou déployé. Aucun outil métier n’est disponible dans ce mode." : "CHAT personnel : aide et conseils, sans promettre des actions indisponibles."}\n${assistantLanguageInstruction(input.langue)}`,
      message,
      images: input.images,
      reasoningEffortPrefere: travailPersonnel ? "medium" : input.effort,
      modelePrefere: estDirection && input.modele && input.modele !== "auto" ? input.modele : undefined,
      outilsProposes,
      conversationOuverte: !estDirection && input.role != null,
      confidentialite: "interne",
      countryCode: input.countryCode ?? null,
      // 2000 jetons se sont révélés trop justes en usage réel : sur un
      // modèle à raisonnement interne, les jetons de raisonnement sont
      // comptés dans ce budget — une synthèse d'état plateforme (plusieurs
      // appels d'outils + rédaction) peut l'épuiser avant tout texte
      // visible ("répondu sans contenu utilisable" / timeout observés en
      // production sur ce chemin précis, côté direction).
      // Autonomie de travail (décision du PDG du 2 octobre 2026) : assez de tours pour enchaîner lecture, action et contrôle
      // (la limite par défaut de 5 coupait un travail en plein milieu). Les outils HIGH/CRITICAL restent refusés par la politique.
      maxIterations: travailPersonnel ? 1 : 12,
      // Mode travail : le rendu final d'un long travail (par exemple 27 produits identifiés) a besoin de place, et le
      // raisonnement interne compte dans ce budget — 4000 jetons ont été entièrement consommés par la réflexion à la dernière
      // étape (« 4000 jetons de raisonnement sur 4000 »). Le chat garde 4000 ; une relance automatique élargit encore le
      // budget si besoin (provider.ts, corpsRelanceBudget).
      maxTokens: estDirection && input.mode === "travail" ? 16_000 : 4000,
      actorId: input.userId ?? null,
      traceId,
      onOutil: input.onOutil,
    });
    appelsOutilsTrace = boucle.appelsOutils.map((a) => ({
      toolId: a.toolId,
      verdictPolitique: a.verdictPolitique,
      statutExecution: a.statutExecution,
      motif: a.motif,
    }));
    r = {
      ok: boucle.ok,
      texte: boucle.texteFinal,
      fournisseur: boucle.fournisseur,
      modele: boucle.modele,
      motif: boucle.motif,
      causeEchec: boucle.causeEchec,
      motifPublic: boucle.motifPublic,
      jetonsEntree: boucle.jetonsEntree,
      jetonsSortie: boucle.jetonsSortie,
      dureeMs: boucle.dureeMs,
    };
  } else {
    // Boucle d'outils (même moteur que côté direction, server/intelligences/
    // outils/boucle.ts) — mais `outilsProposes` reste strictement limité à
    // OUTILS_PUBLICS (famille "vehicules" uniquement, voir plus haut) : un
    // visiteur anonyme (role=null) ne débloque jamais rien (politique.ts
    // refuse toujours un rôle absent), un compte connecté n'obtient que ce
    // que son rôle a réellement reçu au Permission Engine (WRITE non accordé
    // par défaut à "user"/"pro"/... — décision PDG explicite, jamais silencieuse).
    const boucle = await executerAvecOutils({
      moteur: "intelligences",
      role: standalone?null:input.role ?? null,
      executionOrdinaireSeulement: standalone ? true : undefined,
      systeme: [standalone?CONSIGNE_PUBLIC_STANDALONE:CONSIGNE_PUBLIC, consigneDomaine, assistantLanguageInstruction(input.langue), lecture ? `Registre du visiteur (lu par le moteur) :\n${lecture.consigneTon}` : ""]
        .filter((c) => c.length > 0)
        .join("\n\n"),
      message,
      images: input.images,
      photoPiece: standalone?false:input.photoPiece,
      outilsProposes: standalone||input.photoPiece ? [] : OUTILS_PUBLICS,
      conversationOuverte: true,
      // Côté public la question peut contenir des éléments personnels : le niveau
      // déclaré est plus strict, et la Fabrique Intelligence peut donc refuser un fournisseur.
      confidentialite: "interne",
      countryCode: input.countryCode ?? null,
      maxTokens: 900,
      actorId: input.userId ?? null,
      traceId,
    });
    appelsOutilsTrace = boucle.appelsOutils.map((a) => ({
      toolId: a.toolId,
      verdictPolitique: a.verdictPolitique,
      statutExecution: a.statutExecution,
      motif: a.motif,
    }));
    r = {
      ok: boucle.ok,
      texte: boucle.texteFinal,
      fournisseur: boucle.fournisseur,
      modele: boucle.modele,
      motif: boucle.motif,
      causeEchec: boucle.causeEchec,
      motifPublic: boucle.motifPublic,
      jetonsEntree: boucle.jetonsEntree,
      jetonsSortie: boucle.jetonsSortie,
      dureeMs: boucle.dureeMs,
    };
  }

  // Point 13 — traçabilité des outils réellement appelés, visible dans le
  // même champ `contexte` que le reste de ce qui a été injecté au modèle :
  // aucune colonne supplémentaire nécessaire pour un premier lot honnête.
  const contexteAvecOutils =
    appelsOutilsTrace.length > 0
      ? [
          ...contexte,
          ...appelsOutilsTrace.map(
            (a) => `Outil appelé : ${a.toolId} — ${a.verdictPolitique}${a.statutExecution ? `/${a.statutExecution}` : ""} — ${a.motif}`,
          ),
        ]
      : contexte;

  const [reponseEnregistree]=await db.insert(inMessages).values({
    sessionId,
    cote: input.cote,
    role: "moteur",
    contenu: r.texte.slice(0, 20000),
    fournisseur: r.fournisseur,
    modele: r.modele,
    ok: r.ok,
    motif: r.motif,
    motifPublic: r.motifPublic,
    jetonsEntree: r.jetonsEntree,
    jetonsSortie: r.jetonsSortie,
    dureeMs: r.dureeMs,
    contexte: contexteAvecOutils,
    traceId,
  }).returning({id:inMessages.id});
  await db
    .update(inSessions)
    .set({ messages: sql`${inSessions.messages} + 2`, dernierAt: new Date() })
    .where(eq(inSessions.id, sessionId));
  if(input.cote==="public"&&domainePublicAutorise(domainePublic,input.portee))invaliderPreuvePublique(domainePublic);
  await compter(input.cote, r.ok, r.jetonsEntree + r.jetonsSortie);

  // Débit réel du portefeuille — seulement pour un compte déjà engagé dans le
  // commerce IA (voir le contrôle de solde ci-dessus). Jamais bloquant pour la
  // réponse déjà produite ; coût réel mesuré quand le tarif du modèle est
  // sourcé, sinon un plancher prudent (jamais une consommation non financée).
  if (input.userId && r.ok) {
    const userId = input.userId;
    void (async () => {
      try {
        const solde = await walletBalanceIfExists(userId);
        if (solde === null) return;
        const tarif = r.modele ? TARIFS_TEXTE_CENTS_PAR_1000_JETONS[r.modele] : undefined;
        const coutCents = tarif
          ? (r.jetonsEntree / 1000) * tarif.entree + (r.jetonsSortie / 1000) * tarif.sortie
          : UNITE_COUT_REEL_EUR * 100;
        await debitWallet(userId, coutCentsVersUnites(coutCents), { note: `Message AL-HOUDOUD·M (${r.modele ?? "modèle non mesuré"})` });
      } catch {
        /* jamais bloquant : un échec de débit ne doit jamais invalider une réponse déjà produite. */
      }
    })();
  }

  await emitSafe({
    source: "intelligences",
    type: "intelligences.echange",
    payload: { sessionId, cote: input.cote, ok: r.ok, fournisseur: r.fournisseur, ...(!r.ok ? { causeEchec: r.causeEchec ?? "non_verifie" } : {}) },
  });

  // LOT IA02F, point 3 — résumé de conversation additif, jamais bloquant :
  // un échec ici ne doit jamais faire échouer l'échange lui-même.
  if (input.cote === "direction") {
    await resumerSiNecessaire(sessionId, traceId);
    // Nom de la conversation d'après son sujet (liste « Récents ») : lancé sans
    // attendre pour ne jamais retarder la réponse ; sans effet si le moteur est
    // indisponible (le titre provisoire reste).
    if (r.ok && !input.titreFixe) void nommerSiPremierEchange(sessionId, input.question, r.texte);
    // Mémoire des travaux : décisions, consignes et tâches réalisées avec le PDG enrichissent la mémoire
    // d'entreprise, sans geste de sa part (fonction « memoire_travail », allumée par défaut, éteignable).
    // Seuls les échanges du PDG l'alimentent : jamais ceux d'un client ou d'un employé.
    if (r.ok && alimenteMemoireEntreprise(input.role)) {
      void memoriserTravail({
        sessionId,
        question: input.question,
        reponse: r.texte,
        outils: appelsOutilsTrace.map((a) => `Outil appelé : ${a.toolId} — ${a.verdictPolitique}${a.statutExecution ? `/${a.statutExecution}` : ""} — ${a.motif}`),
        traceId,
        appelant: input.userId ? { id: input.userId, role: input.role ?? "super_admin" } : undefined,
      });
    }
  }

  // LOT IA02A — le côté direction (PDG) garde le détail technique complet ;
  // le côté public ne reçoit jamais fournisseur, modèle ni motif brut, même
  // dans une réponse réussie (une réponse API n'est pas seulement ce que
  // l'écran affiche : le JSON lui-même ne doit pas les porter).
  const cotePublic = input.cote === "public";
  const masquer = cotePublic || !estPdg;
  return {
    sessionId,
    responseId: r.ok?reponseEnregistree?.id:undefined,
    ...(cotePublic&&!input.userId&&r.ok&&reponseEnregistree?{reportRef:traceId}:{}),
    ok: r.ok,
    reponse: r.texte,
    motif: masquer ? r.motifPublic : r.motif,
    motifPublic: r.motifPublic,
    fournisseur: masquer ? null : r.fournisseur,
    modele: masquer ? null : r.modele,
    contexte: cotePublic || estPdg ? contexteAvecOutils : [],
    jetons: r.jetonsEntree + r.jetonsSortie,
    dureeMs: r.dureeMs,
    appelsOutils: cotePublic || estPdg ? appelsOutilsTrace : appelsOutilsTrace.filter(a=>OUTILS_PUBLICS.includes(a.toolId)).map(a=>({...a,motif:""})),
  };
}

/**
 * Commande « proposer » : ouvre un dossier de développement réel. Le Centre de
 * Commandes existe déjà et reste propriétaire du dossier et du pipeline ; on ne
 * recrée pas un second circuit.
 */
export async function proposer(input: {
  besoin: string;
  actorId?: number;
  sessionId?: number | null;
  countryCode?: string | null;
}) {
  const cc = await import("../command-center/service.js");
  const dossier = await cc.openDevRequest({
    need: input.besoin,
    countryCode: input.countryCode ?? null,
    requestedBy: input.actorId,
  });

  const [action] = await db
    .insert(inActions)
    .values({
      sessionId: input.sessionId ?? null,
      commande: "proposer",
      argument: input.besoin.slice(0, 4000),
      resultat: dossier?.status === "bloque" ? "bloque" : "propose",
      detail: dossier?.analysis ?? "",
      devRequestId: dossier?.id ?? null,
      actorId: input.actorId ?? null,
    })
    .returning({ id: inActions.id });

  return { actionId: action?.id ?? 0, dossier };
}

/**
 * Commande « coder » : demande réellement le code au fournisseur.
 *
 * Le résultat est une proposition attachée au dossier. Il n'est pas écrit dans
 * le dépôt, pas commité, pas déployé : c'est la règle du pipeline.
 */
export async function coder(input: {
  devRequestId: number;
  consigne?: string;
  actorId?: number;
  sessionId?: number | null;
}): Promise<{
  ok: boolean;
  motif: string;
  code: string;
  fournisseur: string | null;
  modele: string | null;
  actionId: number;
}> {
  const cc = await import("../command-center/service.js");
  const dossiers = await cc.listDevRequests(200);
  const dossier = dossiers.find((d) => d.id === input.devRequestId);
  if (!dossier) {
    return {
      ok: false,
      motif: "Dossier de développement introuvable.",
      code: "",
      fournisseur: null,
      modele: null,
      actionId: 0,
    };
  }

  const contexte: string[] = [
    `Besoin : ${dossier.need}`,
    `Analyse d'architecture : ${dossier.analysis ?? "absente"}`,
    `Périmètre : ${(dossier.scope ?? []).join(", ") || "non identifié"}`,
  ];

  try {
    const graphe = await import("../code-graph/service.js");
    for (const cle of dossier.scope ?? []) {
      const i = await graphe.impact(cle);
      if (i.trouve) {
        contexte.push(
          `${cle} — fichiers : ${i.fichiers.slice(0, 25).join(", ")} | tables : ${i.tables.join(", ")} | API : ${i.api.slice(0, 20).join(", ")} | dépendants : ${i.dependants.join(", ")}`,
        );
      }
    }
  } catch (e) {
    contexte.push(`Relevé de code indisponible : ${e instanceof Error ? e.message : "erreur"}.`);
  }

  const r = await appeler({
    capacite: "ia_texte",
    tache: "generation_code",
    moteur: "intelligences",
    systeme: `${CONSIGNE_DIRECTION}

Tu écris du code pour ce dépôt : TypeScript strict, React + Vite côté client, tRPC + Drizzle ORM (PostgreSQL) côté serveur, commentaires et libellés en français.
Contraintes de production du dépôt : pas de type "any", pas d'accès dynamique aux attributs, imports en haut de fichier, migrations SQL additives et jamais destructives, aucune donnée secrète dans le code.
Rends : 1) les fichiers à modifier ou créer avec leur chemin exact, 2) le code complet de chaque fichier ou le diff précis, 3) la migration si des tables changent, 4) les contrôles à ajouter, 5) le retour arrière.
Ne prétends pas avoir exécuté ni testé le code.`,
    message: [
      "Contexte réel du dossier :",
      ...contexte.map((l) => `- ${l}`),
      "",
      `Consigne du PDG : ${input.consigne?.trim() || "Écris le correctif complet correspondant au besoin."}`,
    ].join("\n"),
    maxTokens: 4000,
  });

  const [action] = await db
    .insert(inActions)
    .values({
      sessionId: input.sessionId ?? null,
      commande: "coder",
      argument: `dossier #${input.devRequestId} — ${input.consigne ?? ""}`.slice(0, 4000),
      resultat: r.ok ? "propose" : "echec",
      detail: r.ok ? r.texte.slice(0, 100000) : r.motif,
      devRequestId: input.devRequestId,
      actorId: input.actorId ?? null,
    })
    .returning({ id: inActions.id });

  await compter("direction", r.ok, r.jetonsEntree + r.jetonsSortie);

  return {
    ok: r.ok,
    motif: r.motif,
    code: r.texte,
    fournisseur: r.fournisseur,
    modele: r.modele,
    actionId: action?.id ?? 0,
  };
}

export async function actions(limit = 60) {
  return db.select().from(inActions).orderBy(desc(inActions.id)).limit(limit);
}

/** Point 12 — `userId` scope la liste aux conversations réellement possédées par ce compte. */
export async function sessions(cote: Cote, limit = 40, userId?: number | null) {
  return db
    .select()
    .from(inSessions)
    .where(userId != null ? and(eq(inSessions.cote, cote), eq(inSessions.userId, userId)) : eq(inSessions.cote, cote))
    .orderBy(desc(inSessions.dernierAt))
    .limit(limit);
}

export async function messages(sessionId: number) {
  return db
    .select()
    .from(inMessages)
    .where(eq(inMessages.sessionId, sessionId))
    .orderBy(inMessages.id);
}

export interface EtatIntelligence {
  nom: string;
  acces: {
    status: "up" | "degraded" | "down";
    message: string;
    fournisseur: string | null;
    modele: string | null;
  };
  fournisseurs: {
    code: string;
    label: string;
    capability: string;
    status: string;
    missingEnv: string[];
  }[];
  usage: { jour: string; cote: string; appels: number; echecs: number; jetons: number }[];
  plafonds: { cote: string; plafond: number; consommes: number }[];
  commandes: typeof COMMANDES;
  regles: typeof REGLES;
  moteurs: { name: string; label: string; state: string; health: string; category: string }[];
  echanges: { cote: string; total: number; echecs: number }[];
}

/** Vue complète côté PDG : accès réel, fournisseurs, coûts, moteurs, commandes. */
export async function etat(): Promise<EtatIntelligence> {
  const acces = await verifierAcces();

  let fournisseurs: EtatIntelligence["fournisseurs"] = [];
  try {
    const fabric = await import("../ai-fabric/service.js");
    const etats = await fabric.providerStates();
    fournisseurs = etats.map((e) => ({
      code: e.code,
      label: e.label,
      capability: e.capability,
      status: e.status,
      missingEnv: e.missingEnv,
    }));
  } catch {
    fournisseurs = [];
  }

  const usage = await db
    .select()
    .from(inUsage)
    .orderBy(desc(inUsage.jour))
    .limit(14);

  const plafonds = await Promise.all(
    (["direction", "public"] as Cote[]).map(async (cote) => ({
      cote,
      plafond: PLAFOND_JOUR[cote],
      consommes: await appelsDuJour(cote),
    })),
  );

  const moteurs = await db
    .select({
      name: engineRegistry.name,
      label: engineRegistry.label,
      state: engineRegistry.state,
      health: engineRegistry.health,
      category: engineRegistry.category,
    })
    .from(engineRegistry)
    .orderBy(engineRegistry.category, engineRegistry.label);

  const echanges = await db
    .select({
      cote: inMessages.cote,
      total: sql<number>`count(*)::int`,
      echecs: sql<number>`count(*) filter (where ${inMessages.ok} = false)::int`,
    })
    .from(inMessages)
    .groupBy(inMessages.cote);

  return {
    nom: NOM_MOTEUR,
    acces,
    fournisseurs,
    usage: usage.map((u) => ({
      jour: u.jour,
      cote: u.cote,
      appels: u.appels,
      echecs: u.echecs,
      jetons: u.jetons,
    })),
    plafonds,
    commandes: COMMANDES,
    regles: REGLES,
    moteurs,
    echanges,
  };
}

export async function health(): Promise<{ status: "up" | "degraded" | "down"; message: string }> {
  try {
    const acces = await verifierAcces();
    if (acces.status === "up") return { status: "up", message: acces.message };
    return {
      status: acces.status,
      message: `${NOM_MOTEUR} : aucune réponse de fournisseur — ${acces.message}`,
    };
  } catch (e) {
    return {
      status: "down",
      message: `Vérification impossible : ${e instanceof Error ? e.message : "erreur inconnue"}`,
    };
  }
}
