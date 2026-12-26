package com.mkapms.app;

import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.net.ConnectivityManager;
import android.net.Uri;
import android.webkit.WebView;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebViewClient;
import org.junit.Test;
import org.junit.runner.RunWith;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import java.util.concurrent.ConcurrentLinkedQueue;
import static org.junit.Assert.*;

/**
 * Test exécuté sur l'APK debug et la WebView réelle de l'émulateur.
 * Aucun compte, aucun service en ligne: le réseau est coupé avant le lancement.
 */
@RunWith(AndroidJUnit4.class)
public class NativeOfflineSmokeTest {
    private static Context app() {
        return InstrumentationRegistry.getInstrumentation().getTargetContext();
    }
    private static String arg(String key) {
        String value = InstrumentationRegistry.getArguments().getString(key);
        assertNotNull("Argument instrumentation obligatoire: " + key, value);
        return value;
    }
    private static void offlineOnly() {
        ConnectivityManager manager = (ConnectivityManager) app().getSystemService(Context.CONNECTIVITY_SERVICE);
        assertNotNull(manager);
        assertNull("Ne jamais lancer le test natif avec un réseau actif", manager.getActiveNetwork());
    }
    private static Intent launch(String url) {
        Intent intent = new Intent(app(), MainActivity.class);
        if (url != null) {
            intent.setAction(Intent.ACTION_VIEW);
            intent.setData(Uri.parse(url));
        }
        return intent;
    }
    private static String evaluate(ActivityScenario<MainActivity> scenario, String javascript) throws Exception {
        CountDownLatch completed = new CountDownLatch(1);
        AtomicReference<String> result = new AtomicReference<>();
        scenario.onActivity(activity -> {
            assertNotNull(activity.getBridge());
            activity.getBridge().getWebView().evaluateJavascript(javascript, value -> {
                result.set(value);
                completed.countDown();
            });
        });
        assertTrue("La WebView doit répondre", completed.await(10, TimeUnit.SECONDS));
        return result.get();
    }
    private static void awaitFallback(ActivityScenario<MainActivity> scenario, String expected) throws Exception {
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(60);
        String result = null;
        while (System.nanoTime() < deadline) {
            offlineOnly();
            result = evaluate(scenario,
                "JSON.stringify({title:document.querySelector('h1')?.textContent," +
                "retry:document.getElementById('retry')?.textContent," +
                "resume:document.querySelector('[data-mkapms-resume-url]')?.dataset.mkapmsResumeUrl})");
            if (result != null && result.contains("Connexion indisponible")
                    && result.contains("Réessayer") && result.contains(expected)) return;
            Thread.sleep(400);
        }
        // Ne pas verser le contenu de pages inattendues dans les journaux.
        fail("Le vrai écran hors connexion et sa cible par variante sont attendus.");
    }
    private static ConcurrentLinkedQueue<String> observe(ActivityScenario<MainActivity> scenario) {
        ConcurrentLinkedQueue<String> seen = new ConcurrentLinkedQueue<>();
        scenario.onActivity(activity -> {
            Bridge bridge = activity.getBridge();
            // Même client Capacitor, enregistre uniquement les URLs de début de
            // navigation pour constater le vrai chemin natif sur l'émulateur.
            bridge.setWebViewClient(new BridgeWebViewClient(bridge) {
                @Override public void onPageStarted(WebView webView, String url, Bitmap favicon) {
                    seen.add(url);
                    super.onPageStarted(webView, url, favicon);
                }
            });
        });
        return seen;
    }
    private static void awaitRoute(ConcurrentLinkedQueue<String> seen, String expected) throws Exception {
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(30);
        while (System.nanoTime() < deadline) {
            offlineOnly();
            if (seen.contains(expected)) return;
            Thread.sleep(250);
        }
        fail("La WebView n'a pas démarré la navigation attendue: " + expected);
    }
    @Test public void actualDebugApkLaunchAndOffline() throws Exception {
        offlineOnly();
        String expected = arg("expectedStart");
        assertEquals(arg("expectedPackage"), app().getPackageName());
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(launch(null))) {
            scenario.onActivity(activity -> assertEquals(expected, activity.getBridge().getServerUrl()));
            awaitFallback(scenario, expected);
            ConcurrentLinkedQueue<String> seen = observe(scenario);
            evaluate(scenario, "document.getElementById('retry').click()");
            awaitRoute(seen, expected);
            awaitFallback(scenario, expected);
        }
        // Le lien public reçu à froid doit également lancer un vrai écran de
        // repli. La route exacte est prouvée séparément à chaud ci-dessous.
        if ("com.mkapms.app".equals(app().getPackageName())) {
            try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(launch("https://mkapms.fr/acheter"))) {
                awaitFallback(scenario, expected);
                ConcurrentLinkedQueue<String> seen = observe(scenario);
                offlineOnly();
                app().startActivity(launch("https://mkapms.fr/louer?v=17&token=fixture-only")
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP));
                awaitRoute(seen, "https://www.mkapms.fr/louer?v=17");
                awaitFallback(scenario, expected);
                assertFalse(seen.stream().anyMatch(url -> url.contains("fixture-only")));
                seen.clear();
                app().startActivity(launch("https://mkapms.fr/admin")
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP));
                Thread.sleep(1500);
                offlineOnly();
                assertFalse("Route privée non transmise", seen.stream().anyMatch(url -> url.contains("/admin")));
            }
        }
        offlineOnly();
    }
}
