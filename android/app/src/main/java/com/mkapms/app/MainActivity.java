package com.mkapms.app;

import android.content.Intent;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        if ("com.mkapms.intelligence".equals(getPackageName())) {
            registerPlugin(MkapmsSpeechPlugin.class);
            registerPlugin(MkapmsTtsPlugin.class);
        }
        super.onCreate(savedInstanceState);
        // Absent quand le téléphone n'a pas de composant WebView : Capacitor affiche alors
        // son propre écran d'explication.
        if (getBridge() != null) {
            getBridge().getWebView().setWebChromeClient(new PositionApproximativeChromeClient(getBridge()));
            // Android 15/16 : les barres visibles ne doivent jamais couvrir la WebView.
            SafeWebViewInsets.install(getWindow(), getBridge().getWebView());
        }
    }

    // Reapply the installed application system-bar palette after the OS returns from recents or changes
    // configuration. The existing inset listener/initial padding is not reinstalled.
    @Override public void onResume() {
        super.onResume();
        if (getBridge() != null) SafeWebViewInsets.refreshSystemAppearance(getWindow(), getBridge().getWebView());
    }

    @Override public void onConfigurationChanged(Configuration configuration) {
        super.onConfigurationChanged(configuration);
        if (getBridge() != null) SafeWebViewInsets.refreshSystemAppearance(getWindow(), getBridge().getWebView());
    }

    /** Lien HTTPS public .fr reçu à froid (BridgeActivity.load) ou à chaud.
     * Le schéma de retour OAuth et les autres intents Capacitor restent inchangés. */
    @Override
    protected void onNewIntent(Intent intent) {
        final Uri recu = intent == null ? null : intent.getData();
        final String scheme = recu == null ? null : recu.getScheme();
        if (intent == null || !Intent.ACTION_VIEW.equals(intent.getAction()) ||
                (!"https".equalsIgnoreCase(scheme) && !"http".equalsIgnoreCase(scheme))) {
            super.onNewIntent(intent);
            return;
        }
        final String cible = getBridge() == null ? null :
                TrustedPublicAppLink.resolve(getPackageName(), getBridge().getServerUrl(), intent.getDataString());
        // Diffuser uniquement la cible reconstruite au plugin App; une query
        // externe ne doit pas être interprétée comme le retour OAuth natif.
        Intent filtre = new Intent(Intent.ACTION_VIEW);
        if (cible != null) filtre.setData(Uri.parse(cible));
        super.onNewIntent(filtre);
        if (cible == null) return;
        // La WebView et son client Chrome sont prêts après onCreate. Une seule
        // navigation officielle; aucune donnée brute d'intent n'est injectée.
        getBridge().getWebView().post(() -> {
            if (isFinishing() || getBridge() == null) return;
            if (!cible.equals(getBridge().getWebView().getUrl())) {
                getBridge().getWebView().loadUrl(cible);
            }
        });
    }
}
