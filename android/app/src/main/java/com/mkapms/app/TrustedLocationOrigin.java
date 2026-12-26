package com.mkapms.app;

import java.net.URI;
import java.util.Locale;

/** La permission Android vaut pour l'application, pas pour chaque site de sa WebView.
 *  Une redirection vers un prestataire de paiement ou d'identité ne doit donc
 *  pas hériter de la permission de position accordée à MKA.P-MS.
 */
final class TrustedLocationOrigin {
    private TrustedLocationOrigin() {}

    static boolean accepts(String origin) {
        if (origin == null) return false;
        try {
            URI uri = URI.create(origin);
            if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null ||
                    uri.getRawUserInfo() != null || uri.getRawQuery() != null ||
                    uri.getRawFragment() != null ||
                    (uri.getPort() != -1 && uri.getPort() != 443)) {
                return false;
            }
            String path = uri.getRawPath();
            if (path != null && !path.isEmpty() && !"/".equals(path)) return false;
            String host = uri.getHost().toLowerCase(Locale.ROOT);
            switch (host) {
                case "www.mkapms.fr":
                case "mkapms.fr":
                case "www.mkapms.site":
                case "mkapms.site":
                case "www.mkapms.pro":
                case "mkapms.pro":
                    return true;
                default:
                    return false;
            }
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }
}
