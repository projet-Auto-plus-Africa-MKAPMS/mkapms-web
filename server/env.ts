// Chargement et validation des variables d'environnement.
function get(name: string, fallback = ""): string {
  return process.env[name] ?? fallback;
}

export const env = {
  NODE_ENV: get("NODE_ENV", "development"),
  PORT: parseInt(get("PORT", "8080"), 10),
  DATABASE_URL: get("DATABASE_URL"),
  JWT_SECRET: get("JWT_SECRET", "dev-insecure-secret-change-me"),
  GOOGLE_CLIENT_ID: get("GOOGLE_CLIENT_ID"),
  GOOGLE_CLIENT_SECRET: get("GOOGLE_CLIENT_SECRET"),
  // Only explicitly verified HTTPS JavaScript origins enable the optional owner-link form.
  GOOGLE_LINK_BROWSER_ORIGINS: get("GOOGLE_LINK_BROWSER_ORIGINS"),
  // Domaines dont l'adresse /api/auth/google/app/retour est déclarée dans Google Cloud
  // (séparés par une virgule) : la connexion Google du site y passe par redirection serveur.
  GOOGLE_RETOUR_HOTES: get("GOOGLE_RETOUR_HOTES", "www.mkapms.fr"),
  // ─── Stripe (Payment Engine) ─────────────────────────────────────
  // Auto-injectées par Emergent (onglet "Payments") en préview et en prod.
  // - Test  : sk_test_… / pk_test_…  (aucun débit réel)
  // - Live  : sk_live_… / pk_live_…  (basculement auto après KYC validé)
  STRIPE_SECRET_KEY: get("STRIPE_SECRET_KEY"),
  STRIPE_PUBLISHABLE_KEY: get("STRIPE_PUBLISHABLE_KEY"),
  STRIPE_WEBHOOK_SECRET: get("STRIPE_WEBHOOK_SECRET"),
  STRIPE_ACCOUNT_ID: get("STRIPE_ACCOUNT_ID"),
  STRIPE_MODE: get("STRIPE_MODE", "test"), // "test" | "live"
  // ─────────────────────────────────────────────────────────────────
  PUBLIC_URL: get("PUBLIC_URL", "http://localhost:5173"),
  INDEXNOW_KEY: get("INDEXNOW_KEY"),
  // Google Search Console API (clics, impressions, position réels) — Phase 21.
  // Non branchée tant que la clé n'est pas fournie ; le tableau de bord
  // affiche alors uniquement les métriques mesurées en interne.
  GOOGLE_SEARCH_CONSOLE_KEY: get("GOOGLE_SEARCH_CONSOLE_KEY"),
  // Calcul de distance routière réelle (livraison/acheminement véhicule,
  // server/vehicle-delivery/routing.ts) — Google Maps Distance Matrix API.
  // Tant que la clé n'est pas fournie, aucune distance n'est calculée : le
  // devis reste honnêtement "non mesuré", jamais une distance approximée.
  GOOGLE_MAPS_API_KEY: get("GOOGLE_MAPS_API_KEY"),
  // Connecteur d'itinéraire ouvert (OpenStreetMap), utilisé quand Google ne
  // répond pas : géocodage Nominatim puis itinéraire routier OSRM. Adresses
  // réglables pour basculer sur des serveurs auto-hébergés ; ROUTAGE_OUVERT=off
  // le coupe. ROUTAGE_CONTACT (adresse e-mail) est transmis dans l'en-tête
  // User-Agent comme le demande la politique d'usage de Nominatim.
  ROUTAGE_OUVERT: get("ROUTAGE_OUVERT", "on"),
  NOMINATIM_URL: get("NOMINATIM_URL", "https://nominatim.openstreetmap.org"),
  OSRM_URL: get("OSRM_URL", "https://router.project-osrm.org"),
  ROUTAGE_CONTACT: get("ROUTAGE_CONTACT"),
  // Vérification de propriété Google (Search Console, Merchant Center).
  // Plusieurs jetons possibles, séparés par une virgule, sous la forme
  // « google<jeton>.html », « google<jeton> » ou « <jeton> » : permet de
  // vérifier un domaine sans déposer de fichier dans le dépôt.
  GOOGLE_SITE_VERIFICATION: get("GOOGLE_SITE_VERIFICATION"),
  // ─── Railway (lecture seule de l'état d'un déploiement) ──────────
  // Jeton de projet Railway (Project-Access-Token) + identifiants du
  // projet/service/environnement à lire. Tant qu'ils manquent, l'état de
  // publication reste honnêtement "indisponible" — ce moteur ne déclenche
  // jamais de déploiement, il ne fait que constater un état réel.
  RAILWAY_TOKEN: get("RAILWAY_TOKEN"),
  RAILWAY_PROJECT_ID: get("RAILWAY_PROJECT_ID"),
  RAILWAY_SERVICE_ID: get("RAILWAY_SERVICE_ID"),
  RAILWAY_ENVIRONMENT_ID: get("RAILWAY_ENVIRONMENT_ID"),
  // ─── Durées de conservation (server/account-deletion/conservation.ts) ─
  // En jours. Vide = rien n'est effacé automatiquement, et la politique de
  // confidentialité l'indique. Ex. : CONSERVATION_PIECES_JOURS=30.
  CONSERVATION_PIECES_JOURS: get("CONSERVATION_PIECES_JOURS"),
  CONSERVATION_JOURNAUX_JOURS: get("CONSERVATION_JOURNAUX_JOURS"),
  // « oui » une fois l'entraînement des modèles refusé dans le compte de chaque
  // prestataire d'IA : la politique de confidentialité peut alors l'affirmer.
  IA_ENTRAINEMENT_REFUSE: get("IA_ENTRAINEMENT_REFUSE"),
  // ─── Application Android (Play Store) ────────────────────────────
  // Identifiant du paquet et empreintes SHA-256 du certificat de signature,
  // séparées par une virgule. Tant que l'empreinte n'est pas fournie,
  // /.well-known/assetlinks.json n'invente rien : il répond « non configuré ».
  ANDROID_APP_ID: get("ANDROID_APP_ID", "com.mkapms.app"),
  ANDROID_APP_FINGERPRINTS: get("ANDROID_APP_FINGERPRINTS"),
  // ─── SEO Verification OS — autres moteurs de recherche & réseaux ─────
  // Complète GOOGLE_SITE_VERIFICATION (méthode fichier + meta) avec les
  // autres plateformes. Chaque valeur : coller UNIQUEMENT le content=
  // fourni par la plateforme. Vide → aucune balise émise.
  BING_SITE_VERIFICATION: get("BING_SITE_VERIFICATION"),
  YANDEX_VERIFICATION: get("YANDEX_VERIFICATION"),
  FACEBOOK_DOMAIN_VERIFICATION: get("FACEBOOK_DOMAIN_VERIFICATION"),
  PINTEREST_SITE_VERIFICATION: get("PINTEREST_SITE_VERIFICATION"),
};

export const isProd = env.NODE_ENV === "production";
export const isStripeLive = env.STRIPE_MODE === "live" && env.STRIPE_SECRET_KEY.startsWith("sk_live_");
