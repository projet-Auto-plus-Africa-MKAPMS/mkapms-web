package com.mkapms.app;

import android.content.Context;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.drawable.AdaptiveIconDrawable;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.LayerDrawable;
import android.view.Gravity;
import android.os.Build;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import org.junit.Test;
import org.junit.runner.RunWith;
import java.io.File;
import java.io.FileOutputStream;
import static org.junit.Assert.*;

/** Real installed debug APK resources. No network, accounts or signing key. */
@RunWith(AndroidJUnit4.class)
public class NativeBrandResourceTest {
    private static Context app() {
        return InstrumentationRegistry.getInstrumentation().getTargetContext();
    }
    private static int id(Context context, String name, String kind) {
        int value = context.getResources().getIdentifier(name, kind, context.getPackageName());
        assertTrue(kind + "/" + name + " missing", value != 0);
        return value;
    }
    private static Drawable drawable(Context context, String name, String kind) {
        return context.getDrawable(id(context, name, kind));
    }
    private static void expectDp(Context context, Drawable d, int dp) {
        float density = context.getResources().getDisplayMetrics().density;
        assertNotNull(d);
        assertTrue("Wrong bitmap width for " + dp + "dp", Math.abs(d.getIntrinsicWidth() - Math.round(dp * density)) <= 2);
        assertTrue("Wrong bitmap height for " + dp + "dp", Math.abs(d.getIntrinsicHeight() - Math.round(dp * density)) <= 2);
    }
    private static int expectedBackground(String pkg) {
        switch (pkg) {
            case "com.mkapms.app": return 0xFF0B0B0F;
            case "com.mkapms.pro": return 0xFF071B12;
            case "com.mkapms.intelligence": return 0xFF030D1B;
            case "com.mkapms.investor": return 0xFF160F08;
            case "com.mkapms.command": return 0xFF121213;
            default: throw new AssertionError("Unexpected package");
        }
    }
    private static void render(Context context, Drawable d, int w, int h, String name) throws Exception {
        Bitmap bitmap = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        d.setBounds(0, 0, w, h);
        d.draw(new Canvas(bitmap));
        File file = new File(context.getFilesDir(), name);
        try (FileOutputStream stream = new FileOutputStream(file)) {
            assertTrue(bitmap.compress(Bitmap.CompressFormat.PNG, 100, stream));
        }
        bitmap.recycle();
        assertTrue(file.length() > 0);
    }
    private static Bitmap draw(Drawable d, int w, int h) {
        Bitmap bitmap = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        d.setBounds(0, 0, w, h);
        d.draw(new Canvas(bitmap));
        return bitmap;
    }
    @Test public void actualInstalledLauncherAndSplashResources() throws Exception {
        Context context = app();
        String pkg = InstrumentationRegistry.getArguments().getString("expectedPackage");
        assertNotNull(pkg);
        assertEquals(pkg, context.getPackageName());
        assertEquals(expectedBackground(pkg), context.getColor(id(context, "mkapmsNativeLaunchBackground", "color")));
        Drawable launcher = context.getPackageManager().getApplicationIcon(pkg);
        Drawable round = drawable(context, "ic_launcher_round", "mipmap");
        Drawable foreground = drawable(context, "ic_launcher_foreground", "mipmap");
        Drawable monochrome = drawable(context, "ic_launcher_monochrome", "mipmap");
        Drawable splash = drawable(context, "mka_native_splash_icon", "drawable");
        expectDp(context, foreground, 108);
        expectDp(context, monochrome, 108);
        expectDp(context, splash, 288);
        if (Build.VERSION.SDK_INT >= 26) {
            assertTrue(launcher instanceof AdaptiveIconDrawable);
            assertTrue(round instanceof AdaptiveIconDrawable);
        }
        if (Build.VERSION.SDK_INT >= 33) {
            assertNotNull(((AdaptiveIconDrawable)launcher).getMonochrome());
            assertNotNull(((AdaptiveIconDrawable)round).getMonochrome());
        }
        render(context, launcher, 192, 192, "native-brand-launcher.png");
        render(context, round, 192, 192, "native-brand-round.png");
        render(context, monochrome, 432, 432, "native-brand-monochrome.png");
        render(context, splash, 1152, 1152, "native-brand-splash-mark.png");
        for (int orientation : new int[]{Configuration.ORIENTATION_PORTRAIT, Configuration.ORIENTATION_LANDSCAPE}) {
            Bitmap renderedDay = null;
            for (int night : new int[]{Configuration.UI_MODE_NIGHT_NO, Configuration.UI_MODE_NIGHT_YES}) {
                Configuration config = new Configuration(context.getResources().getConfiguration());
                config.orientation = orientation;
                config.uiMode = (config.uiMode & ~Configuration.UI_MODE_NIGHT_MASK) | night;
                Context oriented = context.createConfigurationContext(config);
                Drawable image = drawable(oriented, "splash", "drawable");
                assertTrue("Expected scalable layer-list, not a phone bitmap", image instanceof LayerDrawable);
                LayerDrawable layers = (LayerDrawable) image;
                assertEquals("Background and centered high-resolution mark", 2, layers.getNumberOfLayers());
                int densityDp = Math.round(192 * oriented.getResources().getDisplayMetrics().density);
                assertEquals(densityDp, layers.getLayerWidth(1));
                assertEquals(densityDp, layers.getLayerHeight(1));
                assertEquals(Gravity.CENTER, layers.getLayerGravity(1));
                Drawable mark = drawable(oriented, "mka_native_legacy_mark", "drawable");
                assertEquals(960, mark.getIntrinsicWidth());
                assertEquals(960, mark.getIntrinsicHeight());
                int w = densityDp * (orientation == Configuration.ORIENTATION_PORTRAIT ? 2 : 3);
                int h = densityDp * (orientation == Configuration.ORIENTATION_PORTRAIT ? 3 : 2);
                String suffix = (orientation == Configuration.ORIENTATION_PORTRAIT ? "portrait" : "landscape") + (night == Configuration.UI_MODE_NIGHT_YES ? "-night" : "-day");
                // Render the actual scalable drawable in a rectangular window, never stretch the square mark.
                String capture = "native-brand-splash-" + suffix + ".png";
                render(context, image, w, h, capture);
                Bitmap rendered = BitmapFactory.decodeFile(new File(context.getFilesDir(), capture).getAbsolutePath());
                assertNotNull("Unable to decode installed splash", rendered);
                assertEquals(w, rendered.getWidth());
                assertEquals(h, rendered.getHeight());
                for (int x : new int[]{0,w-1}) for (int y : new int[]{0,h-1})
                    assertEquals("Background fills the window", expectedBackground(pkg), rendered.getPixel(x,y));
                Bitmap expectedMark = draw(mark, densityDp, densityDp);
                Bitmap center = Bitmap.createBitmap(rendered, (w-densityDp)/2, (h-densityDp)/2, densityDp, densityDp);
                assertTrue("Centered square logo must match installed high-resolution mark", expectedMark.sameAs(center));
                expectedMark.recycle();
                center.recycle();
                if (renderedDay == null) {
                    renderedDay = rendered;
                } else {
                    assertTrue("Day/night alias altered installed pixels or dimensions", renderedDay.sameAs(rendered));
                    renderedDay.recycle();
                    rendered.recycle();
                }
            }
        }
        System.out.println("PASS launcher, round, themed layer, Android 12 splash and four portrait/landscape resources from installed package " + pkg);
    }
}
