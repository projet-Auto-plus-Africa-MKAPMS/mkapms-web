import {useEffect,useRef,useState,type CSSProperties,type ReactNode} from "react";
import {createPortal} from "react-dom";
import {Mic,MicOff,Settings2,X} from "lucide-react";
import {prepareStandaloneVoiceGesture,type RealAudioLevel} from "../../src/lib/standaloneVoiceMedia/controller";
import {sameVoiceThread,startDirectVoiceSession,validVoiceThread,type DirectVoiceControl,type DirectVoiceDependencies,type DirectVoicePhase,type VoiceThread} from "../../src/lib/standaloneVoiceMedia/directSession";
import {validVoiceNoticeVersion,type DirectVoiceConsentMemory} from "../../src/lib/standaloneVoiceMedia/consent";
import "./standaloneDirectVoiceTarget.css";

/** INACTIVE target shell. No production import, route or entitlement/session
 * factory. Test harness only, until runtime/adapter/real device/privacy contract
 * can actually satisfy the request. The existing per-turn UI remains honest.
 */
type TargetOptions=Readonly<{
  thread:VoiceThread;
  authority:AbortSignal;
  dependencies:DirectVoiceDependencies;
  consentMemory:DirectVoiceConsentMemory;
  noticeVersion:string;
  /** Reviewed deployment-specific processing disclosure, not a generic promise.
   * Future activation must supply the actual processor/retention terms. */
  disclosure:string;
}>;
type TargetPhase=DirectVoicePhase|"consent";
const silence={capture:0,output:0};

/** The existing conversation toolbar invokes open directly in the real blue
 * button click. No extra entry button, no speech-to-text/send step. No mutation
 * of the text composer or work lifecycle from this hook. */
export function useStandaloneDirectVoiceTarget(options:TargetOptions):Readonly<{open():void;dialog:ReactNode;close():void}>{
  const latest=useRef(options);latest.current=options;
  const [visible,setVisible]=useState(false),[phase,setPhase]=useState<TargetPhase>("consent"),[level,setLevel]=useState<RealAudioLevel>(silence);
  const control=useRef<DirectVoiceControl|null>(null),origin=useRef<VoiceThread|null>(null),generation=useRef(0),volume=useRef(1);
  const scope=useRef<Readonly<{authority:AbortSignal;noticeVersion:string;disclosure:string}>|null>(null),mounted=useRef(true);
  const close=()=>{
    generation.current++;const c=control.current;control.current=null;origin.current=null;scope.current=null;c?.close();
    setVisible(false);setLevel(silence);
  };
  useEffect(()=>{
    // Changing account, thread or authority must stop capture, not move the
    // session to a different chat. The immutable origin is checked per event.
    const bound=scope.current;
    if(origin.current&&(!bound||!sameVoiceThread(origin.current,options.thread)||options.authority.aborted||bound.authority!==options.authority||
       bound.noticeVersion!==options.noticeVersion||bound.disclosure!==options.disclosure))close();
  },[options.thread,options.authority,options.noticeVersion,options.disclosure]);
  useEffect(()=>{
    const abort=()=>{if(origin.current)close();};
    options.authority.addEventListener("abort",abort,{once:true});
    return()=>options.authority.removeEventListener("abort",abort);
  },[options.authority]);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;generation.current++;control.current?.close();control.current=null;origin.current=null;scope.current=null;};},[]);
  const start=(remember:boolean)=>{
    const current=latest.current,t=origin.current,originalScope=scope.current;
    if(!t||!originalScope||control.current||!sameVoiceThread(t,current.thread)||current.authority.aborted||originalScope.authority!==current.authority||
       originalScope.noticeVersion!==current.noticeVersion||originalScope.disclosure!==current.disclosure||!validVoiceNoticeVersion(current.noticeVersion)||typeof current.disclosure!=="string"||!current.disclosure.trim())return;
    const isCurrent=(candidate:VoiceThread)=>{
      const v=latest.current;
      return mounted.current&&sameVoiceThread(t,candidate)&&sameVoiceThread(t,v.thread)&&v.authority===originalScope.authority&&!v.authority.aborted&&
        v.noticeVersion===originalScope.noticeVersion&&v.disclosure===originalScope.disclosure&&v.dependencies.isCurrent(t);
    };
    let gesture;
    try{gesture=prepareStandaloneVoiceGesture();}catch{setPhase("failed");return;}
    if(remember)current.consentMemory.remember(t,current.noticeVersion);
    const id=++generation.current;
    setPhase("connecting");setLevel(silence);
    let endedSynchronously=false;
    try{
      const c=startDirectVoiceSession({
        thread:t,consent:true,gesture,dependencies:{
          open(thread,signal){if(!isCurrent(thread))return Promise.reject(Error("VOICE_THREAD"));return latest.current.dependencies.open(thread,signal);},
          isCurrent,
          projectFinal(event){return isCurrent(event.thread)&&latest.current.dependencies.projectFinal(event);},
          restoreThread(thread){if(isCurrent(thread))latest.current.dependencies.restoreThread(thread);},
          onSetupFault(code){if(isCurrent(t))latest.current.dependencies.onSetupFault?.(code);},
        },authority:current.authority,
        onPhase(p){if(id===generation.current){setPhase(p);if(p==="active")control.current?.volume(volume.current);if(p==="failed"||p==="closed"){endedSynchronously=true;control.current=null;setLevel(silence);}}},
        onLevel(v){if(id===generation.current)setLevel(v);},
      });
      // start can refuse synchronously; do not retain a closed controller.
      if(id===generation.current&&!endedSynchronously)control.current=c;
    }catch{gesture.close();setPhase("failed");}
  };
  const open=()=>{
    const current=latest.current;
    try{if(origin.current||!validVoiceThread(current.thread)||current.authority.aborted||!validVoiceNoticeVersion(current.noticeVersion)||typeof current.disclosure!=="string"||!current.disclosure.trim()||current.disclosure.length>10000||!current.dependencies.isCurrent(current.thread))return;}catch{return;}
    origin.current=Object.freeze({...current.thread});scope.current=Object.freeze({authority:current.authority,noticeVersion:current.noticeVersion,disclosure:current.disclosure});setVisible(true);setLevel(silence);
    if(current.consentMemory.read(origin.current,current.noticeVersion))start(false);
    else setPhase("consent"); // no session or device prompt before consent
  };
  return Object.freeze({open,close,dialog:visible&&origin.current? <DirectVoiceDialog
    phase={phase} level={level} disclosure={options.disclosure}
    guest={origin.current.kind==="guest"} onConsent={remember=>start(remember)} onClose={close}
    onMute={value=>control.current?.mute(value)}
    onVolume={value=>{volume.current=value;control.current?.volume(value);}} initialVolume={volume.current}
    onRevoke={()=>{const t=origin.current;if(t)latest.current.consentMemory.revoke(t,latest.current.noticeVersion);close();}}
  />:null});
}
function DirectVoiceDialog(props:Readonly<{
  phase:TargetPhase;level:RealAudioLevel;disclosure:string;guest:boolean;
  onConsent(remember:boolean):void;onClose():void;onMute(value:boolean):void;onVolume(value:number):void;initialVolume:number;onRevoke():void;
}>){
  const root=useRef<HTMLElement>(null),initialFocus=useRef<HTMLButtonElement>(null),[remember,setRemember]=useState(false);
  const [settings,setSettings]=useState(false),[theme,setTheme]=useState<"normal"|"neige">("normal"),[volume,setVolume]=useState(props.initialVolume);
  useEffect(()=>{
    const previous=document.activeElement as HTMLElement|null;
    const background=[...document.body.children].filter((e):e is HTMLElement=>e instanceof HTMLElement&&e!==root.current),prior=background.map(e=>e.inert);
    background.forEach(e=>{e.inert=true;});initialFocus.current?.focus();
    return()=>{background.forEach((e,i)=>{e.inert=prior[i];});if(previous?.isConnected)previous.focus({preventScroll:true});};
  },[]);
  useEffect(()=>{if(root.current&&!root.current.contains(document.activeElement))initialFocus.current?.focus();},[props.phase]);
  const live=props.phase==="active"||props.phase==="muted";
  const capture=live&&props.phase!=="muted"?Math.min(1,Math.max(0,props.level.capture)):0,output=live?Math.min(1,Math.max(0,props.level.output)):0;
  // Motion and radius depend solely on actual rendered WebAudio samples.
  const energy=Math.max(capture,output);
  const status=props.phase==="connecting"?"Connexion…":props.phase==="active"?(output>.015?"Je vous réponds…":"Je vous écoute…"):
    props.phase==="muted"?(output>.015?"Je vous réponds…":"Micro coupé"):props.phase==="failed"?"Communication indisponible":props.phase==="closed"?"Communication terminée":"";
  return createPortal(<section ref={root} className="alhud-direct-target" data-theme={theme} role="dialog" aria-modal="true" aria-label="Communication vocale"
    onKeyDown={e=>{if(e.key==="Escape"){e.preventDefault();props.onClose();}if(e.key==="Tab"){const all=Array.from(root.current?.querySelectorAll<HTMLElement>("button:not([disabled]),input:not([disabled]),select:not([disabled])")??[]).filter(el=>el.getClientRects().length);if(all.length&&e.shiftKey&&document.activeElement===all[0]){e.preventDefault();all.at(-1)?.focus();}else if(all.length&&!e.shiftKey&&document.activeElement===all.at(-1)){e.preventDefault();all[0].focus();}}}}>
    {props.phase==="consent"?<div className="alhud-direct-consent">
      <h2>Autoriser la communication vocale ?</h2><p>{props.disclosure}</p>
      <label><input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)}/> {props.guest?"Mémoriser pendant cette visite":"Mémoriser sur cet appareil"}</label>
      <div><button ref={initialFocus} type="button" onClick={()=>props.onConsent(remember)}>Autoriser</button><button type="button" onClick={props.onClose}>Annuler</button></div>
    </div>:<>
      <header><span>AL-HUDHUD·M</span><button ref={initialFocus} type="button" aria-label="Réglages de communication vocale" aria-expanded={settings} onClick={()=>setSettings(v=>!v)}><Settings2/></button></header>
      {settings&&<section aria-label="Réglages de communication" className="alhud-direct-settings">
        <label>Apparence<select aria-label="Apparence" value={theme} onChange={e=>setTheme(e.target.value as "normal"|"neige")}><option value="normal">Normal</option><option value="neige">Neige</option></select></label>
        <label>Volume<input aria-label="Volume" type="range" min="0" max="1" step=".1" value={volume} onChange={e=>{const v=Number(e.target.value);setVolume(v);props.onVolume(v);}}/></label>
        <button type="button" onClick={props.onRevoke}>Révoquer mon accord audio</button>
      </section>}
      <main>
        <div className="alhud-direct-orb" aria-hidden="true" data-energized={energy>.015} style={{"--direct-capture":capture,"--direct-output":output,"--direct-energy":energy} as CSSProperties}><span/><i/><b/></div>
        <p role="status">{status}</p>
      </main>
      <footer>
        <button type="button" aria-label={props.phase==="muted"?"Réactiver le microphone":"Couper le microphone"} aria-pressed={props.phase==="muted"} disabled={!live} onClick={()=>props.onMute(props.phase!=="muted")}>{props.phase==="muted"?<MicOff/>:<Mic/>}</button>
        <button type="button" className="alhud-direct-end" aria-label="Terminer la communication" onClick={props.onClose}><X/></button>
      </footer>
    </>}
  </section>,document.body);
}
