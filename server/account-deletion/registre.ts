/**
 * Suppression de compte — ce que devient chaque table liée à une personne.
 *
 * Avant ce registre, la suppression touchait 5 tables sur plus de 350 : pièces
 * d'identité, conversations avec l'IA, IBAN, positions de dépannage et copies de
 * connexion restaient en base sous un numéro de compte devenu introuvable.
 *
 * Toute table qui désigne une personne DOIT figurer ici, dans une règle ou dans
 * CONSERVEES : `npm run test:suppression-compte` refuse la livraison sinon. Une table
 * oubliée n'est donc plus une donnée oubliée.
 */
import { sql, type SQL } from "drizzle-orm";

/** Compte en cours de suppression : son numéro et l'adresse qu'il portait encore. */
export interface Cible {
  id: number;
  email: string;
}

type Lignes = (cible: Cible) => SQL;
type Valeur = SQL | string | number | boolean | null;

/** Ce que la loi ou les droits d'une autre personne imposent de garder, dit au public. */
export const RAISONS = {
  comptabilite: {
    element: "Factures, paiements, commandes et abonnements",
    raison:
      "La loi impose de garder les pièces comptables (10 ans en France). Elles restent rattachées à un simple numéro interne ; une facture déjà émise garde les mentions obligatoires, comme le nom et l'adresse.",
  },
  contrat: {
    element: "Contrats, locations, réservations et dossiers conclus avec quelqu'un d'autre",
    raison:
      "Ils prouvent les engagements des deux parties tant qu'un litige reste possible (5 ans en France). Vos adresses, photos et commentaires en sont effacés quand le contrat n'en dépend pas.",
  },
  interlocuteur: {
    element: "Messages et avis déjà reçus par d'autres personnes",
    raison:
      "Ils font partie de leur conversation ou de leur page. Vos conversations sont fermées et votre nom est remplacé par « Compte supprimé ».",
  },
  securite: {
    element: "Signalements, litiges et journal de sécurité",
    raison:
      "Ils protègent les autres utilisateurs et prouvent ce qui a été fait. Votre adresse IP et votre appareil en sont effacés.",
  },
  preuve: {
    element: "Trace de votre demande de suppression",
    raison: "Date, numéro et nombre d'éléments effacés, sans votre adresse e-mail.",
  },
} as const;

/** « interne » : écrit par l'équipe ou par un moteur, sans donnée sur le titulaire. Non affiché. */
type Raison = keyof typeof RAISONS | "interne";

export type Regle = { table: string; lignes: Lignes } & (
  | { sort: "supprimer" }
  /** Ligne gardée parce qu'elle concerne aussi quelqu'un d'autre : champs personnels vidés. */
  | { sort: "vider"; champs: Record<string, Valeur> }
);

// ─── Sélection des lignes ───────────────────────────────────────────────────

/** Lignes dont l'une des colonnes porte le numéro du compte. */
const de =
  (...colonnes: string[]): Lignes =>
  ({ id }) =>
    sql.join(
      colonnes.map((c) => sql`${sql.identifier(c)} = ${id}`),
      sql` OR `,
    );

/** Demandes du compte, et celles envoyées avec son adresse sans être connecté. */
const demandes: Lignes = ({ id, email }) => sql`user_id = ${id} OR (user_id IS NULL AND lower(contact_email) = lower(${email}))`;

/** Lignes rattachées à une ligne parente du compte (pièce → dossier, message → conversation). */
const dans =
  (colonne: string, table: string, lignes: Lignes): Lignes =>
  (cible) =>
    sql`${sql.identifier(colonne)} IN (SELECT id FROM ${sql.identifier(table)} WHERE ${lignes(cible)})`;

const supprimer = (table: string, lignes: Lignes): Regle => ({ table, lignes, sort: "supprimer" });
const vider = (table: string, lignes: Lignes, champs: Record<string, Valeur>): Regle => ({ table, lignes, sort: "vider", champs });

/** Une table et ses tables filles, filles d'abord. */
const famille = (table: string, lignes: Lignes, filles: Record<string, string>): Regle[] => [
  ...Object.entries(filles).map(([fille, colonne]) => supprimer(fille, dans(colonne, table, lignes))),
  supprimer(table, lignes),
];

const NOM = "Compte supprimé";
const LISTE_VIDE = "[]";

// ─── Données de la personne : effacées pour tous les comptes ────────────────

const IDENTITE = de("legacy_user_id");
const SESSIONS_IA = de("user_id");
/** Annonces du client. Le stock de la plateforme (« ownership ») n'appartient pas à l'employé qui l'a saisi. */
const ANNONCES: Lignes = ({ id }) => sql`(owner_id = ${id} OR on_behalf_of_user_id = ${id}) AND ownership = 'client'`;

export const REGLES_PERSONNE: readonly Regle[] = [
  // Guest claim/contact proof is no longer needed once the verified account is deleted.
  vider("parts_guest_orders", de("claimed_user_id"), { contact_email:null, claim_hash:null, claim_expires_at:null, claimed_user_id:null }),
  // Connexion, sécurité
  supprimer("identity_login_attempts", ({ email }) => sql`lower(email) = lower(${email})`),
  // Liens liés à l’utilisateur canonique, même si une identité a depuis été déplacée.
  supprimer("identity_password_resets", de("legacy_user_id")),
  supprimer("identity_email_changes", de("legacy_user_id")),
  supprimer(
    "perm_delegations",
    (cible) => sql`${dans("from_identity_id", "identity_identities", IDENTITE)(cible)} OR ${dans("to_identity_id", "identity_identities", IDENTITE)(cible)}`,
  ),
  ...famille("identity_identities", IDENTITE, {
    identity_ai_agents: "identity_id",
    identity_audit_log: "identity_id",
    identity_email_verifications: "identity_id",
    identity_login_attempts: "identity_id",
    identity_mfa_secrets: "identity_id",
    identity_password_resets: "identity_id",
    identity_phone_verifications: "identity_id",
    identity_sessions: "identity_id",
    perm_resolution_log: "identity_id",
  }),
  supprimer("sessions", de("user_id")),
  supprimer("perm_resolution_log", de("user_id")),
  supprimer("perm_security_log", de("user_id")),
  supprimer("perm_temporary_grants", de("user_id")),
  supprimer("in_deploy_approvers", de("user_id")),
  supprimer("in_coffre_codes", de("user_id")),
  supprimer("developer_consent_attempts", de("owner_id")),
  supprimer("developer_github_connections", de("owner_id")),
  vider("audit_logs", de("actor_id"), { ip_address: null, user_agent: null }),
  vider("audit_logs", ({ id }) => sql`entity_type = 'user' AND entity_id = ${id}`, { metadata: null }),
  vider("cg_audit_log", de("user_id"), { user_email: null, ip_address: null, user_agent: null }),

  // Préférences, navigation, fidélité
  supprimer("favoris", de("user_id")),
  supprimer("parts_favorites", de("user_id")),
  supprimer("order_checkout_reminders", de("buyer_id")),
  supprimer("notifications", de("user_id")),
  supprimer("notif_dispatch_log", de("user_id")),
  supprimer("notif_user_preferences", de("user_id")),
  supprimer("user_preferences", de("user_id")),
  supprimer("language_user_preferences", de("user_id")),
  supprimer("saved_searches", de("user_id")),
  supprimer("service_tracking", de("user_id")),
  supprimer("scheduler_tasks", de("user_id")),
  supprimer("user_blocks", de("blocker_id", "blocked_id")),
  supprimer("loyalty_accounts", de("user_id")),
  supprimer("loyalty_transactions", de("user_id")),
  supprimer("badge_attributions", de("user_id")),
  supprimer("smart_search_logs", de("user_id")),
  supprimer("smart_user_memory", de("user_id")),
  supprimer("smart_recommendations", de("user_id")),
  supprimer("smart_activity_log", de("user_id")),
  supprimer("redir_logs", de("user_id")),
  supprimer("ce_user_behavior", de("user_id")),
  supprimer("ce_recommendations", de("user_id")),
  supprimer("ce_engine_logs", de("user_id")),
  supprimer("ce_automation_events", de("user_id")),
  supprimer("ce_formation_enrollments", de("user_id")),
  supprimer("ce_api_keys", de("user_id")),
  supprimer("formation_enrollments", de("user_id")),
  supprimer("payment_routing_decisions", de("user_id")),
  // Le journal conserve l'issue de remise sans adresse ni lien vers l'abonné.
  // Le détacher AVANT de supprimer le consentement, également protégé par ON DELETE SET NULL.
  vider("email_campaign_recipients", dans("subscriber_id", "newsletter_subscribers", ({ email }) => sql`lower(email) = lower(${email})`), { subscriber_id: null }),
  supprimer("newsletter_subscribers", ({ email }) => sql`lower(email) = lower(${email})`),
  supprimer("outreach_contacts", ({ email }) => sql`lower(email) = lower(${email})`),
  supprimer("app_feedback", de("user_id")),
  supprimer("suggestions", de("user_id")),
  // Dossier du titulaire : les événements disparaissent avec le parent (FK cascade).
  // Les réponses professionnelles dans les autres dossiers gardent leur historique,
  // sans référence au compte auteur supprimé.
  vider("support_ticket_events", de("actor_id"), { actor_id: null }),
  supprimer("support_tickets", demandes),
  supprimer("change_requests", de("user_id")),

  // Pièces d'identité et documents. Le journal d'action conserve la trace
  // minimale, pas les détails personnels d'un dossier supprimé.
  vider("audit_logs", ({id})=>sql`(entity_type='kyc_profile' AND entity_id IN (SELECT id FROM kyc_profiles WHERE user_id=${id})) OR (entity_type='kyc_document' AND entity_id IN (SELECT d.id FROM kyc_documents d JOIN kyc_profiles p ON p.id=d.profile_id WHERE p.user_id=${id})) OR (entity_type='leave' AND entity_id IN (SELECT id FROM hr_leaves WHERE user_id=${id}))`,{metadata:null}),
  // Le départ d'un examinateur ne doit pas faire disparaître les réponses
  // d'un autre titulaire. L'auteur est anonymisé sur les dossiers conservés.
  vider("kyc_dossier_entries",de("actor_id"),{actor_id:null}),
  ...famille("kyc_profiles", de("user_id"), { kyc_documents: "profile_id",kyc_dossier_entries:"profile_id" }),
  supprimer("user_documents", de("user_id")),
  supprimer("document_verifications", de("user_id")),
  supprimer("ce_document_vault", de("owner_id")),
  supprimer("uploads", de("user_id")),
  // L'empreinte du fichier reste, seule, pour reconnaître une image volée ; son analyse et ses métadonnées partent.
  vider("ma_medias", de("owner_id"), { owner_id: null, motif: "", provenance: "{}" }),

  // Coordonnées bancaires, abonnement (déjà résilié chez le prestataire de paiement)
  supprimer("bank_accounts", de("user_id")),
  supprimer("payment_pro_rib", de("user_id")),
  vider("subscriptions", ({ id }) => sql`user_id = ${id} AND status IN ('pending', 'active', 'past_due')`, {
    status: "cancelled",
  }),

  // AL-HUDHUD·M : conversations, fichiers, projets, mémoire
  supprimer(
    "in_outils_journal",
    (cible) =>
      sql`trace_id IN (SELECT trace_id FROM in_messages WHERE trace_id IS NOT NULL AND ${dans("session_id", "in_sessions", SESSIONS_IA)(cible)})`,
  ),
  ...famille("in_sessions", SESSIONS_IA, {
    in_messages: "session_id",
    in_conversation_resume: "session_id",
    in_actions: "session_id",
  }),
  supprimer("in_retrieval_audit", de("user_id")),
  supprimer("in_memoire_utilisateur", de("user_id")),
  supprimer("in_media_productions", de("owner_id")),
];

// ─── Activité du client ou du professionnel ─────────────────────────────────
// Jamais appliqué à un membre de l'équipe : ses fiches appartiennent à MKA.P-MS.

export const REGLES_ACTIVITE: readonly Regle[] = [
  ...famille("in_fichiers", de("owner_id"), { in_fichier_morceaux: "fichier_id" }),
  ...famille("in_projets", de("owner_id"), {
    in_memoire_projet: "projet_id",
    in_chantier_executions: "projet_id",
    in_chantier_previews: "projet_id",
  }),

  // Annonces : retirées du public, sans contact, position, plaque ni photo
  supprimer("annonce_photos", dans("annonce_id", "annonces", ANNONCES)),
  supprimer("smart_photo_fingerprints", dans("annonce_id", "annonces", ANNONCES)),
  supprimer("smart_duplicates", dans("annonce_id", "annonces", ANNONCES)),
  supprimer("vo_dossier_items", dans("annonce_id", "annonces", ANNONCES)),
  supprimer(
    "vehicule_historique",
    dans("dossier_id", "vehicule_dossiers", dans("annonce_id", "annonces", ANNONCES)),
  ),
  supprimer("vehicule_dossiers", dans("annonce_id", "annonces", ANNONCES)),
  vider(
    "annonces",
    (cible) => sql`${ANNONCES(cible)} AND status NOT IN ('vendue', 'louee')`,
    { status: "archivee" },
  ),
  vider("annonces", ANNONCES, {
    slug: null,
    description: null,
    contact_nom: null,
    contact_telephone: null,
    contact_email: null,
    code_postal: null,
    latitude: null,
    longitude: null,
    vin: null,
    plaque: null,
    videos: null,
    videos_360: LISTE_VIDE,
    videos_normales: LISTE_VIDE,
    videos360: LISTE_VIDE,
    imperfections: LISTE_VIDE,
  }),
  vider("auctions", de("seller_id"), { description: null, city: null, photos: LISTE_VIDE }),
  supprimer("review_exit_surveys", de("user_id")),
  supprimer("waitlist_entries", de("user_id")),
  supprimer("vehicle_availability_subscriptions", de("user_id")),

  // Véhicules, estimations et demandes
  ...famille("vehicle_dossiers", de("user_id"), { vehicle_dossier_events: "dossier_id" }),
  ...famille("gps_devices", de("user_id"), { gps_historique: "device_id" }),
  supprimer("vehicules", de("owner_id")),
  supprimer("vehicle_reports", de("user_id")),
  supprimer("user_assurances", de("user_id")),
  supprimer("vo_estimations", de("user_id")),
  vider("vo_reprise_requests", de("user_id"), { city: null, contact_phone: null, message: null }),
  supprimer("vd_devis", de("user_id")),
  supprimer("devis_garage_requests", demandes),
  supprimer("insurance_quote_requests", demandes),
  supprimer("financement_requests", de("client_id")),
  supprimer("accountant_requests", de("user_id")),
  vider("partner_application_entries", de("actor_id"), { actor_id: null }),
  supprimer("partner_applications", demandes),
  vider("partner_leads", de("user_id"), { user_id: null, city: null, detail: null }),
  vider("pub_requests", demandes, {
    description: null,
    contact_name: null,
    contact_email: null,
    contact_phone: null,
    media_url: null,
    link_url: null,
  }),
  supprimer("controle_technique_rdv", de("user_id")),
  supprimer("karting_registrations", de("user_id")),
  supprimer("lavage_bookings", de("client_id")),
  supprimer("rdv_fidelite", de("client_id")),
  vider("rdv_garage", ({ id }) => sql`client_id = ${id} AND status IN ('en_attente', 'confirme', 'planifiee') AND date_heure > now()`, {
    status: "annule_client",
  }),
  vider("rdv_garage", de("client_id"), { motif: null, notes: null }),

  // Position et adresses des interventions, livraisons et courses
  vider("breakdown_requests", de("client_id"), {
    country_code: null,
    description: null,
    vehicule: null,
    lat: null,
    lng: null,
    adresse: null,
    photos: null,
  }),
  // Les preuves consommées restent rattachées au compte anonymisé : droits de
  // l'autre partie. Tout secret non consommé est révoqué à la fermeture.
  vider("delivery_handover_codes", (cible)=>sql`${dans("assignment_id","delivery_handover_assignments",de("owner_id","actor_id"))(cible)} AND consumed_at IS NULL`, { digest:null, revoked_at:sql`coalesce(revoked_at,now())` }),
  supprimer("delivery_tracking", dans("mission_id", "delivery_missions", de("client_id"))),
  supprimer("delivery_routes", dans("mission_id", "delivery_missions", de("client_id"))),
  vider("delivery_missions", de("client_id"), { adresse_depart: null, adresse_arrivee: null }),
  vider("transport_bookings", de("client_id"), { depart: null, arrivee: null }),
  supprimer("vtc_demandes", de("client_id")),
  vider("bookings", de("user_id"), { message: null }),
  // Location conclue : l'identité du locataire reste due au loueur (dégradation, amende) tant qu'un litige est possible.
  supprimer("rental_applications", ({ id }) => sql`user_id = ${id} AND status NOT IN ('paid', 'completed')`),
  supprimer("depot_vente", ({ id }) => sql`client_id = ${id} AND status IN ('demande', 'refuse', 'annule')`),
  vider("depot_vente", de("client_id"), { description: null, photos: null }),
  supprimer(
    "cg_documents",
    ({ id }) => sql`dossier_id IN (SELECT id FROM cg_dossiers WHERE client_id = ${id} AND status IN ('brouillon', 'annule'))`,
  ),
  vider("finplus_vehicules", dans("contrat_id", "finplus_contrats", de("client_id")), {
    last_vehicle_position: null,
    historique_deplacements: null,
  }),
  supprimer("finplus_documents", de("client_id")),
  supprimer("finplus_notifications", de("client_id")),
  vider("finplus_contrats", de("client_id"), { vehicule_plaque: null, notes: null }),

  // Espace professionnel : pages publiques fermées, documents effacés
  supprimer("pro_documents", de("user_id")),
  supprimer("pro_profiles", de("user_id")),
  supprimer("pro_account_applications", de("user_id")),
  supprimer("pro_portal_drafts", de("user_id")),
  supprimer("pro_service_proposals", de("owner_id")),
  vider("pro_service_proposals", de("reviewed_by"), { reviewed_by: null }),
  supprimer("pro_dashboard_stats", de("user_id")),
  supprimer("professional_market_profiles", de("user_id")),
  vider("professional_mission_applications", de("professional_user_id"), { message: null }),
  vider("professional_missions", de("company_user_id"), { company_name: NOM, status: "closed" }),
  supprimer("accountant_profiles", de("user_id")),
  supprimer("cabinet_membres", de("user_id")),
  supprimer("cg_agence_membres", de("user_id")),
  vider("cabinet_clients", de("client_user_id"), { nom: NOM, siret: null, email: null, telephone: null, notes: null }),
  vider("cabinets_comptables", de("responsable_id"), {
    nom: NOM,
    siret: null,
    adresse: null,
    telephone: null,
    email: null,
    site_web: null,
    active: false,
  }),
  vider("cg_agences", de("responsable_id"), {
    nom: NOM,
    siret: null,
    adresse: null,
    code_postal: null,
    ville: null,
    telephone: null,
    email: null,
    site_web: null,
    kbis_url: null,
    identite_dirigeant_url: null,
    justificatif_domicile_url: null,
    assurance_pro_url: null,
    habilitation_siv_url: null,
    agrement_url: null,
    active: false,
  }),
  supprimer("atelier_validations", dans("garage_id", "garages_publics", de("owner_id"))),
  supprimer("atelier_commandes_fournisseur", dans("garage_id", "garages_publics", de("owner_id"))),
  supprimer("atelier_reappro_propositions", dans("garage_id", "garages_publics", de("owner_id"))),
  supprimer("atelier_reappro_reglages", dans("garage_id", "garages_publics", de("owner_id"))),
  vider("garages_publics", de("owner_id"), {
    name: NOM,
    slug: sql`'compte-supprime-' || id`,
    description: null,
    logo_url: null,
    cover_url: null,
    address_line: null,
    city: null,
    postal_code: null,
    latitude: null,
    longitude: null,
    phone: null,
    email: null,
    website: null,
    hours: null,
    status: "suspendu",
    featured: false,
  }),
  supprimer("garages", de("owner_id")),
  vider("parts_sites", dans("shop_id", "parts_shops", de("owner_id")), {
    nom: NOM,
    adresse: null,
    ville: null,
    code_postal: null,
    lat: null,
    lng: null,
    active: false,
  }),
  vider("parts_catalog", dans("shop_id", "parts_shops", de("owner_id")), { active: false }),
  vider("parts_shops", de("owner_id"), {
    nom: NOM,
    description: null,
    logo_url: null,
    adresse: null,
    ville: null,
    code_postal: null,
    lat: null,
    lng: null,
    telephone: null,
    whatsapp: null,
    email: null,
    siret: null,
    horaires: null,
    active: false,
  }),
  vider("location_flotte", de("user_id"), {
    immatriculation: null,
    vin: null,
    photos: LISTE_VIDE,
    description: null,
    carte_grise_url: null,
    assurance_url: null,
    ct_url: null,
    status: "indisponible",
  }),
  supprimer("vtc_vehicules", dans("societe_id", "vtc_societes", de("user_id"))),
  supprimer("vtc_chauffeurs", dans("societe_id", "vtc_societes", de("user_id"))),
  supprimer("vtc_societes", de("user_id")),
  // Fiche d'un chauffeur tenue par son employeur : elle lui appartient, seul le lien avec le compte disparaît.
  vider("vtc_chauffeurs", de("user_id"), { user_id: null }),
  vider("drivers", de("user_id"), { user_id: null }),
  vider("transport_vehicles", dans("company_id", "transport_companies", de("owner_id")), {
    immatriculation: null,
    carte_grise: null,
    assurance: null,
    active: false,
  }),
  vider("transport_companies", de("owner_id"), {
    nom: NOM,
    logo_url: null,
    kbis: null,
    adresse: null,
    assurance_pro: null,
    active: false,
  }),
  supprimer("delivery_vehicles", dans("profile_id", "delivery_profiles", de("user_id"))),
  vider("delivery_profiles", de("user_id"), { nom: NOM, kbis: null, zone: null, active: false }),
  vider("breakdown_providers", de("user_id"), { nom: NOM, kbis: null, assurance: null, zone: null, active: false }),
  vider("ce_b2b_listings", de("seller_id"), { description: null, active: false }),
  supprimer("supplier_carrier_accounts", de("user_id")),
  supprimer("clients", de("owner_id")),
  supprimer("devis_items", dans("devis_id", "devis", de("owner_id"))),
  supprimer("devis", de("owner_id")),
  supprimer("pieces", de("owner_id")),
  supprimer("vente_employes", de("user_id")),
  supprimer("vente_fournisseurs", de("user_id")),
  supprimer("vente_pro_vehicules", de("user_id")),

  // Avis : le commentaire reste sur la page de l'autre personne, sans ce qui identifie son auteur
  vider("reviews_v2", de("author_id"), {
    author_display_mode: "anonyme",
    photos: LISTE_VIDE,
    videos: LISTE_VIDE,
    documents: LISTE_VIDE,
    device_type: null,
    ip_city: null,
    ip_country: null,
  }),
  supprimer("review_requests", de("user_id")),
  supprimer("review_helpful", de("user_id")),
  supprimer("review_feature_satisfaction", de("user_id")),
  supprimer("review_badges_awarded", de("user_id")),
  supprimer("review_trust_scores", de("user_id")),
  supprimer("review_objectives", de("user_id")),
  vider("review_employees", de("user_id"), { user_id: null, employee_name: NOM, active: false }),
  vider(
    "conversations",
    ({ id }) => sql`(buyer_id = ${id} OR seller_id = ${id}) AND status = 'active'`,
    { status: "archived" },
  ),
];

/** Tables gardées telles quelles : rien n'y désigne la personne en dehors d'un numéro interne. */
export const CONSERVEES: Record<Raison, readonly string[]> = {
  comptabilite: [
    "annonce_options",
    "ce_b2b_orders",
    "compta_documents",
    "compta_ecritures",
    "compta_rapports",
    "doc_document_history",
    "doc_documents",
    "factures",
    "finance_anomalies",
    "finance_documents",
    "finance_transactions",
    "ia_credit_ledger",
    "ia_credit_wallets",
    "order_items",
    // Reçu de paiement signé : références techniques et numéro interne uniquement,
    // nécessaire à la justification comptable et à la prévention d’un double encaissement.
    "order_stripe_payment_receipts",
    "parts_invoices",
    "parts_orders",
    "payment_bank_transfers",
    "payment_refunds",
    "payment_transactions",
    "payments",
    "payouts",
    "quotes",
    "subscription_reminders",
    "vehicle_report_payments",
    "wallets",
  ],
  contrat: [
    "auction_bids",
    "auction_events",
    "cabinet_documents",
    "cabinet_dossiers",
    "cg_documents",
    "cg_dossiers",
    "cg_etapes",
    "contract_terms",
    "document_signatures",
    "driver_documents",
    "franchises",
    "generated_documents",
    "import_requests",
    "installment_requests",
    "investment_status_history",
    "investments",
    "investor_ledger",
    "investor_organizations",
    "investor_payout_history",
    "investor_payouts",
    "investors",
    "location_contrats",
    "locations",
    "partner_contracts",
    "professional_work_orders",
    "rental_applications",
    "rental_contracts",
    "vd_expeditions",
    "vd_suivi",
    "delivery_handover_assignments",
    "delivery_handover_codes",
  ],
  interlocuteur: ["message_offers", "message_threads", "messages", "review_history", "reviews"],
  securite: [
    "controle_technique_centers", // preuve de vérification direction, identité publique du centre conservée
    "dispute_evidence",
    "disputes",
    "message_reports",
    "reports",
    "review_contestations",
    "review_fraud_signals",
    "review_reports",
    "signalements",
    "smart_suspect_accounts",
  ],
  preuve: ["account_deletion_requests", "ad_requests"],
  interne: [
    "activation_audit_runs",
    "admin_logs",
    "af_memory_backups",
    "agent_change_log",
    "ake_discoveries",
    "ake_sources",
    "atelier_rdv_reports",
    "atelier_stock_mouvements",
    "backup_restore_requests",
    "backup_snapshots",
    "badges",
    "cc_commands",
    "cc_dev_requests",
    "cc_voice_sessions",
    "ce_distribution_depots",
    "ce_expansion_countries",
    "ce_workflows",
    "charging_points",
    "country_google_capabilities",
    "cp_snapshots",
    "cp_work_reports",
    "cpe_evaluations",
    "cpe_rules",
    "ct_runs",
    "custody_records",
    "custody_requirements",
    "document_engine_audit_log",
    "eb_dispatch_runs",
    "email_campaigns",
    "engine_admin_log",
    "finplus_action_logs",
    "fo_audit_logs",
    "fo_memory_blocks",
    "gbp_locations",
    "gbp_review_snapshots",
    "goods_receipts",
    "gv_audits",
    "gv_versions",
    "hr_evaluations",
    "hr_leaves",
    "hr_records",
    "hr_weekly_tasks",
    "in_appels",
    "in_autonomie",
    "in_autonomie_journal",
    "in_capacite_etat",
    "in_coffre_acces",
    "in_coffre_secrets",
    "in_connaissance",
    "in_demandes_annotations",
    "in_deploiements",
    "in_dev_cles",
    "in_domaines",
    "in_fonctions",
    "in_memoire",
    "in_missions",
    "in_permissions",
    "in_plan_autonomie",
    "in_shadow",
    "indexation_audits",
    "lab_experiments",
    "logistics_api_keys",
    "logistics_audit_log",
    "logistics_quotes",
    "logistics_shipments",
    "ma_incidents",
    "media_assets",
    "objectifs_plateforme",
    "order_decisions",
    "order_documents",
    "order_engine_audit_log",
    "order_listings",
    "order_status_history",
    "outreach_contacts",
    "outreach_status_log",
    "partner_api_keys",
    "parts_audit_log",
    "parts_compatibility_checks",
    "parts_oem_cross_references",
    "parts_pricing",
    "parts_publication_log",
    "parts_stock_reservations",
    "parts_supplier_items",
    "parts_territories",
    "payout_audit_log",
    "payout_policies",
    "perm_policies",
    "platform_settings",
    "product_feed_runs",
    "promo_codes",
    "purchase_orders",
    "qr_codes",
    "quality_ratings",
    "rd_assets",
    "rd_chain_links",
    "rd_projects",
    "redir_rules",
    "referral_codes",
    "review_config",
    "review_webhooks",
    "rs_critical_requests",
    "rs_emergency_events",
    "rs_emergency_scopes",
    "rs_failure_lessons",
    "rs_pipeline_runs",
    "seo_blog_articles",
    "seo_config",
    "shop_link_cables",
    "shop_link_cles",
    "shop_link_ia_boite",
    "sites",
    "smart_action_steps",
    "smart_action_tasks",
    "smart_alerts",
    "smart_audit_runs",
    "smart_auto_fixes",
    "smart_cycle_runs",
    "smart_dev_registry",
    "smart_kb_entries",
    "smart_knowledge",
    "smart_learned_data",
    "smart_optimizations",
    "smart_staging",
    "smart_teachings",
    "staff_profiles",
    "subsidiaries",
    "supplier_audit_log",
    "supplier_documents",
    "supplier_mappings",
    "supplier_onboarding_steps",
    "supplier_profiles",
    "users",
    "vd_options",
    "vd_tarifs",
    "vehicle_audit_log",
    "vehicle_availability",
    "vehicle_condition_reports",
    "vehicle_documents",
    "vehicle_duplicates",
    "vehicle_items",
    "vehicle_pricing",
    "vehicle_publication_log",
    "vehicle_territories",
    "visibility_publications",
    "vo_diagnostics",
    "vo_documents",
    "vo_etapes",
    "vo_lavage",
    "vo_reparations",
    "vo_vehicules",
    "warehouse_movements",
  ],
};
