/**
 * MKA.P-MS AI — persistance propre au moteur.
 *
 * Deux côtés strictement séparés dans la même table par la colonne `cote` :
 *  - `direction` : le PDG. Contexte interne autorisé, commandes, code.
 *  - `public`    : les utilisateurs. Assistant automobile encadré, aucun accès
 *                  aux données internes.
 *
 * Rien ici ne duplique la mémoire du Système Intelligent ni le journal d'audit :
 * ces tables ne portent que les échanges Intelligence et leur consommation.
 */
import {
  bigint,
  bigserial,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
  varchar,
  uuid,
} from "drizzle-orm/pg-core";

export const inSessions = pgTable("in_sessions", {
  id: serial("id").primaryKey(),
  cote: varchar("cote", { length: 16 }).notNull().default("public"),
  titre: varchar("titre", { length: 200 }).notNull().default(""),
  userId: integer("user_id"),
  /** Empreinte du visiteur non connecté, pour les quotas. Jamais l'IP en clair. */
  visiteur: varchar("visiteur", { length: 64 }),
  countryCode: varchar("country_code", { length: 8 }),
  langue: varchar("langue", { length: 8 }).notNull().default("fr"),
  /** Domaine d'assistance réellement appliqué à la session (côté public). */
  domaine: varchar("domaine", { length: 48 }).notNull().default("automobile"),
  messages: integer("messages").notNull().default(0),
  /** Projet Chantier actif pour cette session — le PDG n'a jamais à le redire. */
  projetActifId: integer("projet_actif_id"),
  dernierAt: timestamp("dernier_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const inMessages = pgTable("in_messages", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  sessionId: integer("session_id").notNull(),
  cote: varchar("cote", { length: 16 }).notNull().default("public"),
  role: varchar("role", { length: 16 }).notNull(),
  contenu: text("contenu").notNull().default(""),
  /** Fournisseur et modèle réellement utilisés, ou null quand rien n'a répondu. */
  fournisseur: varchar("fournisseur", { length: 48 }),
  modele: varchar("modele", { length: 64 }),
  ok: boolean("ok").notNull().default(true),
  /** Motif détaillé (fournisseur, modèle, code HTTP…) — réservé aux lectures internes (direction, `fil`). */
  motif: text("motif").notNull().default(""),
  /** LOT IA02A — motif générique sans détail fournisseur, seul champ que `filPublic` peut renvoyer. */
  motifPublic: text("motif_public").notNull().default(""),
  jetonsEntree: integer("jetons_entree").notNull().default(0),
  jetonsSortie: integer("jetons_sortie").notNull().default(0),
  dureeMs: integer("duree_ms").notNull().default(0),
  /** Éléments de contexte réellement injectés : traçabilité de ce qu'a vu le modèle. */
  contexte: jsonb("contexte").$type<string[]>().notNull().default([]),
  /** LOT IA02B — identifiant partagé par les deux messages d'un même échange et par les lignes d'audit d'outils qu'il a déclenchées (point 13). */
  traceId: varchar("trace_id", { length: 40 }).notNull().default(""),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/**
 * Chantier de développement — projet de site/atelier de code ouvert par le PDG
 * depuis MKA.P-MS AI. Un espace de travail réel sur disque, isolé par
 * propriétaire : deux projets ne partagent jamais un même dossier, et aucun
 * outil filesystem/shell/preview n'agit hors de `workspacePath`.
 *
 * Nommé « projets » (et non « atelier », déjà pris par le moteur d'atelier
 * garage — server/atelier-engine/schema.ts, sans rapport).
 */
export const inProjets = pgTable(
  "in_projets",
  {
    id: serial("id").primaryKey(),
    ownerId: integer("owner_id").notNull(),
    nom: varchar("nom", { length: 120 }).notNull(),
    description: text("description").notNull().default(""),
    /** `site_vitrine` pour ce lot ; d'autres types de projet s'ajouteront sans migration de celui-ci. */
    typeProjet: varchar("type_projet", { length: 32 }).notNull().default("site_vitrine"),
    /** Chemin réel sur disque, hors du dépôt git, propre à ce projet. */
    workspacePath: varchar("workspace_path", { length: 300 }).notNull(),
    /** `cree` | `en_cours` | `pret` | `erreur` | `archive`. */
    statut: varchar("statut", { length: 24 }).notNull().default("cree"),
    countryCode: varchar("country_code", { length: 8 }),
    /** Permissions techniques effectives observées à la création (traçabilité, pas une source de vérité). */
    permissions: jsonb("permissions").$type<string[]>().notNull().default([]),
    /** Contexte fournisseur (capacité/fournisseur utilisés pour la génération) — jamais un secret. */
    providerContext: jsonb("provider_context").$type<Record<string, unknown>>().notNull().default({}),
    /** `non_deploye` pour tout ce lot : aucun déploiement public n'est fait ici. */
    deploymentStatus: varchar("deployment_status", { length: 24 }).notNull().default("non_deploye"),
    /** Session Intelligence direction depuis laquelle le projet a été ouvert, si connue. */
    sessionId: integer("session_id"),
    dernierPlan: text("dernier_plan").notNull().default(""),
    actorId: integer("actor_id"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => ({
    parProprietaire: index("in_projets_owner_idx").on(t.ownerId, t.createdAt),
  }),
);

/**
 * Exécutions du Chantier (shell, install, build, test, lint, typecheck) —
 * une ligne par commande réellement lancée. Le résumé est tronqué comme le
 * reste des journaux du Tool Registry ; la sortie complète reste un fichier
 * réel dans le workspace du projet (`.mkapms/logs/`), jamais recopiée en base.
 */
export const inChantierExecutions = pgTable(
  "in_chantier_executions",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    projetId: integer("projet_id").notNull(),
    type: varchar("type", { length: 24 }).notNull(),
    commande: text("commande").notNull().default(""),
    /** `execute` | `erreur` | `timeout`. */
    statut: varchar("statut", { length: 24 }).notNull().default("execute"),
    codeSortie: integer("code_sortie"),
    dureeMs: integer("duree_ms").notNull().default(0),
    /** Chemin réel du journal complet dans le workspace du projet. */
    logPath: varchar("log_path", { length: 400 }),
    resume: text("resume").notNull().default(""),
    actorId: integer("actor_id"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => ({
    parProjet: index("in_chantier_executions_projet_idx").on(t.projetId, t.createdAt),
  }),
);

/**
 * Aperçu (Preview Engine) — un serveur temporaire par projet, jamais public.
 * Une ligne par projet : un aperçu en cours en remplace un précédent, il ne
 * s'en additionne pas.
 */
export const inChantierPreviews = pgTable("in_chantier_previews", {
  id: serial("id").primaryKey(),
  projetId: integer("projet_id").notNull().unique(),
  port: integer("port"),
  pid: integer("pid"),
  mode: varchar("mode", { length: 24 }).notNull().default("statique"),
  /** `en_cours` | `arrete` | `erreur`. */
  statut: varchar("statut", { length: 24 }).notNull().default("arrete"),
  url: varchar("url", { length: 200 }),
  motif: text("motif").notNull().default(""),
  demarreAt: timestamp("demarre_at"),
  arreteAt: timestamp("arrete_at"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/** Consommation par jour et par côté : le coût reste visible avant la facture. */
export const inUsage = pgTable("in_usage", {
  id: serial("id").primaryKey(),
  jour: varchar("jour", { length: 10 }).notNull(),
  cote: varchar("cote", { length: 16 }).notNull(),
  appels: integer("appels").notNull().default(0),
  echecs: integer("echecs").notNull().default(0),
  jetons: integer("jetons").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/**
 * Commandes exécutées depuis Intelligence. La table ne réimplémente pas le
 * Centre de Commandes : elle enregistre le rattachement (dossier, passage de
 * pipeline) afin qu'aucune action ne parte sans trace côté Intelligence.
 */
export const inActions = pgTable("in_actions", {
  id: serial("id").primaryKey(),
  sessionId: integer("session_id"),
  commande: varchar("commande", { length: 48 }).notNull(),
  argument: text("argument").notNull().default(""),
  resultat: varchar("resultat", { length: 16 }).notNull().default("propose"),
  detail: text("detail").notNull().default(""),
  devRequestId: integer("dev_request_id"),
  pipelineRunId: integer("pipeline_run_id"),
  actorId: integer("actor_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/**
 * Point 132 — niveau d'autonomie par domaine. Les capacités sont construites au
 * maximum ; ce curseur décide de ce qui peut réellement s'exécuter. Une ligne
 * absente vaut le niveau par défaut (proposition), jamais l'exécution.
 */
export const inAutonomie = pgTable("in_autonomie", {
  id: serial("id").primaryKey(),
  domaine: varchar("domaine", { length: 48 }).notNull().unique(),
  niveau: integer("niveau").notNull().default(2),
  motif: text("motif").notNull().default(""),
  actorId: integer("actor_id"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/**
 * Assistant mondial — interrupteur par domaine d'assistance. Une ligne absente
 * vaut la valeur par défaut du catalogue : un domaine sensible reste fermé
 * jusqu'à une activation explicite du PDG.
 */
export const inDomaines = pgTable("in_domaines", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 48 }).notNull().unique(),
  actif: boolean("actif").notNull().default(false),
  motif: text("motif").notNull().default(""),
  actorId: integer("actor_id"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/** Journal des changements de curseur : qui a monté le niveau, quand, pourquoi. */
export const inAutonomieJournal = pgTable("in_autonomie_journal", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  domaine: varchar("domaine", { length: 48 }).notNull(),
  avant: integer("avant").notNull(),
  apres: integer("apres").notNull(),
  motif: text("motif").notNull().default(""),
  actorId: integer("actor_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/**
 * Point 130 — missions de l'orchestrateur. Un objectif reçu devient un plan
 * décomposé, exécuté jusqu'à la limite de permission et d'autonomie ; la
 * mission s'arrête en nommant l'étape et la raison, elle ne se déclare jamais
 * accomplie parce que le plan existait.
 */
export const inMissions = pgTable("in_missions", {
  id: serial("id").primaryKey(),
  objectif: text("objectif").notNull(),
  domaine: varchar("domaine", { length: 48 }).notNull().default("inconnu"),
  cote: varchar("cote", { length: 16 }).notNull().default("direction"),
  statut: varchar("statut", { length: 32 }).notNull().default("en_cours"),
  /** Étape sur laquelle la mission s'est arrêtée, quand elle s'est arrêtée. */
  arretSur: varchar("arret_sur", { length: 48 }).notNull().default(""),
  motif: text("motif").notNull().default(""),
  rapport: text("rapport").notNull().default(""),
  niveauRequis: integer("niveau_requis").notNull().default(1),
  niveauAccorde: integer("niveau_accorde").notNull().default(0),
  devRequestId: integer("dev_request_id"),
  pipelineRunId: integer("pipeline_run_id"),
  testRunId: integer("test_run_id"),
  actorId: integer("actor_id"),
  dureeMs: integer("duree_ms").notNull().default(0),
  /** Mission poursuivie par celle-ci quand elle reprend un travail interrompu. */
  repriseDe: integer("reprise_de"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/**
 * Point 134 — mémoire MKA.P-MS à grande capacité, indépendante des fournisseurs.
 *
 * Cette table n'héberge que les catégories qui n'ont pas déjà un moteur
 * propriétaire (mémoire entreprise, décisions, projets, recherche…). Les
 * catégories déjà tenues ailleurs — code, moteurs, automobile, erreurs —
 * restent chez leur moteur et sont seulement indexées par `memoire.ts` : la
 * mémoire est fédérée, pas recopiée.
 */
export const inMemoire = pgTable(
  "in_memoire",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    categorie: varchar("categorie", { length: 32 }).notNull(),
    /** `actif`, `historique`, `archive` — le cycle du point 134. */
    cycle: varchar("cycle", { length: 16 }).notNull().default("actif"),
    /**
     * Portée du souvenir (Mission 2.2, isolation mémoire — 29/10) :
     * `pdg_prive` (défaut, jamais promu automatiquement) ou
     * `entreprise_partagee` (promotion explicite, PDG uniquement). Le
     * propriétaire d'un souvenir `pdg_prive` reste `actorId` — pas de colonne
     * séparée, `actorId` capture déjà qui a écrit chaque ligne.
     */
    portee: varchar("portee", { length: 24 }).notNull().default("pdg_prive"),
    cle: varchar("cle", { length: 200 }).notNull().default(""),
    titre: varchar("titre", { length: 240 }).notNull().default(""),
    contenu: text("contenu").notNull().default(""),
    /** Mots-clés extraits : recherche utilisable sans dépendre d'un fournisseur. */
    motsCles: jsonb("mots_cles").$type<string[]>().notNull().default([]),
    /** Rattachements au graphe de connaissances (moteur, pays, mission, dossier). */
    liens: jsonb("liens").$type<Record<string, string>>().notNull().default({}),
    source: varchar("source", { length: 64 }).notNull().default("intelligences"),
    countryCode: varchar("country_code", { length: 8 }),
    poids: integer("poids").notNull().default(1),
    rappels: integer("rappels").notNull().default(0),
    actorId: integer("actor_id"),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => ({
    parCategorie: index("in_memoire_categorie_idx").on(t.categorie, t.cycle),
    parCle: index("in_memoire_cle_idx").on(t.cle),
  }),
);

/**
 * Point 139 — apprentissage après chaque action. Une mission terminée devient
 * une expérience réutilisable : signature du problème, diagnostic, solution,
 * résultat constaté. La prochaine mission consulte cette table avant de
 * repartir de zéro.
 */
export const inExperiences = pgTable(
  "in_experiences",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    /** Empreinte stable du problème : sert à retrouver le même cas plus tard. */
    signature: varchar("signature", { length: 160 }).notNull(),
    domaine: varchar("domaine", { length: 48 }).notNull().default("inconnu"),
    probleme: text("probleme").notNull().default(""),
    diagnostic: text("diagnostic").notNull().default(""),
    solution: text("solution").notNull().default(""),
    resultat: varchar("resultat", { length: 32 }).notNull().default("inconnu"),
    /** Ce qui a bloqué, quand ça a bloqué : l'échec est une leçon, pas un oubli. */
    blocage: text("blocage").notNull().default(""),
    missionId: integer("mission_id"),
    testRunId: integer("test_run_id"),
    devRequestId: integer("dev_request_id"),
    /** Épisodes distincts (résultat ou blocage différents). Un même arrêt répété n'ajoute rien ici. */
    occurrences: integer("occurrences").notNull().default(1),
    /** Chaque essai, répétitions comprises : l'historique brut reste lisible. */
    tentatives: integer("tentatives").notNull().default(1),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => ({
    parSignature: index("in_experiences_signature_idx").on(t.signature),
    parDomaine: index("in_experiences_domaine_idx").on(t.domaine),
  }),
);

export const inMissionEtapes = pgTable("in_mission_etapes", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  missionId: integer("mission_id").notNull(),
  rang: integer("rang").notNull(),
  etape: varchar("etape", { length: 48 }).notNull(),
  libelle: varchar("libelle", { length: 160 }).notNull().default(""),
  /** `fait`, `refuse`, `en_attente_autorisation`, `non_execute`, `echec`. */
  statut: varchar("statut", { length: 32 }).notNull().default("non_execute"),
  capacite: varchar("capacite", { length: 32 }),
  permission: varchar("permission", { length: 24 }),
  niveauRequis: integer("niveau_requis").notNull().default(1),
  observe: text("observe").notNull().default(""),
  dureeMs: integer("duree_ms").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/**
 * Point 146 — attribution des permissions techniques.
 *
 * Les neuf permissions existent toutes ; ce n'est pas une raison pour les
 * donner à tout le monde. Cette table porte les attributions décidées par le
 * PDG, par rôle **et** par moteur : un moteur Image n'a pas de raison d'obtenir
 * FINANCIAL, même si la permission existe. Une ligne absente vaut le défaut
 * codé, jamais « tout autorisé ».
 */
export const inPermissions = pgTable(
  "in_permissions",
  {
    id: serial("id").primaryKey(),
    /** `role` ou `moteur`. */
    portee: varchar("portee", { length: 16 }).notNull(),
    cible: varchar("cible", { length: 64 }).notNull(),
    permissions: jsonb("permissions").$type<string[]>().notNull().default([]),
    motif: text("motif").notNull().default(""),
    actorId: integer("actor_id"),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => ({
    parCible: index("in_permissions_cible_idx").on(t.portee, t.cible),
  }),
);

/**
 * Point 145 — état d'activation d'une capacité, décidé par le propriétaire.
 *
 * Distinct de l'état *constaté* (fournisseur joignable ou non) : ici c'est une
 * décision humaine. Une capacité désactivée par le PDG est refusée par le
 * routeur même si le fournisseur répond parfaitement.
 */
/**
 * Approbateurs de déploiement — désignation nominative, jamais par rôle : le
 * propriétaire choisit une personne précise (lui-même ou un employé nommé)
 * pour donner le feu vert à une mise en production. Révocable, journalisé.
 */
export const inDeployApprovers = pgTable(
  "in_deploy_approvers",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull(),
    actif: boolean("actif").notNull().default(true),
    motif: text("motif").notNull().default(""),
    actorId: integer("actor_id"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => ({
    parUtilisateur: uniqueIndex("in_deploy_approvers_user_idx").on(t.userId),
  }),
);

/**
 * Demande de déploiement — le moteur ne déploie jamais lui-même (voir
 * server/intelligences/orchestrateur.ts, étape "deploiement") : il ouvre une
 * demande, une personne désignée l'approuve ou la refuse, et une fois la
 * personne intervenue réellement (push, fusion), l'état Railway constaté ici
 * vient d'un appel réel — jamais un statut supposé.
 */
export const inDeploiements = pgTable(
  "in_deploiements",
  {
    id: serial("id").primaryKey(),
    missionId: integer("mission_id"),
    statut: varchar("statut", { length: 32 }).notNull().default("en_attente_approbation"),
    demandeParId: integer("demande_par_id"),
    approuveParId: integer("approuve_par_id"),
    approuveLe: timestamp("approuve_le"),
    motifDecision: text("motif_decision").notNull().default(""),
    railwayDeploymentId: varchar("railway_deployment_id", { length: 64 }).notNull().default(""),
    railwayStatut: varchar("railway_statut", { length: 32 }).notNull().default(""),
    commitSha: varchar("commit_sha", { length: 64 }).notNull().default(""),
    resultatVerification: text("resultat_verification").notNull().default(""),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => ({
    parStatut: index("in_deploiements_statut_idx").on(t.statut, t.createdAt),
    parMission: index("in_deploiements_mission_idx").on(t.missionId),
  }),
);

/**
 * Coffre de secrets du PDG — identifiants, clés et fichiers que le moteur peut
 * UTILISER sans jamais les voir. Le contenu n'est stocké que chiffré
 * (AES-256-GCM, server/intelligences/coffre.ts) : aucune colonne ici ne porte
 * une valeur en clair. Seules les métadonnées (nom, service visé, aperçu
 * masqué) sont lisibles.
 */
export const inCoffreSecrets = pgTable(
  "in_coffre_secrets",
  {
    id: serial("id").primaryKey(),
    ownerId: integer("owner_id").notNull(),
    nom: varchar("nom", { length: 120 }).notNull(),
    /** Service visé, texte libre (ex. « Google Play Console », « Boutique »). */
    service: varchar("service", { length: 120 }).notNull().default(""),
    /** `identifiants` | `cle_api` | `fichier`. */
    type: varchar("type", { length: 16 }).notNull(),
    /** Aperçu volontairement pauvre et masqué — jamais de quoi reconstituer la valeur. */
    apercu: varchar("apercu", { length: 160 }).notNull().default(""),
    taille: integer("taille").notNull().default(0),
    version: integer("version").notNull().default(1),
    sel: varchar("sel", { length: 64 }).notNull(),
    iv: varchar("iv", { length: 32 }).notNull(),
    tag: varchar("tag", { length: 32 }).notNull(),
    contenuChiffre: text("contenu_chiffre").notNull(),
    dernierUsageAt: timestamp("dernier_usage_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => ({
    parProprietaireNom: uniqueIndex("in_coffre_secrets_owner_nom_idx").on(t.ownerId, t.nom),
  }),
);

/**
 * Journal d'accès au coffre : qui a créé, remplacé, supprimé ou fait UTILISER
 * un secret, pourquoi et par quel outil. Ne porte jamais une valeur.
 */
export const inCoffreAcces = pgTable(
  "in_coffre_acces",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    secretId: integer("secret_id"),
    nomSecret: varchar("nom_secret", { length: 120 }).notNull().default(""),
    acteurId: integer("acteur_id"),
    action: varchar("action", { length: 24 }).notNull(),
    outil: varchar("outil", { length: 96 }).notNull().default(""),
    motif: text("motif").notNull().default(""),
    ok: boolean("ok").notNull().default(true),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => ({
    parSecret: index("in_coffre_acces_secret_idx").on(t.secretId, t.createdAt),
  }),
);

/**
 * Code secret du coffre : chaque personne autorisée (PDG ou employé que le
 * PDG a explicitement habilité, server/routers/admin.ts: assignCoffreAcces)
 * choisit son propre code numérique pour confirmer les actions sensibles du
 * coffre — jamais stocké en clair, jamais une valeur de secret elle-même.
 */
export const inCoffreCodes = pgTable("in_coffre_codes", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().unique(),
  codeHash: text("code_hash").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const inCapaciteEtat = pgTable("in_capacite_etat", {
  id: serial("id").primaryKey(),
  capacite: varchar("capacite", { length: 32 }).notNull().unique(),
  actif: boolean("actif").notNull().default(true),
  /** Fournisseur imposé par le PDG, ou null pour laisser le routage décider. */
  fournisseurImpose: varchar("fournisseur_impose", { length: 48 }),
  motif: text("motif").notNull().default(""),
  actorId: integer("actor_id"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/**
 * Point 148 — mesure de chaque appel réellement passé à un fournisseur.
 *
 * Sans cette table, « ce moteur est meilleur » resterait une impression. La
 * qualité, elle, n'est pas déduite : elle vient d'une note humaine (`note`) ou
 * d'une comparaison shadow. Un critère sans mesure reste non mesuré.
 */
export const inAppels = pgTable(
  "in_appels",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    capacite: varchar("capacite", { length: 32 }).notNull(),
    tache: varchar("tache", { length: 64 }).notNull().default(""),
    moteur: varchar("moteur", { length: 64 }).notNull().default(""),
    fournisseur: varchar("fournisseur", { length: 48 }),
    /** `principal`, `repli` ou `candidat` (moteur MKA.P-MS en observation). */
    rang: varchar("rang", { length: 16 }).notNull().default("principal"),
    ok: boolean("ok").notNull().default(false),
    dureeMs: integer("duree_ms").notNull().default(0),
    jetonsEntree: integer("jetons_entree").notNull().default(0),
    jetonsSortie: integer("jetons_sortie").notNull().default(0),
    /** Coût en centimes quand le tarif du fournisseur est renseigné. */
    coutCents: integer("cout_cents").notNull().default(0),
    coutMesure: boolean("cout_mesure").notNull().default(false),
    motif: text("motif").notNull().default(""),
    /** Note de qualité 1-5 donnée par un humain ; null = qualité non jugée. */
    note: integer("note"),
    noteActorId: integer("note_actor_id"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => ({
    parCapacite: index("in_appels_capacite_idx").on(t.capacite, t.createdAt),
    parFournisseur: index("in_appels_fournisseur_idx").on(t.fournisseur, t.createdAt),
  }),
);

/**
 * Point 149 — mode shadow : le moteur MKA.P-MS candidat reçoit la même mission
 * que le fournisseur en place, sans être exposé au client.
 *
 * `part` est le pourcentage de trafic réellement servi par le candidat. Elle ne
 * monte que par paliers (10, 25, 50, 100) et seulement sur preuve : le
 * remplacement se mérite, il ne se décrète pas.
 */
export const inShadow = pgTable("in_shadow", {
  id: serial("id").primaryKey(),
  capacite: varchar("capacite", { length: 32 }).notNull().unique(),
  /** Fournisseur ou moteur candidat observé (ex. `modele_local`). */
  candidat: varchar("candidat", { length: 48 }).notNull(),
  candidateVersion: varchar("candidate_version", { length: 64 }),
  candidateEpoch: varchar("candidate_epoch", { length: 36 }),
  /** Observation en parallèle active. */
  actif: boolean("actif").notNull().default(false),
  /** 0, 10, 25, 50 ou 100 — part du trafic réellement confiée au candidat. */
  part: integer("part").notNull().default(0),
  motif: text("motif").notNull().default(""),
  actorId: integer("actor_id"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/** Comparaisons shadow : une mission, deux exécutions, un écart mesuré. */
export const inShadowRuns = pgTable(
  "in_shadow_runs",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    capacite: varchar("capacite", { length: 32 }).notNull(),
    tache: varchar("tache", { length: 64 }).notNull().default(""),
    fournisseur: varchar("fournisseur", { length: 48 }),
    candidat: varchar("candidat", { length: 48 }).notNull(),
    candidateVersion: varchar("candidate_version", { length: 64 }),
    candidateEpoch: varchar("candidate_epoch", { length: 36 }),
    okFournisseur: boolean("ok_fournisseur").notNull().default(false),
    okCandidat: boolean("ok_candidat").notNull().default(false),
    dureeFournisseurMs: integer("duree_fournisseur_ms").notNull().default(0),
    dureeCandidatMs: integer("duree_candidat_ms").notNull().default(0),
    /** Proximité des deux réponses, 0 à 100. Null quand l'une manque. */
    similarite: integer("similarite"),
    /** `equivalent`, `candidat_faible`, `candidat_meilleur`, `candidat_absent`. */
    verdict: varchar("verdict", { length: 24 }).notNull().default("candidat_absent"),
    motifCandidat: text("motif_candidat").notNull().default(""),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => ({
    parCapacite: index("in_shadow_runs_capacite_idx").on(t.capacite, t.createdAt),
    parVersion: index("in_shadow_runs_release_idx").on(t.capacite,t.candidat,t.candidateVersion,t.candidateEpoch,t.createdAt),
  }),
);

/**
 * Fonctionnalités natives du fournisseur connecté, construites au maximum mais
 * **éteintes par défaut**. Le propriétaire les allume une par une : une
 * fonctionnalité activée sans avoir été essayée est une facture et un risque,
 * pas un progrès.
 */
export const inFonctions = pgTable("in_fonctions", {
  id: serial("id").primaryKey(),
  fonction: varchar("fonction", { length: 48 }).notNull().unique(),
  active: boolean("active").notNull().default(false),
  motif: text("motif").notNull().default(""),
  actorId: integer("actor_id"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/**
 * Empreintes sémantiques (embeddings) de la mémoire et des connaissances : une ligne par
 * source et par modèle. Le hash du texte évite de recalculer ce qui n'a pas changé.
 */
export const inEmpreintes = pgTable(
  "in_empreintes",
  {
    id: serial("id").primaryKey(),
    sourceType: varchar("source_type", { length: 24 }).notNull(),
    sourceId: bigint("source_id", { mode: "number" }).notNull(),
    modele: varchar("modele", { length: 60 }).notNull(),
    dimensions: integer("dimensions").notNull(),
    hash: varchar("hash", { length: 64 }).notNull(),
    vecteur: real("vecteur").array().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ parSource: uniqueIndex("in_empreintes_source_idx").on(t.sourceType, t.sourceId, t.modele) }),
);

/**
 * Preuves des tests réels des capacités du fournisseur de modèles : une ligne par
 * capacité, remplacée à chaque sonde. Statut HTTP et codes publics d'erreur
 * seulement — jamais la clé, jamais le message brut du fournisseur.
 */
export const inSondesOpenai = pgTable("in_sondes_openai", {
  id: serial("id").primaryKey(),
  capacite: varchar("capacite", { length: 48 }).notNull().unique(),
  etat: varchar("etat", { length: 40 }).notNull(),
  modele: varchar("modele", { length: 80 }),
  endpoint: varchar("endpoint", { length: 120 }).notNull().default(""),
  httpStatus: integer("http_status"),
  erreurType: varchar("erreur_type", { length: 80 }).notNull().default(""),
  erreurCode: varchar("erreur_code", { length: 80 }).notNull().default(""),
  details: jsonb("details").$type<Record<string, unknown>>().notNull().default({}),
  testeLe: timestamp("teste_le", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Point 151 — plateforme développeur. Une clé n'ouvre que les capacités de sa
 * portée, jamais le catalogue entier, et son secret n'est jamais conservé en
 * clair : seule son empreinte est stockée.
 */
export const inDevCles = pgTable(
  "in_dev_cles",
  {
    id: serial("id").primaryKey(),
    nom: varchar("nom", { length: 80 }).notNull(),
    /** Préfixe lisible, affiché pour reconnaître la clé sans la révéler. */
    prefixe: varchar("prefixe", { length: 16 }).notNull(),
    empreinte: varchar("empreinte", { length: 64 }).notNull().unique(),
    /** Capacités ouvertes à cette clé. */
    portee: jsonb("portee").$type<string[]>().notNull().default([]),
    /** Rôle appliqué aux appels de la clé : ses permissions plafonnent tout. */
    role: varchar("role", { length: 24 }).notNull().default("user"),
    /** Plafond d'appels par jour ; 0 = clé fermée. */
    quotaJour: integer("quota_jour").notNull().default(0),
    active: boolean("active").notNull().default(false),
    motif: text("motif").notNull().default(""),
    actorId: integer("actor_id"),
    dernierUsage: timestamp("dernier_usage"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => ({
    parEmpreinte: index("in_dev_cles_empreinte_idx").on(t.empreinte),
  }),
);

/** Appels reçus par la plateforme développeur : usage, quota et refus tracés. */
export const inDevAppels = pgTable(
  "in_dev_appels",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    cleId: integer("cle_id").notNull(),
    capacite: varchar("capacite", { length: 32 }).notNull().default(""),
    ok: boolean("ok").notNull().default(false),
    motif: text("motif").notNull().default(""),
    dureeMs: integer("duree_ms").notNull().default(0),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => ({
    parCle: index("in_dev_appels_cle_idx").on(t.cleId, t.createdAt),
  }),
);

/**
 * Journal d'audit du Tool Registry (server/intelligences/outils/). Une ligne
 * par outil demandé par un modèle, quelle qu'en soit l'issue — un outil
 * refusé ou en attente d'approbation est tracé au même titre qu'un outil
 * exécuté : c'est la seule façon de savoir ce qu'un modèle a tenté de faire.
 */
export const inOutilsJournal = pgTable(
  "in_outils_journal",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    toolId: varchar("tool_id", { length: 80 }).notNull(),
    moteur: varchar("moteur", { length: 48 }).notNull(),
    role: varchar("role", { length: 24 }),
    /** `autorise` | `refuse` | `attente_approbation_humaine`. */
    verdictPolitique: varchar("verdict_politique", { length: 32 }).notNull(),
    /** `execute` | `erreur` | `timeout` | `arguments_invalides` | null si non exécuté. */
    statutExecution: varchar("statut_execution", { length: 24 }),
    motif: text("motif").notNull().default(""),
    /** Arguments et résultat tronqués : ce journal ne doit pas devenir un second entrepôt de données. */
    argumentsJson: text("arguments_json"),
    resultatJson: text("resultat_json"),
    dureeMs: integer("duree_ms").notNull().default(0),
    auditCategory: varchar("audit_category", { length: 40 }),
    /** LOT IA02B — relie cette ligne d'audit au message de conversation qui a déclenché l'outil (point 13). */
    traceId: varchar("trace_id", { length: 40 }).notNull().default(""),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => ({
    parOutil: index("in_outils_journal_tool_idx").on(t.toolId, t.createdAt),
    parMoteur: index("in_outils_journal_moteur_idx").on(t.moteur, t.createdAt),
  }),
);

/** Point 150 — étapes du plan de détachement des fournisseurs, décidées par le PDG. */
export const inPlanAutonomie = pgTable("in_plan_autonomie", {
  id: serial("id").primaryKey(),
  etape: varchar("etape", { length: 48 }).notNull().unique(),
  /** `attente`, `en_cours`, `atteinte`, `abandonnee`. */
  statut: varchar("statut", { length: 16 }).notNull().default("attente"),
  motif: text("motif").notNull().default(""),
  actorId: integer("actor_id"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/**
 * LOT IA02F — Mémoire, fichiers, recherche et RAG.
 *
 * Cinq types de contexte, cinq tables séparées (aucun mélange sauvage) :
 * mémoire utilisateur (durable, éditable), mémoire projet (append-only, isolée
 * par `in_projets`), résumé de conversation (additif à la fenêtre brute
 * existante, jamais un remplacement), fichiers + leurs morceaux indexés, et
 * base de connaissances plateforme (distincte du graphe automobile de
 * server/knowledge-engine/, qui reste la source pour le domaine automobile).
 */

/** Point 4 — mémoire utilisateur : provenance, source, confiance, visibilité, rétention, éditable. */
export const inMemoireUtilisateur = pgTable(
  "in_memoire_utilisateur",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull(),
    categorie: varchar("categorie", { length: 48 }).notNull().default("preference"),
    cle: varchar("cle", { length: 160 }).notNull(),
    contenu: text("contenu").notNull().default(""),
    /** `utilisateur` (saisi/confirmé), `deduit` (extrait d'une conversation), `import`. */
    source: varchar("source", { length: 24 }).notNull().default("utilisateur"),
    confiance: varchar("confiance", { length: 16 }).notNull().default("haute"),
    /** `prive` (l'utilisateur seul), `projet`, `entreprise` — jamais accédé hors de ce niveau. */
    visibilite: varchar("visibilite", { length: 24 }).notNull().default("prive"),
    /** Nombre de jours avant purge automatique ; `null` = pas de purge. */
    retentionJours: integer("retention_jours"),
    actorId: integer("actor_id"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => ({
    parUtilisateur: index("in_memoire_utilisateur_user_idx").on(t.userId, t.categorie),
    cleUnique: uniqueIndex("in_memoire_utilisateur_user_cle_idx").on(t.userId, t.cle),
  }),
);

/** Point 5 — mémoire projet : journal structuré et append-only, isolé par projet (in_projets.ownerId). */
export const inMemoireProjet = pgTable(
  "in_memoire_projet",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    projetId: integer("projet_id").notNull(),
    /** objectif | architecture | decision | convention | tache | erreur | environnement | dependance */
    type: varchar("type", { length: 24 }).notNull(),
    titre: varchar("titre", { length: 200 }).notNull().default(""),
    contenu: text("contenu").notNull().default(""),
    statut: varchar("statut", { length: 24 }).notNull().default("actif"),
    actorId: integer("actor_id"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => ({
    parProjet: index("in_memoire_projet_projet_idx").on(t.projetId, t.type),
  }),
);

/** Point 3 — résumé de conversation, additif à la fenêtre brute de messages : jamais un remplacement. */
export const inConversationResume = pgTable("in_conversation_resume", {
  id: serial("id").primaryKey(),
  sessionId: integer("session_id").notNull().unique(),
  resume: text("resume").notNull().default(""),
  faitsImportants: jsonb("faits_importants").$type<string[]>().notNull().default([]),
  couvertJusquauMessageId: integer("couvert_jusquau_message_id").notNull().default(0),
  nbMessagesCouverts: integer("nb_messages_couverts").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/**
 * Point 6-8 — un fichier déposé, son pipeline honnête (uploaded → validated →
 * parsed → chunked → indexed → searchable → ready_for_rag, ou failed avec
 * l'erreur réelle) et son contenu texte extrait. `donnees` suit la même
 * convention que kyc_documents/annonces (base64) : aucun objet de stockage
 * (S3) n'existe dans ce dépôt, ce lot n'en invente pas un.
 */
export const inFichiers = pgTable(
  "in_fichiers",
  {
    id: serial("id").primaryKey(),
    ownerId: integer("owner_id").notNull(),
    projetId: integer("projet_id"),
    nom: varchar("nom", { length: 260 }).notNull(),
    typeMime: varchar("type_mime", { length: 120 }).notNull().default(""),
    extension: varchar("extension", { length: 16 }).notNull().default(""),
    tailleOctets: integer("taille_octets").notNull().default(0),
    hashSha256: varchar("hash_sha256", { length: 64 }).notNull(),
    donnees: text("donnees").notNull(),
    contenuTexte: text("contenu_texte"),
    langue: varchar("langue", { length: 8 }),
    nbPages: integer("nb_pages"),
    statutPipeline: varchar("statut_pipeline", { length: 24 }).notNull().default("uploaded"),
    erreur: text("erreur").notNull().default(""),
    visibilite: varchar("visibilite", { length: 24 }).notNull().default("prive"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => ({
    parProprietaire: index("in_fichiers_owner_idx").on(t.ownerId, t.createdAt),
    parHash: index("in_fichiers_hash_idx").on(t.hashSha256),
  }),
);

/** Morceaux indexés d'un fichier — un GIN plein texte est posé dessus par la migration (0119). */
export const inFichierMorceaux = pgTable(
  "in_fichier_morceaux",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    fichierId: integer("fichier_id").notNull(),
    ordre: integer("ordre").notNull().default(0),
    contenu: text("contenu").notNull().default(""),
    page: integer("page"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => ({
    parFichier: index("in_fichier_morceaux_fichier_idx").on(t.fichierId, t.ordre),
  }),
);

/**
 * Point 16-17 — base de connaissances plateforme (documentation, règles,
 * procédures, produits, moteurs, conformité, support, connaissances
 * validées, et un espace architecture-seule pour la connaissance islamique —
 * aucun contenu religieux massif n'est chargé dans ce lot). Distincte du
 * graphe automobile technique de server/knowledge-engine/ (ake_nodes), qui
 * reste la source pour ce domaine précis et n'est pas dupliqué ici.
 */
export const inConnaissance = pgTable(
  "in_connaissance",
  {
    id: serial("id").primaryKey(),
    categorie: varchar("categorie", { length: 48 }).notNull(),
    titre: varchar("titre", { length: 220 }).notNull(),
    contenu: text("contenu").notNull().default(""),
    source: text("source").notNull().default(""),
    version: varchar("version", { length: 24 }).notNull().default("1"),
    auteur: varchar("auteur", { length: 120 }).notNull().default(""),
    /** propose | confirme | obsolete */
    statut: varchar("statut", { length: 24 }).notNull().default("propose"),
    /** interne | pdg_uniquement — la connaissance islamique reste pdg_uniquement tant qu'aucune revue n'a eu lieu. */
    visibilite: varchar("visibilite", { length: 24 }).notNull().default("interne"),
    validite: varchar("validite", { length: 24 }).notNull().default("permanente"),
    actorId: integer("actor_id"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => ({
    parCategorie: index("in_connaissance_categorie_idx").on(t.categorie, t.statut),
  }),
);

/** Point 23 — trace de chaque retrieval (mémoire, fichier, connaissance, conversation). */
export const inRetrievalAudit = pgTable(
  "in_retrieval_audit",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: integer("user_id"),
    projetId: integer("projet_id"),
    sessionId: integer("session_id"),
    source: varchar("source", { length: 24 }).notNull(),
    requete: text("requete").notNull().default(""),
    resultIds: jsonb("result_ids").$type<(number | string)[]>().notNull().default([]),
    scores: jsonb("scores").$type<number[]>().notNull().default([]),
    permissionsAppliquees: text("permissions_appliquees").notNull().default(""),
    dureeMs: integer("duree_ms").notNull().default(0),
    traceId: varchar("trace_id", { length: 40 }).notNull().default(""),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => ({
    parTrace: index("in_retrieval_audit_trace_idx").on(t.traceId),
  }),
);

/**
 * IA centrale PDG — point 1 (signalement) : trace chaque refus d'une
 * **capacité** entière (image, voix, raisonnement, code…), jamais d'un outil
 * précis (déjà tracé par `in_outils_journal`). Ne contient jamais
 * `demande.message` (texte libre de l'utilisateur) : seuls des champs
 * systémiques (capacité, motif écrit par le routeur, moteur appelant, rôle,
 * confidentialité, pays) sont posés — aucune donnée privée à anonymiser
 * puisqu'aucune n'est jamais écrite ici.
 */
export const inCapaciteRefusJournal = pgTable(
  "in_capacite_refus_journal",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    capacite: varchar("capacite", { length: 32 }).notNull(),
    moteur: varchar("moteur", { length: 64 }).notNull().default(""),
    role: varchar("role", { length: 24 }),
    confidentialite: varchar("confidentialite", { length: 24 }),
    countryCode: varchar("country_code", { length: 8 }),
    motif: text("motif").notNull().default(""),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => ({
    parCapacite: index("in_capacite_refus_capacite_idx").on(t.capacite, t.createdAt),
  }),
);

/**
 * IA centrale PDG — point 2 (suivi direction) : une ligne par **signature**
 * de demande non résolue (regroupement, jamais par occurrence individuelle),
 * posée par le PDG sur ce qu'il décide d'en faire. La liste elle-même est
 * calculée à la volée depuis `in_outils_journal` + `in_capacite_refus_journal`
 * (voir `demandes-non-resolues.ts`) : cette table ne porte que l'annotation,
 * jamais une deuxième copie du signal brut.
 */
export const inDemandesAnnotations = pgTable("in_demandes_annotations", {
  signature: varchar("signature", { length: 160 }).primaryKey(),
  statut: varchar("statut", { length: 24 }).notNull().default("nouveau"),
  note: text("note").notNull().default(""),
  actorId: integer("actor_id"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/** Brouillons médias privés ; jamais inclus dans le RAG ou un flux public. */
export const inMediaProductions = pgTable("in_media_productions", {
  id: uuid("id").primaryKey(), ownerId: integer("owner_id").notNull(),
  operation: text("operation").notNull(), inputHash: text("input_hash").notNull(),
  texte: text("texte").notNull(), statut: text("statut").notNull(),
  mime: text("mime"), donnees: text("donnees"), motif: text("motif").notNull().default(""),
  createdAt: timestamp("created_at", {withTimezone:true}).notNull().defaultNow(),
}, t=>({parProprietaire:index("in_media_productions_owner_date").on(t.ownerId,t.createdAt)}));
