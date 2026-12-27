package com.mkapms.app;
import org.junit.Test;
import static org.junit.Assert.*;
public class TrustedSpeechOriginTest {
    @Test public void onlyDedicatedOfficialSpeechViews() {
        final String app="com.mkapms.intelligence";
        assertTrue(TrustedSpeechOrigin.accepts(app,"https://www.mkapms.fr/intelligence"));
        assertTrue(TrustedSpeechOrigin.accepts(app,"https://mkapms.site/intelligences?domaine=professionnel"));
        for(String pkg:new String[]{"com.mkapms.app","com.mkapms.pro","com.mkapms.investor","com.mkapms.command"}) assertFalse(TrustedSpeechOrigin.accepts(pkg,"https://www.mkapms.fr/intelligence"));
        for(String url:new String[]{"https://checkout.stripe.com/intelligence","https://accounts.google.com/intelligence","https://www.mkapms.fr.evil.invalid/intelligence","https://www.mkapms.fr@evil.invalid/intelligence","http://www.mkapms.fr/intelligence","https://www.mkapms.fr:444/intelligence","https://www.mkapms.fr/admin","https://www.mkapms.fr/connexion","https://www.mkapms.fr/intelligence%2fadmin", "https://localhost/intelligence", "javascript:alert(1)"}) assertFalse(url,TrustedSpeechOrigin.accepts(app,url));
    }
}
