package com.mkapms.app;

import android.content.Context;
import android.content.Intent;
import android.graphics.Rect;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.net.ConnectivityManager;
import android.os.Build;
import android.os.SystemClock;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowInsets;
import android.view.inputmethod.InputMethodManager;
import android.webkit.WebView;
import androidx.core.graphics.Insets;
import androidx.core.content.ContextCompat;
import androidx.lifecycle.Lifecycle;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import org.junit.Test;
import org.junit.runner.RunWith;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import static org.junit.Assert.*;

/**
 * Instrumentation sur la vraie WebView du vrai paquet debug. Airplane mode :
 * aucun fournisseur, compte, ni appel en ligne. HTML synthétique uniquement
 * pour la mesure géométrique et l'essai clavier, jamais pour la fiche Play.
 */
@RunWith(AndroidJUnit4.class)
public class NativeWindowInsetsTest {
    private static Context app() {
        return InstrumentationRegistry.getInstrumentation().getTargetContext();
    }
    private static void offlineOnly() {
        ConnectivityManager manager = (ConnectivityManager) app().getSystemService(Context.CONNECTIVITY_SERVICE);
        assertNotNull(manager);
        assertNull("Aucun réseau autorisé pour le fixture", manager.getActiveNetwork());
    }
    private static Rect screenBounds(View v) {
        int[] location = new int[2];
        v.getLocationOnScreen(location);
        return new Rect(location[0], location[1], location[0] + v.getWidth(), location[1] + v.getHeight());
    }
    private static boolean near(int a, int b) { return Math.abs(a-b) <= 3; }
    private static final class Geometry {
        Rect window, web;
        Insets bars, ime;
        boolean keyboard, statusVisible, navigationVisible, contrast, background;
        boolean ready() { return window != null && web != null && bars != null && ime != null && web.width() > 0 && web.height() > 0; }
        boolean matches() {
            if (!ready()) return false;
            Insets safe = Insets.max(bars, ime);
            // Exact distance, pas seulement non-recouvrement : une marge doublée échoue aussi.
            return near(web.left,window.left+safe.left) && near(web.top,window.top+safe.top)
                && near(web.right,window.right-safe.right) && near(web.bottom,window.bottom-safe.bottom);
        }
        @Override public String toString() { return "window="+window+" web="+web+" bars="+bars+" ime="+ime+" keyboard="+keyboard; }
    }
    private static Geometry measure(ActivityScenario<MainActivity> scenario) {
        Geometry g = new Geometry();
        scenario.onActivity(activity -> {
            assertNotNull(activity.getBridge());
            WebView web = activity.getBridge().getWebView();
            View decor = activity.getWindow().getDecorView();
            WindowInsetsCompat i = ViewCompat.getRootWindowInsets(decor);
            if (i == null) return;
            g.window = activity.getWindowManager().getCurrentWindowMetrics().getBounds();
            g.web = screenBounds(web);
            g.bars = i.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            g.ime = i.getInsets(WindowInsetsCompat.Type.ime());
            g.keyboard = i.isVisible(WindowInsetsCompat.Type.ime());
            g.statusVisible = i.isVisible(WindowInsetsCompat.Type.statusBars());
            g.navigationVisible = i.isVisible(WindowInsetsCompat.Type.navigationBars());
            var controller = WindowCompat.getInsetsController(activity.getWindow(), decor);
            boolean ia = "com.mkapms.intelligence".equals(activity.getPackageName());
            g.contrast = controller.isAppearanceLightStatusBars() == ia && controller.isAppearanceLightNavigationBars() == ia;
            if (web.getParent() instanceof View) {
                View frame = (View) web.getParent();
                int expectedColor = ia ? Color.WHITE : ContextCompat.getColor(activity, R.color.mkapmsInk);
                g.background = frame.getBackground() instanceof ColorDrawable &&
                    ((ColorDrawable) frame.getBackground()).getColor() == expectedColor;
            }
        });
        return g;
    }
    private static Geometry awaitGeometry(ActivityScenario<MainActivity> scenario, boolean keyboard) throws Exception {
        long end = SystemClock.uptimeMillis()+20000;
        Geometry g = new Geometry();
        while (SystemClock.uptimeMillis() < end) {
            offlineOnly();
            g = measure(scenario);
            if (g.matches() && g.keyboard == keyboard && g.statusVisible && g.contrast && g.background &&
                (keyboard || g.navigationVisible) && g.bars.top > 0) {
                android.util.Log.i("MkaInsetsQA", "INSETS_VERIFIED " + g);
                return g;
            }
            Thread.sleep(250);
        }
        fail("Rectangles système incorrects ("+keyboard+"): "+g);
        return g;
    }
    private static String evaluate(ActivityScenario<MainActivity> scenario, String javascript) throws Exception {
        CountDownLatch done = new CountDownLatch(1);
        AtomicReference<String> result = new AtomicReference<>();
        scenario.onActivity(activity -> activity.getBridge().getWebView().evaluateJavascript(javascript, value -> {
            result.set(value); done.countDown();
        }));
        assertTrue("La vraie WebView doit répondre",done.await(10,TimeUnit.SECONDS));
        return result.get();
    }
    private static void awaitTrue(ActivityScenario<MainActivity> scenario,String js) throws Exception {
        long end=SystemClock.uptimeMillis()+15000;
        while(SystemClock.uptimeMillis()<end) {
            if ("true".equals(evaluate(scenario,js))) return;
            Thread.sleep(200);
        }
        fail("Attente du fixture WebView");
    }
    private static void actualTap(int x,int y) {
        long t=SystemClock.uptimeMillis();
        MotionEvent down=MotionEvent.obtain(t,t,MotionEvent.ACTION_DOWN,x,y,0);
        MotionEvent up=MotionEvent.obtain(t,t+100,MotionEvent.ACTION_UP,x,y,0);
        try {
            InstrumentationRegistry.getInstrumentation().sendPointerSync(down);
            InstrumentationRegistry.getInstrumentation().sendPointerSync(up);
        } finally { down.recycle();up.recycle(); }
    }
    @Test public void actualSystemBarsAndKeyboardStayOutsideWebView() throws Exception {
        assertTrue("Le test vise Android 15+ edge-to-edge",Build.VERSION.SDK_INT >= 35);
        offlineOnly();
        assertEquals(InstrumentationRegistry.getArguments().getString("expectedPackage"),app().getPackageName());
        try (ActivityScenario<MainActivity> scenario=ActivityScenario.launch(new Intent(app(),MainActivity.class))) {
            Geometry initial=awaitGeometry(scenario,false);
            assertTrue("La barre de navigation existe",initial.bars.bottom>0 || initial.bars.left>0 || initial.bars.right>0);
            final String html="<!doctype html><meta name='viewport' content='width=device-width,initial-scale=1,viewport-fit=cover'>"
              +"<body style='margin:0'><div id='safe' style='padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'></div>"
              +"<input id='qa-input' style='position:fixed;top:24px;left:16px;width:200px;height:40px;font-size:16px' autocomplete='off' aria-label='Fixture clavier'></body>";
            scenario.onActivity(activity -> activity.getBridge().getWebView().loadDataWithBaseURL(null,html,"text/html","UTF-8",null));
            awaitTrue(scenario,"!!document.getElementById('qa-input')");
            String zero="(()=>{const s=getComputedStyle(document.getElementById('safe'));return ['paddingTop','paddingRight','paddingBottom','paddingLeft'].every(k=>parseFloat(s[k])===0)})()";
            awaitTrue(scenario,zero);
            final float density=app().getResources().getDisplayMetrics().density;
            actualTap(initial.web.left+Math.round(75*density),initial.web.top+Math.round(44*density));
            awaitTrue(scenario,"document.activeElement?.id==='qa-input'");
            scenario.onActivity(activity -> {
                WebView web=activity.getBridge().getWebView();
                InputMethodManager imm=(InputMethodManager) activity.getSystemService(Context.INPUT_METHOD_SERVICE);
                assertNotNull(imm);
                imm.showSoftInput(web,InputMethodManager.SHOW_IMPLICIT);
            });
            Geometry withKeyboard=awaitGeometry(scenario,true);
            assertTrue("Real IME inset measured",withKeyboard.ime.bottom>0 || withKeyboard.ime.left>0 || withKeyboard.ime.right>0);
            assertTrue("Keyboard resizes actual WebView",withKeyboard.web.height()<initial.web.height() || withKeyboard.web.width()<initial.web.width());
            awaitTrue(scenario,zero);
            awaitTrue(scenario,"document.activeElement?.id==='qa-input'");
            InstrumentationRegistry.getInstrumentation().sendStringSync("mka_fixture");
            awaitTrue(scenario,"document.getElementById('qa-input').value==='mka_fixture'");
            scenario.onActivity(activity -> activity.getWindow().getInsetsController().hide(WindowInsets.Type.ime()));
            Geometry restored=awaitGeometry(scenario,false);
            assertEquals("Aucun espace clavier résiduel",initial.web,restored.web);
            scenario.moveToState(Lifecycle.State.STARTED);
            scenario.moveToState(Lifecycle.State.RESUMED);
            Geometry resumed=awaitGeometry(scenario,false);
            assertEquals("Insets identiques après reprise de l’application",initial.web,resumed.web);
            awaitTrue(scenario,zero);
            awaitTrue(scenario,"document.getElementById('qa-input').value==='mka_fixture'");
            offlineOnly();
        }
    }
}
