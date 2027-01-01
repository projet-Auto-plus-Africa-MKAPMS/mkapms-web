// AUTO-GENERATED clean PostgreSQL schema for MKA.P-MS — Auto Plus Africa
// Reproduces the production data model (single owned database).
import { sql } from "drizzle-orm";
import {
  bigint,
  bigserial,
  boolean,
  date,
  doublePrecision,
  integer,
  json,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  real,
  serial,
  smallint,
  text,
  timestamp,
  uuid,
  varchar,
  uniqueIndex,
  index,
  check,
} from "drizzle-orm/pg-core";

// ===== ENUMS =====
export const accountTypeEnum = pgEnum("account_type", ["particulier", "professionnel"]);
export const annonceBoiteEnum = pgEnum("annonce_boite", ["manuelle", "automatique", "semi_automatique"]);
export const annonceCarburantEnum = pgEnum("annonce_carburant", ["essence", "diesel", "electrique", "hybride", "hybride_rechargeable", "gpl", "hydrogene", "ethanol", "autre"]);
// Doit accepter chaque valeur que CATEGORIES_AUTO / CATEGORIES_MOTO
// (client/src/lib/vehicleData.ts) peuvent produire via `.toLowerCase()`
// (Vendre.tsx) — sinon une catégorie choisie dans le dépôt d'annonce (ex.
// SUV / Crossover) fait échouer l'insertion en base alors qu'elle semblait
// disponible dans le formulaire. Valeurs courtes historiques conservées.
export const annonceCategorieEnum = pgEnum("annonce_categorie", ["citadine", "berline", "break", "suv", "suv / crossover", "coupe", "coupé", "cabriolet", "monospace", "ludospace", "pick-up", "utilitaire", "fourgon", "camion", "minibus", "camping-car", "4x4", "limousine", "luxe", "luxe / prestige", "moto", "scooter", "scooter 125", "scooter 3 roues", "quad", "roadster / naked", "sportive", "trail / adventure", "custom / cruiser", "touring / gt", "enduro", "supermotard", "café racer", "scrambler", "trike", "électrique", "engin", "machine", "tracteur", "pelleteuse", "grue", "chariot", "nacelle", "compacteur", "autre"]);
export const annonceEtatEnum = pgEnum("annonce_etat", ["neuf", "occasion", "demonstration", "accidente"]);
export const annonceFamilleEnum = pgEnum("annonce_famille", ["auto", "moto", "engin"]);
export const annonceOptionTypeEnum = pgEnum("annonce_option_type", ["annonce_urgente", "boost_7j", "boost_15j", "boost_30j", "mise_avant_categorie", "mise_avant_accueil", "photo_pack"]);
export const annonceStatusEnum = pgEnum("annonce_status", ["brouillon", "en_validation", "publiee", "vendue", "louee", "expiree", "refusee", "archivee"]);
export const annonceTypeEnum = pgEnum("annonce_type", ["vente", "location"]);
export const annonceVendeurTypeEnum = pgEnum("annonce_vendeur_type", ["particulier", "professionnel", "concession"]);
// Partie 11 — flotte : propriété du véhicule (plateforme / partenaire / client).
export const annonceOwnershipEnum = pgEnum("annonce_ownership", ["client", "plateforme", "partenaire"]);
export const annonceCategorieAnnonceEnum = pgEnum("categorie_annonce", ["officielle", "professionnelle", "particulier"]);
export const availabilityEnum = pgEnum("availability", ["available", "soon", "sold"]);
export const bookingStatusEnum = pgEnum("booking_status", ["pending", "accepted", "rejected", "cancelled", "completed"]);
export const bookingTypeEnum = pgEnum("booking_type", ["test_drive", "rental", "purchase_visit"]);
export const boostTypeEnum = pgEnum("boost_type", ["none", "boost_7d", "boost_30d", "premium_30d"]);
export const cautionStatusEnum = pgEnum("caution_status", ["none", "pending", "paid", "released", "captured"]);
export const changeRequestStatusEnum = pgEnum("change_request_status", ["pending", "approved", "rejected"]);
export const conversationStatusEnum = pgEnum("conversation_status", ["active", "archived", "blocked"]);
export const devisGarageStatusEnum = pgEnum("devis_garage_status", ["nouveau", "recu_par_garages", "offres_recues", "accepte", "refuse", "annule", "termine"]);
export const devisStatusEnum = pgEnum("devis_status", ["brouillon", "envoye", "accepte", "refuse", "termine", "expire"]);
export const factureStatusEnum = pgEnum("facture_status", ["brouillon", "envoyee", "payee", "en_retard", "annulee"]);
export const financeCategoryEnum = pgEnum("finance_category", ["vente_vehicule", "abonnement", "commission", "reservation", "prestation", "option", "acompte_rdv", "autre_entree", "achat_vehicule", "achat_piece", "carburant", "publicite", "materiel", "assurance", "frais_administratifs", "salaire", "prestataire", "remboursement", "depense", "autre_sortie"]);
export const financeDocCategoryEnum = pgEnum("finance_doc_category", ["facture_fournisseur", "facture_vente", "justificatif", "contrat", "releve", "autre"]);
export const financeFlowEnum = pgEnum("finance_flow", ["entree", "sortie"]);
export const fuelEnum = pgEnum("fuel", ["essence", "diesel", "hybrid", "electric", "gpl", "other"]);
export const garagePublicStatusEnum = pgEnum("garage_public_status", ["en_attente", "valide", "refuse", "suspendu"]);
export const garageStatusEnum = pgEnum("garage_status", ["pending", "active", "rejected", "suspended"]);
export const garageTypeEnum = pgEnum("garage_type", ["concession", "pro", "franchise", "independent"]);
export const interventionStatusEnum = pgEnum("intervention_status", ["planifiee", "en_cours", "terminee", "annulee"]);
export const invoiceStatusEnum = pgEnum("invoice_status", ["draft", "issued", "paid", "cancelled"]);
export const kycDocTypeEnum = pgEnum("kyc_doc_type", ["piece_identite", "permis_conduire", "justificatif_domicile", "kbis", "rib", "carte_grise", "controle_technique", "autre"]);
export const kycStatusEnum = pgEnum("kyc_status", ["non_demarre", "en_cours", "en_validation", "valide", "refuse", "expire"]);
export const locationSegmentEnum = pgEnum("location_segment", ["particulier", "professionnel", "vtc_taxi"]);
export const locationStatusEnum = pgEnum("location_status", ["demande", "acceptee", "refusee", "payee", "en_cours", "terminee", "annulee", "litige"]);
export const messageStatusEnum = pgEnum("message_status", ["envoye", "lu", "archive"]);
export const paymentStatusEnum = pgEnum("payment_status", ["pending", "paid", "failed", "refunded", "cancelled"]);
export const paymentTypeEnum = pgEnum("payment_type", ["rental_caution", "society_acompte", "pro_subscription", "franchise_subscription", "vehicle_boost", "vehicle_purchase"]);
export const plateLookupTypeEnum = pgEnum("plate_lookup_type", ["plate", "vin"]);
export const proCategoryEnum = pgEnum("pro_category", ["garage", "concessionnaire", "marchand", "revendeur", "loueur", "convoyeur", "expert_auto", "centre_ct", "fournisseur_pieces", "carrossier", "depanneur", "autre"]);
export const quoteStatusEnum = pgEnum("quote_status", ["pending", "accepted", "rejected", "expired", "draft"]);
export const rdvStatusEnum = pgEnum("rdv_status", [
  "en_attente", "confirme", "honore", "annule_client", "annule_garage", "no_show",
  "planifiee", "accueil", "diagnostic", "devis_envoye", "en_reparation", "controle_qualite", "pret", "termine", "annulee",
]);
export const rdvTypeEnum = pgEnum("rdv_type", ["visite", "intervention"]);
export const rentalApplicantTypeEnum = pgEnum("rental_applicant_type", ["individual", "society", "vtc", "taxi"]);
export const rentalApplicationStatusEnum = pgEnum("rental_application_status", ["draft", "submitted", "approved", "rejected", "paid", "completed"]);
export const rentalContractStatusEnum = pgEnum("rental_contract_status", ["actif", "termine", "remplace", "renouvele", "annule"]);
export const reportStatusEnum = pgEnum("report_status", ["ouvert", "en_cours", "traite", "rejete"]);
export const reviewTargetEnum = pgEnum("review_target", ["vendeur", "garage", "loueur", "livreur", "vtc_taxi", "boutique_pieces", "annonce"]);
export const saleTypeEnum = pgEnum("sale_type", ["sale", "rental", "leasing", "loa"]);
export const staffPositionEnum = pgEnum("staff_position", ["pdg", "directeur", "adjoint", "gerant", "chef_equipe", "agent", "sous_directeur", "comptable", "investisseur", "partenaire"]);
export const subscriptionCategoryEnum = pgEnum("subscription_category", ["pro_subscription", "franchise_subscription", "particulier_boost", "ia_decouverte", "ia_abonnement"]);
export const subscriptionPlanEnum = pgEnum("subscription_plan", ["particulier_free", "boost_7j", "boost_30j", "premium_30j", "pro_starter", "pro_business", "pro_premium", "franchise", "pro_start", "pro_elite", "pro_max", "garage_start", "garage_premium", "garage_elite", "garage_max", "loc_start", "loc_premium", "loc_elite", "loc_max", "vtc_start", "vtc_premium", "vtc_elite", "vtc_max", "pieces_boutique", "pieces_start", "pieces_premium", "pieces_elite", "pieces_max", "livraison_start", "livraison_premium", "livraison_elite"]);
export const subscriptionStatusEnum = pgEnum("subscription_status", ["pending", "active", "cancelled", "past_due", "expired"]);
export const transmissionEnum = pgEnum("transmission", ["manual", "auto"]);
export const universEnum = pgEnum("univers", ["vente_pro", "garage", "location", "vtc_taxi", "pieces", "livraison"]);
export const uploadTypeEnum = pgEnum("upload_type", ["image", "document"]);
export const userRoleEnum = pgEnum("user_role", ["user", "pro", "garage", "employee", "society", "admin", "super_admin", "supplier", "carrier"]);
export const userStatusEnum = pgEnum("user_status", ["active", "suspended", "deleted"]);
export const vehicleStatusEnum = pgEnum("vehicle_status", ["pending", "active", "sold", "rejected", "expired", "draft"]);
export const vehiculeStatusEnum = pgEnum("vehicule_status", ["disponible", "vendu", "reserve", "en_preparation"]);

// ===== TABLES =====
export const adminLogs = pgTable("admin_logs", {
  id: serial("id").primaryKey(),
  adminId: integer("admin_id"),
  action: varchar("action", { length: 64 }).notNull(),
  targetType: varchar("target_type", { length: 32 }),
  targetId: integer("target_id"),
  metadata: text("metadata"),
  ipAddress: varchar("ip_address", { length: 64 }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const alerts = pgTable("alerts", {
  brand: text("brand"),
  category: text("category"),
  frequency: text("frequency"),
  fuelType: text("fuel_type"),
  isActive: text("is_active"),
  location: text("location"),
  maxMileage: text("max_mileage"),
});

export const annonceOptions = pgTable("annonce_options", {
  id: serial("id").primaryKey(),
  annonceId: integer("annonce_id").notNull(),
  userId: integer("user_id").notNull(),
  optionType: annonceOptionTypeEnum("option_type").notNull(),
  optionCode: varchar("option_code", { length: 64 }).notNull(),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  currency: varchar("currency", { length: 4 }).notNull().default("EUR"),
  paymentId: integer("payment_id"),
  activeUntil: timestamp("active_until"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const annoncePhotos = pgTable("annonce_photos", {
  id: serial("id").primaryKey(),
  annonceId: integer("annonce_id").notNull(),
  url: text("url").notNull(),
  ordre: integer("ordre").notNull().default(0),
  categorie: varchar("categorie", { length: 32 }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const annonces = pgTable("annonces", {
  id: serial("id").primaryKey(),
  reference: varchar("reference", { length: 24 }).unique(), // réf unique annonce (ex: MKA-A-000123)
  ownerId: integer("owner_id").notNull(),
  type: annonceTypeEnum("type").notNull().default("vente"),
  status: annonceStatusEnum("status").notNull().default("publiee"),
  titre: varchar("titre", { length: 255 }).notNull(),
  description: text("description"),
  marque: varchar("marque", { length: 64 }).notNull(),
  modele: varchar("modele", { length: 128 }).notNull(),
  version: varchar("version", { length: 128 }),
  categorie: annonceCategorieEnum("categorie").notNull().default("berline"),
  etat: annonceEtatEnum("etat").notNull().default("occasion"),
  carburant: annonceCarburantEnum("carburant").notNull().default("essence"),
  boite: annonceBoiteEnum("boite").notNull().default("manuelle"),
  annee: integer("annee"),
  kilometrage: integer("kilometrage"),
  couleur: varchar("couleur", { length: 64 }),
  puissanceCv: integer("puissance_cv"),
  portes: integer("portes"),
  places: integer("places"),
  prix: numeric("prix", { precision: 12, scale: 2 }).notNull().default("0"),
  prixJour: numeric("prix_jour", { precision: 12, scale: 2 }),
  prixSemaine: numeric("prix_semaine", { precision: 12, scale: 2 }),
  prixMois: numeric("prix_mois", { precision: 12, scale: 2 }),
  devise: varchar("devise", { length: 4 }).notNull().default("EUR"),
  negociable: boolean("negociable").notNull().default(true),
  ville: varchar("ville", { length: 128 }),
  pays: varchar("pays", { length: 4 }).default("FR"),
  codePostal: varchar("code_postal", { length: 16 }),
  latitude: numeric("latitude", { precision: 10, scale: 7 }),
  longitude: numeric("longitude", { precision: 10, scale: 7 }),
  contactNom: varchar("contact_nom", { length: 128 }),
  contactTelephone: varchar("contact_telephone", { length: 32 }),
  contactEmail: varchar("contact_email", { length: 255 }),
  boosted: boolean("boosted").notNull().default(false),
  boostedUntil: timestamp("boosted_until"),
  vues: integer("vues").notNull().default(0),
  contacts: integer("contacts").notNull().default(0),
  favoris: integer("favoris").notNull().default(0),
  publishedAt: timestamp("published_at").defaultNow(),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  famille: annonceFamilleEnum("famille").notNull().default("auto"),
  segmentLocation: locationSegmentEnum("segment_location"),
  vendeurType: annonceVendeurTypeEnum("vendeur_type").notNull().default("particulier"),
  slug: varchar("slug", { length: 255 }),
  videos: text("videos"),
  urgent: boolean("urgent").notNull().default(false),
  urgentUntil: timestamp("urgent_until"),
  miseAvantCategorie: boolean("mise_avant_categorie").notNull().default(false),
  miseAvantCategorieUntil: timestamp("mise_avant_categorie_until"),
  miseAvantAccueil: boolean("mise_avant_accueil").notNull().default(false),
  miseAvantAccueilUntil: timestamp("mise_avant_accueil_until"),
  photosQuota: integer("photos_quota").notNull().default(4),
  // Label qualité « Sélection MKA.P-MS » — certifié par la Direction (PDG).
  selectionMka: boolean("selection_mka").notNull().default(false),
  selectionMkaBy: integer("selection_mka_by"),
  selectionMkaAt: timestamp("selection_mka_at"),
  // Partie 11 — flotte MKA.P-MS.
  ownership: annonceOwnershipEnum("ownership").notNull().default("client"),
  // Détails véhicule — reliés au formulaire d'ajout
  pointsForts: jsonb("points_forts").default("[]"),
  equipements: jsonb("equipements").default("[]"),
  imperfections: jsonb("imperfections").default("[]"),
  // Garanties saisies par le vendeur (pro/officielle) au dépôt de l'annonce.
  // Format: [{ type: string, duree?: string, statut?: string }]
  garanties: jsonb("garanties").default("[]"),
  sellerie: varchar("sellerie", { length: 64 }),
  cylindree: varchar("cylindree", { length: 64 }),
  consommation: varchar("consommation", { length: 64 }),
  classeEmission: varchar("classe_emission", { length: 32 }),
  confort: jsonb("confort").default("[]"),
  multimedia: jsonb("multimedia").default("[]"),
  securite: jsonb("securite").default("[]"),
  videos360: jsonb("videos_360").default("[]"),
  videosNormales: jsonb("videos_normales").default("[]"),
  // Batterie / énergie
  typeBatterie: varchar("type_batterie", { length: 32 }),  // thermique, hybride, electrique
  etatBatterie: integer("etat_batterie"),  // pourcentage 0-100
  // Catégorie d'annonce : officielle MKA.P-MS / professionnelle / particulier
  categorieAnnonce: annonceCategorieAnnonceEnum("categorie_annonce").notNull().default("particulier"),
  // Employé créateur interne (quand un employé publie au nom d'un client)
  createdByEmployeeId: integer("created_by_employee_id"),
  // Propriétaire réel (client) quand l'annonce est créée par un employé
  onBehalfOfUserId: integer("on_behalf_of_user_id"),
  // VIN / plaque d'immatriculation — déjà lus par la détection de doublons
  // (server/smart-engine/services/duplicate-detection.ts) mais jamais portés
  // par le schéma jusqu'ici (2 des 3 règles de doublon restaient inertes).
  // Alimentés par le Vehicle Engine (LOT 2) à la publication ; nullables car
  // une annonce déposée par un particulier ne les fournit pas forcément.
  vin: varchar("vin", { length: 17 }),
  plaque: varchar("plaque", { length: 16 }),
  // Véhicule fabriqué directement par MKA.P-MS (demande Direction 26/10,
  // préparation future — aucune annonce existante n'a ce drapeau à true).
  // Combiné à ownership="plateforme" (déjà le cas pour le stock MKA.P-MS
  // possédé) pour le type "constructeur_mkapms" du Product Page Engine ;
  // jamais une nouvelle valeur d'ownership, pour ne rien changer au
  // comportement déjà en place pour "plateforme".
  estConstructeurMkapms: boolean("est_constructeur_mkapms").notNull().default(false),
  constructeurFicheTechnique: text("constructeur_fiche_technique"),
  constructeurDisponibilite: varchar("constructeur_disponibilite", { length: 120 }),
  constructeurEntretienServices: text("constructeur_entretien_services"),
});

export const auditLogs = pgTable("audit_logs", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  actorId: bigint("actor_id", { mode: "number" }),
  action: varchar("action", { length: 128 }).notNull(),
  entityType: varchar("entity_type", { length: 64 }),
  entityId: bigint("entity_id", { mode: "number" }),
  metadata: jsonb("metadata"),
  // Partie 7 — traçabilité : appareil + adresse IP de l'auteur.
  ipAddress: varchar("ip_address", { length: 64 }),
  userAgent: varchar("user_agent", { length: 255 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const bookings = pgTable("bookings", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  vehicleId: bigint("vehicle_id", { mode: "number" }).notNull(),
  userId: bigint("user_id", { mode: "number" }).notNull(),
  garageId: bigint("garage_id", { mode: "number" }),
  type: bookingTypeEnum("type").notNull(),
  startDate: timestamp("start_date", { withTimezone: true }).notNull(),
  endDate: timestamp("end_date", { withTimezone: true }),
  status: bookingStatusEnum("status").notNull().default("pending"),
  rejectionReason: text("rejection_reason"),
  message: text("message"),
  cautionAmount: numeric("caution_amount", { precision: 12, scale: 2 }),
  cautionCurrency: varchar("caution_currency", { length: 8 }),
  cautionStatus: cautionStatusEnum("caution_status").notNull().default("none"),
  cautionStripeSessionId: varchar("caution_stripe_session_id", { length: 256 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const changeRequests = pgTable("change_requests", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  userId: bigint("user_id", { mode: "number" }).notNull(),
  category: varchar("category", { length: 64 }).notNull(),
  currentValue: text("current_value"),
  requestedValue: text("requested_value"),
  message: text("message"),
  status: changeRequestStatusEnum("status").notNull().default("pending"),
  adminNote: text("admin_note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const cities = pgTable("cities", {
  id: serial("id").primaryKey(),
  countryId: integer("country_id").notNull(),
  name: varchar("name", { length: 128 }).notNull(),
  postalCode: varchar("postal_code", { length: 16 }),
  latitude: numeric("latitude", { precision: 10, scale: 6 }),
  longitude: numeric("longitude", { precision: 10, scale: 6 }),
});

export const clients = pgTable("clients", {
  id: serial("id").primaryKey(),
  ownerId: integer("owner_id").notNull(),
  firstName: varchar("first_name", { length: 128 }).notNull(),
  lastName: varchar("last_name", { length: 128 }).notNull(),
  email: varchar("email", { length: 255 }),
  phone: varchar("phone", { length: 32 }),
  addressLine: varchar("address_line", { length: 255 }),
  city: varchar("city", { length: 128 }),
  postalCode: varchar("postal_code", { length: 16 }),
  country: varchar("country", { length: 4 }).default("FR"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const conversations = pgTable("conversations", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  vehicleId: bigint("vehicle_id", { mode: "number" }),
  garageId: bigint("garage_id", { mode: "number" }),
  buyerId: bigint("buyer_id", { mode: "number" }).notNull(),
  sellerId: bigint("seller_id", { mode: "number" }).notNull(),
  lastMessageAt: timestamp("last_message_at", { withTimezone: true }).notNull().defaultNow(),
  buyerUnread: integer("buyer_unread").notNull().default(0),
  sellerUnread: integer("seller_unread").notNull().default(0),
  status: conversationStatusEnum("status").notNull().default("active"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const countries = pgTable("countries", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 8 }).notNull(),
  name: varchar("name", { length: 128 }).notNull(),
  currency: varchar("currency", { length: 8 }).notNull(),
  active: boolean("active").notNull().default(true),
});

export const devis = pgTable("devis", {
  id: serial("id").primaryKey(),
  ownerId: integer("owner_id").notNull(),
  numero: varchar("numero", { length: 32 }).notNull(),
  clientId: integer("client_id"),
  vehiculeId: integer("vehicule_id"),
  titre: varchar("titre", { length: 255 }).notNull(),
  description: text("description"),
  status: devisStatusEnum("status").notNull().default("brouillon"),
  totalHt: numeric("total_ht", { precision: 12, scale: 2 }).notNull().default("0"),
  totalTva: numeric("total_tva", { precision: 12, scale: 2 }).notNull().default("0"),
  totalTtc: numeric("total_ttc", { precision: 12, scale: 2 }).notNull().default("0"),
  tauxTva: numeric("taux_tva", { precision: 5, scale: 2 }).notNull().default("20"),
  validUntil: timestamp("valid_until"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/** Prix émis et consentis : les lignes et la fiscalité sont figées au moment de l'offre. */
export interface GarageQuoteSnapshot {
  version:number; garageId:number; issuerId:number; country:string; currency:string;
  issuedAt:string; validUntil:string;
  lines:{id:number;designation:string;quantite:string;prixUnitaireHt:string;type:string;catalogId:number|null}[];
  totalHt:number; tauxTva:number; totalTva:number; totalTtc:number;
}
export const devisGarageRequests = pgTable("devis_garage_requests", {
  id: serial("id").primaryKey(),
  userId: integer("user_id"),
  garageId: integer("garage_id"),
  requestedServices: jsonb("requested_services").$type<string[]>(),
  offerVersion: integer("offer_version").notNull().default(0),
  offerSnapshot: jsonb("offer_snapshot").$type<GarageQuoteSnapshot>(),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  contactNom: varchar("contact_nom", { length: 128 }).notNull(),
  contactEmail: varchar("contact_email", { length: 255 }).notNull(),
  contactTelephone: varchar("contact_telephone", { length: 32 }),
  vehiculeMarque: varchar("vehicule_marque", { length: 64 }),
  vehiculeModele: varchar("vehicule_modele", { length: 128 }),
  vehiculeAnnee: integer("vehicule_annee"),
  immatriculation: varchar("immatriculation", { length: 32 }),
  typeIntervention: varchar("type_intervention", { length: 128 }).notNull(),
  description: text("description"),
  ville: varchar("ville", { length: 128 }),
  codePostal: varchar("code_postal", { length: 16 }),
  pays: varchar("pays", { length: 4 }).default("FR"),
  photos: text("photos"),
  devisType: varchar("devis_type", { length: 32 }).default("main_oeuvre"),
  status: devisGarageStatusEnum("status").notNull().default("nouveau"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const garageServiceTariffs=pgTable("garage_service_tariffs",{
 id:serial("id").primaryKey(),garageId:integer("garage_id").notNull(),serviceKey:varchar("service_key",{length:200}).notNull(),mode:varchar("mode",{length:12}).notNull(),amountHt:numeric("amount_ht",{precision:12,scale:2}).notNull(),minutes:integer("minutes"),currency:varchar("currency",{length:4}).notNull(),scopeNote:text("scope_note").notNull(),sourceNote:text("source_note").notNull(),active:boolean("active").notNull().default(true),updatedAt:timestamp("updated_at",{withTimezone:true}).notNull().defaultNow(),
},t=>[uniqueIndex("garage_service_tariff_key_idx").on(t.garageId,t.serviceKey)]);
export const devisItems = pgTable("devis_items", {
  id: serial("id").primaryKey(),
  devisId: integer("devis_id").notNull(),
  designation: varchar("designation", { length: 255 }).notNull(),
  quantite: numeric("quantite", { precision: 10, scale: 2 }).notNull().default("1"),
  prixUnitaireHt: numeric("prix_unitaire_ht", { precision: 12, scale: 2 }).notNull(),
  ordre: integer("ordre").notNull().default(0),
  type: varchar("type", { length: 16 }).notNull().default("main_oeuvre"),
  catalogId: integer("catalog_id"),
});

export const factures = pgTable("factures", {
  id: serial("id").primaryKey(),
  ownerId: integer("owner_id").notNull(),
  numero: varchar("numero", { length: 32 }).notNull(),
  clientId: integer("client_id"),
  devisId: integer("devis_id"),
  interventionId: integer("intervention_id"),
  status: factureStatusEnum("status").notNull().default("brouillon"),
  totalHt: numeric("total_ht", { precision: 12, scale: 2 }).notNull().default("0"),
  totalTva: numeric("total_tva", { precision: 12, scale: 2 }).notNull().default("0"),
  totalTtc: numeric("total_ttc", { precision: 12, scale: 2 }).notNull().default("0"),
  paidAt: timestamp("paid_at"),
  dueAt: timestamp("due_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const favoris = pgTable("favoris", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  annonceId: integer("annonce_id").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const financeDocuments = pgTable("finance_documents", {
  id: serial("id").primaryKey(),
  category: financeDocCategoryEnum("category").notNull().default("justificatif"),
  title: varchar("title", { length: 255 }).notNull(),
  transactionId: integer("transaction_id"),
  userId: integer("user_id"),
  fileName: varchar("file_name", { length: 255 }),
  mimeType: varchar("mime_type", { length: 120 }),
  sizeBytes: integer("size_bytes"),
  fileData: text("file_data"),
  amountTtc: numeric("amount_ttc", { precision: 14, scale: 2 }),
  amountHt: numeric("amount_ht", { precision: 14, scale: 2 }),
  tvaAmount: numeric("tva_amount", { precision: 14, scale: 2 }),
  tvaRate: numeric("tva_rate", { precision: 5, scale: 2 }),
  currency: varchar("currency", { length: 4 }).default("EUR"),
  supplier: varchar("supplier", { length: 255 }),
  note: text("note"),
  occurredAt: timestamp("occurred_at").notNull().defaultNow(),
  createdBy: integer("created_by"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const financeTransactions = pgTable("finance_transactions", {
  id: serial("id").primaryKey(),
  flow: financeFlowEnum("flow").notNull(),
  category: financeCategoryEnum("category").notNull(),
  univers: universEnum("univers"),
  amountTtc: numeric("amount_ttc", { precision: 14, scale: 2 }).notNull(),
  amountHt: numeric("amount_ht", { precision: 14, scale: 2 }),
  tvaAmount: numeric("tva_amount", { precision: 14, scale: 2 }),
  tvaRate: numeric("tva_rate", { precision: 5, scale: 2 }),
  currency: varchar("currency", { length: 4 }).notNull().default("EUR"),
  label: varchar("label", { length: 255 }).notNull(),
  paymentId: integer("payment_id"),
  userId: integer("user_id"),
  sourceType: varchar("source_type", { length: 40 }),
  sourceRef: varchar("source_ref", { length: 128 }),
  vehiculeInterneId: integer("vehicule_interne_id"),
  note: text("note"),
  occurredAt: timestamp("occurred_at").notNull().defaultNow(),
  createdBy: integer("created_by"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const garages = pgTable("garages", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  ownerId: bigint("owner_id", { mode: "number" }).notNull(),
  name: varchar("name", { length: 256 }).notNull(),
  slug: varchar("slug", { length: 256 }).notNull(),
  description: text("description"),
  logoUrl: text("logo_url"),
  coverUrl: text("cover_url"),
  address: text("address"),
  city: varchar("city", { length: 128 }),
  postalCode: varchar("postal_code", { length: 16 }),
  country: varchar("country", { length: 64 }),
  phone: varchar("phone", { length: 32 }),
  email: varchar("email", { length: 320 }),
  website: text("website"),
  hours: jsonb("hours"),
  type: garageTypeEnum("type").notNull().default("pro"),
  status: garageStatusEnum("status").notNull().default("pending"),
  rejectionReason: text("rejection_reason"),
  rating: numeric("rating", { precision: 3, scale: 2 }).default("0"),
  reviewCount: integer("review_count").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const garagesPublics = pgTable("garages_publics", {
  id: serial("id").primaryKey(),
  ownerId: integer("owner_id"),
  name: varchar("name", { length: 255 }).notNull(),
  slug: varchar("slug", { length: 255 }).notNull(),
  description: text("description"),
  logoUrl: text("logo_url"),
  coverUrl: text("cover_url"),
  addressLine: varchar("address_line", { length: 255 }),
  city: varchar("city", { length: 128 }),
  postalCode: varchar("postal_code", { length: 16 }),
  country: varchar("country", { length: 4 }).default("FR"),
  latitude: numeric("latitude", { precision: 10, scale: 7 }),
  longitude: numeric("longitude", { precision: 10, scale: 7 }),
  phone: varchar("phone", { length: 32 }),
  email: varchar("email", { length: 255 }),
  website: varchar("website", { length: 255 }),
  hours: text("hours"),
  services: text("services"),
  specialites: text("specialites"),
  status: garagePublicStatusEnum("status").notNull().default("valide"),
  rating: numeric("rating", { precision: 3, scale: 2 }).default("0"),
  reviewCount: integer("review_count").notNull().default(0),
  featured: boolean("featured").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const invoices = pgTable("invoices", {
  garage: text("garage"),
  intervention: text("intervention"),
  issuedAt: text("issued_at"),
  pdfFile: text("pdf_file"),
  totalTtc: text("total_ttc"),
  creationDate: text("creation_date"),
  modifiedDate: text("modified_date"),
});

export const kycDocuments = pgTable("kyc_documents", {
  id: serial("id").primaryKey(),
  profileId: integer("profile_id").notNull(),
  docType: kycDocTypeEnum("doc_type").notNull(),
  fileUrl: text("file_url").notNull(),
  fileName: varchar("file_name", { length: 255 }),
  mimeType: varchar("mime_type", { length: 64 }),
  sizeBytes: integer("size_bytes"),
  uploadedAt: timestamp("uploaded_at").notNull().defaultNow(),
  expiresAt: timestamp("expires_at"),
});

export const kycProfiles = pgTable("kyc_profiles", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  profileType: varchar("profile_type", { length: 48 }),
  status: kycStatusEnum("status").notNull().default("non_demarre"),
  submittedAt: timestamp("submitted_at"),
  validatedAt: timestamp("validated_at"),
  validatedBy: integer("validated_by"),
  rejectionReason: text("rejection_reason"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/** Historique des compléments KYC. Ne contient jamais le document brut. */
export const kycDossierEntries = pgTable("kyc_dossier_entries", {
 id:serial("id").primaryKey(),
 profileId:integer("profile_id").notNull(),
 actorId:integer("actor_id"),
 kind:varchar("kind",{length:24}).notNull(),
 message:text("message").notNull(),
 requestId:integer("request_id"),
 metadata:jsonb("metadata").$type<Record<string,unknown>>(),
 createdAt:timestamp("created_at").notNull().defaultNow(),
});

export const locationCalendar = pgTable("location_calendar", {
  id: serial("id").primaryKey(),
  annonceId: integer("annonce_id").notNull(),
  date: timestamp("date").notNull(),
  blocked: boolean("blocked").notNull().default(false),
  locationId: integer("location_id"),
  note: text("note"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const locations = pgTable("locations", {
  id: serial("id").primaryKey(),
  annonceId: integer("annonce_id").notNull(),
  locataireId: integer("locataire_id").notNull(),
  loueurId: integer("loueur_id").notNull(),
  status: locationStatusEnum("status").notNull().default("demande"),
  dateDebut: timestamp("date_debut").notNull(),
  dateFin: timestamp("date_fin").notNull(),
  nbJours: integer("nb_jours").notNull(),
  prixJournalier: numeric("prix_journalier", { precision: 12, scale: 2 }).notNull(),
  montantLocation: numeric("montant_location", { precision: 12, scale: 2 }).notNull(),
  montantCaution: numeric("montant_caution", { precision: 12, scale: 2 }).notNull().default("0"),
  montantAssurance: numeric("montant_assurance", { precision: 12, scale: 2 }).notNull().default("0"),
  montantTotal: numeric("montant_total", { precision: 12, scale: 2 }).notNull(),
  devise: varchar("devise", { length: 4 }).notNull().default("EUR"),
  paymentId: integer("payment_id"),
  contratUrl: text("contrat_url"),
  etatDepartUrl: text("etat_depart_url"),
  etatRetourUrl: text("etat_retour_url"),
  kmDepart: integer("km_depart"),
  kmRetour: integer("km_retour"),
  kmInclus: integer("km_inclus").default(200),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const messageThreads = pgTable("message_threads", {
  id: serial("id").primaryKey(),
  user1Id: integer("user1_id").notNull(),
  user2Id: integer("user2_id").notNull(),
  annonceId: integer("annonce_id"),
  lastMessageAt: timestamp("last_message_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  threadId: integer("thread_id").notNull(),
  senderId: integer("sender_id").notNull(),
  content: text("content").notNull(),
  status: messageStatusEnum("status").notNull().default("envoye"),
  // Négociation structurée (voir messageOffers) : non-null uniquement pour
  // le message qui porte une offre/contre-offre/réponse. `content` reste
  // toujours rempli (texte lisible de repli) pour tout code qui lit les
  // messages sans connaître messageOffers (aperçu de fil, etc.).
  offerId: integer("offer_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const offerStatusEnum = pgEnum("offer_status", ["en_attente", "acceptee", "refusee", "contre_offre", "annulee"]);

/**
 * Offre de prix structurée dans une négociation (server/routers/messages.ts
 * :: proposerOffre/repondreOffre). Vient en complément du message texte
 * libre — une négociation reste une conversation (messageThreads/messages),
 * cette table ajoute seulement l'état nécessaire pour qu'Accepter/Refuser/
 * Contre-offrir soient de vraies actions, pas du texte à interpréter.
 */
export const messageOffers = pgTable("message_offers", {
  id: serial("id").primaryKey(),
  threadId: integer("thread_id").notNull(),
  annonceId: integer("annonce_id").notNull(),
  fromUserId: integer("from_user_id").notNull(),
  montant: numeric("montant", { precision: 12, scale: 2 }).notNull(),
  devise: varchar("devise", { length: 4 }).notNull().default("EUR"),
  status: offerStatusEnum("status").notNull().default("en_attente"),
  /** Offre précédente que celle-ci contre-propose (chaîne de négociation). */
  precedenteOffreId: integer("precedente_offre_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  repondueA: timestamp("repondue_a"),
});

export const payments = pgTable("payments", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  userId: bigint("user_id", { mode: "number" }).notNull(),
  type: paymentTypeEnum("type").notNull(),
  bookingId: bigint("booking_id", { mode: "number" }),
  rentalApplicationId: bigint("rental_application_id", { mode: "number" }),
  subscriptionId: bigint("subscription_id", { mode: "number" }),
  vehicleId: bigint("vehicle_id", { mode: "number" }),
  stripeSessionId: varchar("stripe_session_id", { length: 256 }),
  stripePaymentIntentId: varchar("stripe_payment_intent_id", { length: 256 }),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  currency: varchar("currency", { length: 8 }).notNull().default("EUR"),
  status: paymentStatusEnum("status").notNull().default("pending"),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const pieces = pgTable("pieces", {
  id: serial("id").primaryKey(),
  ownerId: integer("owner_id").notNull(),
  reference: varchar("reference", { length: 64 }).notNull(),
  designation: varchar("designation", { length: 255 }).notNull(),
  description: text("description"),
  prixAchat: numeric("prix_achat", { precision: 12, scale: 2 }),
  prixVente: numeric("prix_vente", { precision: 12, scale: 2 }),
  stock: integer("stock").notNull().default(0),
  stockMin: integer("stock_min").notNull().default(0),
  fournisseur: varchar("fournisseur", { length: 255 }),
  emplacement: varchar("emplacement", { length: 128 }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// ===== BOUTIQUE PIÈCES AUTO PROFESSIONNELLE (Mini-ERP) =====

export const partsShopTypeEnum = pgEnum("parts_shop_type", [
  "magasin_pieces", "casse_auto", "grossiste", "distributeur", "centre_auto", "garage_vendeur",
]);
export const partsConditionEnum = pgEnum("parts_condition", [
  "neuf", "occasion", "reconditionne", "echange_standard",
]);
export const partsOrderStatusEnum = pgEnum("parts_order_status", [
  "panier", "confirme", "preparation", "expedie", "livre", "termine", "annule",
]);
export const partsInvoiceTypeEnum = pgEnum("parts_invoice_type", [
  "devis", "bon_commande", "facture", "avoir", "recu",
]);
export const partsInvoiceStatusEnum = pgEnum("parts_invoice_status", [
  "brouillon", "emis", "paye", "annule",
]);
// Architecture 3 — sélecteur de type de véhicule de la maquette homepage Pièces.
// "voiture" en valeur par défaut : tout le catalogue existant est implicitement
// automobile (compatibilité marque/modèle/moteur), aucune pièce réelle n'était
// déclarée pour un autre type avant ce lot.
export const partsVehicleTypeEnum = pgEnum("parts_vehicle_type", [
  "voiture", "utilitaire", "moto", "agricole", "engin_chantier", "bateau", "electrique",
]);

export const partsShops = pgTable("parts_shops", {
  id: serial("id").primaryKey(),
  ownerId: integer("owner_id").notNull(),
  nom: varchar("nom", { length: 255 }).notNull(),
  type: partsShopTypeEnum("type").notNull().default("magasin_pieces"),
  description: text("description"),
  adresse: text("adresse"),
  ville: varchar("ville", { length: 128 }),
  codePostal: varchar("code_postal", { length: 16 }),
  countryCode: varchar("country_code", { length: 4 }).default("FR"),
  telephone: varchar("telephone", { length: 32 }),
  email: varchar("email", { length: 255 }),
  siret: varchar("siret", { length: 32 }),
  logoUrl: text("logo_url"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const partsSites = pgTable("parts_sites", {
  id: serial("id").primaryKey(),
  shopId: integer("shop_id").notNull(),
  nom: varchar("nom", { length: 255 }).notNull(),
  type: varchar("type", { length: 32 }).notNull().default("entrepot"),
  adresse: text("adresse"),
  ville: varchar("ville", { length: 128 }),
  codePostal: varchar("code_postal", { length: 16 }),
  countryCode: varchar("country_code", { length: 4 }).default("FR"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const partsCatalog = pgTable("parts_catalog", {
  id: serial("id").primaryKey(),
  shopId: integer("shop_id").notNull(),
  nom: varchar("nom", { length: 255 }).notNull(),
  description: text("description"),
  referenceInterne: varchar("reference_interne", { length: 64 }).notNull(),
  referenceOem: varchar("reference_oem", { length: 64 }),
  referenceEquipementier: varchar("reference_equipementier", { length: 64 }),
  codeBarre: varchar("code_barre", { length: 64 }),
  categorie: varchar("categorie", { length: 128 }),
  sousCategorie: varchar("sous_categorie", { length: 128 }),
  typeVehicule: partsVehicleTypeEnum("type_vehicule").notNull().default("voiture"),
  marquePiece: varchar("marque_piece", { length: 128 }),
  etat: varchar("etat", { length: 16 }),
  condition: partsConditionEnum("condition").notNull().default("neuf"),
  fournisseurId: integer("fournisseur_id"),
  prixHt: numeric("prix_ht", { precision: 12, scale: 2 }).notNull(),
  prixTtc: numeric("prix_ttc", { precision: 12, scale: 2 }),
  tvaRate: numeric("tva_rate", { precision: 5, scale: 2 }).notNull().default("20"),
  currency: varchar("currency", { length: 4 }).notNull().default("EUR"),
  poidsKg: numeric("poids_kg", { precision: 8, scale: 3 }),
  longueurCm: numeric("longueur_cm", { precision: 8, scale: 2 }),
  largeurCm: numeric("largeur_cm", { precision: 8, scale: 2 }),
  hauteurCm: numeric("hauteur_cm", { precision: 8, scale: 2 }),
  photoUrl: text("photo_url"),
  photos: text("photos"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/** Private account preference; never confuse a catalogue ID with annonceId. */
export const partsFavorites = pgTable("parts_favorites", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  catalogId: integer("catalog_id").notNull().references(() => partsCatalog.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  byOwnerPart: uniqueIndex("parts_favorites_user_catalog_uidx").on(table.userId, table.catalogId),
  byCatalog: index("parts_favorites_catalog_idx").on(table.catalogId),
}));

export const partsCompatibility = pgTable("parts_compatibility", {
  id: serial("id").primaryKey(),
  catalogId: integer("catalog_id").notNull(),
  marque: varchar("marque", { length: 64 }).notNull(),
  modele: varchar("modele", { length: 128 }),
  moteur: varchar("moteur", { length: 64 }),
  anneeDebut: integer("annee_debut"),
  anneeFin: integer("annee_fin"),
});

export const partsStock = pgTable("parts_stock", {
  id: serial("id").primaryKey(),
  catalogId: integer("catalog_id").notNull(),
  siteId: integer("site_id"),
  quantite: integer("quantite").notNull().default(0),
  quantiteReservee: integer("quantite_reservee").notNull().default(0),
  seuilMin: integer("seuil_min").notNull().default(2),
  entrepot: varchar("entrepot", { length: 128 }),
  rayon: varchar("rayon", { length: 64 }),
  etagere: varchar("etagere", { length: 64 }),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const partsOrders = pgTable("parts_orders", {
  id: serial("id").primaryKey(),
  reference: varchar("reference", { length: 32 }),
  shopId: integer("shop_id").notNull(),
  buyerId: integer("buyer_id").notNull(),
  status: partsOrderStatusEnum("status").notNull().default("panier"),
  totalHt: numeric("total_ht", { precision: 12, scale: 2 }),
  totalTtc: numeric("total_ttc", { precision: 12, scale: 2 }),
  // Livraison
  modeRetrait: varchar("mode_retrait", { length: 16 }).notNull().default("livraison"),
  livraisonType: varchar("livraison_type", { length: 32 }),
  livraisonTarif: numeric("livraison_tarif", { precision: 10, scale: 2 }),
  // Suivi colis
  numeroColis: varchar("numero_colis", { length: 64 }),
  transporteur: varchar("transporteur", { length: 100 }),
  trackingUrl: text("tracking_url"),
  estimatedDelivery: timestamp("estimated_delivery"),
  deliveredAt: timestamp("delivered_at"),
  // Devis link
  devisId: integer("devis_id"),
  notes: text("notes"),
  /** Idempotence : une clé générée une fois par tentative côté client empêche un double clic ou une reprise réseau de créer une seconde commande. */
  idempotencyKey: varchar("idempotency_key", { length: 64 }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/** Guest checkout uses a non-login technical buyer until a verified email owner claims it. */
export const partsGuestOrders = pgTable("parts_guest_orders", {
  orderId: integer("order_id").primaryKey(),
  technicalBuyerId: integer("technical_buyer_id").notNull(),
  paymentId: bigint("payment_id", { mode: "number" }).notNull(),
  attemptHash: varchar("attempt_hash", {length:64}).notNull().unique(),
  requestHash: varchar("request_hash", {length:64}).notNull(),
  contactEmail: varchar("contact_email", {length:254}),
  allocations: jsonb("allocations").$type<{stockId:number;quantity:number}[]>().notNull(),
  state: varchar("state",{length:24}).notNull().default("pending"),
  expiresAt: timestamp("expires_at",{withTimezone:true}).notNull(),
  claimHash: varchar("claim_hash",{length:64}),
  claimExpiresAt: timestamp("claim_expires_at",{withTimezone:true}),
  claimedUserId: integer("claimed_user_id"),
  emailState: varchar("email_state",{length:16}).notNull().default("not_sent"),
  createdAt: timestamp("created_at",{withTimezone:true}).notNull().defaultNow(),
});

export const partsOrderItems = pgTable("parts_order_items", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull(),
  catalogId: integer("catalog_id").notNull(),
  quantite: integer("quantite").notNull(),
  prixUnitaireHt: numeric("prix_unitaire_ht", { precision: 12, scale: 2 }).notNull(),
  totalHt: numeric("total_ht", { precision: 12, scale: 2 }),
});

export const partsInvoices = pgTable("parts_invoices", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id"),
  shopId: integer("shop_id").notNull(),
  buyerId: integer("buyer_id"),
  type: partsInvoiceTypeEnum("type").notNull(),
  reference: varchar("reference", { length: 32 }),
  totalHt: numeric("total_ht", { precision: 12, scale: 2 }),
  totalTva: numeric("total_tva", { precision: 12, scale: 2 }),
  totalTtc: numeric("total_ttc", { precision: 12, scale: 2 }),
  status: partsInvoiceStatusEnum("status").notNull().default("brouillon"),
  pdfUrl: text("pdf_url"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ===== SUIVI DE COMMANDE (étapes détaillées) =====
export const partsOrderTracking = pgTable("parts_order_tracking", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull(),
  status: varchar("status", { length: 32 }).notNull(),
  label: varchar("label", { length: 255 }).notNull(),
  detail: text("detail"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ===== SUIVI UNIVERSEL DES SERVICES =====
export const serviceTracking = pgTable("service_tracking", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  serviceType: varchar("service_type", { length: 32 }).notNull(),
  serviceId: integer("service_id").notNull(),
  reference: varchar("reference", { length: 64 }),
  titre: varchar("titre", { length: 255 }).notNull(),
  status: varchar("status", { length: 32 }).notNull(),
  statusLabel: varchar("status_label", { length: 128 }).notNull(),
  detail: text("detail"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ===== ABONNÉS NEWSLETTER =====
export const newsletterSubscribers = pgTable("newsletter_subscribers", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  email: varchar("email", { length: 190 }).notNull().unique(),
  pays: varchar("pays", { length: 2 }),
  langue: varchar("langue", { length: 8 }),
  source: varchar("source", { length: 64 }).notNull().default("footer"),
  active: boolean("active").notNull().default(true),
  // Lien de désabonnement sans connexion requise. Généré à la confirmation
  // explicite ; les anciens jetons restent valides, sans consentement supposé.
  unsubscribeToken: varchar("unsubscribe_token", { length: 64 }),
  consentConfirmedAt: timestamp("consent_confirmed_at", { withTimezone: true }),
  consentVersion: varchar("consent_version", { length: 64 }),
  consentPurpose: varchar("consent_purpose", { length: 64 }),
  audienceRole: varchar("audience_role", { length: 24 }),
  suppressedAt: timestamp("suppressed_at", { withTimezone: true }),
  confirmationHash: varchar("confirmation_hash", { length: 64 }),
  confirmationExpiresAt: timestamp("confirmation_expires_at", { withTimezone: true }),
  pendingCountry: varchar("pending_country", { length: 2 }),
  pendingLanguage: varchar("pending_language", { length: 8 }),
  pendingRole: varchar("pending_role", { length: 24 }),
  pendingSource: varchar("pending_source", { length: 64 }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Campagnes e-mail — demande Fondateur (31/10) : la base d'abonnés consentants
// (newsletterSubscribers) et l'envoi transactionnel (server/services/email.ts)
// existaient déjà séparément ; rien ne les reliait. Jamais d'envoi en un seul
// geste : prepareCampaign() compte l'audience réelle, confirmSend() déclenche
// l'envoi effectif — même principe de validation humaine explicite que
// partner-engine/service.ts (emailing "prepare" avant envoi).
export const emailCampaigns = pgTable("email_campaigns", {
  id: serial("id").primaryKey(),
  subject: varchar("subject", { length: 200 }).notNull(),
  message: text("message").notNull(),
  pays: varchar("pays", { length: 2 }), // null = tous pays consentants
  status: varchar("status", { length: 16 }).notNull().default("draft"), // draft | sending | sent
  createdBy: integer("created_by"),
  totalRecipients: integer("total_recipients").notNull().default(0),
  totalSent: integer("total_sent").notNull().default(0),
  totalFailed: integer("total_failed").notNull().default(0),
  totalSkipped: integer("total_skipped").notNull().default(0),
  totalUncertain: integer("total_uncertain").notNull().default(0),
  audienceHash: varchar("audience_hash", { length: 64 }),
  audienceRole: varchar("audience_role", { length: 24 }),
  langue: varchar("langue", { length: 8 }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  sentAt: timestamp("sent_at"),
});

// Journal de campagne : aucun email brut ni corps du message par destinataire.
export const emailCampaignRecipients = pgTable("email_campaign_recipients", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  campaignId: integer("campaign_id").notNull().references(() => emailCampaigns.id, { onDelete: "cascade" }),
  subscriberId: bigint("subscriber_id", { mode: "number" }).references(() => newsletterSubscribers.id, { onDelete: "set null" }),
  consentConfirmedAt: timestamp("consent_confirmed_at", { withTimezone: true }).notNull(),
  status: varchar("status", { length: 16 }).notNull().default("pending"),
  claimedAt: timestamp("claimed_at", { withTimezone: true }),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
}, t => ({ uniqueRecipient: uniqueIndex("email_campaign_recipient_unique").on(t.campaignId, t.subscriberId) }));

export const newsletterRateLimits = pgTable("newsletter_rate_limits", {
  key: varchar("key", { length: 64 }).primaryKey(),
  n: integer("n").notNull().default(1),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

// ===== TARIFS LIVRAISON =====
export const deliveryPricing = pgTable("delivery_pricing", {
  id: serial("id").primaryKey(),
  vehicleType: varchar("vehicle_type", { length: 32 }).notNull(),
  label: varchar("label", { length: 64 }).notNull(),
  poidsMaxKg: numeric("poids_max_kg", { precision: 8, scale: 2 }).notNull(),
  dimensionMaxCm: numeric("dimension_max_cm", { precision: 8, scale: 2 }).notNull(),
  prixBase: numeric("prix_base", { precision: 10, scale: 2 }).notNull(),
  prixParKm: numeric("prix_par_km", { precision: 6, scale: 2 }).notNull().default("0.50"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const plateLookups = pgTable("plate_lookups", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  type: plateLookupTypeEnum("type").notNull(),
  query: varchar("query", { length: 64 }).notNull(),
  result: jsonb("result"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const platformSettings = pgTable("platform_settings", {
  key: varchar("key", { length: 64 }).primaryKey().notNull(),
  value: text("value").notNull(),
  updatedBy: integer("updated_by"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const quotes = pgTable("quotes", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  number: varchar("number", { length: 64 }).notNull(),
  vehicleId: bigint("vehicle_id", { mode: "number" }),
  garageId: bigint("garage_id", { mode: "number" }),
  userId: bigint("user_id", { mode: "number" }).notNull(),
  status: quoteStatusEnum("status").notNull().default("pending"),
  rejectionReason: text("rejection_reason"),
  lines: jsonb("lines"),
  subtotal: numeric("subtotal", { precision: 12, scale: 2 }).notNull().default("0"),
  taxAmount: numeric("tax_amount", { precision: 12, scale: 2 }).notNull().default("0"),
  total: numeric("total", { precision: 12, scale: 2 }).notNull().default("0"),
  currency: varchar("currency", { length: 8 }).notNull().default("EUR"),
  notes: text("notes"),
  pdfUrl: text("pdf_url"),
  validUntil: timestamp("valid_until", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const rdvFidelite = pgTable("rdv_fidelite", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id").notNull(),
  garageId: integer("garage_id").notNull(),
  nbHonores: integer("nb_honores").notNull().default(0),
  nbNoShow: integer("nb_no_show").notNull().default(0),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const rdvGarage = pgTable("rdv_garage", {
  id: serial("id").primaryKey(),
  garageId: integer("garage_id").notNull(),
  clientId: integer("client_id").notNull(),
  annonceId: integer("annonce_id"),
  type: rdvTypeEnum("type").notNull().default("visite"),
  status: rdvStatusEnum("status").notNull().default("en_attente"),
  dateHeure: timestamp("date_heure").notNull(),
  motif: varchar("motif", { length: 255 }),
  notes: text("notes"),
  acompteCents: integer("acompte_cents").notNull().default(0),
  acomptePaid: boolean("acompte_paid").notNull().default(false),
  paymentId: integer("payment_id"),
  stripeSessionId: varchar("stripe_session_id", { length: 255 }),
  annulePrevenanceOk: boolean("annule_prevenance_ok").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const rentalApplications = pgTable("rental_applications", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  token: varchar("token", { length: 128 }).notNull(),
  userId: bigint("user_id", { mode: "number" }).notNull(),
  vehicleId: bigint("vehicle_id", { mode: "number" }),
  garageId: bigint("garage_id", { mode: "number" }),
  applicantType: rentalApplicantTypeEnum("applicant_type").notNull().default("individual"),
  data: jsonb("data"),
  currentStep: integer("current_step").notNull().default(0),
  status: rentalApplicationStatusEnum("status").notNull().default("draft"),
  rejectionReason: text("rejection_reason"),
  depositAmount: numeric("deposit_amount", { precision: 12, scale: 2 }),
  depositCurrency: varchar("deposit_currency", { length: 8 }),
  depositPaid: boolean("deposit_paid").notNull().default(false),
  depositStripeSessionId: varchar("deposit_stripe_session_id", { length: 256 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Contrat de location actif (tâche #56, item 2) — pièce manquante dont
 * dépendent RenouvellementFlotte.tsx et RemplacementVehicule.tsx : une
 * candidature (rentalApplications) prouve un acompte payé, pas un véhicule
 * attribué sur une période. Créé par un agent une fois la candidature payée
 * (jamais automatiquement à partir de données devinées) : véhicule et dates
 * réelles fixées explicitement à ce moment-là.
 */
export const rentalContracts = pgTable("rental_contracts", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  applicationId: bigint("application_id", { mode: "number" }).notNull(),
  vehicleId: bigint("vehicle_id", { mode: "number" }),
  userId: bigint("user_id", { mode: "number" }).notNull(),
  startDate: timestamp("start_date", { withTimezone: true }).notNull(),
  endDate: timestamp("end_date", { withTimezone: true }),
  status: rentalContractStatusEnum("status").notNull().default("actif"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const reports = pgTable("reports", {
  id: serial("id").primaryKey(),
  reporterId: integer("reporter_id").notNull(),
  targetUserId: integer("target_user_id"),
  targetType: varchar("target_type", { length: 32 }).notNull(),
  targetId: integer("target_id"),
  reason: varchar("reason", { length: 128 }).notNull(),
  details: text("details"),
  status: reportStatusEnum("status").notNull().default("ouvert"),
  handledBy: integer("handled_by"),
  handledAt: timestamp("handled_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const reviews = pgTable("reviews", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  bookingId: bigint("booking_id", { mode: "number" }).notNull(),
  userId: bigint("user_id", { mode: "number" }).notNull(),
  garageId: bigint("garage_id", { mode: "number" }),
  rating: integer("rating").notNull(),
  comment: text("comment"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  authorId: integer("author_id"),
  targetUserId: integer("target_user_id"),
  targetType: reviewTargetEnum("target_type").default("vendeur"),
  refType: varchar("ref_type", { length: 32 }),
  refId: integer("ref_id"),
  note: integer("note"),
  hidden: boolean("hidden").default(false),
});

// Notation par les comptes particuliers : l'application, un service, ou un
// client concerné. Table dédiée (distincte de `reviews` qui cible vendeurs/garages).
export const appFeedback = pgTable("app_feedback", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  userId: bigint("user_id", { mode: "number" }).notNull(),
  // "application" | "service" | "client"
  targetType: varchar("target_type", { length: 32 }).notNull().default("application"),
  targetRef: varchar("target_ref", { length: 160 }),
  targetLabel: varchar("target_label", { length: 200 }),
  rating: integer("rating").notNull(),
  comment: text("comment"),
  status: varchar("status", { length: 24 }).notNull().default("nouveau"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable("sessions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  tokenHash: varchar("token_hash", { length: 128 }).notNull(),
  userAgent: text("user_agent"),
  ipAddress: varchar("ip_address", { length: 64 }),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const subscriptionReminders = pgTable("subscription_reminders", {
  id: serial("id").primaryKey(),
  subscriptionId: integer("subscription_id").notNull(),
  userId: integer("user_id"),
  stage: varchar("stage", { length: 16 }).notNull(),
  periodEnd: timestamp("period_end"),
  channel: varchar("channel", { length: 16 }).notNull().default("email"),
  sent: boolean("sent").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const subscriptions = pgTable("subscriptions", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  userId: bigint("user_id", { mode: "number" }).notNull(),
  garageId: bigint("garage_id", { mode: "number" }),
  planCode: varchar("plan_code", { length: 64 }).notNull(),
  category: subscriptionCategoryEnum("category").notNull(),
  stripeSessionId: varchar("stripe_session_id", { length: 256 }),
  stripeSubscriptionId: varchar("stripe_subscription_id", { length: 256 }),
  status: subscriptionStatusEnum("status").notNull().default("pending"),
  currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
  amount: numeric("amount", { precision: 12, scale: 2 }),
  currency: varchar("currency", { length: 8 }).notNull().default("EUR"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  univers: universEnum("univers"),
  quotaAnnonces: integer("quota_annonces"),
  quotaPhotos: integer("quota_photos"),
  quotaVideos: integer("quota_videos"),
  quotaVehicules: integer("quota_vehicules"),
  quotaEmployes: integer("quota_employes"),
  quotaDevisMois: integer("quota_devis_mois"),
  // AL-HOUDOUD·M — unités incluses/période pour un abonnement IA (purement informatif :
  // la consommation réelle est suivie dans ia_credit_wallets/ia_credit_ledger).
  quotaUnitesIa: integer("quota_unites_ia"),
});

/**
 * Cible fixée par la Direction pour un indicateur de pilotage plateforme
 * (AdminObjectif.tsx). La valeur "actuelle" n'est jamais stockée ici : elle
 * est recalculée en direct depuis les données réelles (paiements, comptes,
 * annonces, tickets) au moment de la lecture — jamais une estimation figée.
 */
export const objectifsPlateforme = pgTable("objectifs_plateforme", {
  id: serial("id").primaryKey(),
  cle: varchar("cle", { length: 64 }).notNull().unique(),
  cible: numeric("cible", { precision: 14, scale: 2 }),
  updatedBy: integer("updated_by"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/**
 * Catalogue des badges/certifications (AdminBadges.tsx). Le critère
 * d'attribution reste un texte décidé par la Direction (les seuils varient
 * trop d'un badge à l'autre pour être devinés en une seule règle numérique
 * fiable) ; le nombre "attribués" ne vient jamais d'ici mais d'un vrai
 * comptage sur badgeAttributions.
 */
export const badges = pgTable("badges", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 64 }).notNull().unique(),
  nom: varchar("nom", { length: 128 }).notNull(),
  description: text("description"),
  criteres: text("criteres"),
  updatedBy: integer("updated_by"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const badgeAttributions = pgTable("badge_attributions", {
  id: serial("id").primaryKey(),
  badgeId: integer("badge_id").notNull(),
  userId: integer("user_id").notNull(),
  awardedBy: integer("awarded_by"),
  awardedAt: timestamp("awarded_at").notNull().defaultNow(),
});

export const waitlistStatusEnum = pgEnum("waitlist_status", ["en_attente", "annule"]);

/**
 * Liste d'attente (ListeAttente.tsx) — aucun moteur n'existait avant. La
 * position affichée est toujours recalculée en direct (rang réel parmi les
 * inscriptions "en_attente" antérieures sur la même annonce), jamais stockée
 * ni devinée. Le statut "disponible" du mock d'origine n'a pas d'équivalent
 * réel : aucune annonce de location n'est jamais marquée "louee" par le code
 * actuel (aucun moteur de verrou de disponibilité/calendrier n'existe — tâches
 * #44/#56), donc aucune transition automatique n'est fabriquée ici.
 */
export const waitlistEntries = pgTable("waitlist_entries", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  annonceId: integer("annonce_id").notNull(),
  status: waitlistStatusEnum("status").notNull().default("en_attente"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const supportTickets = pgTable("support_tickets", {
  id: serial("id").primaryKey(),
  userId: integer("user_id"),
  contactNom: varchar("contact_nom", { length: 128 }).notNull(),
  contactEmail: varchar("contact_email", { length: 255 }).notNull(),
  sujet: varchar("sujet", { length: 255 }).notNull(),
  message: text("message").notNull(),
  status: varchar("status", { length: 32 }).notNull().default("ouvert"),
  priority: varchar("priority", { length: 16 }).notNull().default("normale"),
  assignedTo: integer("assigned_to"),
  response: text("response"),
  respondedAt: timestamp("responded_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const uploads = pgTable("uploads", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  userId: bigint("user_id", { mode: "number" }).notNull(),
  type: uploadTypeEnum("type").notNull(),
  category: varchar("category", { length: 64 }),
  url: text("url").notNull(),
  fileKey: varchar("file_key", { length: 256 }).notNull(),
  filename: varchar("filename", { length: 256 }),
  mimeType: varchar("mime_type", { length: 64 }),
  size: integer("size"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const userAssurances = pgTable("user_assurances", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  vehiculeId: integer("vehicule_id"),
  compagnie: varchar("compagnie", { length: 128 }).notNull(),
  numeroPolice: varchar("numero_police", { length: 64 }),
  formule: varchar("formule", { length: 64 }),
  dateDebut: timestamp("date_debut"),
  dateFin: timestamp("date_fin"),
  primeAnnuelle: numeric("prime_annuelle", { precision: 12, scale: 2 }),
  documentUrl: text("document_url"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const userBlocks = pgTable("user_blocks", {
  id: serial("id").primaryKey(),
  blockerId: integer("blocker_id").notNull(),
  blockedId: integer("blocked_id").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const userDocuments = pgTable("user_documents", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  category: varchar("category", { length: 64 }).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  fileUrl: text("file_url").notNull(),
  fileName: varchar("file_name", { length: 255 }),
  mimeType: varchar("mime_type", { length: 64 }),
  sizeBytes: integer("size_bytes"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  reference: varchar("reference", { length: 24 }).unique(), // réf unique compte (ex: MKA-U-000123)
  email: varchar("email", { length: 255 }).notNull(),
  passwordHash: text("password_hash"),
  /** Révoque les anciens JWT après récupération, sans déconnecter les autres comptes. */
  authSessionVersion: integer("auth_session_version").notNull().default(0),
  googleId: varchar("google_id", { length: 255 }),
  name: varchar("name", { length: 255 }).notNull(),
  firstName: varchar("first_name", { length: 128 }),
  lastName: varchar("last_name", { length: 128 }),
  phone: varchar("phone", { length: 32 }),
  avatarUrl: text("avatar_url"),
  accountType: accountTypeEnum("account_type").notNull().default("particulier"),
  role: userRoleEnum("role").notNull().default("user"),
  companyName: varchar("company_name", { length: 255 }),
  companySiret: varchar("company_siret", { length: 32 }),
  companySiren: varchar("company_siren", { length: 16 }),
  hasVat: boolean("has_vat").notNull().default(false),
  vatNumber: varchar("vat_number", { length: 32 }),
  addressLine: varchar("address_line", { length: 255 }),
  city: varchar("city", { length: 128 }),
  postalCode: varchar("postal_code", { length: 16 }),
  country: varchar("country", { length: 4 }).default("FR"),
  currency: varchar("currency", { length: 4 }).default("EUR"),
  stripeCustomerId: varchar("stripe_customer_id", { length: 128 }),
  emailVerified: boolean("email_verified").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  proCategory: proCategoryEnum("pro_category"),
  staffPosition: staffPositionEnum("staff_position"),
  managerId: integer("manager_id"),
  /** Accès au coffre de secrets (server/intelligences/coffre.ts) attribué par le PDG à un
   * employé donné — jamais automatique. Sans effet pour super_admin, déjà toujours autorisé. */
  coffreAcces: boolean("coffre_acces").notNull().default(false),
  twoFactorEnabled: boolean("two_factor_enabled").notNull().default(false),
  twoFactorCode: varchar("two_factor_code", { length: 12 }),
  twoFactorExpiresAt: timestamp("two_factor_expires_at"),
  phoneVerified: boolean("phone_verified").notNull().default(false),
  rating: numeric("rating", { precision: 3, scale: 2 }).notNull().default("0"),
  reviewCount: integer("review_count").notNull().default(0),
  logoUrl: text("logo_url"),
  horaires: text("horaires"),
  /** userStatusEnum était déclaré mais jamais posé sur une colonne — aucune
   * suspension de compte n'était donc réellement possible. Vérifiée à
   * chaque requête authentifiée (server/trpc.ts) : un compte suspendu ou
   * supprimé perd l'accès immédiatement, pas seulement à la prochaine
   * connexion. */
  status: userStatusEnum("status").notNull().default("active"),
  /**
   * Compte de revue Google Play Console (application COMMAND) : jamais un
   * droit d'accès supplémentaire. Ce compte reste role="user" (aucun module
   * back-office réel via shared/permissions.ts) ; ce drapeau sert uniquement
   * à afficher, sur la route /admin/*, un écran de démonstration statique
   * (client/src/pages/CommandDemo.tsx) à la place du vrai back-office
   * (client/src/pages/Admin.tsx) — jamais la même page, jamais une vraie
   * requête admin.* exécutée pour ce compte.
   */
  isReviewDemoAccount: boolean("is_review_demo_account").notNull().default(false),
  /** Immutable dedicated review scope; null means ordinary account (legacy COMMAND flag still isolated). */
  reviewScope: varchar("review_scope", { length: 16 }),
}, t=>({ reviewScopeLeastPrivilege:check("review_scope_least_privilege",sql`${t.reviewScope} IS NULL OR (${t.reviewScope} IN ('pro','intelligence','investor','command') AND ${t.role} = 'user' AND ${t.accountType} = 'particulier' AND ${t.coffreAcces} = false AND (NOT ${t.isReviewDemoAccount} OR ${t.reviewScope} = 'command'))`) }));

export const vehicleAvailabilitySubscriptions = pgTable("vehicle_availability_subscriptions", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  vehicleId: bigint("vehicle_id", { mode: "number" }).notNull(),
  userId: bigint("user_id", { mode: "number" }).notNull(),
  notifiedAt: timestamp("notified_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const vehiculeDossiers = pgTable("vehicule_dossiers", {
  id: serial("id").primaryKey(),
  immatriculation: varchar("immatriculation", { length: 32 }),
  vin: varchar("vin", { length: 32 }),
  marque: varchar("marque", { length: 64 }),
  modele: varchar("modele", { length: 128 }),
  annee: integer("annee"),
  dernierKm: integer("dernier_km"),
  indiceConfiance: integer("indice_confiance").notNull().default(50),
  annonceId: integer("annonce_id"),
  note: text("note"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const vehiculeHistorique = pgTable("vehicule_historique", {
  id: serial("id").primaryKey(),
  dossierId: integer("dossier_id").notNull(),
  type: varchar("type", { length: 32 }).notNull(),
  titre: varchar("titre", { length: 255 }).notNull(),
  description: text("description"),
  kilometrage: integer("kilometrage"),
  cout: numeric("cout", { precision: 12, scale: 2 }),
  devise: varchar("devise", { length: 4 }).default("EUR"),
  source: varchar("source", { length: 32 }).notNull().default("interne"),
  occurredAt: timestamp("occurred_at").notNull().defaultNow(),
  createdBy: integer("created_by"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const vehicules = pgTable("vehicules", {
  id: serial("id").primaryKey(),
  ownerId: integer("owner_id").notNull(),
  marque: varchar("marque", { length: 64 }).notNull(),
  modele: varchar("modele", { length: 128 }).notNull(),
  version: varchar("version", { length: 128 }),
  annee: integer("annee"),
  kilometrage: integer("kilometrage"),
  carburant: varchar("carburant", { length: 32 }),
  boite: varchar("boite", { length: 32 }),
  couleur: varchar("couleur", { length: 64 }),
  immatriculation: varchar("immatriculation", { length: 32 }),
  vin: varchar("vin", { length: 32 }),
  prixVente: numeric("prix_vente", { precision: 12, scale: 2 }),
  prixAchat: numeric("prix_achat", { precision: 12, scale: 2 }),
  status: vehiculeStatusEnum("status").notNull().default("disponible"),
  description: text("description"),
  photos: text("photos"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// ===== MODULES FÉDÉRÉS (structure modulaire — Plan A→Z) =====
// Chaque univers est défini dans son propre fichier (indépendant, désactivable).
// Re-export ici pour que Drizzle (schema unique) prenne tout en compte.
export * from "./modules/core"; // RBAC configurable, registre modules, i18n
export * from "./modules/pieces"; // Univers Pièces Auto
export * from "./modules/livraison"; // Univers Livraison
export * from "./modules/depannage"; // Univers Dépannage
export * from "./modules/transport"; // Univers VTC / TAXI
export * from "./modules/importafrica"; // Univers Import Africa+
export * from "./modules/wallet"; // Wallet professionnel
export * from "./modules/contracts"; // Contrats intelligents
export * from "./modules/installments"; // Paiement fractionné
export * from "./modules/marketing"; // Marketing / QR codes
export * from "./modules/history"; // Historique véhicule + suggestions/signalements
export * from "./modules/operations"; // Litiges, partenaires, entrepôts, pays (Parties 7-15)
export * from "./modules/future"; // Lavage, Karting, Formation, Financement (futurs)
export * from "./modules/depotvente"; // Dépôt-Vente MKA.P-MS
export * from "./modules/vo"; // VO Interne MKA.P-MS (cycle complet véhicule d'occasion)
export * from "./modules/comptabilite"; // Comptabilité interne + Cabinets comptables externes
export * from "./modules/cartegrise"; // Démarches Carte Grise / SIV
export * from "./modules/pro"; // Amélioration Pro (VTC, Location, GPS, Documents, Livraison pièces)
export * from "./modules/financeplus"; // Finance+ (LOA, Paiement fractionné, Suivi véhicules)
export * from "./modules/reviews"; // Système d'avis universel multi-univers
export * from "./modules/seo"; // SEO automatique + indexation Google
export * from "./modules/coreEngine"; // Core Engine — moteur d'orchestration central (15 centres)
export * from "./smart-engine/schema"; // Smart Engine — Système Intelligent MKA.P-MS (isolé)
export * from "./permission-engine/schema"; // Permission Engine — Moteur de Permissions MKA.P-MS (isolé)
export * from "./redirection-engine/schema"; // Redirection Engine — Moteur de Redirection MKA.P-MS (isolé)
export * from "./engine-registry/schema"; // Engine Registry — Registre central des moteurs (isolé, Phase 1)
export * from "./payment-engine/schema"; // Payment Engine — Moteur de paiement propriétaire (isolé, Phase 2)
export * from "./ia-commerce/schema"; // AL-HOUDOUD·M — Commerce IA (grille tarifaire, crédits prépayés)
export * from "./pro-portal/schema"; // Pro Portal Engine — portail professionnel mondial (.pro, isolé)
export * from "./vo-engine/schema"; // VO Engine — estimation, reprise et dossier VO (isolé)
export * from "./payment-orchestrator/schema"; // Payment Orchestrator — prestataires configurables (isolé)
export * from "./financial-intelligence/schema"; // Financial Intelligence — anomalies financières (isolé)
export * from "./accounting-internal/schema"; // Comptabilité interne — rapprochement paiement/écriture (isolé)
export * from "./accounting-marketplace/schema"; // Marketplace comptables indépendants (isolé)
export * from "./auction-engine/schema"; // Auction Engine — enchères particuliers et professionnels (isolé)
export * from "./pro-account/schema"; // Pro Account Engine — dossier professionnel légal et activation (isolé)
export * from "./partner-engine/schema"; // Partner Engine — réseau partenaires et acquisition (isolé)
export * from "./supplier-engine/schema"; // Supplier Engine — registre fournisseur, onboarding, connecteurs, mapping (isolé)
export * from "./vehicle-engine/schema"; // Vehicle Engine — LOT 2 : ingestion, mapping, doublons, prix, territoires, publication (isolé)
export * from "./parts-engine/schema"; // Parts Engine — LOT 3 : ingestion, canonique multi-fournisseurs, OEM/compatibilité, prix, stock, territoires, publication (isolé)
export * from "./logistics-engine/schema"; // Logistics Engine — LOT 4 : Gateway, Carrier Connectors, Quote/Routing/Multi-Leg/Tracking, API transporteurs (isolé)
export * from "./payout-engine/schema"; // Payout Engine — LOT 5 : politiques et calendriers de versement fournisseur/transporteur (isolé)
export * from "./document-engine/schema"; // Document Engine — LOT 6 : documents fournisseur/véhicule, chaîne de possession (isolé)
export * from "./insurance-engine/schema"; // Insurance Engine — assureurs référencés et demandes de couverture (isolé)
export * from "./charging-engine/schema"; // Charging Engine — annuaire des bornes de recharge (isolé)
export * from "./vehicle-delivery/schema"; // Vehicle Delivery Engine — acheminement des véhicules (isolé, distinct des colis)
export * from "./account-deletion/schema"; // Suppression de compte — demandes tracées (isolé)
export * from "./media-authenticity/schema"; // Media Authenticity — provenance et réutilisation des médias et documents (isolé)
export * from "./atelier-engine/schema"; // Moteur d'Atelier — validations, contrôle qualité, stock garage, reports de RDV (isolé)

export * from "./connectors/developer-consent/schema.js";
