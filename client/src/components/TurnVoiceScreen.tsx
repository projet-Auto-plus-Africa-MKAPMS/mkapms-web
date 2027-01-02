import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Mic, MicOff, Settings2, X } from "lucide-react";
import { type VoiceLanguage } from "../lib/voicePreferences";
import { chooseLocalVoice, searchableLocaleChoices, matchesVoiceSearch, compatibleLocalVoices, localVoiceOptions, hasLocalVoiceQualityLabel, localVoicePreview, readTurnVoicePreferences, writeTurnVoicePreferences, type TurnVoicePreferences } from "../lib/standaloneVoicePreferences";
import { isIntelligenceInstalledPresentation } from "../lib/appVariant";
import { useInterfaceLanguage } from "../lib/interfaceLanguage";
import { nativeSpeechAvailable, nativeSpeechExpected, startNativeSpeech, resetNativeSpeechConsent } from "../lib/nativeSpeech";
import { nativeTtsAvailable, nativeTtsVoices, isNativeTtsVoice, startNativeTts } from "../lib/nativeTts";
import { speechRecognitionConstructor } from "../lib/speech";
import { preferredRecognitionLocale } from "../lib/interfaceLanguage";
import {primeInstalledSpeechOutput,hasInstalledSpeechWarmup,endInstalledSpeechWarmup,isInstalledIosSpeechOutput,installedAudioSession,selectAudioSession} from "../lib/installedSpeechOutput";
import "./turnVoiceScreen.css";

type Reply = { ok: boolean; reponse: string; motifPublic?: string };
type Phase = "ready" | "permission" | "listening" | "waiting" | "starting" | "speaking";
type Session = { stop: () => void; cancel?: () => void };
const stateText: Record<Phase, string> = {
  ready: "", permission: "Autorisation du micro…",
  listening: "Je vous écoute…", waiting: "Je réfléchis…", starting: "", speaking: "Je vous réponds…",
};

/** Mode mains libres par tours et synthèse locale : le moteur conversationnel du parent
 * reçoit uniquement le texte final, après accord explicite. Ce n’est pas le duplex temps réel. */
export function TurnVoiceScreen({ initialLanguage, ownerId, blocked, onTurn, onClose, onVoiceSettings }: {
  initialLanguage: VoiceLanguage; ownerId?:number|null; blocked: boolean; onTurn: (text: string) => Promise<Reply | undefined>;
  onClose: () => void; onVoiceSettings?: () => void;
}) {
  const installed=isIntelligenceInstalledPresentation();
  const iosFallbackVoice=useRef<string|null>(null);
  const [preferences,setPreferences]=useState(()=>readTurnVoicePreferences(initialLanguage,ownerId));
  const {language,voiceLanguage,theme,voiceName,rate,pitch,volume,autoSend}=preferences;
  const change=<K extends keyof TurnVoicePreferences>(key:K,value:TurnVoicePreferences[K])=>{if(settings){if(key==="voiceName"||key==="voiceLanguage"||key==="language")iosFallbackVoice.current=null;const next={...preferences,[key]:value};preferencesRef.current=next;setPreferences(next);writeTurnVoicePreferences(next,ownerId);}};
  const preferencesRef=useRef(preferences);preferencesRef.current=preferences;
  const interfaceLanguage=useInterfaceLanguage();
  const [languageSearch,setLanguageSearch]=useState("");
  const [voiceLanguageSearch,setVoiceLanguageSearch]=useState("");
  const [voiceSearch,setVoiceSearch]=useState("");
  const [androidVoices,setAndroidVoices]=useState<SpeechSynthesisVoice[]>([]);
  const [voicesLoading,setVoicesLoading]=useState(false);
  const [phase, setPhase] = useState<Phase>("ready");
  const [muted, setMuted] = useState(false);
  const [sessionStarted,setSessionStarted]=useState(false);
  const [permissionChoice,setPermissionChoice]=useState(installed&&!preferences.autoSend);
  const onceConsent=useRef(false);
  const hasConsent=()=>preferencesRef.current.autoSend||onceConsent.current;
  const [notice, setNotice] = useState("");
  const [retryAvailable,setRetryAvailable]=useState(false);const pendingAudio=useRef<string|null>(null);
  const audioSession=useRef(installedAudioSession());
  const [settings, setSettings] = useState(false);
  const [pulse, setPulse] = useState(0);
  const [level,setLevel]=useState(0);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  const native = nativeSpeechAvailable();
  const nativeMissing = nativeSpeechExpected() && !native;
  const canListen = native || (!nativeMissing && !!speechRecognitionConstructor());
  const synth = typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null;
  const dialog = useRef<HTMLElement>(null), closeButton = useRef<HTMLButtonElement>(null);
  const recognition = useRef<Session | null>(null);
  const activePlayback = useRef<{cancel:()=>void;utterance?:SpeechSynthesisUtterance} | null>(null);
  const mounted = useRef(true), sequence = useRef(0), locked = useRef(false), textRef = useRef("");
  const deadline = useRef<number | null>(null);
  const autoResume=useRef<number|null>(null), running=useRef(false), mutedRef=useRef(false);
  const blockedRef=useRef(blocked);blockedRef.current=blocked;
  const settingsRef=useRef(settings);settingsRef.current=settings;
  const listenRef=useRef<()=>void>(()=>{});
  const stopResume=()=>{if(autoResume.current!==null)window.clearTimeout(autoResume.current);autoResume.current=null;};
  const pauseSession=()=>{running.current=false;stopResume();setSessionStarted(false);};
  function resumeAfterReply(generation:number) {
    if(!running.current||mutedRef.current||!hasConsent())return;
    const began=Date.now();
    const retry=()=>{
      autoResume.current=null;
      if(!mounted.current||sequence.current!==generation||!running.current||mutedRef.current||document.hidden||!hasConsent())return;
      if(settingsRef.current){pauseSession();return;}
      if(blockedRef.current||locked.current){if(Date.now()-began<1500)autoResume.current=window.setTimeout(retry,80);else pauseSession();return;}
      listenRef.current();
    };
    stopResume();autoResume.current=window.setTimeout(retry,120);
  }
  const stopTimer = () => { if (deadline.current !== null) window.clearTimeout(deadline.current); deadline.current = null; };
  function stopRecognition() {
    const current = recognition.current; recognition.current = null;
    try { if (current?.cancel) current.cancel(); else current?.stop(); } catch { /* recognition already ended */ }
  }
  function stopPlayback() {
    const playback=activePlayback.current;activePlayback.current=null;
    try { playback?.cancel(); } catch { /* synthesis already ended */ }
  }
  function close() {
    running.current=false;stopResume();sequence.current++; stopTimer(); stopRecognition(); stopPlayback(); onClose();
  }
  useEffect(() => {
    mounted.current = true;
    const previous = document.activeElement as HTMLElement | null;
    const background=[...document.body.children].filter((el):el is HTMLElement=>el instanceof HTMLElement&&el!==dialog.current);
    const prior=background.map(el=>el.inert);background.forEach(el=>{el.inert=true;});
    closeButton.current?.focus();
    const viewport=window.visualViewport;
    const measure=()=>{const el=dialog.current;if(!el)return;el.style.setProperty("--alhud-turn-height",`${viewport?.height??innerHeight}px`);el.style.setProperty("--alhud-turn-width",`${viewport?.width??innerWidth}px`);el.style.setProperty("--alhud-turn-left",`${viewport?.offsetLeft??0}px`);el.style.setProperty("--alhud-turn-top",`${viewport?.offsetTop??0}px`);};
    measure();window.addEventListener("resize",measure);viewport?.addEventListener("resize",measure);viewport?.addEventListener("scroll",measure);
    if(!hasInstalledSpeechWarmup()&&(synth?.speaking||synth?.pending))synth.cancel();
    const priorAudioType=audioSession.current?.type;
    const update = () => setVoices(localVoiceOptions(synth?.getVoices() ?? []));
    update(); synth?.addEventListener("voiceschanged", update);
    let voiceRequest=0;
    const updateAndroid=()=>{if(!nativeTtsAvailable())return;const serial=++voiceRequest;setVoicesLoading(true);void nativeTtsVoices().then(v=>{if(mounted.current&&serial===voiceRequest)setAndroidVoices(v);}).catch(()=>{if(mounted.current&&serial===voiceRequest)setAndroidVoices([]);}).finally(()=>{if(mounted.current&&serial===voiceRequest)setVoicesLoading(false);});};
    updateAndroid();
    const hide = () => { if (document.hidden) {
      pauseSession();sequence.current++; stopTimer(); stopRecognition(); stopPlayback();endInstalledSpeechWarmup();if(priorAudioType)selectAudioSession(audioSession.current,priorAudioType);pendingAudio.current=null;setRetryAvailable(false); locked.current=false;textRef.current="";setLevel(0);
      setPhase("ready");
      setNotice("Microphone et lecture arrêtés lorsque cet écran quitte le premier plan.");
    }else{update();updateAndroid();}};
    document.addEventListener("visibilitychange", hide);
    return () => {
      mounted.current = false;running.current=false;stopResume();sequence.current++; stopTimer(); stopRecognition(); stopPlayback();endInstalledSpeechWarmup();if(priorAudioType)selectAudioSession(audioSession.current,priorAudioType);
      synth?.removeEventListener("voiceschanged", update); document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("resize",measure);viewport?.removeEventListener("resize",measure);viewport?.removeEventListener("scroll",measure);
      background.forEach((el,i)=>{el.inert=prior[i];});
      if (previous?.isConnected) previous.focus({preventScroll:true});
    };
  }, []);
  const locale = language === "auto" ? preferredRecognitionLocale() : language;
  const speechLocale=voiceLanguage==="auto"?locale:voiceLanguage;
  const allVoices=useMemo(()=>[...androidVoices,...voices],[androidVoices,voices]);
  const selectedVoice = chooseLocalVoice(allVoices,speechLocale,voiceName);
  const canSpeak=!!selectedVoice&&(isNativeTtsVoice(selectedVoice)?nativeTtsAvailable():!!synth&&typeof SpeechSynthesisUtterance!=="undefined");
  const compatibleVoices=useMemo(()=>compatibleLocalVoices(allVoices,speechLocale),[allVoices,speechLocale]);
  const availableVoiceBases=useMemo(()=>new Set(allVoices.map(v=>v.lang.split("-")[0].toLowerCase())),[allVoices]);
  const visibleVoices=useMemo(()=>compatibleVoices.filter(v=>v.name===voiceName||matchesVoiceSearch(v.name+" "+v.lang,voiceSearch)),[compatibleVoices,voiceName,voiceSearch]);
  const visibleChoices=useMemo(()=>searchableLocaleChoices(allVoices,language,interfaceLanguage,languageSearch),[allVoices,language,interfaceLanguage,languageSearch]);
  const visibleVoiceLanguages=useMemo(()=>searchableLocaleChoices(allVoices,voiceLanguage,interfaceLanguage,voiceLanguageSearch),[allVoices,voiceLanguage,interfaceLanguage,voiceLanguageSearch]);
  const voiceUnavailable=voicesLoading?"Recherche des voix installées…":nativeMissing||native&&!nativeTtsAvailable()&&!voices.length?"Mettez à jour AL-HUDHUD·M pour retrouver les voix Android.":"Aucune voix locale installée pour cette langue. Sélectionnez une autre langue de lecture ou installez une voix hors ligne dans les réglages de synthèse vocale de votre appareil.";
  function playReply(reply: string, generation: number, useDefault=false, preview=false) {
    if(!preview){pendingAudio.current=reply;setRetryAvailable(false);}
    if (!canSpeak || !selectedVoice) {
      pauseSession();setPhase("ready");if(!preview)setRetryAvailable(true);setNotice(preview?"La voix choisie n’est pas disponible.":"La voix choisie n’est pas disponible. La réponse écrite est conservée.");return;
    }
    const playback:{cancel:()=>void;utterance?:SpeechSynthesisUtterance}={cancel:()=>{}};
    activePlayback.current=playback;setPhase("starting");
    const current=()=>mounted.current&&sequence.current===generation&&activePlayback.current===playback;
    let started=false;
    const onStart=()=>{if(current()){started=true;if(useDefault&&!preview)iosFallbackVoice.current=selectedVoice.voiceURI;stopTimer();setPhase("speaking");setPulse(n=>n+1);}};
    const onBoundary=()=>{if(current()){if(!started)onStart();setPulse(n=>n+1);}};
    const onEnd=()=>{if(current()){
      if(!started){onError("La lecture vocale n’a pas démarré.");return;}
      stopTimer();activePlayback.current=null;setPhase("ready");if(!preview){pendingAudio.current=null;setRetryAvailable(false);resumeAfterReply(generation);}
    }};
    const onError=(message:string)=>{if(current()){
      stopTimer();stopPlayback();
      // On iOS an explicit installed voice may hang. Try the system default
      // for the SAME locale once, only before any answer has been spoken.
      if(!preview&&isInstalledIosSpeechOutput()&&!started&&!useDefault&&!isNativeTtsVoice(selectedVoice)){playReply(reply,generation,true,preview);return;}
      pauseSession();setPhase("ready");setNotice(message);if(!preview)setRetryAvailable(true);
    }};
    deadline.current=window.setTimeout(()=>onError("La lecture vocale n’a pas démarré."),isInstalledIosSpeechOutput()&&!useDefault&&!preview?(hasLocalVoiceQualityLabel(selectedVoice)||voiceName?2500:1800):8000);
    if(isNativeTtsVoice(selectedVoice)){
      const session=startNativeTts(reply,selectedVoice,{rate,pitch,volume},{onStart,onBoundary,onEnd,onError});
      if(session)playback.cancel=session.cancel;else onError("La lecture Android ne fonctionne pas sur cet appareil.");
      return;
    }
    // Keep a strong reference until the browser has actually ended playback.
    // The recognition session is already closed; select local playback mode.
    endInstalledSpeechWarmup();selectAudioSession(audioSession.current,"playback");
    const u=new SpeechSynthesisUtterance(reply);playback.utterance=u;
    if(!useDefault)u.voice=selectedVoice;
    else if(!compatibleVoices.some(v=>!isNativeTtsVoice(v)&&v.default&&v.lang.toLowerCase()===selectedVoice.lang.toLowerCase()))u.voice=compatibleVoices.find(v=>!isNativeTtsVoice(v)&&v.name!==selectedVoice.name)??selectedVoice;
    u.lang=selectedVoice.lang;u.rate=rate;u.pitch=pitch;u.volume=volume;
    playback.cancel=()=>{u.onstart=null;u.onboundary=null;u.onend=null;u.onerror=null;synth?.cancel();};u.onstart=onStart;u.onboundary=onBoundary;u.onend=onEnd;
    u.onerror=()=>onError("La lecture vocale a été interrompue.");
    try{synth!.resume?.();synth!.speak(u);}catch{onError("La lecture vocale ne fonctionne pas sur cet appareil.");}
  }
  function previewVoice(){
    if(!canSpeak||!selectedVoice||phase!=="ready"||blockedRef.current||locked.current||recognition.current||activePlayback.current||document.hidden)return;
    pauseSession();setNotice("");
    // No assistant request and no microphone permission needed for this sample.
    // Called on a trusted click; shares cancellation/highlight logic with playback.
    playReply(localVoicePreview(selectedVoice.lang),++sequence.current,false,true);
  }
  function retryReply(){
    const reply=pendingAudio.current;
    if(!reply||!mounted.current||document.hidden||activePlayback.current||recognition.current)return;
    setNotice("");setRetryAvailable(false);running.current=hasConsent()&&!mutedRef.current;setSessionStarted(running.current);
    // This call is itself a trusted tap, not an asynchronous retry.
    primeInstalledSpeechOutput();playReply(reply,++sequence.current,true);
  }
  function listen() {
    if (!canListen || !canSpeak || mutedRef.current || blockedRef.current || locked.current || recognition.current || !running.current || !hasConsent() || document.hidden) {pauseSession();return;}
    const generation=++sequence.current;
    stopResume();stopTimer();stopPlayback();setNotice("");setRetryAvailable(false);pendingAudio.current=null;textRef.current="";
    selectAudioSession(audioSession.current,"play-and-record");
    setPhase("permission");
    let ended=false, finalReceived=false;
    const current=()=>mounted.current&&sequence.current===generation&&!ended;
    const finish=(maySend=true)=>{if(!current())return;ended=true;stopTimer();recognition.current=null;setLevel(0);
      if(maySend&&running.current&&!mutedRef.current&&hasConsent()&&finalReceived&&textRef.current.trim().length>=2){void send();}
      else {textRef.current="";pauseSession();setPhase("ready");}
    };
    const handlers={
      onText:(value:string,final=true)=>{if(current()){finalReceived=final;textRef.current=value.slice(0,4000);setPulse(n=>n+1);if(!final)watchRecognition(25000,"La reconnaissance n’a pas finalisé vos paroles. Réessayez.");}},
      onListening:()=>{if(current()){setPhase("listening");watchRecognition(30000,"Aucune parole finale détectée. Réactivez le micro.");}},
      onLevel:(v:number)=>{if(current())setLevel(v);},
      onError:(message:string)=>{if(current()){setNotice(message);const failed=recognition.current;finish(false);try{if(failed?.cancel)failed.cancel();else failed?.stop();}catch{/* already ended */}}},
      onEnd:()=>{if(current()&&!finalReceived&&running.current&&!mutedRef.current)setNotice("Aucune parole finale détectée. Réactivez le micro.");finish();},
    };
    // Some mobile browsers expose recognition but never fire onstart/onend.
    // Avoid a permanent false listening state or an orphaned microphone.
    function watchRecognition(ms:number,message:string) {
      stopTimer();deadline.current=window.setTimeout(()=>{if(current())handlers.onError(message);},ms);
    }
    watchRecognition(45000,"Le microphone n’a pas confirmé le démarrage. Vérifiez son autorisation et réessayez.");
    try {
      let session:Session|null=null;
      if(native)session=startNativeSpeech(locale,handlers);
      else {
        const Ctor=speechRecognitionConstructor();
        if(Ctor){
          const reco=new Ctor();reco.lang=locale;reco.continuous=false;reco.interimResults=true;
          reco.onstart=handlers.onListening;
          reco.onresult=e=>{
            let transcript="",allFinal=e.results.length>0;
            for(let i=0;i<e.results.length;i++){transcript+=e.results[i][0].transcript;allFinal=allFinal&&e.results[i].isFinal;}
            handlers.onText(transcript,allFinal);
            // Safari peut ne pas émettre onend après avoir finalisé le texte.
            // La finalisation automatique remplace le bouton Terminer, sans
            // envoyer de résultat partiel ni garder le microphone ouvert.
            if(allFinal&&current()){
              try{reco.stop();}catch{/* recognition may already have ended */}
              if(current()){stopTimer();deadline.current=window.setTimeout(()=>{if(current()){const old=recognition.current;finish();try{old?.cancel?.();}catch{/* ended */}}},900);}
            }
          };
          reco.onerror=e=>handlers.onError(e.error==="not-allowed"||e.error==="service-not-allowed"?"Microphone refusé : vérifiez son autorisation dans votre navigateur.":e.error==="no-speech"?"Aucune parole détectée.":"La reconnaissance vocale a été interrompue.");
          reco.onend=handlers.onEnd;
          session={stop:()=>reco.stop(),cancel:()=>reco.abort()};reco.start();
        }
      }
      if(!session){finish(false);setNotice("La reconnaissance vocale n’a pas démarré.");return;}
      if(ended){if(session.cancel)session.cancel();else session.stop();return;}
      recognition.current=session;
    } catch { finish(false);setNotice("La reconnaissance vocale n’a pas démarré."); }
  }
  listenRef.current=listen;
  function cancelListening() {
    pauseSession();sequence.current++;stopTimer();stopRecognition();setLevel(0);textRef.current="";setPhase("ready");
  }
  function startHandsFree(){
    if(installed&&!hasConsent()){setPermissionChoice(true);return;}
    if(!canListen||blockedRef.current||locked.current||!canSpeak||document.hidden)return;
    if(!hasConsent()){
      const next={...preferencesRef.current,autoSend:true};
      preferencesRef.current=next;setPreferences(next);writeTurnVoicePreferences(next,ownerId);
    }
    mutedRef.current=false;setMuted(false);running.current=true;setSessionStarted(true);listen();
  }
  // L’ouverture bleue constitue l’action utilisateur de cette nouvelle session.
  // Une préférence explicite préexistante autorise une seule tentative de
  // démarrage ; aucune réouverture automatique après refus ou arrière-plan.
  const resumeOnOpen=useRef(preferences.autoSend);
  function approvePermission(always:boolean){
    primeInstalledSpeechOutput();
    onceConsent.current=!always;
    if(always){const next={...preferencesRef.current,autoSend:true};preferencesRef.current=next;setPreferences(next);writeTurnVoicePreferences(next,ownerId);}
    setPermissionChoice(false);
    if(canListen&&canSpeak&&!blockedRef.current){resumeOnOpen.current=false;startHandsFree();}
    else if(canListen){resumeOnOpen.current=true;}
  }
  useEffect(()=>{
    if(resumeOnOpen.current&&canListen&&canSpeak&&!blocked&&!settings){
      resumeOnOpen.current=false;startHandsFree();
    }
  },[canListen,canSpeak,blocked,settings]);
  function toggleMic(){
    if(!sessionStarted){primeInstalledSpeechOutput();startHandsFree();return;}
    if(!mutedRef.current){
      mutedRef.current=true;setMuted(true);stopResume();
      if(recognition.current)cancelListening();
      return;
    }
    mutedRef.current=false;setMuted(false);running.current=true;setSessionStarted(true);
    if(!activePlayback.current&&!locked.current)listen();
  }
  async function send() {
    const q=textRef.current.trim();
    if(q.length<2||locked.current||blockedRef.current||recognition.current||!running.current||mutedRef.current||!hasConsent()){pauseSession();setPhase("ready");return;}
    locked.current=true;const generation=++sequence.current;setNotice("");setPhase("waiting");
    try {
      const r=await onTurn(q);
      if(!mounted.current||generation!==sequence.current)return;
      if(!r?.ok){pauseSession();setNotice(r?.motifPublic||"La réponse n’est pas disponible.");textRef.current="";setPhase("ready");return;}
      textRef.current="";playReply(r.reponse,generation,!!selectedVoice&&iosFallbackVoice.current===selectedVoice.voiceURI);
    } catch {if(mounted.current&&generation===sequence.current){pauseSession();textRef.current="";setNotice("La demande n’a pas abouti.");setPhase("ready");}}
    finally{if(mounted.current&&generation===sequence.current)locked.current=false;}
  }
  const listening=phase==="listening"||phase==="permission";
  const busy=phase==="waiting"||blocked;
  return createPortal(<section ref={dialog} className="alhud-turn-voice" data-theme={theme} data-phase={phase} data-installed={installed||undefined}
    role="dialog" aria-modal="true" aria-label="Conversation vocale par tours" onKeyDown={e=>{
      if(e.key==="Escape"){e.preventDefault();close();}
      if(e.key==="Tab"){const all=Array.from(dialog.current?.querySelectorAll<HTMLElement>("button:not([disabled]), select:not([disabled]), input:not([disabled]), textarea:not([disabled]), a[href]")??[]).filter(el=>el.getClientRects().length);if(!all.length)return;const first=all[0],last=all.at(-1)!;if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}
    }}>
    <header className="alhud-turn-head">
      <button ref={closeButton} type="button" aria-label="Fermer la conversation vocale" onClick={close}><X/></button>
      <div><small>{installed?"Conversation vocale":"Conversation vocale par tours"}</small></div>
      <button type="button" aria-label="Réglages de conversation vocale" aria-expanded={settings} onClick={()=>setSettings(v=>!v)}><Settings2/></button>
    </header>
    {settings&&<section className="alhud-turn-settings" aria-label="Réglages vocaux">
      <label className="alhud-turn-search">Rechercher une langue ou région<input type="search" aria-label="Rechercher une langue vocale" value={languageSearch} onChange={e=>setLanguageSearch(e.target.value)} placeholder="Français, Wolof, English…"/></label>
      <label>Langue<select aria-label="Langue" value={language} disabled={listening||busy||phase==="speaking"||phase==="starting"} onChange={e=>{change("language",e.target.value);setLanguageSearch("");}}><option value="auto">Automatique</option>{visibleChoices.map(l=><option key={l.id} value={l.id}>{l.label}</option>)}</select></label>
      <label>Apparence<select aria-label="Apparence" value={theme} onChange={e=>change("theme",e.target.value as "normal"|"neige")}><option value="normal">Normal</option><option value="neige">Neige</option></select></label>
      <label className="alhud-turn-search">Rechercher une langue de lecture<input type="search" aria-label="Rechercher une langue de lecture" value={voiceLanguageSearch} onChange={e=>setVoiceLanguageSearch(e.target.value)} placeholder="Français, Wolof, العربية…"/></label>
      <label>Langue de lecture<select aria-label="Langue de lecture" value={voiceLanguage} disabled={listening||busy||phase==="speaking"||phase==="starting"} onChange={e=>{change("voiceLanguage",e.target.value);setVoiceLanguageSearch("");setVoiceSearch("");}}><option value="auto">Automatique (langue de conversation)</option>{visibleVoiceLanguages.map(l=><option key={l.id} value={l.id}>{l.label}{availableVoiceBases.has(l.id.split("-")[0].toLowerCase())?" · voix disponible":""}</option>)}</select></label>
      <label>Rechercher une voix<input type="search" aria-label="Rechercher une voix locale" value={voiceSearch} onChange={e=>setVoiceSearch(e.target.value)} placeholder="Nom, langue, accent…"/></label>
      <label className="alhud-turn-search">Voix locale<select aria-label="Voix locale" value={compatibleVoices.some(v=>v.name===voiceName)?voiceName:""} disabled={!compatibleVoices.length||busy||phase==="speaking"||phase==="starting"} onChange={e=>change("voiceName",e.target.value)}><option value="">Automatique</option>{visibleVoices.map(v=><option key={v.voiceURI+v.lang} value={v.name}>{v.name} ({v.lang}){v.default?" · système":""}</option>)}</select></label>
      {selectedVoice&&<div className="alhud-turn-voice-preview">
        <p role="status">{compatibleVoices.length} {compatibleVoices.length===1?"voix locale disponible":"voix locales disponibles"} · {selectedVoice.name}{hasLocalVoiceQualityLabel(selectedVoice)?" · qualité améliorée indiquée par l’appareil":""}{iosFallbackVoice.current===selectedVoice.voiceURI?" · voix système de secours utilisée pendant cette conversation":""}</p>
        <button type="button" disabled={phase!=="ready"||busy||!canSpeak} onClick={previewVoice}>Écouter cette voix</button>
        {!compatibleVoices.some(hasLocalVoiceQualityLabel)&&<p>Les voix sont fournies par votre appareil. Sur iPhone et iPad, ouvrez Réglages › Accessibilité › Contenu énoncé (ou Lecture et énonciation) › Voix pour télécharger une voix améliorée si elle est proposée. Sur Android, consultez les réglages de synthèse vocale.</p>}
      </div>}
      {!!allVoices.length&&<>{([["Vitesse",rate,"rate",.5,1.5],["Hauteur",pitch,"pitch",.5,1.5],["Volume",volume,"volume",0,1]] as const).map(([label,value,key,min,max])=><label key={label}>{label}<input type="range" aria-label={label} min={min} max={max} step=".1" value={value} onChange={e=>change(key,Number(e.target.value))}/></label>)}</>}
      {!canSpeak&&<p role="status">{voiceUnavailable}</p>}
      <p>Conversation par tours mains libres (pas de duplex temps réel). Après autorisation, seul le texte final est envoyé automatiquement et la réponse est lue à voix haute. La réponse utilise uniquement une voix locale compatible de votre appareil. Les langues de conversation et de lecture sont indépendantes ; seules les voix réellement installées sont proposées. Le choix de voix change la prononciation, pas la traduction. La reconnaissance du navigateur peut utiliser son propre service distant ; Android demande l’accord natif adapté. MKA.P-MS reçoit le texte de vos paroles, pas le flux audio.</p>
      <label className="alhud-turn-auto"><input type="checkbox" checked={autoSend} disabled={listening||busy} onChange={e=>{change("autoSend",e.target.checked);if(!e.target.checked){onceConsent.current=false;resumeOnOpen.current=false;pauseSession();if(recognition.current)cancelListening();if(installed)setPermissionChoice(true);}}}/> Autoriser l’envoi automatique du texte final de mes paroles (désactivé par défaut)</label>
      <p>Le choix est mémorisé pour cet espace. Désactivez-le à tout moment. Le micro ne démarre que sur votre action ; les autorisations du système restent sous votre contrôle. La respiration visuelle est décorative. Les pulsations réagissent aux événements vocaux disponibles, pas à un niveau sonore inventé.</p>
      {native&&<button type="button" disabled={listening||busy} onClick={async()=>{try{await resetNativeSpeechConsent();setNotice("Choix de dictée Android réinitialisé.");}catch{setNotice("La réinitialisation native n’est pas disponible dans cette version. Vous pouvez révoquer le micro dans les réglages Android.");}}}>Réinitialiser mes choix de dictée Android</button>}
      {onVoiceSettings&&<button type="button" onClick={()=>{close();onVoiceSettings();}}>Autres réglages du compte</button>}
    </section>}
    {installed&&permissionChoice&&!settings&&canListen&&canSpeak&&<section className="alhud-turn-permission" aria-label="Autorisation du microphone" data-testid="turn-voice-permission">
      <strong>Autoriser le microphone ?</strong><p>Vos paroles finales sont envoyées à AL-HUDHUD·M pour répondre à voix haute.</p>
      <button type="button" onClick={()=>approvePermission(false)}>Autoriser cette conversation</button>
      <button type="button" onClick={()=>approvePermission(true)}>Toujours autoriser</button>
      <button type="button" onClick={()=>{onceConsent.current=false;close();}}>Ne pas autoriser</button>
    </section>}
    <main className="alhud-turn-stage">
      <div className="alhud-turn-orb" style={{"--alhud-local-level":phase==="listening"?level:0} as CSSProperties} aria-hidden="true"><span key={pulse} data-pulse={pulse>0}/><i/><b/></div>
      <p className="alhud-turn-status" role="status">{installed?stateText[phase]:phase==="ready"?"":phase==="permission"?"Connexion…":"En ligne"}</p>
      {!canListen&&<p role="alert">{nativeMissing?"Le module microphone Android n’est pas disponible dans cette version. Ouvrez AL-HUDHUD·M dans le navigateur ou continuez à écrire.":"La reconnaissance vocale n’est pas disponible sur ce navigateur."}</p>}
      {notice&&<p role="alert" className="alhud-turn-notice">{notice}</p>}
      {retryAvailable&&!settings&&<button type="button" className="alhud-turn-audio-retry" onClick={retryReply}>Réécouter la réponse</button>}
      {!installed&&!sessionStarted&&!autoSend&&canListen&&canSpeak&&<p id="alhud-turn-consent" className="alhud-turn-explainer">En activant le micro, vos paroles finales seront envoyées automatiquement et les réponses seront lues à voix haute.</p>}
      {!settings&&!canSpeak&&canListen&&phase==="ready"&&<p role="status">{voiceUnavailable}</p>}
    </main>
    <footer className="alhud-turn-controls">
      <button type="button" aria-pressed={muted} aria-describedby={!installed&&!sessionStarted&&!autoSend&&canListen&&canSpeak?"alhud-turn-consent":undefined} aria-label={!sessionStarted?(muted?"Réactiver le microphone":"Activer la conversation vocale"):muted?"Réactiver le microphone":"Couper le microphone"} disabled={!sessionStarted&&(!canListen||busy||!canSpeak)} onClick={toggleMic}>{muted?<MicOff/>:<Mic/>}</button>
      <button type="button" className="alhud-turn-end" aria-label="Raccrocher" onClick={close}><X/></button>
    </footer>
  </section>, document.body);
}
