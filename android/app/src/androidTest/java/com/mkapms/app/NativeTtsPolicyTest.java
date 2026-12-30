package com.mkapms.app;

import android.speech.tts.TextToSpeech;
import android.speech.tts.Voice;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import org.junit.Test;
import org.junit.runner.RunWith;
import java.util.Collections;
import java.util.Locale;
import static org.junit.Assert.*;

/** Offline voice selection policy, not proof of device playback. */
@RunWith(AndroidJUnit4.class)
public class NativeTtsPolicyTest {
    @Test public void acceptsOnlyInstalledOfflineVoice(){
        Voice local=new Voice("test",Locale.FRANCE,Voice.QUALITY_NORMAL,Voice.LATENCY_NORMAL,false,Collections.emptySet());
        assertTrue(MkapmsTtsPlugin.installedOffline(local));
        assertFalse(MkapmsTtsPlugin.installedOffline(new Voice("network",Locale.FRANCE,Voice.QUALITY_NORMAL,Voice.LATENCY_NORMAL,true,Collections.emptySet())));
        assertFalse(MkapmsTtsPlugin.installedOffline(new Voice("download",Locale.FRANCE,Voice.QUALITY_NORMAL,Voice.LATENCY_NORMAL,false,Collections.singleton(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED))));
        assertFalse(MkapmsTtsPlugin.installedOffline(null));
    }
    @Test public void splitsWithoutDroppingUnicode(){
        String whole="abc 😀 def abc 😀 def";
        java.util.ArrayList<String> chunks=MkapmsTtsPlugin.splitText(whole,5);
        assertEquals(whole,String.join("",chunks));
        for(String chunk:chunks){assertTrue(chunk.length()<=5);assertFalse(Character.isHighSurrogate(chunk.charAt(chunk.length()-1)));}
    }
}
