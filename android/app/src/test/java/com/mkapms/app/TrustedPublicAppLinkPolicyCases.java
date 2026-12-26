package com.mkapms.app;

/** Cas partagés par le test JUnit Android et le test Java sans SDK. */
final class TrustedPublicAppLinkPolicyCases {
    private static final String MAIN = "com.mkapms.app";
    private static final String BASE = "https://www.mkapms.fr/";
    private int cases = 0;

    static void run() {
        TrustedPublicAppLinkPolicyCases tester = new TrustedPublicAppLinkPolicyCases();
        tester.cases();
        System.out.println("PASS politique App Links Android : " + tester.cases + " cas, aucune navigation réelle.");
    }

    public static void main(String[] args) { run(); }

    private void expect(String appId, String config, String input, String expected) {
        String actual = TrustedPublicAppLink.resolve(appId, config, input);
        if (!java.util.Objects.equals(actual, expected)) {
            throw new AssertionError("Cible inattendue pour cas " + cases + ": " + actual + " vs " + expected);
        }
        cases++;
    }

    private void ok(String input, String expected) { expect(MAIN, BASE, input, expected); }
    private void reject(String input) { expect(MAIN, BASE, input, null); }

    private void cases() {
        ok("https://mkapms.fr", BASE);
        ok("https://mkapms.fr/acheter/", BASE + "acheter");
        ok("https://www.mkapms.fr/acheter/mkapms-officiel/vehicule/33?v=793#financement-vehicule-officiel",
                BASE + "acheter/mkapms-officiel/vehicule/33?v=793#financement-vehicule-officiel");
        ok("https://mkapms.fr/louer/pro/vehicule/8002", BASE + "louer/pro/vehicule/8002");
        ok("https://www.mkapms.fr/vehicule/1234", BASE + "vehicule/1234");
        ok("https://www.mkapms.fr/garages/mka-garage", BASE + "garages/mka-garage");
        ok("https://www.mkapms.fr/pieces/produit/f844c10e-9ef8", BASE + "pieces/produit/f844c10e-9ef8");
        reject("https://mkapms.fr/service");
        ok("https://mkapms.fr/recherche?type=vente&pays=GN&v=794", BASE + "recherche?v=794&type=vente&pays=GN");
        ok("https://mkapms.fr/pieces?onglet=commandes&token=fixture&pays=FR#dossier", BASE + "pieces?pays=FR");
        ok("https://mkapms.fr/aide?next=//evil.test&ticket=fixture#contact", BASE + "aide#contact");
        ok("https://mkapms.fr/garage/controle-technique#ct-annuaire", BASE + "garage/controle-technique#ct-annuaire");
        ok("https://mkapms.fr/comptables?mon-cabinet=1#annuaire-comptable", BASE + "comptables#annuaire-comptable");
        ok("https://mkapms.fr/acheter?v=x&v=123&v=456", BASE + "acheter?v=123");
        ok("https://mkapms.fr/recherche?type=privé&pays=FR&token=foo", BASE + "recherche?pays=FR");
        ok("https://www.mkapms.fr:443/acheter", BASE + "acheter");
        ok("https://WWW.MKAPMS.FR/acheter", BASE + "acheter");
        expect(MAIN, "https://mkapms.fr/", "https://www.mkapms.fr/acheter", "https://mkapms.fr/acheter");

        for (String invalid : new String[]{null, "", "http://www.mkapms.fr/acheter", "https://mkapms.fr.evil.test/acheter",
                "https://mkapms.pro/acheter", "https://shop.mkapms.site/acheter", "https://www.mkapms.fr:444/acheter",
                "https://mkapms.fr@evil.test/acheter", "https://foo@www.mkapms.fr/acheter", "https://www.mkapms.fr//acheter",
                "https://www.mkapms.fr/acheter/../admin", "https://www.mkapms.fr/acheter/%2e%2e/admin",
                "https://www.mkapms.fr/vehicule/%2Fadmin", "https://www.mkapms.fr/vehicule/%252Fadmin",
                "https://www.mkapms.fr/vehicule/1/secret", "https://www.mkapms.fr/compte",
                "https://www.mkapms.fr/admin", "https://www.mkapms.fr/superadmin/smart-engine",
                "https://www.mkapms.fr/acheter/mes-annonces", "https://www.mkapms.fr/finance/centre-factures",
                "https://www.mkapms.fr/demarches/paiement-demarches/3", "https://www.mkapms.fr/api/auth/google/app/retour",
                "https://www.mkapms.fr/connexion?google_ticket=fixture", "https://www.mkapms.fr/paiement-vehicule/32",
                "https://www.mkapms.fr/vehicule-sur-commande/mes-commandes", "com.mkapms.app://auth/google?ticket=fixture",
                "javascript:alert(1)"}) reject(invalid);
        for (String dedicated : new String[]{"com.mkapms.pro", "com.mkapms.command", "com.mkapms.intelligence", "com.mkapms.investor"}) {
            expect(dedicated, BASE, "https://www.mkapms.fr/acheter", null);
        }
        expect(MAIN, "https://staging.mkapms.fr/", "https://www.mkapms.fr/acheter", null);
        expect(MAIN, "https://www.mkapms.fr/preview/", "https://www.mkapms.fr/acheter", null);
        expect(MAIN, "https://www.mkapms.fr/?token=fixture", "https://www.mkapms.fr/acheter", null);
    }
}
