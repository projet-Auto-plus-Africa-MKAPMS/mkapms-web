package com.mkapms.app;

import android.Manifest;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import androidx.lifecycle.Lifecycle;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;
import java.util.Locale;

/** Dictée ponctuelle, déclenchée et confirmée par la personne. Aucun son n'est
 * enregistré dans les fichiers MKA.P-MS ni envoyé par ce pont à notre serveur.
 * Le fournisseur de reconnaissance Android peut être distant SEULEMENT après
 * confirmation explicite, distincte de l'autorisation Android du microphone. */
@CapacitorPlugin(name="MkapmsSpeech", permissions={@Permission(alias="microphone", strings={Manifest.permission.RECORD_AUDIO})})
public class MkapmsSpeechPlugin extends Plugin {
    private final Handler ui=new Handler(Looper.getMainLooper());
    private PluginCall pending;
    private AlertDialog consent;
    private SpeechRecognizer recognizer;
    private Runnable timeout;
    private boolean onDevice;
    private boolean askingPermission;
    private String language;
    private String requestId="";
    private long lastLevelAt;
    private boolean rememberAfterPermission;

    private SharedPreferences choices(){return getActivity().getSharedPreferences("mkapms_ia_speech_consent_v1",Context.MODE_PRIVATE);}
    private String choiceKey(){return onDevice?"local_v1":"system_may_remote_v1";}
    private void clearChoices(){choices().edit().clear().apply();}
    private void event(String state,Float level){
        if(pending==null||requestId.isEmpty()||!trusted())return;
        JSObject v=new JSObject();v.put("requestId",requestId);v.put("state",state);if(level!=null)v.put("level",level);notifyListeners("speechState",v);
    }

    private boolean trusted() {
        return !getActivity().isFinishing() && getActivity().getLifecycle().getCurrentState().isAtLeast(Lifecycle.State.STARTED) && getBridge()!=null && getBridge().getWebView()!=null && TrustedSpeechOrigin.accepts(getActivity().getPackageName(),getBridge().getWebView().getUrl());
    }
    private boolean availableOnDevice() {
        try{return Build.VERSION.SDK_INT>=31 && SpeechRecognizer.isOnDeviceRecognitionAvailable(getActivity());}catch(RuntimeException ex){return false;}
    }

    private boolean availableSystem(){try{return SpeechRecognizer.isRecognitionAvailable(getActivity());}catch(RuntimeException ex){return false;}}

    /** Capacitor's inherited requestPermissions must not bypass the consent dialog. */
    @Override @PluginMethod public void requestPermissions(PluginCall call) {
        call.reject("L’autorisation du micro se demande depuis le bouton de dictée.","CONSENT_REQUIRED");
    }

    @PluginMethod public void listen(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (!trusted()) {call.reject("Dictée réservée à l’application IA officielle.","ORIGIN");return;}
            if (pending!=null) {call.reject("Une dictée est déjà ouverte.","BUSY");return;}
            if (!availableSystem()&&!availableOnDevice()) {call.reject("Aucun service de dictée Android disponible.","UNAVAILABLE");return;}
            String requested=call.getString("language","fr-FR");
            if(requested==null || requested.length()>35 || !requested.matches("[A-Za-z]{2,8}(-[A-Za-z0-9]{1,8}){0,4}")) {call.reject("Langue de dictée invalide.","LANGUAGE");return;}
            language=Locale.forLanguageTag(requested).toLanguageTag();
            if("und".equals(language)) {call.reject("Langue de dictée non reconnue.","LANGUAGE");return;}
            // Le mode distant n'est jamais un repli automatique après un échec.
            onDevice=availableOnDevice() && !Boolean.TRUE.equals(call.getBoolean("allowRemote", false));
            if(!onDevice && !availableSystem()) {call.reject("Aucun service de dictée compatible disponible.","UNAVAILABLE");return;}
            String requestedId=call.getString("requestId","");
            requestId=requestedId!=null&&requestedId.matches("[A-Za-z0-9-]{1,80}")?requestedId:"";
            lastLevelAt=0;rememberAfterPermission=false;pending=call;
            // System permission is checked every turn. Revocation invalidates the remembered choices.
            if(getPermissionState("microphone")!=PermissionState.GRANTED)clearChoices();
            if(getPermissionState("microphone")==PermissionState.GRANTED&&choices().getBoolean(choiceKey(),false)){start(call);return;}
            String message=onDevice ? "Autorisez la dictée d’un message. Android utilisera le service de reconnaissance sur cet appareil." : "La reconnaissance vocale du système peut transmettre votre voix au fournisseur de dictée Android. MKA.P-MS reçoit uniquement le texte à relire. Souhaitez-vous utiliser cette dictée ?";
            message+=" Votre choix pour ce mode sera mémorisé après accord du système. Il est réinitialisable dans les réglages de voix.";
            try {consent=new AlertDialog.Builder(getActivity()).setTitle("Dicter un message").setMessage(message)
              .setPositiveButton("Autoriser et mémoriser",(d,w)->{consent=null;if(pending!=call)return;if(!trusted()){finish("cancelled",null,"",null);return;}rememberAfterPermission=true;askPermission(call);})
              .setNegativeButton("Annuler",(d,w)->{if(pending!=call)return;consent=null;finish("cancelled",null,"",null);})
              .setOnCancelListener(d->{if(pending!=call)return;consent=null;finish("cancelled",null,"",null);}).create();
            consent.show();}catch(RuntimeException ex){finish("error",null,"CONSENT_FAILED","Impossible d’afficher l’autorisation de dictée. Vous pouvez écrire votre message.");}
        });
    }

    private void askPermission(PluginCall call) {
        try {
            if(getPermissionState("microphone")==PermissionState.GRANTED) start(call);
            else {askingPermission=true;requestPermissionForAlias("microphone",call,"microphonePermission");}
        } catch(RuntimeException ex){finish("error",null,"PERMISSION_FAILED","L’autorisation du microphone n’a pas pu être demandée. Vous pouvez écrire votre message.");}
    }
    @PermissionCallback private void microphonePermission(PluginCall call) {
        getActivity().runOnUiThread(()->{
            askingPermission=false;
            if(pending!=call)return;
            if(!trusted()){finish("cancelled",null,"",null);return;}
            if(getPermissionState("microphone")!=PermissionState.GRANTED){clearChoices();finish("error",null,"PERMISSION_DENIED","Microphone refusé. Vous pouvez écrire votre message.");return;}
            start(call);
        });
    }
    private void start(PluginCall call) {
        if(pending!=call)return;
        if(!trusted()) {finish("cancelled",null,"",null);return;}
        if(getPermissionState("microphone")!=PermissionState.GRANTED){clearChoices();finish("error",null,"PERMISSION_DENIED","Microphone refusé. Vous pouvez écrire votre message.");return;}
        if(rememberAfterPermission){choices().edit().putBoolean(choiceKey(),true).apply();rememberAfterPermission=false;}
        try {
            recognizer=onDevice && Build.VERSION.SDK_INT>=31 ? SpeechRecognizer.createOnDeviceSpeechRecognizer(getActivity()) : SpeechRecognizer.createSpeechRecognizer(getActivity());
            final SpeechRecognizer active=recognizer;
            active.setRecognitionListener(new RecognitionListener() {
                private boolean valid(){return pending==call&&recognizer==active;}
                @Override public void onReadyForSpeech(Bundle p) {if(pending==call&&recognizer==active)event("listening",null);}
                @Override public void onBeginningOfSpeech() {}
                @Override public void onRmsChanged(float rms) {long now=android.os.SystemClock.elapsedRealtime();if(pending==call&&recognizer==active&&now-lastLevelAt>=180){lastLevelAt=now;event("level",Math.max(0f,Math.min(1f,(rms+5f)/20f)));}}
                @Override public void onBufferReceived(byte[] b) {} // aucun son stocké
                @Override public void onEndOfSpeech() {}
                @Override public void onPartialResults(Bundle p) {}
                @Override public void onEvent(int type,Bundle p) {}
                @Override public void onError(int code) {if(valid()){if(code==SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS)clearChoices();finish("error",null,"SPEECH_"+code,errorMessage(code));}}
                @Override public void onResults(Bundle values) {
                    if(!valid())return;
                    if(!trusted()){finish("cancelled",null,"",null);return;}
                    ArrayList<String> texts=values==null?null:values.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    String raw=texts==null||texts.isEmpty()?null:texts.get(0);String text=raw==null?"":raw.trim();
                    if(text.isEmpty()){finish("error",null,"NO_MATCH","Aucune parole reconnue. Vous pouvez écrire votre message.");return;}
                    finish("ok",text.length()>8000?text.substring(0,8000):text,"",null);
                }
            });
            Intent intent=new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE,language);
            intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS,false);
            intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS,1);
            if(onDevice)intent.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE,true);
            timeout=()->{if(pending==call&&recognizer==active)finish("error",null,"TIMEOUT","La dictée a expiré. Vous pouvez écrire votre message.");};
            ui.postDelayed(timeout,30000);
            active.startListening(intent);
        }catch(RuntimeException ex){if(ex instanceof SecurityException||getPermissionState("microphone")!=PermissionState.GRANTED)clearChoices();finish("error",null,"START_FAILED","La dictée n’a pas pu démarrer sur cet appareil. Vous pouvez écrire votre message.");}
    }
    private static String errorMessage(int code) {
        if(code==SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS)return "Microphone refusé. Vous pouvez écrire votre message.";
        if(code==SpeechRecognizer.ERROR_NO_MATCH||code==SpeechRecognizer.ERROR_SPEECH_TIMEOUT)return "Aucune parole reconnue. Vous pouvez écrire votre message.";
        return "La dictée Android n’est pas disponible pour le moment. Vous pouvez écrire votre message.";
    }
    @PluginMethod public void finishListening(PluginCall call){getActivity().runOnUiThread(()->{
        if(recognizer==null){finish("cancelled",null,"",null);call.resolve();return;}
        try{recognizer.stopListening();}catch(RuntimeException ex){finish("error",null,"STOP_FAILED","La dictée a été interrompue. Vous pouvez écrire votre message.");}
        call.resolve();
    });}
    @PluginMethod public void resetConsent(PluginCall call){ getActivity().runOnUiThread(()->{if(!trusted()){call.reject("Dictée réservée à l’application IA officielle.","ORIGIN");return;}if(pending!=null){call.reject("Terminez la dictée avant de réinitialiser.","BUSY");return;}clearChoices();call.resolve();}); }
    @PluginMethod public void cancel(PluginCall call){ getActivity().runOnUiThread(()->{finish("cancelled",null,"",null);call.resolve();}); }
    private void finish(String status,String text,String code,String message) {
        PluginCall previous=pending;pending=null;askingPermission=false;rememberAfterPermission=false;requestId="";
        AlertDialog dialog=consent;consent=null;if(dialog!=null)dialog.dismiss();
        if(timeout!=null){ui.removeCallbacks(timeout);timeout=null;}
        SpeechRecognizer current=recognizer;recognizer=null;
        if(current!=null){try{current.cancel();}catch(RuntimeException ignored){}try{current.destroy();}catch(RuntimeException ignored){}}
        if(previous==null)return;
        if("error".equals(status)){previous.reject(message,code);return;}
        JSObject result=new JSObject();result.put("status",status);result.put("onDevice",onDevice);
        if(text!=null)result.put("text",text);previous.resolve(result);
    }
    @Override protected void handleOnPause(){ super.handleOnPause(); if(recognizer!=null||(pending!=null&&!askingPermission))finish("cancelled",null,"",null); }
    @Override protected void handleOnStop(){super.handleOnStop();if(pending!=null&&!askingPermission)finish("cancelled",null,"",null);}
    @Override protected void handleOnDestroy(){ finish("cancelled",null,"",null);super.handleOnDestroy(); }
}
