import { tracesCompteVisibles } from "./service.js";
import { accesDeveloppeur } from "./acces-developpeur.js";
import { TYPES_PROJETS_PERSONNELS } from "@shared/projets-personnels.js";
import * as projetsPersonnels from "./projets-personnels.js";
import { accesPublicProfessionnel } from "./acces-public-pro.js";
import { domainePublicAutorise,domainePublicPayant } from "@shared/public-assistant-policy.js";
/**
 * MKA.P-MS AI — surface tRPC.
 *
 * Deux côtés, deux niveaux d'accès contrôlés côté serveur :
 *  - `direction` : réservé au compte PDG (`pdgProcedure`). Contexte interne,
 *    commandes, écriture de code.
 *  - `public` : ouvert aux visiteurs (`publicProcedure`), assistant automobile
 *    encadré, sans aucun accès interne.
 *
 * Masquer un bouton ne protège rien : la séparation est faite ici.
 */
import { z } from "zod";
import { createHash } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { coffreProcedure, directionProcedure, pdgProcedure, protectedProcedure, publicProcedure, router } from "../trpc.js";
import { responseReportInput, signalerReponseIa, lireSignalementIa } from "./response-reports.js";
import { COMMANDES, NOM_MOTEUR, REGLES } from "./regles.js";
import {
  CAPACITES,
  registre as registreCapacites,
  resume as resumeCapacites,
  type CodeCapacite,
} from "./capacites.js";
import { router as routerCapacite } from "./routeur.js";
import { VOIX_TEMPS_REEL, consigneTranscription, creerApercuVoix, creerAppelVocalTempsReel, etatConfiguration, etatServicePublic, etatServiceCompte, MODELES_SELECTIONNABLES } from "./provider.js";
import {
  NIVEAUX_AUTONOMIE,
  PORTEE_NIVEAU,
  etat as etatAutonomie,
  etatAgentAutonome,
  journal as journalAutonomie,
  regler as reglerAutonomie,
  reglerAgentAutonome,
} from "./autonomie.js";
import {
  orchestrer,
  missions as listerMissions,
  mission as detailMission,
} from "./orchestrateur.js";
import { TYPES_PIECE } from "./multimodal.js";
import {
  CODES_ACTION,
  executer as executerAction,
  journal as journalActions,
  tableauDeBord,
} from "./actions.js";
import {
  attribuer as attribuerPermissions,
  journal as journalPermissions,
  tableau as tableauPermissions,
} from "./permissions.js";
import { lancerSonde } from "./provider-sonde.js";
import { etapeOutil, lireSuivi, ouvrirSuivi, publierEtape, terminerSuivi } from "./mission-progression.js";
import { lirePreuves } from "./sonde-store.js";
import { etatEmpreintes, reindexerUnLot } from "./empreintes.js";
import {
  FONCTIONS,
  etat as etatFonctions,
  regler as reglerFonction,
  reglerTout as reglerToutesFonctions,
  resume as resumeFonctions,
} from "./fonctions.js";
import {
  listerApprobateurs,
  rechercherCandidats as rechercherCandidatsApprobateurs,
  designerApprobateur,
  retirerApprobateur,
} from "./deploiement/approbateurs.js";
import {
  ajouterSecret as ajouterSecretCoffre,
  contenuSecretSchema,
  definirCode as definirCodeCoffre,
  etatCode as etatCodeCoffre,
  etatCoffre,
  journalCoffre,
  listerSecrets as listerSecretsCoffre,
  longueurCodeRequise as longueurCodeRequiseCoffre,
  proprietaireCoffre,
  remplacerSecret as remplacerSecretCoffre,
  modifierSecret as modifierSecretCoffre,
  supprimerSecret as supprimerSecretCoffre,
  verifierCode as verifierCodeCoffre,
} from "./coffre.js";
import {
  annoterDemande,
  listerDemandesNonResolues,
  STATUTS_DEMANDE,
} from "./demandes-non-resolues.js";
import {
  enAttentePour as deploiementsEnAttentePour,
  historique as listerHistoriqueDeploiements,
  approuver as approuverDeploiementSvc,
  refuser as refuserDeploiementSvc,
  verifierPublication as verifierPublicationDeploiementSvc,
} from "./deploiement/service.js";
import {
  levierAutonomie,
  marquer as marquerEtape,
  plan as planAutonomie,
} from "./plan-autonomie.js";
import {
  contrat as contratDeveloppeur,
  creer as creerCle,
  journal as journalDeveloppeur,
  lister as listerCles,
  regler as reglerCle,
  revoquer as revoquerCle,
} from "./developpeur.js";
import {
  CRITERES,
  LIBELLE_CRITERE,
  derniers as derniersAppels,
  evaluation,
  noter as noterAppel,
} from "./evaluation.js";
import {
  PALIERS,
  comparaisons as comparaisonsShadow,
  detachementPossible,
  etat as etatShadow,
  regler as reglerShadow,
  resume as resumeShadow,
} from "./shadow.js";
import {
  CATEGORIES as CATEGORIES_MEMOIRE,
  CYCLES,
  PORTEES,
  archiver,
  ecrire as ecrireMemoire,
  etat as etatMemoire,
  experiences as listerExperiences,
  lister as listerMemoire,
  rechercher as rechercherMemoire,
} from "./memoire.js";
import {
  EXIGENCES,
  appelsRecents,
  audit as auditMoteurs,
  journalSante,
  moteur as detailMoteur,
} from "./moteurs.js";
import {
  actions,
  activiteAssistant,
  coder,
  demander,
  enregistrerEchangeVocal,
  domaines,
  etat,
  messages,
  proposer,
  reglerDomaine,
  renommerConversation,
  sessions,
  supprimerConversation,
  verifierProprieteConversation,
  visibilitesConnaissancePour,
  verifierProprieteConversationPublique,
} from "./service.js";
import {
  compter as compterVehicules,
  interpreter as interpreterRechercheVehicule,
} from "./recherche.js";
import {
  demander as demanderChantier,
  mesProjets as mesProjetsChantier,
  ouvrirProjet as ouvrirProjetChantier,
} from "./chantier/service.js";
import { arborescence as arborescenceChantier } from "./chantier/fs.js";
import { statut as statutApercuChantier, verifierReponse as verifierReponseApercuChantier } from "./chantier/preview.js";
import { registre as registreUnivers, univers as universDetail } from "./univers/registre.js";
import { rapportCouverture } from "./univers/couverture.js";
import { resoudreContexte } from "./contexte/service.js";
import { enregistrerRelease, historique as historiqueVersions, registre as registreVersions } from "../governance/versions.js";
import { SETTINGS_REGISTRY, resume as resumeReglages } from "../governance/settings-registry.js";
import {
  declencher as declencherAudit,
  dernierAudit,
  historique as historiqueAudits,
  prochaineEcheance,
} from "../governance/audit-semestriel.js";
import {
  alertesMigration,
  couverture as couvertureDependances,
  detail as detailDependance,
  registre as registreDependances,
} from "../governance/dependencies.js";
import * as memoireUtilisateur from "./memoire-utilisateur.js";
import * as memoireProjet from "./memoire-projet.js";
import * as fichiers from "./fichiers.js";
import * as productionsMedia from "./media-productions.js";
import { fichierAudio } from "./audio-input.js";
import * as connaissance from "./connaissance.js";
import { rechercherGlobale, type SourceRecherche } from "./recherche-globale.js";
import { retrieve as ragRetrieveInterne, answer as ragAnswerInterne } from "./rag.js";
import { getStats as statsRegistreMoteurs } from "../engine-registry/service.js";

type NiveauIndicateur = "ok" | "attention" | "ko" | "inconnu";
interface IndicateurAccueil {
  niveau: NiveauIndicateur;
  libelle: string;
  detail: string;
}

/** Indicateurs de l'accueil du workspace : chaque valeur est constatée, jamais affirmée d'avance. */
async function indicateursAccueil(ownerId: number): Promise<{
  ia: IndicateurAccueil;
  documents: IndicateurAccueil;
  moteurs: IndicateurAccueil;
  securite: IndicateurAccueil;
  /** Adresse publique de la Boutique (SHOP_PUBLIC_URL), null tant qu'elle n'est pas configurée. */
  boutique: string | null;
  observeLe: string;
}> {
  const inconnu = (detail: string): IndicateurAccueil => ({ niveau: "inconnu", libelle: "Non vérifié", detail });

  const [ia, documents, moteurs, securite] = await Promise.all([
    (async (): Promise<IndicateurAccueil> => {
      const conf = etatConfiguration();
      if (!conf.operational) return { niveau: "ko", libelle: "Non connectée", detail: conf.guidance };
      return {
        niveau: "ok",
        libelle: "Connectée",
        detail: `${conf.activeProviders}/${conf.totalProviders} fournisseur(s) configuré(s).`,
      };
    })(),
    (async (): Promise<IndicateurAccueil> => {
      try {
        const liste = await fichiers.mesFichiers(ownerId);
        if (liste.length === 0) return { niveau: "attention", libelle: "Aucun", detail: "Aucun document déposé pour ce compte." };
        return { niveau: "ok", libelle: `${liste.length}`, detail: `${liste.length} document(s) disponibles.` };
      } catch (e) {
        return inconnu(e instanceof Error ? e.message : "Liste des documents illisible.");
      }
    })(),
    (async (): Promise<IndicateurAccueil> => {
      try {
        const s = await statsRegistreMoteurs();
        const detail = `${s.activeEngines}/${s.totalEngines} actifs · ${s.degradedEngines} dégradé(s) · ${s.downEngines} arrêté(s).`;
        if (s.downEngines > 0) return { niveau: "ko", libelle: `${s.downEngines} arrêté(s)`, detail };
        if (s.degradedEngines > 0) return { niveau: "attention", libelle: `${s.degradedEngines} dégradé(s)`, detail };
        return { niveau: "ok", libelle: `${s.activeEngines} actifs`, detail };
      } catch (e) {
        return inconnu(e instanceof Error ? e.message : "Registre des moteurs illisible.");
      }
    })(),
    (async (): Promise<IndicateurAccueil> => {
      try {
        const [alertes, tableau] = await Promise.all([alertesMigration(), tableauPermissions()]);
        const ecarts = tableau.roles.filter((r) => r.ecart.length > 0).length;
        if (alertes.length > 0) {
          return { niveau: "attention", libelle: `${alertes.length} alerte(s)`, detail: alertes.slice(0, 3).join(" · ") };
        }
        return {
          niveau: "ok",
          libelle: ecarts > 0 ? `${ecarts} rôle(s) ajusté(s)` : "Par défaut",
          detail: `${tableau.permissions.length} permissions contrôlées, ${tableau.roles.length} rôles, aucune alerte de dépendance.`,
        };
      } catch (e) {
        return inconnu(e instanceof Error ? e.message : "Permissions illisibles.");
      }
    })(),
  ]);

  // URL publique vérifiée de la Boutique ; la variable d'environnement reste prioritaire pour un futur domaine personnalisé.
  const shopUrl = (process.env.SHOP_PUBLIC_URL ?? "https://shop-app-production-5b8b.up.railway.app/").trim();
  const boutique = /^https:\/\/[a-z0-9.-]+(\/[^\s]*)?$/i.test(shopUrl) ? shopUrl : null;

  return { ia, documents, moteurs, securite, boutique, observeLe: new Date().toISOString() };
}

export const INTELLIGENCES_META = {
  code: "intelligences",
  name: NOM_MOTEUR,
  role: "Appelle réellement les fournisseurs de modèles, sépare le côté direction du côté public, et trace chaque échange, chaque coût et chaque commande.",
} as const;

/** Empreinte de visiteur pour les quotas : jamais l'adresse en clair. */
function empreinte(valeur: string | undefined): string {
  return createHash("sha256")
    .update(valeur ?? "anonyme")
    .digest("hex")
    .slice(0, 32);
}

/** Le portail autonome exige une possession aléatoire pour les visiteurs, pas une IP partagée. */
function empreintePublic(userId:number|null|undefined, ip:string|undefined, portee?:"plateforme"|"standalone", guestKey?:string):string {
  if(portee!=="standalone")return empreinte(userId?`u${userId}`:ip);
  if(userId)return empreinte(`standalone:u${userId}`);
  if(!guestKey)throw new TRPCError({code:"FORBIDDEN",message:"Session de discussion non disponible."});
  return empreinte(`standalone:guest:${guestKey}`);
}

/**
 * Traduit la vérification testable de service.ts (`verifierProprieteConversation`)
 * en refus HTTP tRPC. La règle elle-même vit dans le service, pas ici.
 */
async function exigerProprieteConversation(sessionId: number, userId: number, role: string | null): Promise<void> {
  const verdict = await verifierProprieteConversation(sessionId, userId, role);
  if (!verdict.ok) {
    throw new TRPCError({
      code: verdict.motif === "Conversation introuvable." ? "NOT_FOUND" : "FORBIDDEN",
      message: verdict.motif,
    });
  }
}

/**
 * Exigé avant toute action sensible du coffre : le code du COMPTE APPELANT,
 * jamais celui d'un autre, et jamais plus de droits que ce compte n'en a déjà.
 */
async function exigerCodeCoffre(userId: number, code: string): Promise<void> {
  const verdict = await verifierCodeCoffre(userId, code);
  if (!verdict.ok) {
    throw new TRPCError({
      code: verdict.motif === "CODE_NON_CONFIGURE" ? "PRECONDITION_FAILED" : "FORBIDDEN",
      message: verdict.motif === "CODE_NON_CONFIGURE" ? "Configurez d'abord votre code secret du coffre." : "Code secret du coffre incorrect.",
    });
  }
}

export const intelligencesRouter = router({
  /** Échange SDP WebRTC : la clé fournisseur reste exclusivement côté serveur. */
  creerSessionVocale: pdgProcedure.input(z.object({
    sdp: z.string().min(64).max(100_000),
    mode: z.enum(["dictee", "conversation"]),
    langue: z.string().max(16).optional(),
    voix: z.string().max(24).optional(),
    reductionBruit: z.enum(["near_field", "far_field"]).optional(),
    modeleTranscription: z.enum(["gpt-4o-mini-transcribe", "gpt-4o-transcribe", "whisper-1"]).optional(),
  }).strict()).mutation(async ({ input, ctx }) => {
    try {
      const safetyId = createHash("sha256").update(`mkapms:${ctx.user.uid}`).digest("hex");
      const vocabulaire = await memoireUtilisateur.vocabulaireDictee(ctx.user.uid).catch(() => []);
      const sdp = await creerAppelVocalTempsReel(input.sdp, input.mode, { langue: input.langue, voix: input.voix, reductionBruit: input.reductionBruit, safetyId, modeleTranscription: input.modeleTranscription, vocabulaire });
      return { sdp };
    } catch (error) {
      const code = error instanceof Error ? error.message : "REALTIME_UNKNOWN";
      console.error("[MKA.P-MS] session vocale refusée :", code);
      // Procédure réservée au PDG : on lui donne le code public de la cause (statut, modèle,
      // code d'erreur du service — jamais de clé ni de corps de réponse) pour qu'un micro qui
      // se coupe soit diagnostiquable sans aller lire les journaux du serveur.
      const detail = /^REALTIME_[A-Za-z0-9._-]{1,120}$/.test(code) ? ` (${code})` : "";
      throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: `Le service vocal temps réel est momentanément indisponible${detail}.` });
    }
  }),

  /** Court exemple parlé d'une voix du mode direct : pour choisir à l'oreille, sans lancer de conversation. */
  apercuVoix: pdgProcedure.input(z.object({ voix: z.enum(VOIX_TEMPS_REEL) }).strict()).mutation(async ({ input }) => {
    try {
      const { mime, base64 } = await creerApercuVoix(input.voix);
      return { mime, base64 };
    } catch (error) {
      const code = error instanceof Error ? error.message : "VOICE_PREVIEW_UNKNOWN";
      console.error("[MKA.P-MS] aperçu de voix refusé :", code);
      const detail = /^VOICE_PREVIEW_[A-Za-z0-9._-]{1,100}$/.test(code) ? ` (${code})` : "";
      throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: `L'aperçu de la voix est momentanément indisponible${detail}.` });
    }
  }),

  /**
   * Dictée mobile éphémère : l'audio n'est ni stocké en base ni ajouté à la
   * mémoire. Ce chemin sert de repli fiable à SpeechRecognition sur iPhone.
   */
  transcrireDictee: pdgProcedure.input(z.object({ audio: fichierAudio, langue: z.string().max(16).optional() }).strict())
    .mutation(async ({ input, ctx }) => {
      const vocabulaire = await memoireUtilisateur.vocabulaireDictee(ctx.user.uid).catch(() => []);
      const resultat = await routerCapacite({
        promptTranscription: consigneTranscription(input.langue?.split("-")[0]?.toLowerCase(), vocabulaire),
        productionMedia: true,
        capacite: "transcription",
        moteur: "command_center",
        role: ctx.user.role,
        audio: input.audio,
        confidentialite: "personnelle",
        message: "Transcrire ce court segment de dictée en français, sans commentaire.",
        systeme: "Renvoyer uniquement la transcription fidèle du segment audio.",
      });
      if (!resultat.ok || resultat.media?.mime !== "text/plain" || !resultat.media.base64) {
        throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: resultat.motifPublic || "Transcription momentanément indisponible." });
      }
      const texte = Buffer.from(resultat.media.base64, "base64").toString("utf8").trim();
      if (!texte) throw new TRPCError({ code: "BAD_REQUEST", message: "Aucune parole détectée." });
      // Même plafond que la zone de saisie (8 000 caractères) : un message dicté d'un seul tenant n'est jamais tronqué avant elle.
      return { texte: texte.slice(0, 8_000) };
    }),

  mediaProduire: pdgProcedure.input(productionsMedia.demandeMedia)
    .mutation(({input,ctx}) => productionsMedia.produire(ctx.user.uid,ctx.user.role,input)),
  mediaListe: pdgProcedure.query(({ctx})=>productionsMedia.lister(ctx.user.uid)),
  mediaLire: pdgProcedure.input(z.object({id:z.string().uuid()}))
    .query(({input,ctx})=>productionsMedia.lire(input.id,ctx.user.uid)),

  /** Nom, commandes et règles : lisibles par tous, appliquées par le serveur. */
  presentation: publicProcedure.query(() => ({
    nom: NOM_MOTEUR,
    commandes: COMMANDES.filter((c) => c.cote === "public"),
  })),

  /**
   * LOT IA02A — état PUBLIC du service : disponible/dégradé/indisponible,
   * identité MKA.P-MS AI uniquement. Aucun label de fournisseur,
   * aucune variable d'environnement, aucune URL — voir `configStatusDirection`
   * pour la vue détaillée, réservée à la direction.
   */
  configStatus: publicProcedure.input(z.object({domaine:z.enum(["automobile","professionnel","generaliste"])}).optional()).query(({input}) => etatServicePublic(input?.domaine)),
  // The protected workspace has direction-side conversations even for ordinary
  // accounts. Its status must not depend on public aggregate evidence.
  configStatusCompte: protectedProcedure.input(z.object({sessionUserId:z.number().int().positive()}).strict()).query(({ctx,input})=>{
    if(ctx.user.uid!==input.sessionUserId)throw new TRPCError({code:"FORBIDDEN",message:"Session différente."});
    return etatServiceCompte(ctx.user.uid);
  }),


  /**
   * Vue détaillée (fournisseur, variable d'environnement, URL d'obtention de
   * clé) — réservée à la direction (Centre Commandes, Centre Intelligence &
   * Coûts). Les écrans de conversation ne reçoivent que les états génériques
   * via configStatus ou configStatusCompte.
   */
  configStatusDirection: pdgProcedure.query(() => etatConfiguration()),

  /**
   * Domaines d'assistance réellement ouverts au public. La liste sert à
   * l'écran : un domaine fermé n'y figure pas, il n'est pas proposé puis refusé.
   */
  domainesPublics: publicProcedure.input(z.object({portee:z.enum(["plateforme","standalone"])}).optional()).query(async ({input}) => {
    const portee=input?.portee??"plateforme";
    const tous = await domaines();
    return tous
      .filter((d) => d.actif && d.cotes.includes(portee==="standalone"?"standalone":"public") && domainePublicAutorise(d.code,portee))
      .map((d) => ({ code: d.code, libelle: d.libelle, effet: d.effet, limite: d.limite, abonnementRequis:domainePublicPayant(d.code) }));
  }),

  accesPublicPro: protectedProcedure.input(z.object({sessionUserId:z.number().int().positive()})).query(({ctx,input})=>{if(ctx.user.uid!==input.sessionUserId)throw new TRPCError({code:"FORBIDDEN",message:"Session différente."});return accesPublicProfessionnel(ctx.user.uid);}),

  /** Côté public — automobile libre, travail professionnel sur abonnement IA vérifié. */
  assistant: publicProcedure
    .input(
      z.object({
        question: z.string().min(2).max(4000),
        domaine: z.string().max(48).optional(),
        portee: z.enum(["plateforme","standalone"]).optional(),
        guestKey: z.string().uuid().optional(),
        sessionId: z.number().int().positive().nullable().optional(),
        langue: z.string().max(8).optional(),
        countryCode: z.string().max(8).nullable().optional(),
        // Photos jointes (ex. un véhicule à vendre) — même limite que côté
        // direction (provider.ts, 4 images). Un visiteur anonyme (rôle nul)
        // ne débloque aucun outil derrière (politique.ts), seule la vision
        // (lecture d'image) fonctionne pour lui.
        images: z.array(z.string().max(8_000_000)).max(4).optional(),
        photoPiece: z.boolean().optional(),
      }),
    )
    .mutation(({ input, ctx }) =>
      demander({
        question: input.question,
        cote: "public",
        domaine: input.domaine ?? null,
        portee: input.portee,
        sessionId: input.sessionId ?? null,
        userId: ctx.user?.uid ?? null,
        role: ctx.user?.role ?? null,
        visiteur: empreintePublic(ctx.user?.uid,ctx.req.ip,input.portee,input.guestKey),
        langue: input.langue,
        countryCode: input.countryCode ?? null,
        images: input.images,
        photoPiece: input.photoPiece === true && input.images?.length === 1 &&
          /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(input.images[0]),
      }),
    ),

  /**
   * Recherche véhicule dictée ou écrite en langage naturel → critères réels.
   * Public : c'est l'acheteur qui parle. Aucun critère n'est deviné ; ce qui
   * n'a pas été compris est rendu tel quel pour que l'écran le dise.
   */
  interpreterRecherche: publicProcedure
    .input(
      z.object({
        texte: z.string().min(2).max(500),
        pays: z.string().max(4).nullable().optional(),
        langue: z.string().max(8).optional(),
      }),
    )
    .mutation(async ({ input }) => {
      const lecture = await interpreterRechercheVehicule({
        texte: input.texte,
        pays: input.pays ?? null,
        langue: input.langue ?? "fr",
      });
      return { ...lecture, resultats: await compterVehicules(lecture.criteres) };
    }),

  signalerReponse: publicProcedure.input(responseReportInput).mutation(({input,ctx})=>signalerReponseIa(input,{userId:ctx.user?.uid??null,email:ctx.user?.email??null,visitor:empreintePublic(ctx.user?.uid,ctx.req.ip,input.portee,input.guestKey)})),
  lireSignalementReponse: directionProcedure.input(z.object({ticketId:z.number().int().positive()})).mutation(({input,ctx})=>lireSignalementIa(input.ticketId,ctx.user.uid)),

  /** Historique d'une conversation publique (par identifiant de session). */
  filPublic: publicProcedure
    .input(z.object({ sessionId: z.number().int().positive(),portee:z.enum(["plateforme","standalone"]).optional(),guestKey:z.string().uuid().optional() }))
    .query(async ({ input, ctx }) => {
      const visiteur = empreintePublic(ctx.user?.uid,ctx.req.ip,input.portee,input.guestKey);
      const acces = await verifierProprieteConversationPublique(input.sessionId, visiteur);
      if (!acces.ok) {
        throw new TRPCError({
          code: acces.motif === "Conversation introuvable." ? "NOT_FOUND" : "FORBIDDEN",
          message: acces.motif,
        });
      }
      const fil = await messages(input.sessionId);
      // LOT IA02A — motifPublic, jamais motif (détail fournisseur) : cette
      // procédure reste publique, mais l'empreinte de la requête doit être
      // celle qui a créé la session ; un identifiant seul n'accorde rien.
      return fil
        .filter((m) => m.cote === "public")
        .map((m) => ({
          role: m.role,
          contenu: m.contenu,
          ok: m.ok,
          motif: m.motifPublic,
          createdAt: m.createdAt,
        }));
    }),

  // ---------------------------------------------------------------- direction

  /** Vue complète PDG : accès fournisseur réel, moteurs, coûts, commandes, règles. */
  etat: pdgProcedure.query(() => etat()),

  /** Activité réelle d'AL-HOUDOUD·M côté public uniquement (jamais la plateforme entière). */
  activite: pdgProcedure
    .input(z.object({ jours: z.number().int().min(1).max(365).default(30) }).optional())
    .query(({ input }) => activiteAssistant(input?.jours ?? 30)),

  /**
   * Modèles réellement proposables au choix manuel (voir provider.ts,
   * MODELES_SELECTIONNABLES) — jamais la liste brute du compte fournisseur :
   * seulement ceux vérifiés compatibles avec l'appel de fonctions, puisque
   * la conversation en propose toujours. "auto" (sélection automatique
   * actuelle) n'est pas dans cette liste : l'écran l'ajoute lui-même comme
   * option par défaut.
   */
  modelesDisponibles: pdgProcedure.query(() => MODELES_SELECTIONNABLES),

  regles: pdgProcedure.query(() => ({ nom: NOM_MOTEUR, commandes: COMMANDES, regles: REGLES })),

  /** Catalogue complet des domaines d'assistance, avec l'état réel de chaque interrupteur. */
  domaines: pdgProcedure.query(() => domaines()),

  /** Ouverture ou fermeture d'un domaine : décision du PDG seul, datée et motivée. */
  reglerDomaine: pdgProcedure
    .input(
      z.object({
        code: z.string().max(48),
        actif: z.boolean(),
        motif: z.string().max(500).optional(),
      }),
    )
    .mutation(({ input, ctx }) =>
      reglerDomaine({
        code: input.code,
        actif: input.actif,
        motif: input.motif,
        actorId: ctx.user?.uid ?? undefined,
      }),
    ),

  /**
   * Points 124-126 — registre des capacités avec leur état **constaté**.
   * Une capacité sans fournisseur joignable n'est jamais affichée « prête ».
   */
  capacites: pdgProcedure.query(async () => ({
    resume: await resumeCapacites(),
    capacites: await registreCapacites(),
  })),

  /**
   * Point 128 — exécution d'une capacité par le routeur interne. Le PDG choisit
   * la capacité, jamais le fournisseur : le routeur vérifie permission,
   * confidentialité et état constaté avant tout appel.
   */
  executerCapacite: pdgProcedure
    .input(
      z.object({
        capacite: z.enum(
          CAPACITES.map((c) => c.code) as [CodeCapacite, ...CodeCapacite[]],
        ),
        moteur: z.string().min(2).max(64),
        message: z.string().min(2).max(8000),
        systeme: z.string().max(2000).optional(),
        confidentialite: z
          .enum(["publique", "personnelle", "confidentielle"])
          .optional(),
        countryCode: z.string().max(8).nullable().optional(),
      }),
    )
    .mutation(({ input, ctx }) =>
      routerCapacite({
        capacite: input.capacite,
        moteur: input.moteur,
        message: input.message,
        systeme:
          input.systeme ?? "Réponds avec exactitude. Ce que tu ignores, dis-le.",
        role: ctx.user?.role ?? null,
        confidentialite: input.confidentialite,
        countryCode: input.countryCode ?? null,
      }),
    ),

  /**
   * Point 132 — le curseur d'autonomie, domaine par domaine. Il est distinct de
   * la permission du rôle : une capacité peut exister, être permise, et rester
   * volontairement bridée.
   */
  autonomie: pdgProcedure.query(async () => ({
    niveaux: NIVEAUX_AUTONOMIE.map((n) => ({ ...n, portee: PORTEE_NIVEAU[n.niveau] })),
    domaines: await etatAutonomie(),
    journal: await journalAutonomie(60),
  })),

  agentAutonome: pdgProcedure.query(async () => ({
    ...(await etatAgentAutonome()),
    createur: "MKA.P-MS",
    mandat: "Exécuter les demandes authentifiées du PDG dans les permissions, contrats, preuves et séparations de données de la plateforme.",
    capacites: [
      { code: "media_image", libelle: "Photos produit premium", etat: "disponible", detail: "Jusqu'à 4 références privées, création d'un nouveau visuel, revue avant publication." },
      { code: "media_video", libelle: "Vidéo produit", etat: "a_raccorder", detail: "Le fournisseur vidéo n'est pas encore câblé : aucune fausse vidéo ne sera déclarée produite." },
      { code: "redaction", libelle: "Mails, réponses clients et textes", etat: "disponible", detail: "Rédaction dans la conversation ; tout envoi externe reste relu et confirmé." },
      { code: "developpement", libelle: "Analyse, plan, tests et dossier de déploiement", etat: "disponible", detail: "Étapes et preuves réelles dans les missions." },
      { code: "git_deploiement", libelle: "Écriture Git, fusion et déploiement autonomes", etat: "a_raccorder", detail: "Aucun accès GitHub d'écriture n'est configuré dans l'agent interne ; l'approbation de déploiement reste obligatoire." },
    ],
  })),

  reglerAgentAutonome: pdgProcedure
    .input(z.object({ actif: z.boolean() }).strict())
    .mutation(({ input, ctx }) => reglerAgentAutonome({ actif: input.actif, actorId: ctx.user.uid })),

  reglerAutonomie: pdgProcedure
    .input(
      z.object({
        domaine: z.string().min(2).max(48),
        niveau: z.number().int().min(1).max(7),
        motif: z.string().max(2000).default(""),
      }),
    )
    .mutation(({ input, ctx }) =>
      reglerAutonomie({
        domaine: input.domaine,
        niveau: input.niveau,
        motif: input.motif,
        actorId: ctx.user?.uid,
      }),
    ),

  /**
   * Points 130-131 — une mission : un objectif décomposé, exécuté jusqu'à la
   * limite d'autorisation, avec le rapport de ce qui a réellement eu lieu.
   */
  lancerMission: pdgProcedure
    .input(
      z.object({
        objectif: z.string().min(2).max(8000),
        countryCode: z.string().max(8).nullable().optional(),
        pieces: z
          .array(
            z.object({
              type: z.enum(TYPES_PIECE),
              nom: z.string().max(200).optional(),
              texte: z.string().max(200000).optional(),
              source: z.string().max(8000000).optional(),
            }),
          )
          .max(8)
          .optional(),
        fichierIds: z.array(z.number().int().positive()).max(4).optional(),
        /** Dernière mission affichée dans cette conversation : une demande courte (« continue ») la reprend. */
        missionActiveId: z.number().int().positive().nullable().optional(),
        /** Conversation ouverte : le travail s'y poursuit tant que le PDG n'en crée pas une nouvelle. */
        sessionId: z.number().int().positive().nullable().optional(),
        /** Derniers ordres de la conversation (les plus anciens d'abord), pour reconnaître la mission d'une demande courte. */
        contexte: z.array(z.string().max(2000)).max(12).optional(),
        /** Identifiant choisi par l'écran pour relire les étapes pendant l'exécution (progressionMission). */
        suiviId: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/).optional(),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      const suiviId = input.suiviId;
      if (input.sessionId) await exigerProprieteConversation(input.sessionId, ctx.user.uid, ctx.user.role ?? null);
      if (suiviId) ouvrirSuivi(suiviId, ctx.user.uid);
      try {
        const pieces = [...(input.pieces ?? [])];
        for (const id of [...new Set(input.fichierIds ?? [])]) {
          const fichier = await fichiers.lireFichier(id, ctx.user.uid);
          pieces.push({ type: "texte", nom: fichier.resume.nom, texte: fichier.contenuTexte ?? "Document sans texte extractible." });
        }
        return await orchestrer({
          objectif: input.objectif,
          role: ctx.user?.role ?? null,
          actorId: ctx.user?.uid,
          pieces,
          countryCode: input.countryCode ?? null,
          missionActiveId: input.missionActiveId ?? null,
          sessionId: input.sessionId ?? null,
          contexte: input.contexte ?? [],
          onEtape: suiviId ? (evt) => publierEtape(suiviId, evt) : undefined,
        });
      } finally {
        if (suiviId) terminerSuivi(suiviId);
      }
    }),

  /** Étapes de la mission en cours, telles que l'orchestrateur les publie (lisibles uniquement par celui qui l'a lancée). */
  progressionMission: pdgProcedure
    .input(z.object({ suiviId: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/) }))
    .query(({ input, ctx }) => lireSuivi(input.suiviId, ctx.user.uid)),

  missions: pdgProcedure.query(() => listerMissions(60)),

  mission: pdgProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .query(({ input }) => detailMission(input.id)),

  /**
   * Correction de portail (demande PDG, 30/10) : tout compte authentifié,
   * pas seulement admin/super_admin — service.ts choisit la consigne et les
   * outils réellement proposés selon le rôle réel (jamais un champ transmis
   * par l'appelant). Question libre, contexte interne réel seulement pour
   * le rôle direction.
   */
  accesTravail: protectedProcedure.input(z.object({sessionUserId:z.number().int().positive()})).query(async ({ctx,input})=>{if(ctx.user.uid!==input.sessionUserId)throw new TRPCError({code:"FORBIDDEN", message:"Session différente."});return {...await accesDeveloppeur(ctx.user.uid),coffreAutorise:ctx.user.role==="super_admin"||ctx.user.coffreAcces===true};}),
  // Dossiers personnels : compte propriétaire, jamais le Chantier ni ses exécuteurs PDG.
  projetsPersonnels: protectedProcedure.input(z.object({sessionUserId:z.number().int().positive()})).query(({input,ctx})=>{
    if(ctx.user.uid!==input.sessionUserId)throw new TRPCError({code:"FORBIDDEN",message:"Session différente."});
    return projetsPersonnels.mesDossiers(ctx.user.uid);
  }),
  projetPersonnelLire: protectedProcedure.input(z.object({sessionUserId:z.number().int().positive(),id:z.number().int().positive()})).query(({input,ctx})=>{
    if(ctx.user.uid!==input.sessionUserId)throw new TRPCError({code:"FORBIDDEN",message:"Session différente."});
    return projetsPersonnels.ouvrirDossier(ctx.user.uid,input.id);
  }),
  projetPersonnelCreer: protectedProcedure.input(z.object({sessionUserId:z.number().int().positive(),nom:z.string().trim().min(2).max(120),description:z.string().trim().min(2).max(2500),type:z.enum(TYPES_PROJETS_PERSONNELS)}).strict()).mutation(({input,ctx})=>{
    if(ctx.user.uid!==input.sessionUserId||ctx.user.role==="super_admin")throw new TRPCError({code:"FORBIDDEN",message:"Session différente ou espace Direction."});
    return projetsPersonnels.nouveauDossier(ctx.user.uid,input);
  }),
  projetPersonnelPlan: protectedProcedure.input(z.object({sessionUserId:z.number().int().positive(),id:z.number().int().positive(),plan:z.string().max(4000)}).strict()).mutation(({input,ctx})=>{
    if(ctx.user.uid!==input.sessionUserId)throw new TRPCError({code:"FORBIDDEN",message:"Session différente."});
    return projetsPersonnels.enregistrerPlan(ctx.user.uid,input.id,input.plan);
  }),
  projetPersonnelPreparer: protectedProcedure.input(z.object({sessionUserId:z.number().int().positive(),id:z.number().int().positive()}).strict()).mutation(({input,ctx})=>{
    if(ctx.user.uid!==input.sessionUserId)throw new TRPCError({code:"FORBIDDEN",message:"Session différente."});
    return projetsPersonnels.preparerDossier(ctx.user.uid,ctx.user.role,input.id);
  }),
  demander: protectedProcedure
    .input(
      z.object({
        question: z.string().min(2).max(8000),
        sessionUserId: z.number().int().positive().optional(),
        mode: z.enum(["chat","travail"]).optional(),
        langue: z.string().max(8).optional(),
        domaine: z.string().max(48).optional(),
        sessionId: z.number().int().positive().nullable().optional(),
        countryCode: z.string().max(8).nullable().optional(),
        /** Photos/documents joints en data URI — 4 maximum (voir provider.ts). */
        images: z.array(z.string().max(8_000_000)).max(4).optional(),
        /** Fichiers privés du RAG explicitement joints depuis le compositeur. */
        fichierIds: z.array(z.number().int().positive()).max(4).optional(),
        /** Intensité de réflexion souhaitée (voir provider.ts, reasoningEffortPrefere) — jamais un choix de modèle. */
        effort: z.enum(["minimal", "low", "medium", "high"]).optional(),
        /** Choix manuel explicite de modèle (voir provider.ts, MODELES_SELECTIONNABLES) — "auto" ou absent = sélection automatique. */
        modele: z.enum(["auto", ...MODELES_SELECTIONNABLES.map((m) => m.id)] as [string, ...string[]]).optional(),
        /** Identifiant choisi par l'écran pour relire en direct les outils appelés (progressionMission). */
        suiviId: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/).optional(),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      const userId = ctx.user?.uid ?? 0;
      if(input.sessionUserId!==undefined&&input.sessionUserId!==userId)throw new TRPCError({code:"FORBIDDEN",message:"Session différente."});
      if (input.sessionId) await exigerProprieteConversation(input.sessionId, userId, ctx.user?.role ?? null);
      const suiviId = ctx.user.role === "super_admin" ? input.suiviId : undefined;
      if (suiviId) ouvrirSuivi(suiviId, userId);
      try {
      return await demander({
        question: input.question,
        cote: "direction",
        langue: input.langue,
        domaine: input.domaine ?? null,
        sessionId: input.sessionId ?? null,
        userId: ctx.user?.uid ?? null,
        role: ctx.user?.role ?? null,
        countryCode: input.countryCode ?? null,
        images: input.images,
        fichierIds: input.fichierIds,
        effort: input.effort,
        modele: ctx.user.role === "super_admin" ? input.modele : undefined,
        mode: input.mode,
        onOutil: suiviId ? (a) => publierEtape(suiviId, etapeOutil(a)) : undefined,
      });
      } finally {
        if (suiviId) terminerSuivi(suiviId);
      }
    }),

  enregistrerEchangeVocal: pdgProcedure.input(z.object({
    question: z.string().min(1).max(8000),
    reponse: z.string().min(1).max(20_000),
    sessionId: z.number().int().positive().nullable().optional(),
    langue: z.string().max(16).optional(),
  }).strict()).mutation(async ({ input, ctx }) => {
    const userId = ctx.user?.uid ?? 0;
    if (input.sessionId) await exigerProprieteConversation(input.sessionId, userId, ctx.user?.role ?? null);
    return enregistrerEchangeVocal({ ...input, userId });
  }),

  conversations: protectedProcedure
    .input(z.object({ cote: z.enum(["direction", "public"]).default("direction") }).optional())
    .query(({ input, ctx }) =>
      sessions(ctx.user.role === "super_admin" ? (input?.cote ?? "direction") : "direction", 40, ctx.user.uid),
    ),

  fil: protectedProcedure
    .input(z.object({ sessionId: z.number().int().positive() }))
    .query(async ({ input, ctx }) => {
      await exigerProprieteConversation(input.sessionId, ctx.user?.uid ?? 0, ctx.user?.role ?? null);
      const lignes = await messages(input.sessionId);
      if (ctx.user.role === "super_admin") return lignes;
      // Hors PDG : le contexte enregistré (connaissances, mémoire injectées,
      // y compris avant la séparation des mémoires) ne ressort jamais ; seule
      // la trace des outils appelés reste, pour afficher les étapes.
      return lignes.map((m) => ({
        ...m,
        motif: m.motifPublic,
        fournisseur: null,
        modele: null,
        contexte: tracesCompteVisibles(m.contexte ?? []),
      }));
    }),

  renommerConversation: protectedProcedure
    .input(z.object({ sessionId: z.number().int().positive(), titre: z.string().min(1).max(180) }))
    .mutation(async ({ input, ctx }) => {
      await exigerProprieteConversation(input.sessionId, ctx.user?.uid ?? 0, ctx.user?.role ?? null);
      return renommerConversation(input.sessionId, input.titre);
    }),

  supprimerConversation: protectedProcedure
    .input(z.object({ sessionId: z.number().int().positive() }))
    .mutation(async ({ input, ctx }) => {
      await exigerProprieteConversation(input.sessionId, ctx.user?.uid ?? 0, ctx.user?.role ?? null);
      return supprimerConversation(input.sessionId);
    }),

  /** Ouvre un dossier de développement traçable (Centre de Commandes). */
  proposer: pdgProcedure
    .input(
      z.object({
        besoin: z.string().min(10).max(4000),
        sessionId: z.number().int().positive().nullable().optional(),
        countryCode: z.string().max(8).nullable().optional(),
      }),
    )
    .mutation(({ input, ctx }) =>
      proposer({
        besoin: input.besoin,
        actorId: ctx.user?.uid,
        sessionId: input.sessionId ?? null,
        countryCode: input.countryCode ?? null,
      }),
    ),

  /** Écrit réellement le code du correctif. Proposition, jamais application. */
  coder: pdgProcedure
    .input(
      z.object({
        devRequestId: z.number().int().positive(),
        consigne: z.string().max(4000).optional(),
        sessionId: z.number().int().positive().nullable().optional(),
      }),
    )
    .mutation(({ input, ctx }) =>
      coder({
        devRequestId: input.devRequestId,
        consigne: input.consigne,
        actorId: ctx.user?.uid,
        sessionId: input.sessionId ?? null,
      }),
    ),

  /**
   * Point 134 — état de la mémoire, catégorie par catégorie. Un détenteur qui
   * ne répond pas est rendu « non mesuré », jamais « vide ».
   */
  memoire: pdgProcedure.query(async () => ({
    categories: CATEGORIES_MEMOIRE,
    cycles: CYCLES,
    etat: await etatMemoire(),
  })),

  memoireLister: pdgProcedure
    .input(
      z.object({
        categorie: z.string().max(32),
        cycle: z.enum(CYCLES).optional(),
        limit: z.number().int().min(1).max(200).default(60),
      }),
    )
    .query(({ input, ctx }) =>
      listerMemoire(input.categorie, { id: ctx.user.uid, role: ctx.user.role }, input.cycle, input.limit),
    ),

  memoireRechercher: pdgProcedure
    .input(z.object({ q: z.string().min(2).max(200), limit: z.number().int().min(1).max(100).default(40) }))
    .query(({ input, ctx }) =>
      rechercherMemoire(input.q, { id: ctx.user.uid, role: ctx.user.role }, input.limit),
    ),

  memoireEcrire: pdgProcedure
    .input(
      z.object({
        categorie: z.string().max(32),
        titre: z.string().min(2).max(240),
        contenu: z.string().min(1).max(200000),
        cle: z.string().max(200).optional(),
        countryCode: z.string().max(8).nullable().optional(),
        /** Promotion explicite en mémoire partagée — réservée au PDG, jamais le défaut. */
        portee: z.enum(PORTEES).optional(),
      }),
    )
    .mutation(({ input, ctx }) =>
      ecrireMemoire({
        categorie: input.categorie,
        titre: input.titre,
        contenu: input.contenu,
        cle: input.cle,
        countryCode: input.countryCode ?? null,
        source: "direction",
        appelant: { id: ctx.user.uid, role: ctx.user.role },
        portee: input.portee,
      }),
    ),

  memoireArchiver: pdgProcedure
    .input(z.object({ jours: z.number().int().min(7).max(3650).default(120) }).optional())
    .mutation(({ input }) => archiver(input?.jours ?? 120)),

  /** Point 139 — expériences retenues, les récurrentes en tête. */
  experiences: pdgProcedure
    .input(z.object({ limit: z.number().int().min(1).max(200).default(60) }).optional())
    .query(({ input }) => listerExperiences(input?.limit ?? 60)),

  /** Points 136-137 — audit de connexion de tous les moteurs, sans exception. */
  auditMoteurs: pdgProcedure.query(async () => ({
    exigences: EXIGENCES,
    ...(await auditMoteurs()),
  })),

  moteur: pdgProcedure
    .input(z.object({ nom: z.string().max(64) }))
    .query(async ({ input }) => ({
      moteur: await detailMoteur(input.nom),
      journal: await journalSante(input.nom, 30),
    })),

  appelsMoteurs: pdgProcedure
    .input(z.object({ limit: z.number().int().min(1).max(200).default(50) }).optional())
    .query(({ input }) => appelsRecents(input?.limit ?? 50)),

  /** Journal des commandes passées depuis Intelligence. */
  actions: pdgProcedure
    .input(z.object({ limit: z.number().int().min(1).max(200).default(60) }).optional())
    .query(({ input }) => actions(input?.limit ?? 60)),

  /** Point 145 — les dix-neuf actions de direction, avec leur disponibilité réelle. */
  pilotage: pdgProcedure.query(({ ctx }) => tableauDeBord(ctx.user?.role ?? null)),

  executerAction: pdgProcedure
    .input(
      z.object({
        code: z.enum(CODES_ACTION),
        argument: z.string().max(400).optional(),
        motif: z.string().max(600).optional(),
        phrase: z.string().max(200).optional(),
      }),
    )
    .mutation(({ input, ctx }) =>
      executerAction({
        code: input.code,
        argument: input.argument,
        motif: input.motif,
        phrase: input.phrase,
        role: ctx.user?.role ?? null,
        actorId: ctx.user?.uid ?? 0,
      }),
    ),

  journalActions: pdgProcedure
    .input(z.object({ limit: z.number().int().min(1).max(200).default(80) }).optional())
    .query(({ input }) => journalActions(input?.limit ?? 80)),

  /** Point 146 — permissions techniques disponibles, et ce qui est réellement attribué. */
  permissions: pdgProcedure.query(() => tableauPermissions()),

  attribuerPermissions: pdgProcedure
    .input(
      z.object({
        portee: z.enum(["role", "moteur"]),
        cible: z.string().min(1).max(64),
        permissions: z.array(z.string().max(24)).max(20),
        motif: z.string().min(3).max(600),
      }),
    )
    .mutation(({ input, ctx }) =>
      attribuerPermissions({ ...input, actorId: ctx.user?.uid }),
    ),

  journalPermissions: pdgProcedure
    .input(z.object({ limit: z.number().int().min(1).max(200).default(60) }).optional())
    .query(({ input }) => journalPermissions(input?.limit ?? 60)),

  /** Points 147-148 — usage réel par fournisseur et évaluation permanente. */
  evaluation: pdgProcedure
    .input(z.object({ jours: z.number().int().min(1).max(365).default(30) }).optional())
    .query(async ({ input }) => ({
      criteres: CRITERES,
      libelles: LIBELLE_CRITERE,
      ...(await evaluation(input?.jours ?? 30)),
    })),

  appels: pdgProcedure
    .input(z.object({ limit: z.number().int().min(1).max(200).default(40) }).optional())
    .query(({ input }) => derniersAppels(input?.limit ?? 40)),

  noterAppel: pdgProcedure
    .input(z.object({ appelId: z.number().int().positive(), note: z.number().int().min(1).max(5) }))
    .mutation(({ input, ctx }) => noterAppel({ ...input, actorId: ctx.user?.uid })),

  /** Point 149 — mode shadow : comparaisons, paliers et preuves. */
  shadow: pdgProcedure.query(async () => ({
    paliers: PALIERS,
    capacites: await etatShadow(),
    resume: await resumeShadow(),
  })),

  reglerShadow: pdgProcedure
    .input(
      z.object({
        capacite: z.string().min(1).max(32),
        candidat: z.string().max(48).optional(),
        actif: z.boolean().optional(),
        part: z.number().int().min(0).max(100).optional(),
        motif: z.string().min(3).max(600),
      }),
    )
    .mutation(({ input, ctx }) => reglerShadow({ ...input, actorId: ctx.user?.uid })),

  comparaisonsShadow: pdgProcedure
    .input(z.object({ limit: z.number().int().min(1).max(200).default(60) }).optional())
    .query(({ input }) => comparaisonsShadow(input?.limit ?? 60)),

  detachementFournisseur: pdgProcedure
    .input(z.object({ capacite: z.string().min(1).max(32) }))
    .query(({ input }) => detachementPossible(input.capacite)),

  /**
   * Toutes les fonctionnalités du fournisseur, construites au maximum. Celles
   * qui n'ont pas été demandées restent éteintes : c'est le propriétaire qui
   * les allume, une par une.
   */
  fonctions: pdgProcedure.query(async () => ({
    catalogue: FONCTIONS,
    fonctions: await etatFonctions(),
    resume: await resumeFonctions(),
  })),

  /** Dernières preuves des tests réels des capacités du fournisseur de modèles (jamais de clé ni de message brut). */
  sondeEtat: pdgProcedure.query(async () => ({ capacites: await lirePreuves() })),

  /**
   * Lance la sonde : un vrai appel par capacité, sur le point d'entrée exact et le modèle exact. Les essais
   * coûteux (génération d'image) ne partent que sur demande explicite.
   */
  sondeLancer: pdgProcedure
    .input(z.object({ inclureCouteux: z.boolean().default(false) }).strict())
    .mutation(async ({ input }) => {
      const r = await lancerSonde({ inclureCouteux: input.inclureCouteux });
      if (!r.ok && r.capacites.length === 0) {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Clé du fournisseur absente du serveur : aucune capacité n'a pu être testée." });
      }
      return { ok: r.ok, httpListe: r.httpListe, nombreModeles: r.modelesDuProjet.length, capacites: r.capacites };
    }),

  /** Mémoire par le sens : fonctionnalité allumée ou non, et combien de souvenirs/connaissances ont une empreinte. */
  empreintesEtat: pdgProcedure.query(() => etatEmpreintes()),

  /** Reprise de l'existant : indexe un lot de souvenirs et de connaissances encore sans empreinte. */
  empreintesReindexer: pdgProcedure.mutation(async () => {
    if (!(await etatEmpreintes()).active) {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Activez d'abord la fonctionnalité « Recherche par le sens » : rien n'est calculé tant qu'elle est éteinte." });
    }
    return reindexerUnLot(96);
  }),

  reglerFonction: pdgProcedure
    .input(
      z.object({
        fonction: z.string().min(1).max(48),
        active: z.boolean(),
        motif: z.string().max(600).default(""),
      }),
    )
    .mutation(({ input, ctx }) => reglerFonction({ ...input, actorId: ctx.user?.uid })),

  reglerToutesFonctions: pdgProcedure
    .input(
      z.object({
        active: z.boolean(),
        motif: z.string().max(600).default(""),
      }),
    )
    .mutation(({ input, ctx }) => reglerToutesFonctions({ ...input, actorId: ctx.user?.uid })),

  /**
   * Approbateurs de déploiement — désignation nominative (jamais un rôle
   * entier) : le propriétaire choisit qui peut donner le feu vert à une mise
   * en production. Cette application ne déploie jamais elle-même.
   */
  approbateursDeploiement: pdgProcedure.query(() => listerApprobateurs()),

  rechercherCandidatApprobateur: pdgProcedure
    .input(z.object({ q: z.string().min(2).max(120) }))
    .query(({ input }) => rechercherCandidatsApprobateurs(input.q)),

  designerApprobateurDeploiement: pdgProcedure
    .input(z.object({ userId: z.number().int().positive(), motif: z.string().max(600) }))
    .mutation(({ input, ctx }) => designerApprobateur({ ...input, actorId: ctx.user?.uid })),

  retirerApprobateurDeploiement: pdgProcedure
    .input(z.object({ userId: z.number().int().positive() }))
    .mutation(({ input, ctx }) => retirerApprobateur({ ...input, actorId: ctx.user?.uid })),

  /**
   * Coffre de secrets, partagé entre le PDG et chaque employé qu'il a
   * explicitement habilité (users.coffreAcces). Aucune procédure ne renvoie
   * jamais une valeur : la lecture ne rend que des métadonnées masquées, le
   * contenu est en écriture seule, et seul le code serveur d'un outil précis
   * peut le déchiffrer (chaque usage est journalisé). Les quatre mutations
   * exigent en plus le code secret du COMPTE APPELANT (pas celui du PDG) :
   * 7 chiffres pour le PDG, 6 pour un employé habilité.
   */
  coffreEtat: coffreProcedure.query(async () => etatCoffre(await proprietaireCoffre())),

  coffreSecrets: coffreProcedure.query(async () => listerSecretsCoffre(await proprietaireCoffre())),

  coffreJournal: coffreProcedure.query(async () => journalCoffre(await proprietaireCoffre(), 50)),

  /** Code secret de CE compte : jamais celui d'un autre, jamais le même pour tous. */
  coffreCodeEtat: coffreProcedure.query(async ({ ctx }) => ({
    ...(await etatCodeCoffre(ctx.user.uid)),
    longueurRequise: longueurCodeRequiseCoffre(ctx.user.role),
  })),

  coffreCodeDefinir: coffreProcedure
    .input(z.object({ code: z.string().regex(/^\d{6,7}$/, "6 ou 7 chiffres") }))
    .mutation(async ({ input, ctx }) => {
      const resultat = await definirCodeCoffre({ userId: ctx.user.uid, role: ctx.user.role, code: input.code });
      if (!resultat.ok) throw new TRPCError({ code: "BAD_REQUEST", message: resultat.detail });
      return resultat;
    }),

  coffreAjouter: coffreProcedure
    .input(
      z.object({
        nom: z.string().trim().min(2).max(120),
        service: z.string().trim().max(120).default(""),
        contenu: contenuSecretSchema,
        codeSecret: z.string().min(1).max(10),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      await exigerCodeCoffre(ctx.user.uid, input.codeSecret);
      const { codeSecret, ...reste } = input;
      return ajouterSecretCoffre({ ownerId: await proprietaireCoffre(), ...reste });
    }),

  coffreRemplacer: coffreProcedure
    .input(z.object({ id: z.number().int().positive(), contenu: contenuSecretSchema, codeSecret: z.string().min(1).max(10) }))
    .mutation(async ({ input, ctx }) => {
      await exigerCodeCoffre(ctx.user.uid, input.codeSecret);
      const { codeSecret, ...reste } = input;
      return remplacerSecretCoffre({ ownerId: await proprietaireCoffre(), ...reste });
    }),

  /** Renomme un secret ou change son service ; la valeur chiffrée n'est ni lue ni modifiée. */
  coffreModifier: coffreProcedure
    .input(z.object({ id: z.number().int().positive(), nom: z.string().trim().min(2).max(120), service: z.string().trim().max(120).default(""), codeSecret: z.string().min(1).max(10) }))
    .mutation(async ({ input, ctx }) => {
      await exigerCodeCoffre(ctx.user.uid, input.codeSecret);
      const { codeSecret, ...reste } = input;
      return modifierSecretCoffre({ ownerId: await proprietaireCoffre(), ...reste });
    }),

  coffreSupprimer: coffreProcedure
    .input(z.object({ id: z.number().int().positive(), codeSecret: z.string().min(1).max(10) }))
    .mutation(async ({ input, ctx }) => {
      await exigerCodeCoffre(ctx.user.uid, input.codeSecret);
      return supprimerSecretCoffre({ ownerId: await proprietaireCoffre(), id: input.id });
    }),

  /**
   * Mission "Activation dans tous les comptes" — coffre personnel de connexions aux sites
   * internet (type « identifiants » : nom du site, adresse, identifiant, mot de passe), un
   * par compte authentifié (ownerId = ctx.user.uid, jamais le coffre d'entreprise du PDG ci-
   * dessus). Même moteur de chiffrement (coffre.ts), même cloisonnement par ownerId déjà
   * testé en Mission 2.2 — aucune nouvelle table, aucun nouveau schéma de chiffrement.
   */
  connexionsEtat: protectedProcedure.query(({ ctx }) => etatCoffre(ctx.user.uid)),

  connexionsListe: protectedProcedure.query(({ ctx }) => listerSecretsCoffre(ctx.user.uid)),

  connexionsCodeEtat: protectedProcedure.query(async ({ ctx }) => ({
    ...(await etatCodeCoffre(ctx.user.uid)),
    longueurRequise: longueurCodeRequiseCoffre(ctx.user.role),
  })),

  connexionsCodeDefinir: protectedProcedure
    .input(z.object({ code: z.string().regex(/^\d{6,7}$/, "6 ou 7 chiffres") }))
    .mutation(async ({ input, ctx }) => {
      const resultat = await definirCodeCoffre({ userId: ctx.user.uid, role: ctx.user.role, code: input.code });
      if (!resultat.ok) throw new TRPCError({ code: "BAD_REQUEST", message: resultat.detail });
      return resultat;
    }),

  connexionsAjouter: protectedProcedure
    .input(
      z.object({
        nom: z.string().trim().min(2).max(120),
        service: z.string().trim().max(120).default(""),
        contenu: contenuSecretSchema,
        codeSecret: z.string().min(1).max(10),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      await exigerCodeCoffre(ctx.user.uid, input.codeSecret);
      const { codeSecret, ...reste } = input;
      return ajouterSecretCoffre({ ownerId: ctx.user.uid, ...reste });
    }),

  connexionsRemplacer: protectedProcedure
    .input(z.object({ id: z.number().int().positive(), contenu: contenuSecretSchema, codeSecret: z.string().min(1).max(10) }))
    .mutation(async ({ input, ctx }) => {
      await exigerCodeCoffre(ctx.user.uid, input.codeSecret);
      const { codeSecret, ...reste } = input;
      return remplacerSecretCoffre({ ownerId: ctx.user.uid, ...reste });
    }),

  connexionsModifier: protectedProcedure
    .input(z.object({ id: z.number().int().positive(), nom: z.string().trim().min(2).max(120), service: z.string().trim().max(120).default(""), codeSecret: z.string().min(1).max(10) }))
    .mutation(async ({ input, ctx }) => {
      await exigerCodeCoffre(ctx.user.uid, input.codeSecret);
      const { codeSecret, ...reste } = input;
      return modifierSecretCoffre({ ownerId: ctx.user.uid, ...reste });
    }),

  connexionsSupprimer: protectedProcedure
    .input(z.object({ id: z.number().int().positive(), codeSecret: z.string().min(1).max(10) }))
    .mutation(async ({ input, ctx }) => {
      await exigerCodeCoffre(ctx.user.uid, input.codeSecret);
      return supprimerSecretCoffre({ ownerId: ctx.user.uid, id: input.id });
    }),

  /**
   * IA centrale PDG — demandes non résolues (regroupées, jamais le journal brut) : voir
   * demandes-non-resolues.ts. `gravite` filtre optionnellement sur "lacune"/"technique"/"politique".
   */
  demandesNonResoluesListe: pdgProcedure
    .input(z.object({ gravite: z.enum(["lacune", "technique", "politique"]).optional() }).optional())
    .query(({ input }) => listerDemandesNonResolues(input?.gravite)),

  demandesNonResoluesAnnoter: pdgProcedure
    .input(z.object({ signature: z.string().min(1).max(160), statut: z.enum(STATUTS_DEMANDE), note: z.string().max(4000).default("") }))
    .mutation(({ input, ctx }) => annoterDemande({ ...input, actorId: ctx.user.uid ?? null })),

  /** Demandes de déploiement en attente de LA personne connectée (jamais un rôle). */
  deploiementsEnAttente: protectedProcedure.query(({ ctx }) => {
    if (!ctx.user?.uid) return [];
    return deploiementsEnAttentePour(ctx.user.uid);
  }),

  historiqueDeploiements: pdgProcedure
    .input(z.object({ limit: z.number().int().min(1).max(200).default(40) }).optional())
    .query(({ input }) => listerHistoriqueDeploiements(input?.limit ?? 40)),

  approuverDeploiement: protectedProcedure
    .input(z.object({ id: z.number().int().positive(), motif: z.string().max(2000).default("") }))
    .mutation(({ input, ctx }) => {
      if (!ctx.user?.uid) throw new TRPCError({ code: "UNAUTHORIZED" });
      return approuverDeploiementSvc({ id: input.id, approuveParId: ctx.user.uid, motif: input.motif });
    }),

  refuserDeploiement: protectedProcedure
    .input(z.object({ id: z.number().int().positive(), motif: z.string().max(2000).default("") }))
    .mutation(({ input, ctx }) => {
      if (!ctx.user?.uid) throw new TRPCError({ code: "UNAUTHORIZED" });
      return refuserDeploiementSvc({ id: input.id, approuveParId: ctx.user.uid, motif: input.motif });
    }),

  /** Constate l'état réel côté Railway — n'appelle jamais un déploiement. */
  verifierPublicationDeploiement: protectedProcedure
    .input(z.object({ id: z.number().int().positive(), deploymentId:z.string().max(64).optional() }))
    .mutation(({ input,ctx }) => verifierPublicationDeploiementSvc({ ...input,actorId:ctx.user.uid,role:ctx.user.role })),

  /** Point 150 — plan de détachement des fournisseurs, étape par étape. */
  planAutonomie: pdgProcedure
    .input(z.object({ cibleMois: z.number().int().min(1).max(36).default(5) }).optional())
    .query(async ({ input }) => ({
      leviers: levierAutonomie(),
      ...(await planAutonomie(input?.cibleMois ?? 5)),
    })),

  marquerEtape: pdgProcedure
    .input(
      z.object({
        etape: z.string().min(1).max(48),
        statut: z.enum(["attente", "en_cours", "atteinte", "abandonnee"]),
        motif: z.string().max(600).default(""),
      }),
    )
    .mutation(({ input, ctx }) => marquerEtape({ ...input, actorId: ctx.user?.uid })),

  /** Point 151 — plateforme développeur : clés bornées, révocables, tracées. */
  developpeur: pdgProcedure.query(async () => ({
    contrat: contratDeveloppeur(),
    cles: await listerCles(),
    journal: await journalDeveloppeur(40),
  })),

  creerCleDeveloppeur: pdgProcedure
    .input(
      z.object({
        nom: z.string().min(3).max(80),
        portee: z.array(z.string().max(32)).min(1).max(20),
        role: z.string().min(1).max(24),
        quotaJour: z.number().int().min(0).max(1_000_000).default(0),
        motif: z.string().max(600).default(""),
      }),
    )
    .mutation(({ input, ctx }) => creerCle({ ...input, actorId: ctx.user?.uid })),

  reglerCleDeveloppeur: pdgProcedure
    .input(
      z.object({
        id: z.number().int().positive(),
        active: z.boolean().optional(),
        quotaJour: z.number().int().min(0).max(1_000_000).optional(),
        portee: z.array(z.string().max(32)).max(20).optional(),
        motif: z.string().max(600).default(""),
      }),
    )
    .mutation(({ input, ctx }) => reglerCle({ ...input, actorId: ctx.user?.uid })),

  revoquerCleDeveloppeur: pdgProcedure
    .input(z.object({ id: z.number().int().positive(), motif: z.string().max(600).default("") }))
    .mutation(({ input, ctx }) => revoquerCle({ ...input, actorId: ctx.user?.uid })),

  // ------------------------------------------------------- Chantier de développement
  //
  // Construit un petit projet (site vitrine…) de bout en bout à partir d'une
  // demande en langage naturel : Project Engine, File System Tools, boucle
  // d'outils (build, test, correction), Preview Engine. Réservé au PDG, comme
  // le reste du côté direction — c'est MKA.P-MS AI elle-même qui agit.

  chantierProjets: pdgProcedure
    .input(z.object({ limit: z.number().int().min(1).max(100).default(40) }).optional())
    .query(({ input, ctx }) => mesProjetsChantier(ctx.user?.uid ?? 0, input?.limit ?? 40)),

  chantierProjet: pdgProcedure
    .input(z.object({ projetId: z.number().int().positive() }))
    .query(async ({ input, ctx }) => {
      const projet = await ouvrirProjetChantier(input.projetId, ctx.user?.uid ?? 0);
      if (!projet) return { projet: null, arborescence: [], apercu: null };
      const [arborescence, apercu] = await Promise.all([
        arborescenceChantier(projet.workspacePath),
        statutApercuChantier(projet.id),
      ]);
      return { projet, arborescence, apercu };
    }),

  /** Demande en langage naturel : comprendre, planifier, créer/modifier, installer, construire, tester, corriger, prévisualiser — réellement. */
  chantierDemander: pdgProcedure
    .input(
      z.object({
        message: z.string().min(2).max(8000),
        projetId: z.number().int().positive().nullable().optional(),
        sessionId: z.number().int().positive().nullable().optional(),
        countryCode: z.string().max(8).nullable().optional(),
        maxIterations: z.number().int().min(1).max(40).optional(),
      }),
    )
    .mutation(({ input, ctx }) =>
      demanderChantier({
        message: input.message,
        actorId: ctx.user?.uid ?? 0,
        role: ctx.user?.role ?? null,
        projetId: input.projetId ?? null,
        sessionId: input.sessionId ?? null,
        countryCode: input.countryCode ?? null,
        maxIterations: input.maxIterations,
      }),
    ),

  /** Vérification directe (sans repasser par le modèle) que l'aperçu d'un projet répond réellement. */
  chantierApercu: pdgProcedure
    .input(z.object({ projetId: z.number().int().positive() }))
    .query(async ({ input, ctx }) => {
      const projet = await ouvrirProjetChantier(input.projetId, ctx.user?.uid ?? 0);
      if (!projet) return { statut: "arrete" as const, url: null, port: null, mode: null, motif: "Projet introuvable.", reponseVerifiee: null };
      const etat = await statutApercuChantier(projet.id);
      const reponseVerifiee = etat.statut === "en_cours" ? await verifierReponseApercuChantier(projet.id) : null;
      return { ...etat, reponseVerifiee };
    }),

  // ------------------------------------------------------- LOT IA01 — Universe Registry / Context Engine
  //
  // Cartographie complète de la plateforme (Universe Registry) et résolution
  // de contexte (Context Engine) — lot de connexion, ne reconstruit aucun
  // moteur métier. Voir server/intelligences/univers/ et contexte/.

  /** Cartographie complète : tous les univers, leur statut de connexion Intelligence réel. */
  universRegistre: pdgProcedure.query(() => registreUnivers()),

  universDetail: pdgProcedure
    .input(z.object({ universeId: z.string().min(1).max(64) }))
    .query(({ input }) => universDetail(input.universeId)),

  /** Rapport « Intelligence Coverage » (point 20 du chantier maître). */
  couvertureIntelligence: pdgProcedure.query(() => rapportCouverture()),

  /**
   * Context Engine — résout en un appel qui est l'utilisateur, dans quel
   * univers/pays/projet il se trouve. Ouvert à tout compte authentifié (pas
   * seulement PDG) : c'est le socle destiné à terme à l'assistant embarqué
   * public, pas seulement au côté direction.
   */
  contexte: protectedProcedure
    .input(
      z.object({
        route: z.string().max(300).optional(),
        application: z.string().max(32).optional(),
        sessionId: z.number().int().positive().nullable().optional(),
        countryCode: z.string().max(8).nullable().optional(),
      }),
    )
    .query(async ({ input, ctx }) => {
      if(input.sessionId) await exigerProprieteConversation(input.sessionId,ctx.user.uid,ctx.user.role);
      const contexte=await resoudreContexte({
        userId: ctx.user?.uid ?? null,
        role: ctx.user?.role ?? null,
        application: input.application ?? null,
        route: input.route ?? null,
        sessionId: input.sessionId ?? null,
        countryCode: input.countryCode ?? null,
      });
      if(ctx.user.role==="super_admin")return contexte;
      return {...contexte,univers:{resolu:null,motif:"Contexte personnel."},projetActif:null,memoireProjetActif:[],moteursDisponibles:[],outilsDisponibles:[]};
    }),

  // ------------------------------------------------------- Gouvernance (règles permanentes, clôture LOT IA02B)
  //
  // Registre de versions par application, Settings Registry, audit global
  // semestriel — voir server/governance/. Ajouté à la clôture d'IA02B comme
  // règle transversale permanente, pas comme un lot métier séparé.

  /** Point 1 — chaque application déclarée avec sa dernière release réelle. */
  gouvernanceVersions: pdgProcedure.query(() => registreVersions()),

  gouvernanceHistoriqueVersions: pdgProcedure
    .input(z.object({ appId: z.string().min(1).max(64), limit: z.number().int().min(1).max(200).default(40) }).optional())
    .query(({ input }) => (input?.appId ? historiqueVersions(input.appId, input.limit ?? 40) : [])),

  /** Consigne une release réelle. N'augmente jamais toutes les applications aveuglément (choix explicite de l'appelant). */
  gouvernanceEnregistrerRelease: pdgProcedure
    .input(
      z.object({
        appId: z.string().min(1).max(64),
        currentVersion: z.string().max(24).optional(),
        buildNumber: z.number().int().min(0).optional(),
        releaseReason: z.string().min(3).max(600),
        affectedModules: z.array(z.string().max(80)).max(50).optional(),
        engineChanges: z.array(z.string().max(120)).max(50).optional(),
        apiChanges: z.array(z.string().max(120)).max(50).optional(),
        intelligenceChanges: z.array(z.string().max(120)).max(50).optional(),
        databaseMigrations: z.array(z.string().max(120)).max(50).optional(),
        compatibilityStatus: z.enum(["compatible", "compatible_avec_reserve", "incompatible", "non_evaluee"]).optional(),
        releaseNotes: z.string().max(4000).optional(),
      }),
    )
    .mutation(({ input, ctx }) => enregistrerRelease({ ...input, actorId: ctx.user?.uid ?? null })),

  /** Point 3 — Settings Registry : catalogue progressif, jamais fictif. */
  gouvernanceReglages: pdgProcedure.query(() => ({ registre: SETTINGS_REGISTRY, resume: resumeReglages() })),

  /** Point 2 — dernier audit réel, prochaine échéance calculée, historique. */
  gouvernanceAudit: pdgProcedure.query(async () => ({
    dernier: await dernierAudit(),
    prochaine: await prochaineEcheance(),
    historique: await historiqueAudits(20),
  })),

  /** Déclenche réellement les contrôles (semestriel ou hors cycle — faille, API cassée, panne fournisseur…). */
  gouvernanceDeclencherAudit: pdgProcedure
    .input(z.object({ type: z.enum(["semestriel", "urgence"]).default("semestriel"), motif: z.string().min(3).max(600) }))
    .mutation(({ input, ctx }) => declencherAudit({ type: input.type, motif: input.motif, actorId: ctx.user?.uid ?? null })),

  // ------------------------------------------------------- Provider Registry (LOT IA02D)
  //
  // Direction → Intelligence → Dependencies (point 14). Vue strictement
  // interne : détail fournisseur explicitement autorisé ici, voir
  // server/governance/dependencies.ts.

  dependancesRegistre: pdgProcedure.query(() => registreDependances()),

  dependanceDetail: pdgProcedure
    .input(z.object({ providerId: z.string().min(1).max(48) }))
    .query(({ input }) => detailDependance(input.providerId)),

  dependancesCouverture: pdgProcedure.query(() => couvertureDependances()),

  dependancesAlertes: pdgProcedure.query(() => alertesMigration()),

  // ── LOT IA02F — Mémoire, fichiers, recherche et RAG ──────────────────────
  // Demande PDG (30/10, correction de portail) : /intelligence n'est plus
  // réservé au PDG (client/src/pages/intelligence/index.tsx) — ces procédures
  // passent donc à protectedProcedure. Déjà sûr avant même ce changement :
  // le paramètre `userId` n'est jamais lu depuis l'entrée, toujours
  // `ctx.user.uid` (l'appelant réel) — même logique que
  // verifierProprieteConversation ci-dessus. Chaque compte n'a donc jamais
  // vu, et ne voit toujours, que sa propre mémoire/ses propres fichiers.

  memoireUtilisateurListe: protectedProcedure
    .input(z.object({ categorie: z.string().max(48).optional() }).optional())
    .query(({ input, ctx }) => memoireUtilisateur.lister(ctx.user.uid, input?.categorie)),

  memoireUtilisateurEcrire: protectedProcedure
    .input(
      z.object({
        categorie: z.string().max(48),
        cle: z.string().min(1).max(160),
        contenu: z.string().min(1).max(8000),
        source: z.enum(["utilisateur", "deduit", "import"]).optional(),
        confiance: z.enum(["haute", "moyenne", "faible"]).optional(),
        visibilite: z.enum(["prive", "projet", "entreprise"]).optional(),
        retentionJours: z.number().int().min(1).max(3650).nullable().optional(),
      }),
    )
    .mutation(({ input, ctx }) => memoireUtilisateur.ecrire({ ...input, userId: ctx.user.uid, actorId: ctx.user.uid })),

  memoireUtilisateurModifier: protectedProcedure
    .input(z.object({ id: z.number().int(), contenu: z.string().max(8000).optional(), visibilite: z.string().max(24).optional(), confiance: z.string().max(16).optional() }))
    .mutation(({ input, ctx }) => memoireUtilisateur.modifier({ ...input, userId: ctx.user.uid })),

  memoireUtilisateurSupprimer: protectedProcedure
    .input(z.object({ id: z.number().int() }))
    .mutation(({ input, ctx }) => memoireUtilisateur.supprimer(input.id, ctx.user.uid).then(() => ({ ok: true }))),

  memoireProjetLire: protectedProcedure
    .input(z.object({ projetId: z.number().int(), type: z.string().max(24).optional() }))
    .query(({ input, ctx }) => memoireProjet.lire(input.projetId, ctx.user.uid, input.type as never)),

  memoireProjetEcrire: protectedProcedure
    .input(
      z.object({
        projetId: z.number().int(),
        type: z.enum(memoireProjet.TYPES_MEMOIRE_PROJET),
        titre: z.string().max(200),
        contenu: z.string().min(1).max(8000),
        statut: z.enum(["actif", "resolu", "abandonne"]).optional(),
      }),
    )
    .mutation(({ input, ctx }) => memoireProjet.ecrire({ ...input, ownerId: ctx.user.uid })),

  fichiersListe: protectedProcedure
    .input(z.object({ projetId: z.number().int().nullable().optional() }).optional())
    .query(({ input, ctx }) => fichiers.mesFichiers(ctx.user.uid, input?.projetId)),

  fichierDeposer: protectedProcedure
    .input(
      z.object({
        nom: z.string().min(1).max(260),
        sessionUserId: z.number().int().positive().optional(),
        typeMime: z.string().max(120),
        donneesBase64: z.string().min(1),
        projetId: z.number().int().nullable().optional(),
      }),
    )
    .mutation(({ input, ctx }) => {
      if(input.sessionUserId!==undefined&&input.sessionUserId!==ctx.user.uid)throw new TRPCError({code:"FORBIDDEN",message:"Session différente."});
      return fichiers.deposer({ ownerId: ctx.user.uid, projetId: input.projetId, nom: input.nom, typeMime: input.typeMime, donneesBase64: input.donneesBase64 });
    }),

  fichierLire: protectedProcedure.input(z.object({ id: z.number().int() })).query(({ input, ctx }) => fichiers.lireFichier(input.id, ctx.user.uid)),

  fichierSupprimer: protectedProcedure
    .input(z.object({ id: z.number().int() }))
    .mutation(({ input, ctx }) => fichiers.supprimerFichier(input.id, ctx.user.uid).then(() => ({ ok: true }))),

  fichierRechercher: protectedProcedure
    .input(z.object({ q: z.string().min(1).max(300) }))
    .query(({ input, ctx }) => fichiers.rechercherDansFichiers(input.q, ctx.user.uid)),

  connaissanceListe: pdgProcedure
    .input(z.object({ categorie: z.enum(connaissance.CATEGORIES_CONNAISSANCE).optional() }).optional())
    .query(({ input }) => connaissance.lister(input?.categorie, ["interne", "pdg_uniquement"])),

  connaissanceEcrire: pdgProcedure
    .input(
      z.object({
        categorie: z.enum(connaissance.CATEGORIES_CONNAISSANCE),
        titre: z.string().min(1).max(220),
        contenu: z.string().min(1).max(40000),
        source: z.string().max(2000).optional(),
        version: z.string().max(24).optional(),
        auteur: z.string().max(120).optional(),
        statut: z.enum(["propose", "confirme", "obsolete"]).optional(),
      }),
    )
    .mutation(({ input, ctx }) => connaissance.ecrire({ ...input, actorId: ctx.user.uid })),

  connaissanceRechercher: pdgProcedure
    .input(z.object({ q: z.string().min(1).max(300) }))
    .query(({ input }) => connaissance.rechercher(input.q, ["interne", "pdg_uniquement"])),

  // protectedProcedure (demande PDG 30/10, correction de portail) : chaque
  // source (conversations/mémoire/fichiers) est déjà filtrée à ctx.user.uid
  // dans rechercherGlobale — jamais un résultat d'un autre compte. Seule la
  // visibilité "pdg_uniquement" de la base de connaissances reste réservée
  // au rôle réel super_admin (même rôle que pdgProcedure exige déjà
  // ailleurs), jamais élargie par ce changement.
  rechercheGlobale: protectedProcedure
    .input(
      z.object({
        q: z.string().min(1).max(300),
        sources: z.array(z.enum(["conversation", "memoire", "fichier", "connaissance"])).optional(),
        sessionId: z.number().int().nullable().optional(),
        projetId: z.number().int().nullable().optional(),
      }),
    )
    .query(({ input, ctx }) => {
      const visibilites = visibilitesConnaissancePour(ctx.user.role);
      const demandees = (input.sources ?? ["conversation", "memoire", "fichier", "connaissance"]) as SourceRecherche[];
      return rechercherGlobale(input.q, ctx.user.uid, {
        sources: visibilites.length ? demandees : demandees.filter((s) => s !== "connaissance"),
        visibiliteConnaissance: visibilites,
        sessionId: input.sessionId,
        projetId: input.projetId,
      });
    }),

  ragRetrieve: pdgProcedure
    .input(z.object({ q: z.string().min(1).max(300) }))
    .query(({ input, ctx }) => ragRetrieveInterne({ query: input.q, userId: ctx.user.uid, visibiliteConnaissance: ["interne", "pdg_uniquement"] })),

  ragRepondre: pdgProcedure
    .input(z.object({ q: z.string().min(1).max(300) }))
    .mutation(({ input, ctx }) => ragAnswerInterne({ query: input.q, userId: ctx.user.uid, visibiliteConnaissance: ["interne", "pdg_uniquement"] })),

  /** Indicateurs réels de l'accueil du workspace (IA, documents, moteurs, sécurité). */
  indicateursAccueil: pdgProcedure.query(({ ctx }) => indicateursAccueil(ctx.user.uid)),
});
