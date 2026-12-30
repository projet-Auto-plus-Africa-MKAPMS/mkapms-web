package com.mkapms.app;

import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import androidx.lifecycle.Lifecycle;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.Set;

/** Lecture des réponses sur la vraie application IA uniquement. N'expose que les
 * voix installées hors ligne du moteur Android ; aucun téléchargement ni appel IA. */
@CapacitorPlugin(name="MkapmsTts")
public class MkapmsTtsPlugin extends Plugin {
    private final Handler ui=new Handler(Looper.getMainLooper());
    private TextToSpeech tts;
    private boolean ready;
    private final ArrayList<PluginCall> waiting=new ArrayList<>();
    private PluginCall pending;
    private String requestId="";
    private ArrayList<String> chunks=new ArrayList<>();
    private int chunkIndex;
    private int engineGeneration;
    private float volume;
    private Runnable initTimeout;
    private Runnable playbackTimeout;

    private boolean trusted(){
        return getActivity()!=null && !getActivity().isFinishing() &&
            getActivity().getLifecycle().getCurrentState().isAtLeast(Lifecycle.State.STARTED) &&
            getBridge()!=null && getBridge().getWebView()!=null &&
            TrustedSpeechOrigin.accepts(getActivity().getPackageName(),getBridge().getWebView().getUrl());
    }
    static boolean installedOffline(Voice voice){
        if(voice==null||voice.isNetworkConnectionRequired()||voice.getLocale()==null||voice.getName()==null||voice.getName().isEmpty()||voice.getName().length()>200)return false;
        Set<String> features=voice.getFeatures();
        return !"und".equals(voice.getLocale().toLanguageTag())&&
            (features==null||!features.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED));
    }
    private void resolveVoices(PluginCall call){
        if(!trusted()){call.reject("Lecture réservée à l’application IA officielle.","ORIGIN");return;}
        JSArray voices=new JSArray();
        if(ready&&tts!=null)try{
            Voice preferred=tts.getDefaultVoice();
            Set<Voice> available=tts.getVoices();
            if(available!=null)for(Voice v:available){
                if(!installedOffline(v))continue;
                JSObject info=new JSObject();info.put("name",v.getName());info.put("lang",v.getLocale().toLanguageTag());
                info.put("default",v.equals(preferred));voices.put(info);
            }
        }catch(RuntimeException ignored){voices=new JSArray();}
        JSObject result=new JSObject();result.put("voices",voices);call.resolve(result);
    }
    private void finishInit(int generation, boolean success){
        if(generation!=engineGeneration)return;
        if(initTimeout!=null)ui.removeCallbacks(initTimeout);initTimeout=null;
        ready=success&&tts!=null&&trusted();
        if(!ready){if(tts!=null)try{tts.shutdown();}catch(RuntimeException ignored){}tts=null;}
        for(PluginCall call:new ArrayList<>(waiting))resolveVoices(call);
        waiting.clear();
    }
    @PluginMethod public void listVoices(PluginCall call){
        ui.post(()->{
            if(!trusted()){call.reject("Lecture réservée à l’application IA officielle.","ORIGIN");return;}
            if(ready){resolveVoices(call);return;}
            if(waiting.size()>=4){call.reject("Chargement des voix en cours.","BUSY");return;}
            waiting.add(call);
            if(tts!=null)return;
            int generation=++engineGeneration;
            try{
                tts=new TextToSpeech(getActivity(), status->ui.post(()->finishInit(generation,status==TextToSpeech.SUCCESS)));
                initTimeout=()->finishInit(generation,false);ui.postDelayed(initTimeout,6000);
            }catch(RuntimeException ex){finishInit(generation,false);}
        });
    }
    private static float bounded(double value,double min,double max,float fallback){
        return Double.isFinite(value)?(float)Math.max(min,Math.min(max,value)):fallback;
    }
    private boolean matches(String id){return pending!=null&&id!=null&&id.equals(requestId+"-"+chunkIndex);}
    private boolean current(String id){if(!matches(id))return false;if(!trusted()){finish("cancelled",null);return false;}return true;}
    private void sendEvent(String id,String state){
        if(!current(id))return;
        JSObject event=new JSObject();event.put("requestId",requestId);event.put("state",state);notifyListeners("ttsState",event);
    }
    private void clearPlaybackTimeout(){if(playbackTimeout!=null)ui.removeCallbacks(playbackTimeout);playbackTimeout=null;}
    private void finish(String status,String error){
        PluginCall call=pending;pending=null;requestId="";chunks.clear();chunkIndex=0;clearPlaybackTimeout();
        if(tts!=null&&!"done".equals(status))try{tts.stop();}catch(RuntimeException ignored){}
        if(call==null)return;
        if(error!=null){call.reject(error,"TTS_FAILED");return;}
        JSObject result=new JSObject();result.put("status",status);call.resolve(result);
    }
    static ArrayList<String> splitText(String text,int limit){
        ArrayList<String> result=new ArrayList<>();
        if(limit<2)throw new IllegalArgumentException("Invalid TTS input limit");
        int start=0;
        while(start<text.length()){
            int end=Math.min(text.length(), start+limit);
            if(end<text.length()){
                if(Character.isHighSurrogate(text.charAt(end-1)))end--;
                int boundary=text.lastIndexOf(' ',end-1);
                if(boundary>start+limit/2)end=boundary+1;
            }
            result.add(text.substring(start,end));start=end;
        }
        return result;
    }
    private void nextChunk(){
        if(pending==null)return;
        if(!trusted()){finish("cancelled",null);return;}
        if(chunkIndex>=chunks.size()){finish("done",null);return;}
        clearPlaybackTimeout();
        String id=requestId+"-"+chunkIndex;
        Bundle params=new Bundle();params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME,volume);
        // Keep stalled local engines from holding the conversation indefinitely.
        playbackTimeout=()->{if(matches(id))finish(trusted()?"error":"cancelled",trusted()?"La voix Android n’a pas terminé la lecture.":null);};
        ui.postDelayed(playbackTimeout,180000);
        try{
            if(tts.speak(chunks.get(chunkIndex),TextToSpeech.QUEUE_FLUSH,params,id)!=TextToSpeech.SUCCESS)
                finish("error","La lecture Android n’a pas démarré.");
        }catch(RuntimeException ex){finish("error","La lecture Android n’a pas démarré.");}
    }
    @PluginMethod public void speak(PluginCall call){
        ui.post(()->{
            if(!trusted()){call.reject("Lecture réservée à l’application IA officielle.","ORIGIN");return;}
            if(!ready||tts==null){call.reject("Aucune voix Android installée.","UNAVAILABLE");return;}
            if(pending!=null){call.reject("Une lecture est déjà en cours.","BUSY");return;}
            String id=call.getString("requestId",""),text=call.getString("text",""),name=call.getString("name",""),language=call.getString("language","");
            if(id==null||!id.matches("[A-Za-z0-9-]{1,80}")||text==null||text.trim().isEmpty()||text.length()>32000||
               name==null||name.length()>200||language==null||language.length()>35){call.reject("Demande de lecture invalide.","INPUT");return;}
            try{
                Voice exact=null;Set<Voice> available=tts.getVoices();
                if(available!=null)for(Voice v:available)if(installedOffline(v)&&v.getName().equals(name)&&v.getLocale().toLanguageTag().equalsIgnoreCase(language)){exact=v;break;}
                if(exact==null||tts.setVoice(exact)!=TextToSpeech.SUCCESS||!installedOffline(tts.getVoice())||
                   !exact.equals(tts.getVoice())){call.reject("Cette voix hors ligne n’est plus disponible.","VOICE");return;}
                if(tts.setSpeechRate(bounded(call.getData().optDouble("rate",1),.5,1.5,1))!=TextToSpeech.SUCCESS||
                   tts.setPitch(bounded(call.getData().optDouble("pitch",1),.5,1.5,1))!=TextToSpeech.SUCCESS){call.reject("Les réglages de cette voix Android ne sont pas disponibles.","VOICE");return;}
                volume=bounded(call.getData().optDouble("volume",1),0,1,1);
                pending=call;requestId=id;chunks=splitText(text,Math.min(3500,TextToSpeech.getMaxSpeechInputLength()));chunkIndex=0;
                int listenerResult=tts.setOnUtteranceProgressListener(new UtteranceProgressListener(){
                    @Override public void onStart(String u){ui.post(()->sendEvent(u,"speaking"));}
                    @Override public void onRangeStart(String u,int start,int end,int frame){ui.post(()->sendEvent(u,"boundary"));}
                    @Override public void onDone(String u){ui.post(()->{if(current(u)){chunkIndex++;nextChunk();}});}
                    @Override public void onError(String u){ui.post(()->{if(current(u))finish("error","La voix Android a interrompu la lecture.");});}
                    @Override public void onStop(String u,boolean interrupted){ui.post(()->{if(current(u))finish("cancelled",null);});}
                });
                if(listenerResult!=TextToSpeech.SUCCESS){finish("error","Android ne peut pas suivre la lecture.");return;}
                nextChunk();
            }catch(RuntimeException ex){if(pending==call)finish("error","La lecture Android n’a pas démarré.");else call.reject("La voix Android est indisponible.","TTS_FAILED");}
        });
    }
    @PluginMethod public void stop(PluginCall call){
        ui.post(()->{
            // Cancellation is safe after the route has changed: it exposes no data and
            // cannot start synthesis. Match only the active request from this bridge.
            if(pending!=null&&requestId.equals(call.getString("requestId")))finish("cancelled",null);call.resolve();});
    }
    private void release(){
        ++engineGeneration;if(initTimeout!=null)ui.removeCallbacks(initTimeout);initTimeout=null;
        finish("cancelled",null);ready=false;
        if(tts!=null){try{tts.shutdown();}catch(RuntimeException ignored){}tts=null;}
        for(PluginCall call:waiting)call.reject("Lecture Android interrompue.","CANCELLED");waiting.clear();
    }
    @Override protected void handleOnPause(){
        // Android may pause the activity for its own microphone permission dialog.
        // Stop audio but keep a ready idle engine so permission does not erase the voice.
        if(ready)finish("cancelled",null);else release();super.handleOnPause();
    }
    @Override protected void handleOnDestroy(){release();super.handleOnDestroy();}
}
