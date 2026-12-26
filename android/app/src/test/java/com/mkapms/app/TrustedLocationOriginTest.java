package com.mkapms.app;

import org.junit.Test;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.assertFalse;

public class TrustedLocationOriginTest {
    @Test
    public void onlyExactPlatformHttpsOriginsAreAccepted() {
        for (String origin : new String[] {
                "https://www.mkapms.fr", "https://mkapms.fr/",
                "https://www.mkapms.site:443/", "https://mkapms.site",
                "https://www.mkapms.pro", "https://MKAPMS.PRO/" }) {
            assertTrue(origin, TrustedLocationOrigin.accepts(origin));
        }
    }

    @Test
    public void thirdPartyAndMalformedOriginsCannotInheritPermission() {
        for (String origin : new String[] {
                null, "", "null", "http://www.mkapms.fr",
                "https://checkout.stripe.com", "https://accounts.google.com",
                "https://shop.mkapms.site", "https://www.mkapms.fr.example.com",
                "https://evil.example/?next=https://www.mkapms.fr",
                "https://www.mkapms.fr@evil.example",
                "https://evil.example@www.mkapms.fr",
                "https://www.mkapms.fr:8443", "https://www.mkapms.fr/compte",
                "https://www.mkapms.fr?x=1", "https://www.mkapms.fr#x",
                "file:///android_asset/index.html", "not a URI" }) {
            assertFalse(String.valueOf(origin), TrustedLocationOrigin.accepts(origin));
        }
    }
}
