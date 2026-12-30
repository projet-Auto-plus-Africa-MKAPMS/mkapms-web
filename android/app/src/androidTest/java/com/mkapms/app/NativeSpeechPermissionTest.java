package com.mkapms.app;
import android.Manifest;
import android.content.Context;
import android.content.pm.FeatureInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.webkit.PermissionRequest;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import org.junit.Test;
import org.junit.runner.RunWith;
import java.util.Arrays;
import android.speech.SpeechRecognizer;
import android.view.accessibility.AccessibilityNodeInfo;
import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.Assert.*;
/** Smoke test on each flavor. No voice captured, no permission granted by the test. */
@RunWith(AndroidJUnit4.class)
public class NativeSpeechPermissionTest {
    @Test public void speechPermissionAndBridgeAreAiOnly() throws Exception {
        Context app=InstrumentationRegistry.getInstrumentation().getTargetContext();
        boolean ia="com.mkapms.intelligence".equals(app.getPackageName());
        PackageInfo info=app.getPackageManager().getPackageInfo(app.getPackageName(),PackageManager.GET_PERMISSIONS|PackageManager.GET_CONFIGURATIONS);
        assertEquals(ia, info.requestedPermissions!=null && Arrays.asList(info.requestedPermissions).contains(Manifest.permission.RECORD_AUDIO));
        if(info.reqFeatures!=null)for(FeatureInfo f:info.reqFeatures)if(PackageManager.FEATURE_MICROPHONE.equals(f.name))assertEquals(0,f.flags&FeatureInfo.FLAG_REQUIRED);
        try(ActivityScenario<MainActivity> scenario=ActivityScenario.launch(MainActivity.class)){
            scenario.onActivity(activity->{
                assertNotNull(activity.getBridge());assertEquals(ia,activity.getBridge().getPlugin("MkapmsSpeech")!=null);
                assertEquals(ia,activity.getBridge().getPlugin("MkapmsTts")!=null);
                // The actual WebChromeClient class rejects a raw WebView mic request even if a future runtime grant exists.
                if(!ia || android.os.Build.VERSION.SDK_INT<26)return;
                final boolean[] denied={false},granted={false};
                PermissionRequest fake=new PermissionRequest(){
                    @Override public Uri getOrigin(){return Uri.parse("https://accounts.google.com");}
                    @Override public String[] getResources(){return new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE};}
                    @Override public void grant(String[] resources){granted[0]=true;}
                    @Override public void deny(){denied[0]=true;}
                };
                activity.getBridge().getWebView().getWebChromeClient().onPermissionRequest(fake);
                assertTrue(denied[0]);assertFalse(granted[0]);
            });
        }
    }
    /** Actual native dialog and Android runtime permission. No speech start, ever.
     * The isolated emulator is offline; fixture HTML is loaded locally under the
     * verified origin only to exercise the actual plugin's origin guard.
     * If there is no recognizer, we prove UNAVAILABLE rather than claiming denial. */
    @Test public void actualPermissionFlowNeverCapturesAudio() throws Exception {
        Context app=InstrumentationRegistry.getInstrumentation().getTargetContext();
        android.net.ConnectivityManager cm=(android.net.ConnectivityManager)app.getSystemService(Context.CONNECTIVITY_SERVICE);
        assertNotNull(cm);assertNull("QA must be offline before asking for mic",cm.getActiveNetwork());
        if(!"com.mkapms.intelligence".equals(app.getPackageName()))return;
        assertEquals(PackageManager.PERMISSION_DENIED,app.checkSelfPermission(Manifest.permission.RECORD_AUDIO));
        try(ActivityScenario<MainActivity> scenario=ActivityScenario.launch(MainActivity.class)) {
            AtomicReference<MkapmsSpeechPlugin> plugin=new AtomicReference<>();
            scenario.onActivity(activity->{
                plugin.set((MkapmsSpeechPlugin)activity.getBridge().getPlugin("MkapmsSpeech").getInstance());
                activity.getBridge().getWebView().stopLoading();
                activity.getBridge().getWebView().loadDataWithBaseURL("https://www.mkapms.fr/intelligence","<!doctype html><title>QA hors connexion</title>","text/html","UTF-8","https://www.mkapms.fr/intelligence");
            });
            long deadline=System.nanoTime()+TimeUnit.SECONDS.toNanos(20);
            AtomicReference<String> url=new AtomicReference<>();
            do {scenario.onActivity(activity->url.set(activity.getBridge().getWebView().getUrl()));if("https://www.mkapms.fr/intelligence".equals(url.get()))break;Thread.sleep(150);}while(System.nanoTime()<deadline);
            assertEquals("https://www.mkapms.fr/intelligence",url.get());
            boolean available=SpeechRecognizer.isRecognitionAvailable(app)||(android.os.Build.VERSION.SDK_INT>=31&&SpeechRecognizer.isOnDeviceRecognitionAvailable(app));
            CaptureCall bypass=new CaptureCall("qa-bypass","requestPermissions");
            scenario.onActivity(activity->plugin.get().requestPermissions(bypass));
            assertTrue(bypass.done.await(15,TimeUnit.SECONDS));assertEquals("CONSENT_REQUIRED",bypass.code);
            assertEquals(PackageManager.PERMISSION_DENIED,app.checkSelfPermission(Manifest.permission.RECORD_AUDIO));
            CaptureCall first=new CaptureCall("qa-listen-cancel","listen");
            scenario.onActivity(activity->plugin.get().listen(first));
            if(!available){
                assertTrue(first.done.await(15,TimeUnit.SECONDS));
                assertEquals("UNAVAILABLE",first.code);
                assertEquals(PackageManager.PERMISSION_DENIED,app.checkSelfPermission(Manifest.permission.RECORD_AUDIO));
                android.util.Log.i("MkapmsSpeechQA","UNAVAILABLE: actual device has no recognition service; denial/cancel not exercised");
                if("required".equals(InstrumentationRegistry.getArguments().getString("recognizer")))fail("A real recognition service is required for runtime denial/cancel QA");
                return;
            }
            if("unavailable".equals(InstrumentationRegistry.getArguments().getString("recognizer")))fail("The AOSP fixture unexpectedly contains a recognition service");
            assertTrue("Actual native consent dialog not visible; callback="+first.code,clickConsent("Annuler",first));
            assertTrue(first.done.await(15,TimeUnit.SECONDS));assertEquals("cancelled",first.result.getString("status"));
            assertEquals(PackageManager.PERMISSION_DENIED,app.checkSelfPermission(Manifest.permission.RECORD_AUDIO));
            CaptureCall second=new CaptureCall("qa-listen-deny","listen");
            scenario.onActivity(activity->plugin.get().listen(second));
            assertTrue("Actual native consent dialog not visible; callback="+second.code,clickConsent("Autoriser et mémoriser",second));
            assertTrue("Android permission must be visibly denied",clickSystemDeny());
            assertTrue(second.done.await(15,TimeUnit.SECONDS));assertEquals("PERMISSION_DENIED",second.code);
            assertEquals(PackageManager.PERMISSION_DENIED,app.checkSelfPermission(Manifest.permission.RECORD_AUDIO));
            CaptureCall third=new CaptureCall("qa-listen-retry","listen");
            scenario.onActivity(activity->plugin.get().listen(third));
            assertTrue("Actual native retry dialog not visible; callback="+third.code,clickConsent("Annuler",third));
            assertTrue(third.done.await(15,TimeUnit.SECONDS));assertEquals("cancelled",third.result.getString("status"));
            android.util.Log.i("MkapmsSpeechQA","DENIAL+CANCEL: native confirmation cancelled, real Android microphone permission denied, retry cancelled; zero audio");
        }
    }

    private static boolean clickConsent(String label,CaptureCall call) throws Exception {
        long deadline=System.nanoTime()+TimeUnit.SECONDS.toNanos(20);
        while(System.nanoTime()<deadline){
            if(call.done.getCount()==0)throw new AssertionError("Native consent terminated before interaction: "+call.code);
            AccessibilityNodeInfo root=InstrumentationRegistry.getInstrumentation().getUiAutomation().getRootInActiveWindow();
            if(root!=null){
                for(AccessibilityNodeInfo button:root.findAccessibilityNodeInfosByViewId("android:id/"+("Annuler".equals(label)?"button2":"button1"))){
                    if(button.getText()!=null&&label.equalsIgnoreCase(button.getText().toString())&&button.performAction(AccessibilityNodeInfo.ACTION_CLICK))return true;
                }
                for(AccessibilityNodeInfo button:root.findAccessibilityNodeInfosByText(label)){
                    if(button.getText()!=null&&label.equalsIgnoreCase(button.getText().toString())&&button.performAction(AccessibilityNodeInfo.ACTION_CLICK))return true;
                }
            }
            Thread.sleep(150);
        }
        return false;
    }
    private static boolean clickSystemDeny() throws Exception {
        long deadline=System.nanoTime()+TimeUnit.SECONDS.toNanos(20);
        while(System.nanoTime()<deadline){
            AccessibilityNodeInfo root=InstrumentationRegistry.getInstrumentation().getUiAutomation().getRootInActiveWindow();
            if(root!=null){
                for(String id:new String[]{"com.google.android.permissioncontroller:id/permission_deny_button","com.android.permissioncontroller:id/permission_deny_button"}){
                    for(AccessibilityNodeInfo button:root.findAccessibilityNodeInfosByViewId(id)){
                        if(button.performAction(AccessibilityNodeInfo.ACTION_CLICK))return true;
                    }
                }
            }
            Thread.sleep(150);
        }
        return false;
    }
    private static final class CaptureCall extends PluginCall {
        final CountDownLatch done=new CountDownLatch(1);
        volatile String code;volatile JSObject result;
        CaptureCall(String id,String method){super(null,"MkapmsSpeech",id,method,new JSObject());}
        @Override public void reject(String message,String errorCode){code=errorCode;done.countDown();}
        @Override public void resolve(JSObject data){result=data;done.countDown();}
    }

}
