/**
 * MKA.P-MS Engine Registry — Périmètre déclaré de chaque moteur.
 *
 * Pour qu'un moteur puisse dire « ce bouton est à moi » ou « il manque une
 * phrase sur mon écran », il faut d'abord savoir ce qui est à lui. Ce fichier
 * est la SEULE déclaration manuelle : pour chaque moteur, les dossiers serveur
 * qu'il possède, les routeurs tRPC qu'il expose et les routes client qu'il
 * sert. Tout le reste (dépendances réelles, dépendants, événements publiés et
 * consommés, boutons et leur emplacement, écrans, textes, rôles, tables,
 * procédures) est CALCULÉ par `scripts/gen-moteurs.mjs` à partir du code, et
 * écrit dans `server/data/moteurs.ts`.
 *
 * Règles :
 *  - un dossier ou une route ne peut appartenir qu'à un seul moteur ; le
 *    générateur échoue sur un doublon ;
 *  - une route se termine par `/*` pour couvrir toutes ses sous-routes ;
 *  - un moteur sans dossier serveur est un moteur « d'écran » : il n'existe
 *    que par ses routes et sera signalé comme tel (aucune logique serveur à
 *    lui, donc aucune preuve d'usage possible).
 */
export interface PerimetreDeclare {
  moteur: string;
  /** Dossiers ou fichiers serveur possédés (relatifs à `server/`). */
  dossiers: string[];
  /** Clés de sous-routeurs tRPC dans `server/router.ts`. */
  routeurs: string[];
  /** Routes client servies (exactes, ou préfixe avec `/*`). */
  routes: string[];
  /** Noms sous lesquels le moteur publie au bus quand ils diffèrent du sien. */
  sourcesBus?: string[];
}

/**
 * Routeurs tRPC réellement appelés par ce moteur mais possédés par un autre
 * (infrastructure partagée — ex. un simple filtre du catalogue "annonces").
 * Jamais dans `routeurs` ci-dessus : gen-moteurs.mjs impose un routeur = un
 * seul moteur propriétaire, et ces moteurs n'en possèdent aucun en propre.
 * Sert uniquement à l'audit d'activation (server/activation-audit/service.ts)
 * pour ne pas signaler « aucune procédure tRPC ne l'expose » alors qu'une
 * vraie procédure existe bel et bien, juste pas sous son propre nom.
 */
export const ROUTEURS_PARTAGES: Record<string, string[]> = {
  identity: ["admin"],
  document: ["kyc", "admin"],
  workflow: ["admin"],
  notification: ["searches"],
  achat: ["productPageEngine"],
  achat_officiel: ["annonces"],
  achat_pro: ["annonces"],
  achat_particulier: ["annonces"],
  vente: ["annonces"],
  vente_pro: ["kyc", "pro"],
  vente_particulier: ["annonces"],
  location_pro: ["annonces"],
  location_particulier: ["annonces"],
  controle_technique: ["devis"],
};

export const PERIMETRES: PerimetreDeclare[] = [
  // ── Core & registre ────────────────────────────────────────────────────
  {
    moteur: "core",
    dossiers: ["engine-registry", "central-engines", "probe-paths-guard.ts", "frontend-static.ts", "__tests__/frontend-static.test.ts", "db.ts", "domain.ts", "env.ts", "index.ts", "migrate.ts", "reference.ts", "router.ts", "schema.ts", "seed.ts", "trpc.ts", "types", "data/moteurs.ts", "modules/core.ts", "modules/coreEngine.ts", "routers/coreEngine.ts", "routers/modules.ts", "routers/admin.ts", "routers/meta.ts"],
    routeurs: ["coreEngine", "engineRegistry", "centralEngines", "modules", "admin", "meta"],
    routes: ["/", "/admin", "/admin/*", "/superadmin", "/superadmin/core-engine-beta", "/superadmin/plan-maitre-fournisseurs", "/admin/moteurs", "/mk-global-engine"],
    sourcesBus: ["engine_registry"],
  },
  {
    moteur: "event_bus",
    dossiers: ["event-bus"],
    routeurs: ["eventBus"],
    routes: ["/admin/bus-evenements"],
    sourcesBus: ["pdg"],
  },
  // ── Transversaux fondateurs ────────────────────────────────────────────
  {
    moteur: "identity",
    dossiers: ["identity-os", "auth.ts", "auth-google.ts", "auth-account-lock.ts", "auth-google-owner-link.ts", "routers/auth.ts", "routers/kyc.ts", "modules/kyc-decision.ts", "modules/kyc-dossier.ts", "account-deletion", "user-preferences"],
    routeurs: ["auth", "identity", "kyc", "suppressionCompte", "preferencesUtilisateur", "review"],
    routes: ["/superadmin/identity-os", "/connexion", "/intelligence/connexion", "/inscription", "/reset-password", "/verify-email", "/suppression-compte", "/utilisateurs/*", "/compte", "/compte/*", "/parametres", "/parametres/*", "/mon-espace", "/superadmin/admin-utilisateurs", "/superadmin/admin-securite", "/admin/demandes-suppression", "/confidentialite"],
  },
  {
    moteur: "country",
    dossiers: ["country-os", "routers/currency.ts", "data/world.ts"],
    // platformMap (routers/operations.ts) : carte des sites géolocalisés
    // (lavage, karting, sites) consommée par CarteMondiale.tsx, l'écran de
    // ce moteur (/carte). Rattaché ici, pas à workflow où il ne vivait que
    // par accident de fichier (même fichier que governance/HR/procurement) :
    // aucun rapport fonctionnel avec workflow, et c'était l'arête qui
    // refermait le cycle country -> workflow -> notification -> language ->
    // country (workflow n'a plus aucune raison de dépendre de country).
    routeurs: ["country", "countries", "currency", "platformMap"],
    routes: ["/superadmin/country-os", "/carte", "/international", "/international/*", "/expansion", "/expansion/*", "/superadmin/admin-carte-moniale"],
  },
  {
    moteur: "language",
    dossiers: ["language-os"],
    routeurs: ["language"],
    routes: ["/superadmin/language-os"],
  },
  {
    moteur: "notification",
    dossiers: ["notification-os", "routers/notifications.ts", "modules/search-alerts.ts", "services/email.ts", "services/transactional-mail.ts", "services/resend-transport.ts"],
    routeurs: ["notifications", "notificationOs"],
    routes: ["/superadmin/notification-os", "/notifications", "/notifications/*"],
  },
  {
    moteur: "document",
    dossiers: ["document-os"],
    routeurs: ["documentOs", "documents", "dossiers"],
    routes: ["/superadmin/document-os", "/superadmin/validation-documents-complete", "/superadmin/admin-validation-docs", "/documents", "/verifier-document", "/verifier-document/:reference", "/catalogue-technique", "/dossier-vehicule-numerique", "/louer/controle-documents", "/vente/documents-societe"],
  },
  {
    moteur: "media_authenticity",
    dossiers: ["media-authenticity"],
    routeurs: ["mediaAuthenticity"],
    routes: [],
  },
  {
    moteur: "smart",
    dossiers: ["smart-engine"],
    routeurs: ["smartEngine"],
    routes: ["/superadmin/smart-engine", "/admin/actions"],
  },
  {
    moteur: "permission",
    dossiers: ["permission-engine", "routers/rbac.ts"],
    routeurs: ["permissionEngine", "rbac"],
    routes: ["/superadmin/permission-engine", "/superadmin/permission-os", "/mk-direction"],
  },
  {
    moteur: "redirection",
    dossiers: ["redirection-engine", "data/client-routes.ts"],
    routeurs: ["redirectionEngine"],
    routes: ["/superadmin/redirection-engine"],
  },
  {
    moteur: "boutons",
    dossiers: ["button-engine", "data/boutons-sans-action.ts"],
    routeurs: ["buttonEngine"],
    routes: ["/superadmin/moteur-boutons"],
  },
  {
    moteur: "auto_branchement",
    dossiers: ["auto-branchement", "data/cliquables.ts"],
    routeurs: ["autoBranchement"],
    routes: ["/admin/auto-branchement"],
  },
  {
    moteur: "account_routing",
    dossiers: ["account-routing"],
    routeurs: ["accountRouting"],
    routes: ["/univers", "/tableau-de-bord"],
  },
  // ── OS transversaux (pont MOS) ─────────────────────────────────────────
  {
    moteur: "messaging",
    dossiers: ["messaging-os", "routers/messages.ts"],
    routeurs: ["messagingOs", "messages"],
    routes: ["/messagerie"],
  },
  {
    moteur: "support",
    dossiers: ["support-os", "routers/support.ts", "support-dossiers.ts"],
    routeurs: ["supportOs", "support", "disputes"],
    routes: ["/aide", "/aide/dossier/:ticketId", "/admin/support/:ticketId", "/labs/reseau-experts", "/labs/reseau-experts-global", "/labs/stationnement-intelligent", "/superadmin/admin-support", "/superadmin/centre-tickets", "/superadmin/admin-litiges"],
  },
  {
    moteur: "contract",
    dossiers: ["contract-os", "routers/contracts.ts", "modules/contracts.ts"],
    routeurs: ["contractOs", "contracts"],
    routes: ["/conformite/contrats-adaptes", "/entreprises/contrats-entreprises"],
  },
  // Droit économique temporaire univers+pays+durée (application Investisseur,
  // priorité de la direction) — jamais à confondre avec le moteur "workflow"
  // (routeur investorRouter, /investisseurs/*) qui reste un tableau de bord
  // interne de croissance pour investisseurs en capital, sans rapport.
  {
    moteur: "investment",
    dossiers: ["investment"],
    routeurs: ["investment"],
    routes: ["/investissement", "/investissement/devenir-investisseur", "/investisseurs/espace-investisseurs", "/investisseurs/objectif-global"],
  },
  {
    moteur: "journey",
    dossiers: ["customer-journey-os"],
    routeurs: ["customerJourneyOs"],
    routes: ["/vente/parcours-acheteur"],
  },
  {
    moteur: "search",
    dossiers: ["search-os"],
    routeurs: ["searchOs", "searches"],
    routes: ["/rechercher", "/recherche", "/recherche-universelle"],
  },
  {
    moteur: "scheduler",
    dossiers: ["scheduler-os"],
    routeurs: ["schedulerOs"],
    routes: ["/automatisations", "/automatisations/*"],
  },
  {
    moteur: "media",
    dossiers: ["media-os"],
    routeurs: ["mediaOs", "media"],
    routes: [],
  },
  {
    moteur: "monitoring",
    dossiers: ["monitoring-os"],
    routeurs: ["monitoringOs"],
    routes: [],
  },
  {
    moteur: "audit",
    dossiers: ["audit-os", "audit.ts"],
    routeurs: ["auditOs"],
    routes: ["/superadmin/admin-journal", "/journal-activite"],
  },
  {
    moteur: "backup",
    dossiers: ["backup-os"],
    routeurs: ["backupOs"],
    routes: ["/superadmin/admin-sauvegardes"],
  },
  {
    moteur: "ai_learning",
    dossiers: ["ai-learning-os"],
    routeurs: ["aiLearningOs"],
    routes: [],
  },
  // ── Métier transversal ─────────────────────────────────────────────────
  {
    moteur: "seo",
    dossiers: ["seo.ts", "seo-intent.test.ts", "seo-analyze.ts", "seo-dashboard.ts", "seo-generator.ts", "seo-geo.ts", "seo-hooks.ts", "seo-indexing.ts", "seo-index-policy.ts", "seo-index-policy.test.ts", "seo-keywords-catalog.ts", "seo-manager.ts", "seo-static.ts", "seo-verify.ts", "routers/seo.ts", "modules/seo.ts"],
    routeurs: ["seo"],
    routes: ["/superadmin/admin-s-e-o", "/seo-abonnements", "/garages/:slug", "/marque/:marque", "/marque/:marque/:modele", "/pays/:slug", "/pays/:slug/:ville", "/piece/:slug", "/region/:slug", "/reparation/:slug", "/reparation/:slug/:vehicule", "/service/:slug", "/service/:slug/:ville", "/ville/:slug"],
  },
  {
    moteur: "indexation",
    dossiers: ["indexation", "site-verification"],
    routeurs: ["indexation", "siteVerification"],
    routes: ["/admin/indexation"],
  },
  {
    moteur: "visibility",
    dossiers: ["visibility-os"],
    routeurs: ["visibilityOs"],
    routes: ["/superadmin/visibilite-croissance"],
  },
  {
    moteur: "product_engine",
    dossiers: ["product-engine"],
    routeurs: ["productEngine"],
    routes: ["/admin/produits-google"],
  },
  {
    moteur: "knowledge",
    dossiers: [],
    routeurs: [],
    routes: ["/communaute", "/communaute/*", "/formations", "/formations/*"],
  },
  {
    moteur: "connaissance_auto",
    dossiers: ["knowledge-engine"],
    routeurs: ["knowledgeEngine"],
    routes: ["/admin/connaissance"],
  },
  {
    moteur: "politique_pays",
    dossiers: ["country-policy"],
    routeurs: ["countryPolicy"],
    routes: ["/admin/regles-pays", "/conformite", "/conformite/*"],
  },
  {
    moteur: "resilience",
    dossiers: ["resilience"],
    routeurs: ["resilience"],
    routes: ["/admin/resilience"],
  },
  {
    moteur: "command_center",
    dossiers: ["command-center"],
    routeurs: ["commandCenter"],
    routes: ["/admin/commandes"],
  },
  {
    moteur: "rd_lab",
    dossiers: ["rd-lab", "modules/future.ts"],
    routeurs: ["rdLab", "lab"],
    routes: ["/admin/labo-rd", "/labs", "/labs/*"],
  },
  {
    moteur: "ai_fabric",
    dossiers: ["ai-fabric"],
    routeurs: ["aiFabric"],
    routes: ["/admin/ia-couts", "/ia", "/ia/*"],
  },
  {
    moteur: "intelligences",
    dossiers: ["intelligences", "governance", "estimate-gateway", "market-price-intelligence", "connectors/developer-consent"],
    routeurs: ["intelligences", "developerConsent"],
    routes: ["/admin/intelligences", "/intelligences", "/intelligence"],
  },
  {
    moteur: "smart_audit",
    dossiers: ["smart-audit"],
    routeurs: ["smartAudit"],
    routes: ["/admin/systeme-intelligent"],
  },
  {
    moteur: "activation_audit",
    dossiers: ["activation-audit"],
    routeurs: ["activationAudit"],
    routes: ["/admin/audit-activation"],
  },
  {
    moteur: "continuous_test",
    dossiers: ["continuous-test"],
    routeurs: ["continuousTest"],
    routes: ["/admin/controle-continu"],
  },
  {
    moteur: "code_graph",
    dossiers: ["code-graph"],
    routeurs: ["codeGraph"],
    routes: ["/admin/memoire-technique"],
  },
  {
    moteur: "completion_center",
    dossiers: ["completion"],
    routeurs: ["completion"],
    routes: ["/admin/completion"],
  },
  {
    moteur: "workflow",
    dossiers: ["modules/hr-direction.ts", "modules/operations.ts", "routers/operations.ts", "routers/objectifs.ts"],
    routeurs: ["governance", "platform", "quality", "hr", "procurement", "investor", "objectifs"],
    routes: ["/operations", "/operations/*", "/superadmin/admin-general", "/superadmin/admin-objectif", "/superadmin/centre-r-h", "/superadmin/admin-employes", "/superadmin/gestion-employes-m-k-a-p-m-s", "/investisseurs/*", "/recrutement", "/recrutement/*", "/corporate", "/corporate/*", "/mission"],
  },
  {
    moteur: "analytics",
    dossiers: ["modules/history.ts", "routers/historique.ts", "routers/statistiques.ts"],
    routeurs: ["historique", "statistiques"],
    routes: ["/historique", "/historique-consultations", "/superadmin/admin-statistiques", "/superadmin/admin-historique-vehicules"],
  },
  // ── Paiement & finance ─────────────────────────────────────────────────
  {
    moteur: "payment",
    dossiers: ["payment-engine", "modules/payment-admin-review.ts", "modules/payment-review-context.ts", "ia-commerce", "modules/annonce-assistance-ia.ts", "modules/annonce-assistance-rejeu.ts", "modules/annonce-assistance-rejeu.test.ts", "modules/boost-active.ts", "modules/boost-settlement.ts", "modules/boost-settlement-db.ts", "stripeWebhook.ts", "lib/stripe.ts", "lib/stripe-subscription-period.ts", "lib/native-digital-commerce.ts", "lib/subscription-cancellation.ts", "lib/payment-errors.ts", "modules/wallet.ts", "modules/wallet-ledger.ts", "routers/wallet.ts", "modules/installments.ts", "routers/installments.ts", "routers/abonnements.ts", "routers/badges.ts"],
    routeurs: ["paymentEngine", "iaCommerce", "wallet", "installments", "abonnements", "badges"],
    routes: ["/wallet", "/abonnements", "/abonnements-definitifs", "/paiement/*", "/paiement-vehicule/:id", "/superadmin/admin-paiements", "/superadmin/admin-abonnements", "/superadmin/admin-commissions", "/superadmin/tarifs-ia", "/badges-definitifs", "/superadmin/admin-badges"],
  },
  {
    moteur: "payment_orchestrator",
    dossiers: ["payment-orchestrator"],
    routeurs: ["paymentOrchestrator"],
    routes: [],
  },
  {
    moteur: "payout_engine",
    dossiers: ["payout-engine"],
    routeurs: ["payoutEngine"],
    routes: [],
  },
  {
    moteur: "document_engine",
    dossiers: ["document-engine"],
    routeurs: ["documentEngine"],
    routes: [],
  },
  {
    moteur: "order_engine",
    dossiers: ["order-engine"],
    routeurs: ["orderEngine"],
    routes: [
      "/vehicule-sur-commande",
      "/vehicule-sur-commande/depot",
      "/vehicule-sur-commande/mes-vehicules",
      "/vehicule-sur-commande/mes-vehicules/:orderItemId",
      "/vehicule-sur-commande/mes-commandes",
      "/vehicule-sur-commande/mes-commandes/:orderItemId",
    ],
  },
  {
    // Demande Direction 26/10 — fiche produit adaptative (vente_normale /
    // sur_commande / constructeur_mkapms). Appelé par Vehicule.tsx
    // (client/src/pages/Vehicule.tsx : trpc.productPageEngine.config), dont
    // l'écran "/vehicule/:id" reste déclaré par "achat" (même infrastructure
    // partagée que achat_officiel/achat_pro ci-dessous) : ce moteur possède
    // son propre dossier et son propre routeur, jamais la route — une fiche
    // produit fait bien plus que choisir le type d'affichage.
    moteur: "product_page_engine",
    dossiers: ["product-page-engine"],
    routeurs: ["productPageEngine"],
    routes: [],
  },
  {
    moteur: "financial_intelligence",
    dossiers: ["financial-intelligence"],
    routeurs: ["financialIntelligence"],
    routes: [],
  },
  {
    moteur: "accounting_internal",
    dossiers: ["accounting-internal"],
    routeurs: ["accountingInternal"],
    routes: ["/compta-dirigeant"],
  },
  {
    moteur: "accounting_marketplace",
    dossiers: ["accounting-marketplace"],
    routeurs: ["accountingMarketplace", "cabinets"],
    routes: ["/comptables"],
  },
  {
    moteur: "comptabilite",
    dossiers: ["modules/comptabilite.ts", "routers/comptabilite.ts"],
    routeurs: ["comptabilite"],
    routes: ["/comptabilite", "/comptabilite/*", "/superadmin/comptabilite-complete"],
  },
  {
    moteur: "finance",
    dossiers: ["modules/financeplus.ts", "routers/financeplus.ts"],
    routeurs: ["financeplus"],
    routes: ["/finance", "/finance/*"],
  },
  // ── Univers ────────────────────────────────────────────────────────────
  {
    moteur: "achat",
    dossiers: ["routers/annonces.ts", "modules/annonce-publique.ts", "modules/comparable-exact.ts", "routers/favoris.ts", "routers/favoris-projection.ts", "routers/reservations.ts", "routers/devis.ts"],
    routeurs: ["annonces", "favoris", "reservations", "devis"],
    routes: ["/acheter", "/acheter/camions", "/acheter/camions-engins", "/acheter/minibus", "/acheter/moto", "/acheter/utilitaires", "/acheter/vtc-taxi", "/acheter/promotions", "/carburant/:valeur", "/marque/:valeur", "/acheter/historique-vehicule", "/vehicule/:id", "/voiture-occasion", "/moto-occasion", "/favoris", "/comparateur", "/devis", "/services", "/superadmin/admin-moderation-annonces", "/superadmin/admin-fraude"],
    sourcesBus: ["annonces"],
  },
  {
    // Vérifié : filtre du catalogue "achat" par categorieAnnonce="officielle"
    // (client/src/pages/VenteMKAPMS.tsx : trpc.annonces.list). Le routeur
    // "annonces" reste déclaré uniquement par "achat" (gen-moteurs.mjs
    // impose un routeur = un seul moteur propriétaire) : ce n'est pas un
    // manque de connexion, c'est une infrastructure partagée avec le parent.
    moteur: "achat_officiel",
    dossiers: [],
    routeurs: [],
    routes: ["/acheter/mkapms-officiel", "/acheter/mkapms-officiel/*"],
  },
  {
    // Vérifié : filtre du catalogue "achat" par categorieAnnonce="professionnelle"
    // (client/src/pages/VentePro.tsx : trpc.annonces.list) — même remarque
    // que achat_officiel ci-dessus.
    moteur: "achat_pro",
    dossiers: [],
    routeurs: [],
    routes: ["/acheter/professionnel", "/acheter/professionnel/*"],
  },
  {
    // Vérifié : filtre du catalogue "achat" par categorieAnnonce="particulier"
    // (client/src/pages/VenteParticulier.tsx : trpc.annonces.list) — même
    // remarque que achat_officiel ci-dessus.
    moteur: "achat_particulier",
    dossiers: [],
    routeurs: [],
    routes: ["/acheter/particulier", "/acheter/particulier/*"],
  },
  {
    // Vérifié : dépôt et gestion d'annonces (client/src/pages/Vendre.tsx :
    // trpc.annonces.create/update) — même infrastructure partagée que
    // "achat" (routeur "annonces"), voir remarque ci-dessus.
    moteur: "vente",
    dossiers: [],
    routeurs: [],
    routes: ["/vendre", "/vente", "/vente/*", "/depot-annonce", "/depot-annonce/*", "/dossier-client", "/superadmin/admin-vente"],
  },
  {
    moteur: "vente_officiel",
    dossiers: ["modules/depotvente.ts", "routers/depotvente.ts"],
    routeurs: ["depotVente"],
    routes: ["/depot-vente"],
  },
  {
    // Vérifié : inscription pro vente (client/src/pages/
    // InscriptionProVente.tsx) utilise réellement kyc.submitDocuments +
    // pro.createProfile — mais ces routeurs sont déjà déclarés par
    // "identity" et "pro_portal" (gen-moteurs.mjs : un routeur = un seul
    // moteur propriétaire). Infrastructure partagée, pas un manque.
    moteur: "vente_pro",
    dossiers: [],
    routeurs: [],
    routes: ["/acheter/espace-pro", "/acheter/inscription-pro", "/vente/resume-vendeur"],
  },
  {
    // Vérifié : dépôt et suivi des annonces du particulier
    // (client/src/pages/MesAnnonces.tsx : trpc.annonces.myList/update/
    // remove/prolong) — même infrastructure partagée que "achat" ci-dessus.
    moteur: "vente_particulier",
    dossiers: [],
    routeurs: [],
    routes: ["/acheter/depot-annonce", "/acheter/mes-annonces", "/vente/mes-annonces"],
  },
  {
    // Tâche #56 : rentalApplications (server/schema.ts) existait dans le
    // schéma depuis toujours (candidature/qualification de location flotte,
    // caution incluse) mais aucun routeur ne le touchait. Réutilisé tel
    // quel par routers/rentalApplications.ts, jamais une seconde table.
    moteur: "location",
    dossiers: ["routers/rentalApplications.ts", "routers/rentalContracts.ts", "routers/waitlist.ts"],
    routeurs: ["lavage", "karting", "rentalApplications", "rentalContracts", "waitlist"],
    routes: ["/location/:slug", "/location/mes-candidatures", "/louer", "/louer/vtc-taxi", "/louer/vtc-taxi/*", "/louer/camions", "/louer/camions/*", "/louer/minibus", "/louer/minibus/*", "/louer/utilitaires", "/louer/utilitaires/*", "/louer/mkapms", "/louer/mkapms/*", "/louer/loa", "/louer/comparateur", "/louer/favoris", "/louer/historique", "/louer/calendrier", "/louer/liste-attente", "/louer/penalites", "/louer/remplacement", "/louer/renouvellement", "/louer/multi-vehicules", "/louer/reservations-recurrentes", "/louer/score-confiance", "/louer/programme-vtc", "/superadmin/admin-location", "/vtc-taxi", "/location-*"],
  },
  {
    // Vérifié : catalogue location filtré profil pro
    // (client/src/pages/LocationPro.tsx : trpc.annonces.list) — même
    // infrastructure partagée que "achat" ci-dessus (routeur "annonces").
    moteur: "location_pro",
    dossiers: [],
    routeurs: [],
    routes: ["/louer/pro", "/louer/pro/*", "/louer/conducteurs", "/louer/franchises", "/louer/renouvellement-flotte", "/louer/tableau-bord-loueur", "/louer/score-loueur", "/entreprises", "/entreprises/*"],
  },
  {
    // Vérifié : catalogue location filtré profil particulier
    // (client/src/pages/LocationParticulier.tsx : trpc.annonces.list) —
    // même remarque que location_pro ci-dessus.
    moteur: "location_particulier",
    dossiers: [],
    routeurs: [],
    routes: ["/louer/particulier", "/louer/particulier/*"],
  },
  {
    moteur: "vo",
    dossiers: ["modules/vo.ts", "routers/vo.ts"],
    routeurs: ["vo"],
    routes: ["/vo", "/vo/*"],
  },
  {
    moteur: "vo_engine",
    dossiers: ["vo-engine"],
    routeurs: ["voEngine"],
    routes: ["/acheter/estimation", "/acheter/reprise", "/louer/certifies"],
  },
  {
    moteur: "vo_espaces",
    dossiers: ["vo-espaces"],
    routeurs: ["voEspaces"],
    routes: ["/inscription-pro-vo"],
  },
  {
    moteur: "garage",
    dossiers: ["routers/garages.ts", "public-garage-visibility.ts", "public-garage-visibility.test.ts"],
    routeurs: ["garages"],
    routes: ["/garages", "/reparer", "/garage", "/mecanicien-domicile", "/garage-auto", "/garage-plus", "/superadmin/admin-garage", "/superadmin/garages/:garageId", "/garage/assistance-routiere", "/garage/boutique-pieces", "/garage/carrosserie-garage", "/garage/centre-lavage", "/garage/centre-reclamations", "/garage/commande-pieces", "/garage/contrats-flottes", "/garage/demande-devis", "/garage/depannage-avance", "/garage/depannage-garage", "/garage/diagnostic-avance", "/garage/diagnostic-garage", "/garage/dossiers-flottes", "/garage/entretiens-preventifs", "/garage/esthetique-auto", "/garage/flottes-entreprises", "/garage/fournisseurs-garage", "/garage/garage-particulier", "/garage/garage-professionnel", "/garage/garantie-travaux", "/garage/lavage-preparation", "/garage/multi-garages", "/garage/objectif-final-garage", "/garage/objectif-garage", "/garage/panier-pieces", "/garage/pneumatiques", "/garage/pneumatiques-avance", "/garage/preparation-vente-v-o", "/garage/preparation-vente-vo", "/garage/prise-rendez-vous", "/garage/recherche-pieces", "/garage/relance-client", "/garage/reseau-partenaires", "/garage/reservation-atelier", "/garage/statistiques-garage", "/garage/transfert-dossiers", "/garage/vehicules-attente", "/garage/historique-garage", "/garage/photos-intervention", "/garage/photos-techniques", "/garage/suivi-temps-reel"],
  },
  {
    moteur: "atelier",
    dossiers: ["atelier-engine"],
    routeurs: ["atelierEngine"],
    routes: ["/atelier-pro", "/garage/validation-interne", "/garage/controle-qualite-garage", "/garage/controle-qualite-premium", "/garage/stock-pieces", "/garage/commandes-automatiques", "/garage/reception-vehicule", "/garage/restitution-client", "/garage/planning-atelier", "/garage/validation-client", "/garage/ordre-reparation", "/garage/file-attente-atelier", "/garage/fiches-techniciens", "/garage/gestion-mecaniciens", "/garage/gestion-outillage", "/garage/gestion-ponts", "/garage/rentabilite-atelier", "/garage/tableau-bord-chef-atelier", "/garage/temps-intervention"],
  },
  {
    moteur: "pieces",
    dossiers: ["modules/pieces.ts", "routers/pieces.ts"],
    routeurs: ["pieces", "warehouses"],
    routes: ["/pieces", "/pieces/*", "/superadmin/admin-pieces"],
  },
  {
    moteur: "depannage",
    dossiers: ["modules/depannage.ts", "routers/depannage.ts"],
    routeurs: ["depannage"],
    routes: ["/depannage", "/depannage/*", "/superadmin/admin-depannage", "/louer/assistance"],
  },
  {
    moteur: "livraison",
    dossiers: ["modules/livraison.ts", "routers/livraison.ts", "delivery-handover"],
    routeurs: ["livraison"],
    routes: ["/livraison", "/livraison/*"],
  },
  {
    moteur: "livraison_vehicule",
    dossiers: ["vehicle-delivery"],
    routeurs: ["livraisonVehicule"],
    routes: ["/louer/livraison", "/livraison-vehicule", "/labs/reseau-convoyeurs", "/suivi-vehicule", "/suivi-vehicule/*"],
  },
  {
    moteur: "transport",
    dossiers: ["modules/transport.ts", "routers/transport.ts"],
    routeurs: ["transport"],
    routes: ["/labs/reseau-transport", "/labs/reseau-transport-marchandises", "/labs/reseau-transport-personnes", "/operations/m-k-a-p-m-s-transport", "/vente/transport"],
  },
  {
    moteur: "importafrica",
    dossiers: ["modules/importafrica.ts", "routers/importafrica.ts"],
    routeurs: ["importAfrica"],
    routes: ["/import-africa", "/import-africa/*"],
  },
  {
    moteur: "risque_import",
    dossiers: ["import-risk"],
    routeurs: ["risqueImport"],
    routes: [],
    sourcesBus: ["import_risk"],
  },
  {
    moteur: "estimation",
    dossiers: ["estimation-hub"],
    routeurs: ["estimation"],
    routes: [],
  },
  {
    moteur: "shop_link",
    dossiers: ["shop-link"],
    routeurs: ["shopLink"],
    routes: ["/admin/boutique-cable"],
  },
  {
    moteur: "frontier_os",
    dossiers: ["frontier-os"],
    routeurs: ["frontierOs"],
    routes: ["/admin/centre-cyber-electrique"],
  },
  {
    moteur: "marketing",
    dossiers: ["modules/marketing.ts", "routers/marketing.ts", "services/home-banner-rules.ts", "services/campaign-engine.ts", "services/marketing-consent-policy.ts", "services/marketing-mail.ts", "services/newsletter-consent.ts"],
    routeurs: ["marketing", "loyalty"],
    routes: ["/marketing", "/marketing/*", "/demande-publicite", "/publicite/:id", "/publicite-interne", "/desabonnement", "/superadmin/campagnes-email", "/rewards"],
  },
  {
    moteur: "cartegrise",
    dossiers: ["modules/cartegrise.ts", "modules/cartegrise-catalogue.ts", "routers/cartegrise.ts"],
    routeurs: ["carteGrise"],
    routes: ["/carte-grise", "/carte-grise/*", "/demarches", "/demarches/*", "/superadmin/admin-demarches"],
  },
  {
    // Annuaire vérifié et demande de contrôle : contrôles officiels non connectés.
    // Les écrans d’état des lieux et d’inspection restent partiels.
    moteur: "controle_technique",
    dossiers: ["routers/controle-technique.ts"],
    routeurs: ["controleTechnique"],
    routes: ["/garage/controle-technique", "/superadmin/admin-controle-technique", "/louer/inspection", "/louer/etats-vehicule"],
  },
  {
    moteur: "assurance",
    dossiers: ["insurance-engine"],
    routeurs: ["insuranceEngine", "insurance"],
    routes: ["/operations/m-k-a-p-m-s-assurance"],
  },
  {
    moteur: "energie_recharge",
    dossiers: ["charging-engine"],
    routeurs: ["chargingEngine"],
    routes: ["/labs/energy-recharge"],
  },
  {
    moteur: "avis_reputation",
    dossiers: ["reputation-engine", "modules/reviews.ts", "routers/reviews.ts", "routers/reviewsV2.ts", "routers/app-feedback.ts"],
    routeurs: ["reputationEngine", "reviews", "appFeedback"],
    routes: ["/admin/reputation", "/avis/:univers", "/compte/avis", "/pro/avis", "/vente/avis", "/superadmin/admin-moderation-avis", "/confiance"],
  },
  {
    moteur: "connecteur_google_business",
    dossiers: ["connectors/google-business"],
    routeurs: ["googleBusiness"],
    routes: ["/superadmin/admin-google-business"],
  },
  {
    moteur: "proximity_engine",
    dossiers: ["proximity-engine"],
    routeurs: ["proximity"],
    routes: ["/pres-de-moi", "/superadmin/mini-plateformes"],
  },
  {
    moteur: "partner_engine",
    dossiers: ["partner-engine"],
    routeurs: ["partnerEngine", "partners", "partnerApi"],
    routes: ["/partenaires", "/partenaires/*", "/rejoindre", "/superadmin/partenaires", "/superadmin/partenaires/reseau/:partnerId", "/superadmin/partenaires/opportunites/:opportunityId"],
  },
  {
    // LOT 1 du Plan Maître Fournisseurs — registre, onboarding, connecteurs,
    // mapping. Pas encore d'écran dédié (LOT 7 "Portails") : routes vides,
    // honnêtement déclaré en staging tant que la Direction n'a pas validé un
    // premier fournisseur réel de bout en bout.
    moteur: "supplier_engine",
    dossiers: ["supplier-engine", "routers/supplier-portal.ts", "modules/supplier-public-boundary.ts"],
    routeurs: ["supplierEngine", "supplierPortal"],
    routes: ["/espace-fournisseur", "/espace-transporteur", "/superadmin/fournisseurs"],
  },
  {
    // LOT 1bis — Partner Outreach Engine (mission Direction 26/10) : registre
    // de prospection à froid (contacts approchés, statuts identifié →
    // contacté → réponse reçue → ... → actif/refusé), en amont de
    // partner_engine (candidature) et supplier_engine (fiche fournisseur) —
    // ne les duplique pas, les nourrit.
    moteur: "partner_outreach_engine",
    dossiers: ["partner-outreach-engine"],
    routeurs: ["partnerOutreachEngine"],
    routes: ["/superadmin/prospection-partenaires"],
  },
  {
    // LOT 2 du Plan Maître Fournisseurs — véhicules uniquement (jamais Pièces
    // [LOT 3] ni Transport/Livraison [LOT 4]). Pas encore d'écran dédié (LOT 7
    // "Portails") : routes vides, staging tant qu'aucun véhicule fournisseur
    // réel n'a été publié de bout en bout.
    moteur: "vehicle_engine",
    dossiers: ["vehicle-engine"],
    routeurs: ["vehicleEngine"],
    routes: [],
  },
  {
    // LOT 3 du Plan Maître Fournisseurs — pièces automobiles uniquement
    // (jamais Transport/Livraison [LOT 4] ni Paiements complets [LOT 5]).
    // Pas encore d'écran dédié (LOT 7 "Portails") : routes vides, staging
    // tant qu'aucune pièce fournisseur réelle n'a été publiée de bout en bout.
    moteur: "parts_engine",
    dossiers: ["parts-engine"],
    routeurs: ["partsEngine"],
    routes: [],
  },
  {
    // LOT 4 du Plan Maître Fournisseurs — transport/livraison. Gateway,
    // Carrier Connectors, Quote/Routing/Multi-Leg/Tracking Engines. Aucune
    // vraie clé transporteur aujourd'hui (NOT_CONNECTED honnête). Pas encore
    // d'écran dédié (LOT 7 "Portails") : routes vides.
    moteur: "logistics_engine",
    dossiers: ["logistics-engine"],
    routeurs: ["logisticsEngine"],
    routes: [],
  },
  {
    moteur: "pro_portal",
    dossiers: ["pro-portal", "professional-marketplace", "modules/pro.ts", "routers/pro.ts", "routers/api.ts", "services/apiIntegration.ts"],
    routeurs: ["proPortal", "professionalMarketplace", "pro", "api", "formation"],
    routes: ["/pro", "/pro/*", "/b2b", "/missions-professionnelles", "/espace-pro", "/mobile", "/mobile/*"],
  },
  {
    moteur: "pro_account",
    dossiers: ["pro-account"],
    routeurs: ["proAccount"],
    routes: ["/superadmin/admin-comptes-pro"],
  },
  {
    // Fusionné avec "encheres" : c'était le même backend, jamais branché
    // côté écran (VenteEncheres.tsx, /acheter/encheres, appelait 0
    // procédure tRPC et affichait un catalogue entièrement fabriqué).
    // Auction Engine porte désormais les deux surfaces client réelles :
    // le catalogue (/acheter/encheres) ET les enchères en direct
    // (/encheres/live) — un seul et même moteur, jamais deux déclarations
    // pour un seul backend.
    moteur: "auction_engine",
    dossiers: ["auction-engine"],
    routeurs: ["auctionEngine"],
    routes: ["/acheter/encheres", "/acheter/encheres/operations", "/encheres", "/encheres/*", "/encheres/live"],
  },
];
