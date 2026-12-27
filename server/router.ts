import { router } from "./trpc.js";
import {developerConsentRouter} from "./connectors/developer-consent/index.js";
import { investmentRouter } from "./investment/router.js";
import { authRouter } from "./routers/auth.js";
import { reviewRouter } from "./identity-os/review-router.js";
import { annoncesRouter } from "./routers/annonces.js";
import { garagesRouter } from "./routers/garages.js";
import { devisRouter } from "./routers/devis.js";
import { favorisRouter } from "./routers/favoris.js";
import { abonnementsRouter } from "./routers/abonnements.js";
import { reservationsRouter } from "./routers/reservations.js";
import { rentalApplicationsRouter } from "./routers/rentalApplications.js";
import { rentalContractsRouter } from "./routers/rentalContracts.js";
import { objectifsRouter } from "./routers/objectifs.js";
import { badgesRouter } from "./routers/badges.js";
import { statistiquesRouter } from "./routers/statistiques.js";
import { waitlistRouter } from "./routers/waitlist.js";
import { messagesRouter } from "./routers/messages.js";
import { metaRouter } from "./routers/meta.js";
import { adminRouter } from "./routers/admin.js";
import { supportRouter } from "./routers/support.js";
// Modules fédérés (Plan A→Z) — chaque univers indépendant.
import { modulesRouter } from "./routers/modules.js";
import { rbacRouter } from "./routers/rbac.js";
import { piecesRouter } from "./routers/pieces.js";
import { financeplusRouter } from "./routers/financeplus.js";
import { supplierPortalRouter } from "./routers/supplier-portal.js";
import { livraisonRouter } from "./routers/livraison.js";
import { controleTechniqueRouter } from "./routers/controle-technique.js";
import { depannageRouter } from "./routers/depannage.js";
import { transportRouter } from "./routers/transport.js";
import { importafricaRouter } from "./routers/importafrica.js";
import { walletRouter } from "./routers/wallet.js";
import { contractsRouter } from "./routers/contracts.js";
import { installmentsRouter } from "./routers/installments.js";
import { marketingRouter } from "./routers/marketing.js";
import { historiqueRouter } from "./routers/historique.js";
import { kycRouter } from "./routers/kyc.js";
import { currencyRouter } from "./routers/currency.js";
import { notificationsRouter, searchesRouter } from "./routers/notifications.js";
import { reviewsRouter } from "./routers/reviews.js";
import { disputesRouter, partnersRouter, warehousesRouter, countriesRouter, loyaltyRouter, documentsRouter, dossiersRouter, governanceRouter, platformRouter, insuranceRouter, labRouter, procurementRouter, hrRouter, qualityRouter, investorRouter, mediaRouter, partnerApiRouter, lavageRouter, kartingRouter, formationRouter, platformMapRouter } from "./routers/operations.js";
import { depotVenteRouter } from "./routers/depotvente.js";
import { voRouter } from "./routers/vo.js";
import { comptabiliteRouter, cabinetsRouter } from "./routers/comptabilite.js";
import { carteGriseRouter } from "./routers/cartegrise.js";
import { proRouter } from "./routers/pro.js";
import { apiRouter } from "./routers/api.js";
import { reviewsV2Router } from "./routers/reviewsV2.js";
import { seoRouter } from "./routers/seo.js";
import { coreEngineRouter } from "./routers/coreEngine.js";
// Smart Engine — module intelligent isolé (développé séparément, connexion contrôlée)
import { smartEngineRouter } from "./smart-engine/router.js";
// Permission Engine — moteur central d'autorisation isolé (connexion contrôlée)
import { permissionEngineRouter } from "./permission-engine/router.js";
// Redirection Engine — moteur central de redirection isolé (connexion contrôlée)
import { redirectionEngineRouter } from "./redirection-engine/router.js";
import { buttonEngineRouter } from "./button-engine/router.js";
import { engineRegistryRouter } from "./engine-registry/router.js";
import { paymentEngineRouter } from "./payment-engine/router.js";
// Moteurs centraux — Coordination Intelligence & Décision + Supervision & Opérations (Phase 55)
import { centralEnginesRouter } from "./central-engines/router.js";
// Identity OS — moteur d'identité universel (Sprint 1)
import { identityRouter } from "./identity-os/router.js";
// Country OS + Language OS — registres mondiaux (règle MOS #15)
import { countryOsRouter } from "./country-os/index.js";
import { languageOsRouter } from "./language-os/index.js";
// Notification OS — moteur unifié multi-canaux (règle MOS #15)
import { notificationOsRouter } from "./notification-os/index.js";
// Document OS — registre unifié des documents (règle MOS #15)
import { documentOsRouter } from "./document-os/index.js";
// Customer Journey OS — entonnoir de parcours client (règle MOS #15)
import { customerJourneyOsRouter } from "./customer-journey-os/index.js";
// Audit OS — journal d'audit centralisé (règle MOS #15)
import { auditOsRouter } from "./audit-os/index.js";
// Search OS — moteur de recherche unifié (règle MOS #15)
import { searchOsRouter } from "./search-os/index.js";
// Monitoring OS — surveillance permanente (règle MOS #15)
import { monitoringOsRouter } from "./monitoring-os/index.js";
// Scheduler OS — registre central des tâches planifiées (règle MOS #15)
import { schedulerOsRouter } from "./scheduler-os/index.js";
import { shopLinkRouter } from "./shop-link/index.js";
import { frontierOsRouter } from "./frontier-os/index.js";
// Media OS — optimisation/dédoublonnage des médias (règle MOS #15)
import { mediaOsRouter } from "./media-os/index.js";
// Backup & Recovery OS — sauvegardes + restauration contrôlée (règle MOS #15)
import { backupOsRouter } from "./backup-os/index.js";
// Contrat OS — cycle de vie des contrats au-dessus de Document OS (règle MOS #15)
import { contractOsRouter } from "./contract-os/index.js";
// Messagerie OS — sécurité/modération/supervision au-dessus des messages (règle MOS #15)
import { messagingOsRouter } from "./messaging-os/index.js";
// Support OS — priorités/file/suivi au-dessus des tickets (règle MOS #15)
import { supportOsRouter } from "./support-os/index.js";
// Apprentissage Intelligence — supervision (lecture seule) de l'apprentissage du Smart Engine (Phase 54)
import { aiLearningOsRouter } from "./ai-learning-os/index.js";
// Notation par les comptes : application / service / client
import { appFeedbackRouter } from "./routers/app-feedback.js";
// Global Visibility Engine — moteur central de visibilité mondiale (SEO/GEO/audience/social)
import { visibilityOsRouter } from "./visibility-os/index.js";
// Pro Portal Engine — portail professionnel mondial (.pro) : métiers, offre à la carte
import { proPortalRouter } from "./pro-portal/index.js";
import { proAccountRouter } from "./pro-account/index.js";
import { professionalMarketplaceRouter } from "./professional-marketplace/index.js";
// Account Routing Engine — chaque compte revient automatiquement dans son univers
import { accountRoutingRouter } from "./account-routing/index.js";
// VO Engine — estimation, reprise et dossier VO
import { voEngineRouter } from "./vo-engine/index.js";
// VO Espaces — cloisonnement officiel / professionnel / particulier
import { voEspacesRouter } from "./vo-espaces/index.js";
// Payment Orchestrator + Intelligence financière — points 27 & 29
import { paymentOrchestratorRouter } from "./payment-orchestrator/index.js";
import { financialIntelligenceRouter } from "./financial-intelligence/index.js";
// Comptabilité en deux univers séparés — point 26
import { accountingInternalRouter } from "./accounting-internal/index.js";
import { accountingMarketplaceRouter } from "./accounting-marketplace/index.js";
// Auction Engine — enchères particuliers et professionnels
import { auctionEngineRouter } from "./auction-engine/index.js";
// Proximity Engine — « près de moi » + complétude des mini-plateformes (points 34-35)
import { proximityEngineRouter } from "./proximity-engine/index.js";
import { partnerEngineRouter } from "./partner-engine/index.js";
import { partnerOutreachEngineRouter } from "./partner-outreach-engine/index.js";
import { supplierEngineRouter } from "./supplier-engine/index.js";
import { vehicleEngineRouter } from "./vehicle-engine/index.js";
import { partsEngineRouter } from "./parts-engine/index.js";
import { logisticsEngineRouter } from "./logistics-engine/index.js";
import { payoutEngineRouter } from "./payout-engine/index.js";
import { documentEngineRouter } from "./document-engine/index.js";
import { orderEngineRouter } from "./order-engine/index.js";
import { productPageEngineRouter } from "./product-page-engine/index.js";
import { insuranceEngineRouter } from "./insurance-engine/index.js";
import { chargingEngineRouter } from "./charging-engine/index.js";
import { vehicleDeliveryRouter } from "./vehicle-delivery/index.js";
// Reviews & Reputation Engine (points 46-48)
import { reputationEngineRouter } from "./reputation-engine/index.js";
import { googleBusinessRouter } from "./connectors/google-business/index.js";
// Automotive Knowledge Engine (points 60-63, 83, 87)
import { knowledgeEngineRouter } from "./knowledge-engine/index.js";
import { countryPolicyRouter } from "./country-policy/index.js";
import { importRiskRouter } from "./import-risk/index.js";
import { estimationHubRouter } from "./estimation-hub/index.js";
import { resilienceRouter } from "./resilience/index.js";
import { commandCenterRouter } from "./command-center/index.js";
import { rdLabRouter } from "./rd-lab/index.js";
import { aiFabricRouter } from "./ai-fabric/index.js";
import { activationAuditRouter } from "./activation-audit/index.js";
import { siteVerificationRouter } from "./site-verification/router.js";
import { indexationRouter } from "./indexation/index.js";
import { productEngineRouter } from "./product-engine/index.js";
import { smartAuditRouter } from "./smart-audit/index.js";
import { eventBusRouter } from "./event-bus/index.js";
import { continuousTestRouter } from "./continuous-test/index.js";
import { codeGraphRouter } from "./code-graph/index.js";
import { completionRouter } from "./completion/index.js";
import { intelligencesRouter } from "./intelligences/index.js";
import { accountDeletionRouter } from "./account-deletion/index.js";
import { mediaAuthenticityRouter } from "./media-authenticity/index.js";
import { userPreferencesRouter } from "./user-preferences/index.js";
import { atelierEngineRouter } from "./atelier-engine/index.js";
import { autoBranchementRouter } from "./auto-branchement/index.js";
import { iaCommerceRouter } from "./ia-commerce/router.js";

export const appRouter = router({
  auth: authRouter,
  review: reviewRouter,
  developerConsent: developerConsentRouter,
  annonces: annoncesRouter,
  garages: garagesRouter,
  devis: devisRouter,
  favoris: favorisRouter,
  abonnements: abonnementsRouter,
  reservations: reservationsRouter,
  rentalApplications: rentalApplicationsRouter,
  rentalContracts: rentalContractsRouter,
  objectifs: objectifsRouter,
  badges: badgesRouter,
  statistiques: statistiquesRouter,
  waitlist: waitlistRouter,
  messages: messagesRouter,
  meta: metaRouter,
  admin: adminRouter,
  support: supportRouter,
  // Univers / modules
  modules: modulesRouter,
  rbac: rbacRouter,
  pieces: piecesRouter,
  financeplus: financeplusRouter,
  supplierPortal: supplierPortalRouter,
  livraison: livraisonRouter,
  depannage: depannageRouter,
  controleTechnique: controleTechniqueRouter,
  transport: transportRouter,
  importAfrica: importafricaRouter,
  wallet: walletRouter,
  contracts: contractsRouter,
  installments: installmentsRouter,
  marketing: marketingRouter,
  historique: historiqueRouter,
  kyc: kycRouter,
  currency: currencyRouter,
  notifications: notificationsRouter,
  searches: searchesRouter,
  reviews: reviewsRouter,
  // Parties 7-15 (litiges, partenaires, entrepôts, pays)
  disputes: disputesRouter,
  partners: partnersRouter,
  warehouses: warehousesRouter,
  countries: countriesRouter,
  // Parties 16-18 (fidélité, coffre-fort, dossier véhicule)
  loyalty: loyaltyRouter,
  documents: documentsRouter,
  dossiers: dossiersRouter,
  // Parties 19-20 (gouvernance/filiales/franchises, continuité/sécurité)
  governance: governanceRouter,
  platform: platformRouter,
  // Parties 21 & 23 (assurances, MKA.P-MS Lab)
  insurance: insuranceRouter,
  lab: labRouter,
  // Parties 24-29 (achat, RH, qualité, investisseurs, médias, API partenaires)
  procurement: procurementRouter,
  hr: hrRouter,
  quality: qualityRouter,
  investor: investorRouter,
  // Investissement (droit économique temporaire univers+pays+durée) — jamais
  // à confondre avec "investor" ci-dessus (tableau de bord croissance pour
  // investisseurs en capital) : voir server/investment/schema.ts.
  investment: investmentRouter,
  media: mediaRouter,
  partnerApi: partnerApiRouter,
  // Univers Lavage / Karting / Formation (complets, masqués au public) + carte plateforme
  lavage: lavageRouter,
  karting: kartingRouter,
  formation: formationRouter,
  platformMap: platformMapRouter,
  depotVente: depotVenteRouter,
  vo: voRouter,
  comptabilite: comptabiliteRouter,
  cabinets: cabinetsRouter,
  carteGrise: carteGriseRouter,
  pro: proRouter,
  api: apiRouter,
  // Système d'avis universel + SEO (modules indépendants)
  reviewsV2: reviewsV2Router,
  seo: seoRouter,
  // Core Engine — moteur d'orchestration (staging, connecté mais non intégré)
  coreEngine: coreEngineRouter,
  // Smart Engine — Système Intelligent MKA.P-MS (isolé, connexion contrôlée)
  smartEngine: smartEngineRouter,
  // Permission Engine — Moteur de Permissions MKA.P-MS (isolé, connexion contrôlée)
  permissionEngine: permissionEngineRouter,
  redirectionEngine: redirectionEngineRouter,
  // Moteur de boutons — chaque bouton déclare son action, le moteur l'exécute
  buttonEngine: buttonEngineRouter,
  // Moteur d'Atelier — validations, contrôle qualité, stock garage, report de RDV
  atelierEngine: atelierEngineRouter,
  // Auto-branchement — chaque cliquable rendu au Moteur de boutons et à la Redirection
  autoBranchement: autoBranchementRouter,
  engineRegistry: engineRegistryRouter,
  paymentEngine: paymentEngineRouter,
  iaCommerce: iaCommerceRouter,
  // Coordination des deux moteurs centraux (Phase 55)
  centralEngines: centralEnginesRouter,
  // Notation de l'application / d'un service / d'un client
  appFeedback: appFeedbackRouter,
  // Identity OS — moteur transversal fondateur (namespace `identity.*`)
  identity: identityRouter,
  // Country OS + Language OS — registres mondiaux (règle MOS #15)
  country: countryOsRouter,
  language: languageOsRouter,
  // Notification OS — moteur unifié multi-canaux (règle MOS #15)
  notificationOs: notificationOsRouter,
  // Document OS — registre unifié des documents (règle MOS #15)
  documentOs: documentOsRouter,
  customerJourneyOs: customerJourneyOsRouter,
  searchOs: searchOsRouter,
  schedulerOs: schedulerOsRouter,
  shopLink: shopLinkRouter,
  frontierOs: frontierOsRouter,
  mediaOs: mediaOsRouter,
  monitoringOs: monitoringOsRouter,
  auditOs: auditOsRouter,
  backupOs: backupOsRouter,
  contractOs: contractOsRouter,
  messagingOs: messagingOsRouter,
  supportOs: supportOsRouter,
  aiLearningOs: aiLearningOsRouter,
  // Global Visibility Engine — visibilité mondiale (SEO + Intelligence/GEO + audience + réseaux sociaux)
  visibilityOs: visibilityOsRouter,
  // Pro Portal Engine — portail professionnel mondial (.pro)
  proPortal: proPortalRouter,
  // Pro Account Engine — dossier professionnel légal et activation contrôlée
  proAccount: proAccountRouter,
  professionalMarketplace: professionalMarketplaceRouter,
  // Account Routing Engine — univers d'un compte (particulier, métiers, direction)
  accountRouting: accountRoutingRouter,
  voEngine: voEngineRouter,
  voEspaces: voEspacesRouter,
  // Recherche locale par service + matrice des univers en mini-plateformes
  proximity: proximityEngineRouter,
  partnerEngine: partnerEngineRouter,
  partnerOutreachEngine: partnerOutreachEngineRouter,
  supplierEngine: supplierEngineRouter,
  vehicleEngine: vehicleEngineRouter,
  partsEngine: partsEngineRouter,
  logisticsEngine: logisticsEngineRouter,
  payoutEngine: payoutEngineRouter,
  documentEngine: documentEngineRouter,
  orderEngine: orderEngineRouter,
  productPageEngine: productPageEngineRouter,
  // Point 45 — assurance auto (mise en relation) et bornes de recharge (annuaire)
  insuranceEngine: insuranceEngineRouter,
  chargingEngine: chargingEngineRouter,
  // Livraison de véhicules — moteur distinct de l'univers Livraison (pièces et colis)
  livraisonVehicule: vehicleDeliveryRouter,
  // Estimation unifiée : valeur VO + acheminement + importation + pièces
  estimation: estimationHubRouter,
  // Points 46-48 — réputation : avis par pays et expériences vérifiées
  reputationEngine: reputationEngineRouter,
  googleBusiness: googleBusinessRouter,
  // Points 60-63 — mémoire automobile reliée, sourcée et datée
  knowledgeEngine: knowledgeEngineRouter,
  countryPolicy: countryPolicyRouter,
  risqueImport: importRiskRouter,
  resilience: resilienceRouter,
  commandCenter: commandCenterRouter,
  rdLab: rdLabRouter,
  aiFabric: aiFabricRouter,
  // Point 91 — audit d'activation : ce qui est réellement branché et prouvé
  activationAudit: activationAuditRouter,
  indexation: indexationRouter,
  // Propriété du domaine : jeton collé depuis la plateforme, sans accès hébergeur
  siteVerification: siteVerificationRouter,
  productEngine: productEngineRouter,
  smartAudit: smartAuditRouter,
  eventBus: eventBusRouter,
  continuousTest: continuousTestRouter,
  codeGraph: codeGraphRouter,
  completion: completionRouter,
  // MKA.P-MS AI : appels réels aux fournisseurs de modèles,
  // côté direction (PDG) et assistant public strictement séparés
  intelligences: intelligencesRouter,
  // Suppression de compte : exigence de publication mobile et droit du titulaire
  suppressionCompte: accountDeletionRouter,
  // Authenticité des médias et des justificatifs : provenance constatée, jamais
  // un verdict « vrai / faux » inventé — la décision reste humaine
  mediaAuthenticity: mediaAuthenticityRouter,
  // Préférences de compte réellement persistées (confidentialité, coaching, cookies)
  preferencesUtilisateur: userPreferencesRouter,
  // Orchestrateur : quel prestataire encaisse, selon pays / devise / service
  paymentOrchestrator: paymentOrchestratorRouter,
  // Intelligence financière : aucune anomalie d'argent ne reste silencieuse
  financialIntelligence: financialIntelligenceRouter,
  // A. Comptabilité interne MKA.P-MS (paiements, écritures, rapprochements)
  accountingInternal: accountingInternalRouter,
  // B. Marketplace de comptables indépendants — aucun accès aux comptes internes
  accountingMarketplace: accountingMarketplaceRouter,
  auctionEngine: auctionEngineRouter,
});

export type AppRouter = typeof appRouter;
