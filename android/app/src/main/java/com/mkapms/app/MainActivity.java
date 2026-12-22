package com.mkapms.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Absent quand le téléphone n'a pas de composant WebView : Capacitor affiche alors
        // son propre écran d'explication.
        if (getBridge() != null) {
            getBridge().getWebView().setWebChromeClient(new PositionApproximativeChromeClient(getBridge()));
        }
    }
}
