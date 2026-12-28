import { Capacitor, registerPlugin } from "@capacitor/core";
import { isDedicatedVariant } from "./appVariant";

type Result={status:"ok"|"cancelled";text?:string;onDevice:boolean};
interface NativeSpeechPlugin { listen(options:{language:string;allowRemote?:boolean}):Promise<Result>;finishListening():Promise<void>;cancel():Promise<void>; }
const plugin=registerPlugin<NativeSpeechPlugin>("MkapmsSpeech");
export const nativeSpeechExpected=()=>isDedicatedVariant("intelligence");
/** The signed Android IA application starts on this canonical official origin. */
export function nativeSpeechNeedsOfficialOrigin(origin:string):boolean{return origin!=="https://www.mkapms.fr";}
/** Dedicated Android WebViews intentionally deny browser audio capture. */
export const NATIVE_SPEECH_UNAVAILABLE="Le module de dictée Android n’est pas disponible dans cette application. Vérifiez la mise à jour d’AL-HUDHUD·M. Si le problème persiste, ouvrez le navigateur ou continuez à écrire.";
/** Ne pas inférer un microphone natif d'un user-agent web : le vrai pont doit exister. */
export const nativeSpeechAvailable=()=>isDedicatedVariant("intelligence")&&Capacitor.isNativePlatform()&&Capacitor.isPluginAvailable("MkapmsSpeech");
/** Le pont demande une confirmation native, puis l'autorisation système au besoin.
 * Aucun envoi de message automatique. Un refus ou une annulation termine toujours.
 * allowRemote est optionnel; le pont affiche encore son consentement natif. */
export function startNativeSpeech(language:string,handlers:{onText:(text:string)=>void;onError:(message:string)=>void;onEnd:()=>void},allowRemote=false):{stop:()=>void;cancel:()=>void}|null{
 if(!nativeSpeechAvailable())return null;
 let finished=false;
 const finish=()=>{if(finished)return;finished=true;handlers.onEnd();};
 void plugin.listen({language,allowRemote}).then(result=>{
  if(finished)return;
  if(result.status==="ok"&&result.text)handlers.onText(result.text);
  finish();
 }).catch(error=>{if(finished)return;handlers.onError(typeof error?.message==="string"?error.message:"La dictée Android n’a pas pu démarrer.");finish();});
 return {stop:()=>{if(finished)return;void plugin.finishListening().catch(()=>{handlers.onError("La dictée Android a été interrompue.");finish();});},cancel:()=>{if(finished)return;finish();void plugin.cancel().catch(()=>{});}};
}
