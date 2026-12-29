import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import { isDedicatedVariant } from "./appVariant";

type Result={status:"ok"|"cancelled";text?:string;onDevice:boolean};
interface NativeSpeechPlugin { listen(options:{language:string;allowRemote?:boolean;requestId?:string}):Promise<Result>;finishListening():Promise<void>;cancel():Promise<void>;resetConsent():Promise<void>;addListener(name:"speechState",listener:(event:{requestId:string;state:"listening"|"level";level?:number})=>void):Promise<PluginListenerHandle>; }
const plugin=registerPlugin<NativeSpeechPlugin>("MkapmsSpeech");
export const nativeSpeechExpected=()=>isDedicatedVariant("intelligence");
/** The signed Android IA application starts on this canonical official origin. */
export function nativeSpeechNeedsOfficialOrigin(origin:string):boolean{return origin!=="https://www.mkapms.fr";}
/** Dedicated Android WebViews intentionally deny browser audio capture. */
export const NATIVE_SPEECH_UNAVAILABLE="Le module de dictée Android n’est pas disponible dans cette application. Vérifiez la mise à jour d’AL-HUDHUD·M. Si le problème persiste, ouvrez le navigateur ou continuez à écrire.";
/** Ne pas inférer un microphone natif d'un user-agent web : le vrai pont doit exister. */
export const nativeSpeechAvailable=()=>isDedicatedVariant("intelligence")&&Capacitor.isNativePlatform()&&Capacitor.isPluginAvailable("MkapmsSpeech");
/** Le pont confirme le mode vocal local/distant, puis revérifie l'autorisation système.
 * La nouvelle version mémorise uniquement le choix explicite. Le pont ancien reste compatible.
 * Aucun envoi de message automatique dans la dictée simple. */
export async function resetNativeSpeechConsent():Promise<void>{
 if(!nativeSpeechAvailable())throw Error("Bridge indisponible");
 await plugin.resetConsent();
}
export function startNativeSpeech(language:string,handlers:{onText:(text:string)=>void;onError:(message:string)=>void;onEnd:()=>void;onListening?:()=>void;onLevel?:(level:number)=>void},allowRemote=false):{stop:()=>void;cancel:()=>void}|null{
 if(!nativeSpeechAvailable())return null;
 let finished=false,started=false,listener:PluginListenerHandle|null=null;
 const requestId=globalThis.crypto?.randomUUID?.()??("voice-"+Date.now()+"-"+Math.random().toString(36).slice(2));
 const remove=()=>{const l=listener;listener=null;if(l)void l.remove().catch(()=>{});};
 const finish=()=>{if(finished)return;finished=true;remove();handlers.onEnd();};
 const begin=()=>{
  if(finished||started)return;
  started=true;
  void plugin.listen({language,allowRemote,requestId}).then(result=>{
   if(finished)return;
   if(result.status==="ok"&&result.text)handlers.onText(result.text);
   finish();
  }).catch(error=>{if(finished)return;handlers.onError(typeof error?.message==="string"?error.message:"La dictée Android n’a pas pu démarrer.");finish();});
 };
 const nativeHeaders=(Capacitor as unknown as {PluginHeaders?:readonly {name:string;methods:readonly {name:string}[]}[]}).PluginHeaders;
 const speechMethods=nativeHeaders?.find(h=>h.name==="MkapmsSpeech")?.methods;
 const eventCapability=!!speechMethods?.some(m=>m.name==="addListener")&&!!speechMethods?.some(m=>m.name==="removeListener");
 if(eventCapability&&(handlers.onListening||handlers.onLevel)){
  // Old APKs may not expose an event yet. Never invent listening from a pending Promise.
  const delayed=window.setTimeout(begin,500);
  void Promise.resolve().then(()=>plugin.addListener("speechState",event=>{if(finished||event.requestId!==requestId)return;if(event.state==="listening")handlers.onListening?.();else if(event.state==="level"&&typeof event.level==="number"&&Number.isFinite(event.level))handlers.onLevel?.(Math.max(0,Math.min(1,event.level)));})).then(l=>{
   if(finished){void l.remove().catch(()=>{});return;}listener=l;window.clearTimeout(delayed);begin();
  }).catch(()=>{window.clearTimeout(delayed);begin();});
 }else begin();
 return {stop:()=>{if(finished)return;if(!started){finish();return;}void plugin.finishListening().catch(()=>{handlers.onError("La dictée Android a été interrompue.");finish();});},cancel:()=>{if(finished)return;finish();if(started)void plugin.cancel().catch(()=>{});}};
}
