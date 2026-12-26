package com.mkapms.app;

import java.net.URI;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/** Navigation publique des App Links .fr, jamais une autorisation d'accès.
 * Les identités/dossiers privés restent traités par les parcours et RBAC web. */
final class TrustedPublicAppLink {
    private static final String MAIN = "com.mkapms.app";
    private static final Set<String> PUBLIC_PATHS = new HashSet<>(Arrays.asList(
            "/", "/univers", "/services", "/rejoindre", "/recherche", "/rechercher", "/recherche-universelle", "/pres-de-moi",
            "/acheter", "/acheter/particulier", "/acheter/professionnel", "/acheter/mkapms-officiel", "/acheter/moto",
            "/acheter/utilitaires", "/acheter/camions", "/acheter/minibus", "/acheter/camions-engins", "/acheter/vtc-taxi",
            "/acheter/promotions", "/acheter/encheres", "/encheres", "/encheres/live", "/acheter/estimation",
            "/acheter/historique-vehicule", "/acheter/reprise", "/vehicule-sur-commande", "/vendre", "/voiture-occasion", "/moto-occasion",
            "/louer", "/louer/particulier", "/louer/pro", "/louer/vtc-taxi", "/louer/utilitaires", "/louer/camions",
            "/louer/minibus", "/louer/mkapms", "/louer/comparateur", "/louer/loa", "/louer/certifies", "/location-voiture",
            "/garages", "/devis", "/garage-plus", "/garage/controle-technique", "/garage/carrosserie-garage",
            "/garage/centre-lavage", "/garage/assistance-routiere",
            "/pieces", "/pieces/objectif-pieces", "/pieces/pieces-accessoires", "/pieces/pieces-batteries", "/pieces/pieces-carrosserie",
            "/pieces/pieces-eclairage", "/pieces/pieces-freinage", "/pieces/pieces-huiles", "/pieces/pieces-moteur",
            "/pieces/pieces-pneumatiques", "/pieces/pieces-suspension", "/pieces/recherche-intelligente-pieces",
            "/pieces/retours-pieces", "/pieces/vendeurs-pieces",
            "/livraison", "/livraison-vehicule", "/depannage", "/vtc-taxi", "/import-africa", "/historique", "/carte",
            "/abonnements", "/aide", "/confidentialite", "/confiance", "/comptables", "/finance", "/demarches", "/partenaires",
            "/demarches/carte-grise-demarche", "/demarches/changement-adresse", "/demarches/changement-titulaire",
            "/demarches/declaration-cession", "/demarches/duplicata-demarche", "/demarches/immatriculation-provisoire",
            "/demarches/importation-vehicule", "/demarches/plaques-immatriculation", "/demarches/succession-vehicule", "/demarches/w-w-garage",
            "/intelligences", "/ia/abonnements", "/comparateur"
    ));
    private static final Pattern DETAIL_PUBLIC = Pattern.compile(
            "/(?:vehicule|pieces/produit|garages|acheter/(?:particulier|professionnel|mkapms-officiel)/vehicule|louer/(?:particulier|pro|vtc-taxi|utilitaires|camions|minibus|mkapms)/vehicule|publicite|carburant|marque)/[A-Za-z0-9_-]{1,120}"
    );

    private TrustedPublicAppLink() {}

    private static String hoteMain(URI uri) {
        if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null ||
                uri.getRawUserInfo() != null || (uri.getPort() != -1 && uri.getPort() != 443)) return null;
        final String hote = uri.getHost().toLowerCase(Locale.ROOT);
        return "mkapms.fr".equals(hote) || "www.mkapms.fr".equals(hote) ? hote : null;
    }

    /** Renvoie l'URL de navigation reconstruite, ou null en dehors du périmètre.
     * Une variante dédiée et une préproduction ne doivent jamais basculer en MAIN production. */
    static String resolve(String appId, String configuredUrl, String incomingUrl) {
        if (!MAIN.equals(appId) || configuredUrl == null || incomingUrl == null || incomingUrl.length() > 4096) return null;
        try {
            final URI config = URI.create(configuredUrl);
            final String hote = hoteMain(config);
            final String cheminConfig = config.getRawPath();
            if (hote == null || config.getRawQuery() != null || config.getRawFragment() != null ||
                    (cheminConfig != null && !cheminConfig.isEmpty() && !"/".equals(cheminConfig))) return null;

            final URI link = URI.create(incomingUrl);
            if (hoteMain(link) == null) return null;
            String chemin = link.getRawPath();
            if (chemin == null || chemin.isEmpty()) chemin = "/";
            if (chemin.length() > 512 || chemin.contains("//")) return null;
            if (chemin.length() > 1 && chemin.endsWith("/")) chemin = chemin.substring(0, chemin.length() - 1);
            // Chemins littéraux ou identifiants publics ASCII : pas de traversée, encodage
            // ambigu, doubles séparateurs ni routes compte/administration/documents.
            if (!PUBLIC_PATHS.contains(chemin) && !DETAIL_PUBLIC.matcher(chemin).matches()) return null;

            // Ne jamais transférer query/fragment bruts (tickets, paramètres privés,
            // actions de panier/commande…). Seules quelques valeurs publiques précises.
            String version = null, type = null, pays = null;
            if (link.getRawQuery() != null) {
                for (String param : link.getRawQuery().split("&")) {
                    if (version == null && param.matches("v=[0-9]{1,10}")) version = param;
                    else if (type == null && "/recherche".equals(chemin) && param.matches("type=(vente|location)")) type = param;
                    else if (pays == null && ("/recherche".equals(chemin) || "/pieces".equals(chemin)) && param.matches("pays=[A-Z]{2}")) pays = param;
                }
            }
            String requete = "";
            for (String param : new String[]{version, type, pays}) {
                if (param != null) requete += (requete.isEmpty() ? "?" : "&") + param;
            }
            final String fragment = link.getRawFragment();
            final boolean ancrePublique = ("/garage/controle-technique".equals(chemin) && "ct-annuaire".equals(fragment)) ||
                    ("/comptables".equals(chemin) && "annuaire-comptable".equals(fragment)) ||
                    ("/aide".equals(chemin) && ("guides".equals(fragment) || "contact".equals(fragment))) ||
                    (chemin.startsWith("/acheter/mkapms-officiel/vehicule/") && "financement-vehicule-officiel".equals(fragment));
            // Utiliser l'origine déjà configurée dans la WebView pour garder la session,
            // même si le lien public reçu utilise l'autre alias .fr.
            return "https://" + hote + chemin + requete + (ancrePublique ? "#" + fragment : "");
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }
}
