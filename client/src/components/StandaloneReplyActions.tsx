import {useEffect,useRef,useState,useId} from "react";
import {Check,Copy,Ellipsis,GitBranch,RotateCcw,Share2,Square,ThumbsDown,ThumbsUp,Volume2,Gauge} from "lucide-react";
import {chooseLocalVoice,localVoiceOptions,readTurnVoicePreferences} from "../lib/standaloneVoicePreferences";
import {preferredRecognitionLocale} from "../lib/interfaceLanguage";
import AIResponseReport, {type AIResponseReference} from "./AIResponseReport";

type Playback={utterance:SpeechSynthesisUtterance;stop:()=>void};
let current:Playback|null=null;
/** One active local utterance across standalone replies. No external audio service. */
export function StandaloneReplyActions({text,ownerId,enabled=true,receivedAt,onBranch,onRetry,onReflection,reportReference}:{
 text:string;ownerId?:number|null;enabled?:boolean;receivedAt?:string|Date;onBranch?:()=>void;onRetry?:()=>void;onReflection?:()=>void;reportReference?:AIResponseReference;
}){
 const [rating,setRating]=useState<"good"|"bad"|null>(null),[playback,setPlayback]=useState<"idle"|"starting"|"speaking">("idle");
 const [notice,setNotice]=useState(""),[copied,setCopied]=useState(false),[menu,setMenu]=useState(false),[ratingMenu,setRatingMenu]=useState(false),[voices,setVoices]=useState<SpeechSynthesisVoice[]>([]);
 const own=useRef<Playback|null>(null),root=useRef<HTMLDivElement>(null),menuButton=useRef<HTMLButtonElement>(null),ratingButton=useRef<HTMLButtonElement>(null),ratingGroup=useRef<HTMLElement>(null),mounted=useRef(true);
 const menuId=useId(),ratingId=useId();
 const synth=typeof window!=="undefined"&&"speechSynthesis" in window?window.speechSynthesis:null;
 const preferences=readTurnVoicePreferences("auto",ownerId),locale=preferences.language==="auto"?preferredRecognitionLocale():preferences.language;
 const voice=chooseLocalVoice(voices,locale,preferences.voiceName);
 const canShare=typeof navigator!=="undefined"&&typeof navigator.share==="function";
 useEffect(()=>{
  mounted.current=true;
  const refresh=()=>setVoices(localVoiceOptions(synth?.getVoices()??[]));refresh();synth?.addEventListener("voiceschanged",refresh);
  const hidden=()=>{if(document.hidden)own.current?.stop();};document.addEventListener("visibilitychange",hidden);
  return()=>{mounted.current=false;own.current?.stop();synth?.removeEventListener("voiceschanged",refresh);document.removeEventListener("visibilitychange",hidden);};
 },[synth]);
 useEffect(()=>{if(!enabled){own.current?.stop();setMenu(false);setRatingMenu(false);}},[enabled]);
 useEffect(()=>{
  if(!menu&&!ratingMenu)return;
  const outside=(e:PointerEvent)=>{const target=e.target as Node;if(!root.current?.contains(target)){setMenu(false);setRatingMenu(false);}else if(ratingMenu&&!ratingButton.current?.contains(target)&&!ratingGroup.current?.contains(target))setRatingMenu(false);};
  document.addEventListener("pointerdown",outside);return()=>document.removeEventListener("pointerdown",outside);
 },[menu,ratingMenu]);
 useEffect(()=>{if(!ratingMenu)return;const group=ratingGroup.current;if(!group)return;group.scrollIntoView({block:"nearest",inline:"nearest",behavior:"instant"});group.querySelector<HTMLButtonElement>("button[aria-pressed=true], button")?.focus({preventScroll:true});},[ratingMenu]);
 async function copy(fallback=false){
  if(!enabled)return;
  try{await navigator.clipboard.writeText(text);if(mounted.current){setCopied(true);setNotice(fallback?"Partage natif indisponible : texte copié.":"Réponse copiée.");window.setTimeout(()=>{if(mounted.current)setCopied(false);},1600);}}
  catch{if(mounted.current)setNotice("Copie indisponible. Sélectionnez le texte pour le copier manuellement.");}
 }
 async function share(){
  if(!enabled)return;
  if(!canShare){await copy(true);return;}
  try{await navigator.share({text});}
  catch(e){if(mounted.current&&!(e instanceof DOMException&&e.name==="AbortError"))setNotice("Partage indisponible. Vous pouvez copier cette réponse.");}
 }
 function speak(){
  if(!enabled)return;if(own.current){own.current.stop();return;}
  if(!synth||!voice||typeof SpeechSynthesisUtterance==="undefined"){setNotice("Aucune voix locale compatible disponible sur cet appareil.");return;}
  current?.stop();const utterance=new SpeechSynthesisUtterance(text);utterance.voice=voice;utterance.lang=voice.lang;utterance.rate=preferences.rate;utterance.pitch=preferences.pitch;utterance.volume=preferences.volume;
  let timer:number|undefined;
  const clear=()=>{if(timer!==undefined)window.clearTimeout(timer);if(own.current===session)own.current=null;if(current===session)current=null;if(mounted.current)setPlayback("idle");};
  const session:Playback={utterance,stop:()=>{const active=current===session;clear();if(active){try{synth.cancel();}catch{/* already ended */}}}};
  own.current=session;current=session;setPlayback("starting");setNotice("");
  utterance.onstart=()=>{if(own.current===session&&mounted.current){if(timer!==undefined)window.clearTimeout(timer);setPlayback("speaking");}};
  utterance.onend=()=>{if(own.current===session)clear();};
  utterance.onerror=()=>{if(own.current===session){clear();if(mounted.current)setNotice("Lecture interrompue ; la réponse écrite reste disponible.");}};
  timer=window.setTimeout(()=>{if(own.current===session){session.stop();setNotice("La lecture locale n’a pas démarré.");}},8000);
  try{synth.speak(utterance);}catch{session.stop();setNotice("Lecture locale indisponible.");}
 }
 const choose=(value:"good"|"bad")=>{const next=rating===value?null:value;setRating(next);setRatingMenu(false);ratingButton.current?.focus({preventScroll:true});setNotice(next?"Avis sélectionné sur cet écran uniquement (non transmis).":"Avis local retiré.");};
 const act=(fn:()=>void)=>{setMenu(false);fn();};
 const time=receivedAt?new Date(receivedAt):null;
 if(!text.trim())return null;
 return <div ref={root} className="alhud-reply-actions" onKeyDown={e=>{if(e.key==="Escape"&&ratingMenu){e.preventDefault();setRatingMenu(false);ratingButton.current?.focus({preventScroll:true});}else if(e.key==="Escape"&&menu){e.preventDefault();setMenu(false);menuButton.current?.focus();}}}>
  <div className="alhud-reply-toolbar" role="group" aria-label="Actions de cette réponse">
   <button type="button" disabled={!enabled} aria-label="Copier cette réponse" title="Copier" onClick={()=>void copy()}>{copied?<Check/>:<Copy/>}</button>
   <button ref={ratingButton} type="button" disabled={!enabled} aria-label="Évaluer cette réponse (avis local)" title={rating==="good"?"Bonne réponse · avis local":rating==="bad"?"Mauvaise réponse · avis local":"Évaluer · avis local"} aria-pressed={rating!==null} aria-expanded={ratingMenu} aria-controls={ratingMenu?ratingId:undefined} onPointerDown={e=>{if(e.pointerType!=="touch"&&e.button===0)e.preventDefault();}} onClick={()=>{setMenu(false);setRatingMenu(v=>!v);}}>{rating==="bad"?<ThumbsDown/>:<ThumbsUp/>}</button>
   <button type="button" disabled={!enabled} aria-label={playback!=="idle"?"Arrêter la lecture":"Écouter cette réponse"} title={playback!=="idle"?"Arrêter la lecture":voice?"Écouter":"Voix locale indisponible"} aria-pressed={playback==="speaking"} onClick={speak}>{playback!=="idle"?<Square/>:<Volume2/>}</button>
   <button type="button" disabled={!enabled} aria-label="Partager cette réponse" title={canShare?"Partager le texte":"Partager · copier le texte"} onClick={()=>void share()}><Share2/></button>
   <button ref={menuButton} type="button" disabled={!enabled} aria-label="Plus d’actions pour cette réponse" aria-expanded={menu} aria-controls={menu?menuId:undefined} title="Plus d’actions" onPointerDown={e=>{if(e.button===0)e.preventDefault();}} onClick={()=>{menuButton.current?.focus({preventScroll:true});setRatingMenu(false);setMenu(v=>!v);}}><Ellipsis/></button>
  </div>
  <section ref={ratingGroup} hidden={!ratingMenu} id={ratingId} role="group" aria-label="Évaluation de cette réponse (avis local)" className="alhud-reply-menu alhud-reply-rating">
    <button type="button" aria-pressed={rating==="good"} onPointerDown={e=>{if(e.pointerType!=="touch"&&e.button===0)e.preventDefault();}} onClick={()=>choose("good")}><ThumbsUp/>Bonne réponse</button>
    <button type="button" aria-pressed={rating==="bad"} onPointerDown={e=>{if(e.pointerType!=="touch"&&e.button===0)e.preventDefault();}} onClick={()=>choose("bad")}><ThumbsDown/>Mauvaise réponse</button>
    <small>Votre choix reste local et n'est pas transmis. Appuyez de nouveau sur le même choix pour le retirer.</small>
  </section>
  {notice&&<p role="status" className="alhud-reply-notice">{notice}</p>}
  {playback==="starting"&&<p role="status" className="alhud-reply-notice">Ouverture de la lecture…</p>}
  <section hidden={!menu} id={menuId} role="group" aria-label="Plus d’actions" className="alhud-reply-menu">
   {time&&!Number.isNaN(time.getTime())?<p className="alhud-reply-date"><time dateTime={time.toISOString()}>{time.toLocaleString(undefined,{dateStyle:"medium",timeStyle:"short"})}</time></p>:<p className="alhud-reply-date">Date de réponse indisponible</p>}
   {onBranch&&<button type="button" onPointerDown={e=>{if(e.button===0)e.preventDefault();}} onClick={()=>act(onBranch)}><GitBranch/>Préparer une branche dans un nouveau chat <small>Extrait à relire, source conservée</small></button>}
   {onRetry&&<button type="button" onPointerDown={e=>{if(e.button===0)e.preventDefault();}} onClick={()=>act(onRetry)}><RotateCcw/>Réessayer <small>Reprendre la question sans renvoyer automatiquement</small></button>}
   {reportReference&&<AIResponseReport key={`${reportReference.sessionId}:${reportReference.responseId??reportReference.reportRef}`} reference={reportReference} menu/>}
   {onReflection&&<button type="button" onPointerDown={e=>{if(e.button===0)e.preventDefault();}} onClick={()=>act(onReflection)}><Gauge/>Régler l’intensité de réflexion</button>}
  </section>
 </div>;
}
