package com.mkapms.app;

import java.net.URI;
import java.util.Locale;

/** Le pont n'est accessible qu'à la vraie application IA et à ses routes officielles. */
final class TrustedSpeechOrigin {
    private TrustedSpeechOrigin() {}
    static boolean accepts(String packageName, String page) {
        if (!"com.mkapms.intelligence".equals(packageName) || page == null) return false;
        try {
            URI uri=URI.create(page);
            if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost()==null || uri.getRawUserInfo()!=null || (uri.getPort()!=-1 && uri.getPort()!=443)) return false;
            String host=uri.getHost().toLowerCase(Locale.ROOT);
            if (!(host.equals("www.mkapms.fr")||host.equals("mkapms.fr")||host.equals("www.mkapms.site")||host.equals("mkapms.site")||host.equals("www.mkapms.pro")||host.equals("mkapms.pro"))) return false;
            String path=uri.getRawPath();
            return "/intelligence".equals(path)||"/intelligences".equals(path);
        } catch (IllegalArgumentException ex) { return false; }
    }
}
