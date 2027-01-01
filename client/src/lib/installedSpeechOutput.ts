import {isIntelligenceInstalledPresentation} from "./appVariant";

// WebKit can require a user activation for its first speech-synthesis call.
// Warm the local output synchronously from the blue-button/consent click,
// with a zero-volume punctuation utterance (no microphone, text or network).
// This is an attempt, not a certificate that the device played audio.
let warm:SpeechSynthesisUtterance|null=null;
export function isInstalledIosSpeechOutput(){return isIntelligenceInstalledPresentation()&&(navigator as Navigator&{standalone?:boolean}).standalone===true;}
export function primeInstalledSpeechOutput(){
 if(!isInstalledIosSpeechOutput()||typeof window.speechSynthesis?.speak!=="function"||typeof SpeechSynthesisUtterance==="undefined")return;
 const synth=window.speechSynthesis;
 try{
  if(warm)return;
  if(synth.speaking||synth.pending)synth.cancel();
  synth.resume?.();
  const local=synth.getVoices().find(v=>v.localService&&v.default)??synth.getVoices().find(v=>v.localService);
  if(!local)return;
  const u=new SpeechSynthesisUtterance(".");u.volume=0;u.voice=local;u.lang=local.lang;
  warm=u;const clear=()=>{if(warm===u)warm=null;};u.onend=clear;u.onerror=clear;
  synth.speak(u);
 }catch{warm=null;}
}
export function hasInstalledSpeechWarmup(){return warm!==null;}
export function endInstalledSpeechWarmup(){
 if(!warm)return;
 warm.onend=null;warm.onerror=null;warm=null;
 try{window.speechSynthesis.cancel();}catch{/* local engine unavailable */}
}
// Capability detection only: recent Safari can switch its OS audio session
// from recording to playback. Keep the prior setting and restore on close.
export type LocalAudioSession={type:string};
export function installedAudioSession():LocalAudioSession|undefined{
 if(!isInstalledIosSpeechOutput())return;
 return (navigator as Navigator&{audioSession?:LocalAudioSession}).audioSession;
}
export function selectAudioSession(session:LocalAudioSession|undefined,type:string){try{if(session)session.type=type;}catch{/* unsupported mode */}}
