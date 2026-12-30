/**
 * Points 127-129 — routage interne des capacités.
 *
 * Un moteur métier ne choisit jamais un fournisseur : il demande une
 * **capacité** (« raisonnement », « vision », « traduction »…). Ce fichier est
 * le seul chemin autorisé. Il fait, dans cet ordre :
 *
 *   1. la capacité existe-t-elle au registre ?          (sinon : refus nommé)
 *   2. l'appelant a-t-il la permission exigée ?          (sinon : refus nommé)
 *   3. le niveau d'autonomie du domaine l'autorise-t-il ? (point 132)
 *   4. la confidentialité demandée est-elle acceptable ? (sinon : refus nommé)
 *   5. la capacité est-elle constatée exécutable ?       (sinon : motif exact)
 *   6. appel réel via la couche fournisseur unique.
 *
 * Règle tenue : un refus est un refus écrit, jamais une réponse plausible
 * fabriquée pour sauver l'apparence. Le repli propriétaire, quand il existe,
 * est nommé dans le motif afin que l'appelant sache quoi faire.
 */
import type { CauseEchecEchange } from "./diagnostic-echange.js";
import { eq } from "drizzle-orm";
import { db } from "../db.js";
import {
  appeler,
  type AppelResultat,
  type MessageConversation,
  type OutilFonction,
  type SortieStructuree,
} from "./provider.js";
import { registre, spec, type CodeCapacite } from "./capacites.js";
import { autorise } from "./autonomie.js";
import { permissionsDuMoteur, permissionsDuRole, verifier } from "./permissions.js";
import { permitsObservation } from "./shadow-version.js";
import { candidatSert, configuration, enregistrer as enregistrerComparaison, type Configuration } from "./shadow.js";
import { inCapaciteEtat } from "./schema.js";
import type { Confidentiality } from "../ai-fabric/service.js";
import { MOTIF_PUBLIC_INDISPONIBLE } from "./identite.js";
import { signalerRefusCapacite } from "./demandes-non-resolues.js";

export { permissionsDuRole };

/**
 * Curseur d'autonomie qui gouverne chaque capacité (point 132). Le rôle dit ce
 * qu'une personne peut demander ; le curseur dit ce que la plateforme s'autorise
 * à faire elle-même. Les deux doivent être ouverts.
 */
const DOMAINE_AUTONOMIE: Partial<Record<CodeCapacite, string>> = {
  code: "code",
  image: "contenu",
  traduction: "contenu",
  documents: "contenu",
  outils: "moteurs",
  automatisation: "moteurs",
};

/** Ordre de gravité des niveaux de confidentialité, du plus ouvert au plus fermé. */
const NIVEAUX: Confidentiality[] = ["publique", "interne", "personnelle", "confidentielle"];

export interface DemandeCapacite {
  /** Réservé au service privé de productions : quota et idempotence déjà contrôlés. */
  productionMedia?: boolean;
  audio?: import("./audio-input.js").FichierAudio;
  /** Vocabulaire attendu par la transcription (voir `consigneTranscription`). */
  promptTranscription?: string;
  /** Server-only service boundary; never accepted from public capability inputs. */
  isolation?: "SHOP";
  /** Frontière serveur du généraliste public : pas de candidat, comparaison ou fournisseur imposé. */
  executionOrdinaireSeulement?: true;
  /** Internal verified evaluation source; never from an RPC argument. */
  shadowObservation?: "synthetic" | "consent_verified";
  capacite: CodeCapacite;
  /** Moteur MKA appelant : tracé, et refusé s'il ne se nomme pas. */
  moteur: string;
  /** Ce que l'appelant veut obtenir, en clair. */
  message: string;
  /** Consigne de rôle envoyée au modèle. */
  systeme: string;
  /** Rôle de l'utilisateur à l'origine de la demande. */
  role: string | null;
  /**
   * Conversation ouverte (côté public et compte client sur /intelligence) : le
   * rôle n'a pas à porter la permission de la capacité « raisonnement ». Le
   * moteur appelant, la confidentialité et l'autonomie restent contrôlés, et
   * les outils restent soumis au rôle réel (outils/politique.ts).
   */
  conversationOuverte?: boolean;
  confidentialite?: Confidentiality;
  countryCode?: string | null;
  images?: string[];
  maxTokens?: number;
  /** Préférence PDG d'intensité de réflexion (voir provider.ts, reasoningEffortPrefere). */
  reasoningEffortPrefere?: string;
  /** Choix manuel explicite de modèle (voir provider.ts, MODELES_SELECTIONNABLES/modelePrefere). Absent = automatique. */
  modelePrefere?: string;
  /** Domaine du curseur d'autonomie, quand l'appelant en connaît un plus précis. */
  domaineAutonomie?: string;
  /** Fonctions que le modèle peut demander d'exécuter (capacité "outils"). */
  outils?: OutilFonction[];
  /** Réponse garantie conforme à ce schéma (capacité "sortie_structuree"). */
  sortieStructuree?: SortieStructuree;
  /** Tours déjà échangés, pour poursuivre après un appel d'outil (voir provider.ts). */
  historique?: MessageConversation[];
}

export interface ResultatCapacite extends AppelResultat {
  capacite: CodeCapacite;
  /** Repli propriétaire à utiliser quand l'appel n'a pas eu lieu. */
  repli: string;
}

function refus(
  demande: DemandeCapacite,
  motif: string,
  repli: string,
  /**
   * LOT IA02B — la plupart des refus du routeur sont des règles métier pures
   * (permission, confidentialité, capacité désactivée par la direction) :
   * sûrs à exposer tels quels. Le refus « capacité non constatée disponible »
   * fait exception — son motif vient de `capacites.ts::registre()`, qui NOMME
   * le fournisseur retenu et sa variable d'environnement manquante. Cet appel
   * doit donc fournir explicitement un motif public sans ce détail.
   */
  motifPublic: string = motif,
  causeEchec: CauseEchecEchange = "politique",
): ResultatCapacite {
  /**
   * IA centrale PDG — signalement (point 1) : chaque refus de capacité est un
   * signal de besoin non satisfait. Jamais `demande.message` (texte libre de
   * l'utilisateur), seulement des métadonnées systémiques — voir
   * demandes-non-resolues.ts. Fire-and-forget : un refus reste un refus même
   * si le signalement échoue.
   */
  void signalerRefusCapacite({
    capacite: demande.capacite,
    moteur: demande.moteur,
    role: demande.role,
    confidentialite: demande.confidentialite,
    countryCode: demande.countryCode,
    motif,
  });
  return {
    capacite: demande.capacite,
    ok: false,
    texte: "",
    fournisseur: null,
    modele: null,
    motif,
    motifPublic,
    causeEchec,
    repli,
    jetonsEntree: 0,
    jetonsSortie: 0,
    dureeMs: 0,
    tentatives: [],
    appelsOutils: [],
  };
}

/** Seule la conversation (capacité « raisonnement ») peut être ouverte sans permission de rôle. */
export function roleDispense(demande: Pick<DemandeCapacite, "conversationOuverte" | "capacite">): boolean {
  return demande.conversationOuverte === true && demande.capacite === "raisonnement";
}

/**
 * Unique porte d'entrée des capacités. Aucun moteur métier n'a le droit
 * d'appeler `provider.appeler` directement : `scripts/check-providers.mjs`
 * échoue le build si cela réapparaît.
 */
export async function router(demande: DemandeCapacite): Promise<ResultatCapacite> {
  const s = spec(demande.capacite);
  if ((demande.capacite === 'image' || demande.capacite === 'voix' || demande.capacite === 'transcription') && !demande.productionMedia) {
    return refus(demande, 'Utilisez l’espace Images ou Voix pour créer une production privée.', s.repliInterne);
  }

  if (!demande.moteur.trim()) {
    return refus(
      demande,
      "Appel anonyme refusé : le moteur appelant doit se nommer pour être tracé.",
      s.repliInterne,
    );
  }

  /**
   * Point 146 — double contrôle : le rôle doit avoir le droit de demander, et le
   * moteur appelant doit avoir le droit de faire. La permission peut exister
   * dans le catalogue sans être attribuée à ce moteur-là.
   */
  if (roleDispense(demande)) {
    const parMoteur = await permissionsDuMoteur(demande.moteur.trim());
    if (!parMoteur.includes(s.permission)) {
      return refus(
        demande,
        `« ${s.libelle} » : Permission ${s.permission} exigée : le moteur « ${demande.moteur.trim()} » ne l'a pas reçue.`,
        s.repliInterne,
      );
    }
  } else {
    const droit = await verifier({
      role: demande.role,
      moteur: demande.moteur.trim(),
      permission: s.permission,
    });
    if (!droit.autorise) {
      return refus(demande, `« ${s.libelle} » : ${droit.motif}`, s.repliInterne);
    }
  }

  const domaine =
    demande.domaineAutonomie ?? DOMAINE_AUTONOMIE[demande.capacite] ?? "global";
  const curseur = await autorise(domaine, s.permission);
  if (!curseur.autorise) {
    return refus(demande, curseur.motif, s.repliInterne);
  }

  const demandee = demande.confidentialite ?? "publique";
  if (NIVEAUX.indexOf(demandee) > NIVEAUX.indexOf(s.confidentialiteMax)) {
    return refus(
      demande,
      `Données ${demandee} refusées pour « ${s.libelle} » : cette capacité ne dépasse pas le niveau ${s.confidentialiteMax}.`,
      s.repliInterne,
    );
  }

  /**
   * Point 145 — activation décidée par le propriétaire. Distincte de l'état
   * constaté : une capacité désactivée reste refusée même si le fournisseur
   * répond parfaitement, et le motif écrit par le PDG est rendu tel quel.
   */
  const [etat] = await db
    .select()
    .from(inCapaciteEtat)
    .where(eq(inCapaciteEtat.capacite, demande.capacite))
    .limit(1);
  if (etat && !etat.actif) {
    return refus(
      demande,
      `« ${s.libelle} » est désactivée par la direction${etat.motif ? ` : ${etat.motif}` : "."}`,
      s.repliInterne,
    );
  }

  if (demande.executionOrdinaireSeulement && etat?.fournisseurImpose) {
    return refus(demande, "Exécution publique limitée au routage ordinaire.", s.repliInterne, MOTIF_PUBLIC_INDISPONIBLE);
  }

  const constate = (await registre()).find((c) => c.code === demande.capacite);
  if (!constate || constate.etat !== "disponible") {
    return refus(
      demande,
      constate?.motif ?? "Capacité non constatée disponible.",
      s.repliInterne,
      MOTIF_PUBLIC_INDISPONIBLE,
      "route_indisponible",
    );
  }

  if (!s.capaciteFabrique) {
    return refus(
      demande,
      `« ${s.libelle} » est propriétaire : elle s'obtient auprès des moteurs ${s.moteurs.join(", ")}, pas d'un fournisseur de modèle.`,
      s.repliInterne,
    );
  }

  const media = demande.capacite === "image" || demande.capacite === "voix" || demande.capacite === "transcription" ? demande.capacite : undefined;
  const observationAutorisee=permitsObservation(demande.shadowObservation,demandee)&&s.capaciteFabrique==="ia_texte"&&!demande.images?.length&&!demande.historique?.length&&!demande.outils?.length&&!demande.sortieStructuree;
  // No secondary copy of a client prompt without a separately verified opt-in.
  const shadow = media || demande.isolation==="SHOP" || demande.executionOrdinaireSeulement || !observationAutorisee ? null : await configuration(demande.capacite);
  const parCandidat = candidatSert(shadow);

  const commun = {
    isolation: demande.isolation,
    executionOrdinaireSeulement: demande.executionOrdinaireSeulement,
    media,
    audio: demande.audio,
    promptTranscription: demande.promptTranscription,
    capacite: s.capaciteFabrique,
    tache: demande.capacite,
    capaciteMka: demande.capacite,
    moteur: demande.moteur,
    systeme: demande.systeme,
    message: demande.message,
    confidentialite: demandee,
    countryCode: demande.countryCode ?? null,
    images: demande.images,
    maxTokens: demande.maxTokens,
    reasoningEffortPrefere: demande.reasoningEffortPrefere,
    modelePrefere: demande.modelePrefere,
    outils: demande.outils,
    sortieStructuree: demande.sortieStructuree,
    historique: demande.historique,
  } as const;

  /**
   * Point 149 — quand une part du trafic est confiée au candidat, c'est lui qui
   * répond au client ; sinon il ne répond à personne. Un candidat en
   * observation seule n'atteint jamais le client, même en cas de panne du
   * fournisseur.
   */
  const r = parCandidat && shadow
    ? await appeler({ ...commun, fournisseurImpose: shadow.candidat, rang: "candidat", candidateVersion:shadow.candidateVersion??undefined,candidateEpoch:shadow.candidateEpoch??undefined,shadowObservation:demande.shadowObservation,candidateServing:true })
    : await appeler({ ...commun, fournisseurImpose: etat?.fournisseurImpose ?? undefined });

  if (shadow?.actif && !parCandidat) {
    void observerEnParallele(demande, s.capaciteFabrique, shadow, r);
  }

  return { ...r, capacite: demande.capacite, repli: s.repliInterne };
}

/**
 * Exécute la même mission avec le moteur candidat, après coup, sans faire
 * attendre le client et sans jamais lui montrer ce résultat. Une erreur du
 * candidat est une observation, pas un incident client.
 */
async function observerEnParallele(
  demande: DemandeCapacite,
  capaciteFabrique: "ia_texte" | "ia_vision",
  scope: Configuration,
  officiel: AppelResultat,
): Promise<void> {
  try {
    if(!scope.candidateVersion||!scope.candidateEpoch||!permitsObservation(demande.shadowObservation,demande.confidentialite??"publique"))return;
    const candidat=scope.candidat;
    const ombre = await appeler({
      capacite: capaciteFabrique,
      tache: demande.capacite,
      capaciteMka: demande.capacite,
      moteur: demande.moteur,
      systeme: demande.systeme,
      message: demande.message,
      confidentialite: demande.confidentialite ?? "publique",
      countryCode: demande.countryCode ?? null,
      images: demande.images,
      maxTokens: demande.maxTokens,
      fournisseurImpose: candidat,
      rang: "candidat",
      candidateVersion:scope.candidateVersion,candidateEpoch:scope.candidateEpoch,shadowObservation:demande.shadowObservation,
    });

    await enregistrerComparaison({
      capacite: demande.capacite,
      tache: demande.capacite,
      fournisseur: officiel.fournisseur,
      candidat,
      candidateVersion:scope.candidateVersion,
      candidateEpoch:scope.candidateEpoch,
      texteFournisseur: officiel.texte,
      texteCandidat: ombre.texte,
      okFournisseur: officiel.ok,
      okCandidat: ombre.ok,
      dureeFournisseurMs: officiel.dureeMs,
      dureeCandidatMs: ombre.dureeMs,
      motifCandidat: ombre.ok ? "Réponse candidate reçue." : "Réponse candidate refusée ou indisponible.",
    });
  } catch {
    // L'observation en parallèle ne doit jamais dégrader la réponse du client.
  }
}
