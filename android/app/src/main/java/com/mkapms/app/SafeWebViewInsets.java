package com.mkapms.app;

import android.os.Build;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.webkit.WebView;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

/**
 * Un seul propriétaire des marges de sécurité pour les cinq applications.
 *
 * API 35+ edge-to-edge : le cadre natif reçoit les véritables dimensions
 * de l'OS, y compris les découpes et le clavier, et garde les barres visibles.
 * Le WebView reçoit les catégories traitées mises à zéro, pas CONSUMED,
 * pour éviter le doublon CSS et le clavier fantôme après fermeture.
 * Les autres types (gestes, etc.) restent transmis. API 24–34 : conserver
 * le comportement antérieur, l'OS y place déjà le contenu hors des barres.
 *
 * Android Developers: develop/ui/views/layout/webapps/understand-window-insets
 */
final class SafeWebViewInsets {
    private SafeWebViewInsets() {}

    /** The standalone IA has a white web surface and therefore needs dark
     * system indicators on a matching native background. No geometry changes. */
    private static boolean intelligence(WebView webView) {
        return "com.mkapms.intelligence".equals(webView.getContext().getPackageName());
    }

    static void refreshIntelligenceAppearance(Window window, WebView webView) {
        if (!intelligence(webView)) return;
        window.setBackgroundDrawable(new ColorDrawable(Color.WHITE));
        webView.setBackgroundColor(Color.WHITE);
        if (webView.getParent() instanceof ViewGroup) {
            ((ViewGroup) webView.getParent()).setBackgroundColor(Color.WHITE);
        }
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, window.getDecorView());
        controller.setAppearanceLightStatusBars(true);
        // Dark navigation icons are only supported on Android 8+. Keep the
        // previous dark bar and light icons on Android 7 for contrast.
        controller.setAppearanceLightNavigationBars(Build.VERSION.SDK_INT >= 26);
        if (Build.VERSION.SDK_INT < 35) {
            window.setStatusBarColor(Color.WHITE);
            window.setNavigationBarColor(Build.VERSION.SDK_INT >= 26 ? Color.WHITE :
                ContextCompat.getColor(webView.getContext(), R.color.mkapmsInk));
        }
        if (Build.VERSION.SDK_INT >= 29) {
            // With a white surface and dark icons, no opaque system contrast
            // scrim is needed for the three-button navigation mode.
            window.setNavigationBarContrastEnforced(false);
        }
    }

    static void install(Window window, WebView webView) {
        refreshIntelligenceAppearance(window, webView);
        if (Build.VERSION.SDK_INT < 35 || !(webView.getParent() instanceof ViewGroup)) return;
        final ViewGroup frame = (ViewGroup) webView.getParent();
        // La fenêtre garde le mode edge-to-edge obligatoire. Seul le contenu
        // interactif est placé à l'intérieur des zones protégées.
        WindowCompat.setDecorFitsSystemWindows(window, false);
        if (intelligence(webView)) {
            refreshIntelligenceAppearance(window, webView);
        } else {
            frame.setBackgroundColor(ContextCompat.getColor(frame.getContext(), R.color.mkapmsInk));
            WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, window.getDecorView());
            // Conserver à l'identique la charte nuit des autres applications.
            controller.setAppearanceLightStatusBars(false);
            controller.setAppearanceLightNavigationBars(false);
        }

        final int left = frame.getPaddingLeft();
        final int top = frame.getPaddingTop();
        final int right = frame.getPaddingRight();
        final int bottom = frame.getPaddingBottom();
        final int bars = WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout();
        final int keyboard = WindowInsetsCompat.Type.ime();
        ViewCompat.setOnApplyWindowInsetsListener(frame, (view, insets) -> {
            Insets safe = insets.getInsets(bars);
            Insets ime = insets.getInsets(keyboard);
            // Les types peuvent se recouvrir (navigation + clavier). Prendre
            // le maximum de chaque bord évite d'appliquer deux fois l'espace.
            Insets protectedEdges = Insets.max(safe, ime);
            int l = left + protectedEdges.left, t = top + protectedEdges.top;
            int r = right + protectedEdges.right, b = bottom + protectedEdges.bottom;
            // Une animation clavier réenvoie régulièrement les insets ;
            // repartir du padding initial, sans accumulation ni perte de focus.
            if (view.getPaddingLeft() != l || view.getPaddingTop() != t ||
                view.getPaddingRight() != r || view.getPaddingBottom() != b) {
                view.setPadding(l, t, r, b);
            }
            return new WindowInsetsCompat.Builder(insets)
                .setInsets(bars | keyboard, Insets.NONE)
                .build();
        });
        if (ViewCompat.isAttachedToWindow(frame)) {
            ViewCompat.requestApplyInsets(frame);
        } else {
            frame.addOnAttachStateChangeListener(new View.OnAttachStateChangeListener() {
                @Override public void onViewAttachedToWindow(View view) {
                    view.removeOnAttachStateChangeListener(this);
                    ViewCompat.requestApplyInsets(view);
                }
                @Override public void onViewDetachedFromWindow(View view) {}
            });
        }
    }
}
