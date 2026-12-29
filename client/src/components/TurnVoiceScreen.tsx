import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { AudioLines, Mic, MicOff, Send, Settings2, Square, X } from "lucide-react";
import { type VoiceLanguage } from "../lib/voicePreferences";
import { chooseLocalVoice, localeChoices, localVoiceOptions, readTurnVoicePreferences, writeTurnVoicePreferences, type TurnVoicePreferences } from "../lib/standaloneVoicePreferences";
import { useInterfaceLanguage } from "../lib/interfaceLanguage";
import { nativeSpeechAvailable, nativeSpeechExpected, startNativeSpeech, resetNativeSpeechConsent } from "../lib/nativeSpeech";
import { speechRecognitionConstructor } from "../lib/speech";
import { preferredRecognitionLocale } from "../lib/interfaceLanguage";
import "./turnVoiceScreen.css";

type Reply = { ok: boolean; reponse: string; motifPublic?: string };
type Phase = "ready" | "permission" | "listening" | "finishing" | "review" | "waiting" | "starting" | "speaking";
type Session = { stop: () => void; cancel?: () => void };
const stateText: Record<Phase, string> = {
  ready: "", permission: "Ouverture du microphone…",
  listening: "Je vous écoute…", finishing: "Finalisation…", review: "Relisez votre message",
  waiting: "Préparation de la réponse…", starting: "Ouverture de la lecture…", speaking: "Je vous réponds…",
};

/** Conversation par tours : pas de session WebRTC, de clé ni de service vocal supplémentaire.
 * Le texte validé utilise exclusivement le moteur conversationnel du parent. */
export function TurnVoiceScreen({ initialLanguage, ownerId, blocked, onTurn, onClose, onVoiceSettings }: {
  initialLanguage: VoiceLanguage; ownerId?:number|null; blocked: boolean; onTurn: (text: string) => Promise<Reply | undefined>;
  onClose: () => void; onVoiceSettings?: () => void;
}) {
  const [preferences,setPreferences]=useState(()=>readTurnVoicePreferences(initialLanguage,ownerId));
  const {language,theme,voiceName,rate,pitch,volume,autoSend}=preferences;
  const change=<K extends keyof TurnVoicePreferences>(key:K,value:TurnVoicePreferences[K])=>{if(settings){const next={...preferences,[key]:value};setPreferences(next);writeTurnVoicePreferences(next,ownerId);}};
  const interfaceLanguage=useInterfaceLanguage();
  const [languageSearch,setLanguageSearch]=useState("");
  const [phase, setPhase] = useState<Phase>("ready");
  const [muted, setMuted] = useState(false);
  const [text, setText] = useState("");
  const [answer, setAnswer] = useState("");
  const [notice, setNotice] = useState("");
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
  const activeUtterance = useRef<SpeechSynthesisUtterance | null>(null);
  const mounted = useRef(true), sequence = useRef(0), locked = useRef(false), textRef = useRef("");
  const deadline = useRef<number | null>(null);
  const stopTimer = () => { if (deadline.current !== null) window.clearTimeout(deadline.current); deadline.current = null; };
  function stopRecognition() {
    const current = recognition.current; recognition.current = null;
    try { if (current?.cancel) current.cancel(); else current?.stop(); } catch { /* recognition already ended */ }
  }
  function stopPlayback() {
    if (!activeUtterance.current) return;
    activeUtterance.current = null;
    try { synth?.cancel(); } catch { /* synthesis already ended */ }
  }
  function close() {
    sequence.current++; stopTimer(); stopRecognition(); stopPlayback(); onClose();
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
    if(synth?.speaking||synth?.pending)synth.cancel();
    const update = () => setVoices(localVoiceOptions(synth?.getVoices() ?? []));
    update(); synth?.addEventListener("voiceschanged", update);
    const hide = () => { if (document.hidden) {
      sequence.current++; stopTimer(); stopRecognition(); stopPlayback(); locked.current=false;
      setPhase(textRef.current.trim() ? "review" : "ready");
      setNotice("Microphone et lecture arrêtés lorsque cet écran quitte le premier plan.");
    }};
    document.addEventListener("visibilitychange", hide);
    return () => {
      mounted.current = false; sequence.current++; stopTimer(); stopRecognition(); stopPlayback();
      synth?.removeEventListener("voiceschanged", update); document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("resize",measure);viewport?.removeEventListener("resize",measure);viewport?.removeEventListener("scroll",measure);
      background.forEach((el,i)=>{el.inert=prior[i];});
      if (previous?.isConnected) previous.focus({preventScroll:true});
    };
  }, []);
  const locale = language === "auto" ? preferredRecognitionLocale() : language;
  const selectedVoice = chooseLocalVoice(voices,locale,voiceName);
  const compatibleVoices=voices.filter(v=>v.lang.split("-")[0].toLowerCase()===locale.split("-")[0].toLowerCase());
  const choices=localeChoices(voices,language,interfaceLanguage);
  const normalize=(s:string)=>s.normalize("NFD").replace(/\p{M}/gu,"").toLocaleLowerCase();
  const visibleChoices=choices.filter(v=>v.id===language||normalize(v.label).includes(normalize(languageSearch.trim())));
  function playReply(reply: string, generation: number) {
    if (!synth || !selectedVoice || typeof SpeechSynthesisUtterance === "undefined") {
      setPhase("ready"); setNotice("Aucune voix locale compatible n’est disponible. La réponse écrite est conservée dans la conversation."); return;
    }
    const u = new SpeechSynthesisUtterance(reply);
    u.voice=selectedVoice; u.lang=selectedVoice.lang;u.rate=rate;u.pitch=pitch;u.volume=volume;
    activeUtterance.current=u; setPhase("starting");
    const current = () => mounted.current && sequence.current===generation && activeUtterance.current===u;
    u.onstart=()=>{if(current()){stopTimer();setPhase("speaking");setPulse(n=>n+1);}};
    u.onboundary=()=>{if(current())setPulse(n=>n+1);};
    u.onend=()=>{if(current()){stopTimer();activeUtterance.current=null;setPhase("ready");}};
    u.onerror=()=>{if(current()){stopTimer();activeUtterance.current=null;setPhase("ready");setNotice("La lecture locale a été interrompue. La réponse écrite est disponible.");}};
    // Do not mistake a queued/unsupported utterance for actual audio output.
    deadline.current=window.setTimeout(()=>{if(current()){stopPlayback();setPhase("ready");setNotice("La lecture locale n’a pas démarré. Vous pouvez lire la réponse écrite.");}},8000);
    try { synth.speak(u); } catch { stopTimer();stopPlayback();setPhase("ready");setNotice("La lecture locale ne fonctionne pas sur cet appareil."); }
  }
  function listen() {
    if (!canListen || muted || blocked || locked.current || recognition.current) return;
    const generation=++sequence.current;
    stopTimer();stopPlayback();setNotice("");textRef.current="";setText("");
    setPhase("permission");
    let ended=false, finalReceived=false;
    const current=()=>mounted.current&&sequence.current===generation&&!ended;
    const finish=(maySend=true)=>{if(!current())return;ended=true;stopTimer();recognition.current=null;setLevel(0);setPhase(textRef.current.trim()?"review":"ready");if(maySend&&autoSend&&finalReceived&&textRef.current.trim().length>=2)void send();};
    const handlers={
      onText:(value:string,final=true)=>{if(current()){finalReceived=final;textRef.current=value.slice(0,4000);setText(textRef.current);setPulse(n=>n+1);}},
      onListening:()=>{if(current())setPhase("listening");},
      onLevel:(v:number)=>{if(current())setLevel(v);},
      onError:(message:string)=>{if(current()){setNotice(message);const failed=recognition.current;finish(false);try{if(failed?.cancel)failed.cancel();else failed?.stop();}catch{/* already ended */}}},
      onEnd:()=>finish(),
    };
    try {
      let session:Session|null=null;
      if(native)session=startNativeSpeech(locale,handlers);
      else {
        const Ctor=speechRecognitionConstructor();
        if(Ctor){
          const reco=new Ctor();reco.lang=locale;reco.continuous=false;reco.interimResults=true;
          reco.onstart=()=>{if(current())setPhase("listening");};
          reco.onresult=e=>{
            let transcript="",allFinal=e.results.length>0;
            for(let i=0;i<e.results.length;i++){transcript+=e.results[i][0].transcript;allFinal=allFinal&&e.results[i].isFinal;}
            handlers.onText(transcript,allFinal);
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
  function finishListening() {
    if(!recognition.current)return;
    setPhase("finishing");
    try{recognition.current.stop();if(recognition.current)deadline.current=window.setTimeout(()=>{if(recognition.current){cancelListening();setNotice("La reconnaissance ne s’est pas terminée. Vérifiez le texte disponible.");}},15000);}catch{cancelListening();}
  }
  function cancelListening() {
    sequence.current++;stopTimer();stopRecognition();setLevel(0);setPhase(textRef.current.trim()?"review":"ready");
  }
  async function send() {
    const q=textRef.current.trim();
    if(q.length<2||locked.current||blocked||recognition.current)return;
    locked.current=true;const generation=++sequence.current;setNotice("");setPhase("waiting");
    try {
      const r=await onTurn(q);
      if(!mounted.current||generation!==sequence.current)return;
      if(!r?.ok){setNotice(r?.motifPublic||"La réponse n’est pas disponible. Votre texte est conservé.");setPhase("review");return;}
      setAnswer(r.reponse);textRef.current="";setText("");playReply(r.reponse,generation);
    } catch {if(mounted.current&&generation===sequence.current){setNotice("La demande n’a pas abouti. Votre texte est conservé.");setPhase("review");}}
    finally{if(mounted.current&&generation===sequence.current)locked.current=false;}
  }
  const listening=phase==="listening"||phase==="permission"||phase==="finishing";
  const busy=phase==="waiting"||blocked;
  return createPortal(<section ref={dialog} className="alhud-turn-voice" data-theme={theme} data-phase={phase}
    role="dialog" aria-modal="true" aria-label="Conversation vocale par tours" onKeyDown={e=>{
      if(e.key==="Escape"){e.preventDefault();close();}
      if(e.key==="Tab"){const all=Array.from(dialog.current?.querySelectorAll<HTMLElement>("button:not([disabled]), select:not([disabled]), input:not([disabled]), textarea:not([disabled]), a[href]")??[]).filter(el=>el.getClientRects().length);if(!all.length)return;const first=all[0],last=all.at(-1)!;if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}
    }}>
    <header className="alhud-turn-head">
      <button ref={closeButton} type="button" aria-label="Fermer la conversation vocale" onClick={close}><X/></button>
      <div><strong>AL-HUDHUD·M</strong><small>Conversation vocale par tours</small></div>
      <button type="button" aria-label="Réglages de conversation vocale" aria-expanded={settings} onClick={()=>setSettings(v=>!v)}><Settings2/></button>
    </header>
    {settings&&<section className="alhud-turn-settings" aria-label="Réglages vocaux">
      <label className="alhud-turn-search">Rechercher une langue ou région<input type="search" aria-label="Rechercher une langue vocale" value={languageSearch} onChange={e=>setLanguageSearch(e.target.value)} placeholder="Français, Wolof, English…"/></label>
      <label>Langue<select aria-label="Langue" value={language} disabled={listening||busy} onChange={e=>{change("language",e.target.value);setLanguageSearch("");}}><option value="auto">Automatique</option>{visibleChoices.map(l=><option key={l.id} value={l.id}>{l.label}</option>)}</select></label>
      <label>Apparence<select aria-label="Apparence" value={theme} onChange={e=>change("theme",e.target.value as "normal"|"neige")}><option value="normal">Normal</option><option value="neige">Neige</option></select></label>
      <label>Voix locale<select aria-label="Voix locale" value={compatibleVoices.some(v=>v.name===voiceName)?voiceName:""} disabled={!compatibleVoices.length||busy||phase==="speaking"||phase==="starting"} onChange={e=>change("voiceName",e.target.value)}><option value="">Automatique</option>{compatibleVoices.map(v=><option key={v.name+v.lang} value={v.name}>{v.name} ({v.lang})</option>)}</select></label>
      {!!voices.length&&<>{([["Vitesse",rate,"rate",.5,1.5],["Hauteur",pitch,"pitch",.5,1.5],["Volume",volume,"volume",0,1]] as const).map(([label,value,key,min,max])=><label key={label}>{label}<input type="range" aria-label={label} min={min} max={max} step=".1" value={value} onChange={e=>change(key,Number(e.target.value))}/></label>)}</>}
      {!selectedVoice&&<p>Aucune voix locale compatible. La lecture audio n’est pas disponible ; les réponses restent écrites.</p>}
      <p>Conversation par tours : parlez, puis envoyez le texte. La réponse utilise uniquement une voix locale compatible de votre appareil. La liste de langues exprime votre préférence ; la reconnaissance et les voix disponibles dépendent du système. La reconnaissance du navigateur peut utiliser son propre service distant ; Android demande l’accord natif adapté. MKA.P-MS reçoit le texte de vos paroles, pas le flux audio.</p>
      <label className="alhud-turn-auto"><input type="checkbox" checked={autoSend} disabled={listening||busy} onChange={e=>change("autoSend",e.target.checked)}/> Autoriser l’envoi automatique du texte final de mes paroles (désactivé par défaut)</label>
      <p>Le choix est mémorisé pour cet espace. Désactivez-le à tout moment. Le micro ne démarre que sur votre action ; les autorisations du système restent sous votre contrôle. Les mouvements réagissent aux événements vocaux disponibles, pas à un niveau sonore inventé.</p>
      {native&&<button type="button" disabled={listening||busy} onClick={async()=>{try{await resetNativeSpeechConsent();setNotice("Choix de dictée Android réinitialisé.");}catch{setNotice("La réinitialisation native n’est pas disponible dans cette version. Vous pouvez révoquer le micro dans les réglages Android.");}}}>Réinitialiser mes choix de dictée Android</button>}
      {onVoiceSettings&&<button type="button" onClick={()=>{close();onVoiceSettings();}}>Autres réglages du compte</button>}
    </section>}
    <main className="alhud-turn-stage">
      <div className="alhud-turn-orb" style={{"--alhud-local-level":phase==="listening"?level:0} as CSSProperties} aria-hidden="true"><span key={pulse} data-pulse={pulse>0}/><i/><b/></div>
      <p className="alhud-turn-status" role="status">{stateText[phase]}</p>
      {!canListen&&<p role="alert">{nativeMissing?"Le module microphone Android n’est pas disponible dans cette version. Ouvrez AL-HUDHUD·M dans le navigateur ou continuez à écrire.":"La reconnaissance vocale n’est pas disponible sur ce navigateur."}</p>}
      {notice&&<p role="alert" className="alhud-turn-notice">{notice}</p>}
      {(phase==="review"||text)&&<label className="alhud-turn-review">Message reconnu<textarea aria-label="Message vocal à vérifier" value={text} readOnly={listening||busy} onChange={e=>{textRef.current=e.target.value.slice(0,4000);setText(textRef.current);}} maxLength={4000}/></label>}
      {answer&&<details className="alhud-turn-answer"><summary>Dernière réponse écrite</summary><p>{answer}</p></details>}
    </main>
    <footer className="alhud-turn-controls">
      <button type="button" aria-pressed={muted} aria-label={muted?"Réactiver le microphone":"Couper le microphone"} onClick={()=>{if(!muted&&listening)cancelListening();setMuted(v=>!v);}}>{muted?<MicOff/>:<Mic/>}</button>
      {listening?<button type="button" className="alhud-turn-primary" onClick={finishListening} disabled={phase==="finishing"}><Square/> Terminer</button>:phase==="review"||text?<button type="button" className="alhud-turn-primary" disabled={text.trim().length<2||busy} onClick={()=>void send()}><Send/> Envoyer</button>:<button type="button" className="alhud-turn-primary" disabled={!canListen||muted||busy} onClick={listen}><AudioLines/> {phase==="speaking"||phase==="starting"?"Interrompre et parler":"Parler"}</button>}
      {(phase==="speaking"||phase==="starting")&&<button type="button" aria-label="Arrêter la lecture" onClick={()=>{sequence.current++;stopTimer();stopPlayback();setPhase("ready");}}><Square/></button>}
      <button type="button" className="alhud-turn-end" aria-label="Terminer la conversation vocale" onClick={close}><X/></button>
    </footer>
  </section>, document.body);
}
