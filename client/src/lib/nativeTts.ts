import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import { isDedicatedVariant } from "./appVariant";
import { validVoiceLocale } from "./standaloneVoicePreferences";

type NativeVoice={name:string;lang:string;default:boolean};
type Result={status:"done"|"cancelled"};
type VoiceEvent={requestId:string;state:"speaking"|"boundary"};
interface NativeTtsPlugin {
 listVoices():Promise<{voices:NativeVoice[]}>;
 speak(options:{requestId:string;text:string;name:string;language:string;rate:number;pitch:number;volume:number}):Promise<Result>;
 stop(options:{requestId:string}):Promise<void>;
 addListener(name:"ttsState",listener:(event:VoiceEvent)=>void):Promise<PluginListenerHandle>;
}
const plugin=registerPlugin<NativeTtsPlugin>("MkapmsTts");
export const nativeTtsAvailable=()=>isDedicatedVariant("intelligence")&&Capacitor.isNativePlatform()&&Capacitor.isPluginAvailable("MkapmsTts");
export async function nativeTtsVoices():Promise<SpeechSynthesisVoice[]>{
 if(!nativeTtsAvailable())return [];
 const result=await plugin.listVoices();
 return result.voices.filter(v=>typeof v.name==="string"&&validVoiceLocale(v.lang)).map(v=>({name:v.name,lang:v.lang,default:v.default===true,localService:true,voiceURI:"mkapms-native-tts:"+v.name}));
}
export const isNativeTtsVoice=(voice:SpeechSynthesisVoice)=>typeof voice.voiceURI==="string"&&voice.voiceURI.startsWith("mkapms-native-tts:");
export function startNativeTts(text:string,voice:SpeechSynthesisVoice,preferences:{rate:number;pitch:number;volume:number},handlers:{onStart:()=>void;onBoundary:()=>void;onEnd:()=>void;onError:(message:string)=>void}):{cancel:()=>void}|null {
 if(!nativeTtsAvailable()||!isNativeTtsVoice(voice))return null;
 const requestId=globalThis.crypto?.randomUUID?.()??("tts-"+Date.now()+"-"+Math.random().toString(36).slice(2));
 let closed=false,started=false,listener:PluginListenerHandle|null=null;
 const dispose=()=>{closed=true;if(listener)void listener.remove().catch(()=>{});listener=null;};
 void plugin.addListener("ttsState",event=>{
  if(closed||event.requestId!==requestId)return;
  if(event.state==="speaking")handlers.onStart();else if(event.state==="boundary")handlers.onBoundary();
 }).then(l=>{
  if(closed){void l.remove().catch(()=>{});return;}
  listener=l;started=true;
  return plugin.speak({requestId,text,name:voice.name,language:voice.lang,...preferences}).then(result=>{
   if(closed)return;dispose();if(result.status==="done")handlers.onEnd();else handlers.onError("Lecture Android interrompue.");
  });
 }).catch(err=>{if(closed)return;dispose();handlers.onError(typeof err?.message==="string"?err.message:"La lecture Android n’a pas démarré.");});
 return {cancel:()=>{if(closed)return;dispose();if(started)void plugin.stop({requestId}).catch(()=>{});}};
}
