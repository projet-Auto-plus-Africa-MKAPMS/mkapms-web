/** Preferences for standalone turn-taking only. No country/address inference or permission claims. */
export const TURN_LOCALES = [
 "fr-FR","fr-CA","fr-BE","fr-CH","fr-GN","fr-SN","fr-CI","fr-CD","fr-CM","en-US","en-GB","en-CA","en-AU","en-NZ","en-IN","en-NG","en-GH","en-KE","en-ZA",
 "es-ES","es-MX","es-AR","es-CO","es-CL","es-PE","pt-PT","pt-BR","pt-AO","pt-MZ","de-DE","de-AT","de-CH","it-IT","nl-NL","nl-BE","ar-SA","ar-EG","ar-MA","ar-DZ","ar-TN","ar-AE","ar-IQ","ar-JO","ar-LB",
 "zh-CN","zh-TW","zh-HK","ja-JP","ko-KR","hi-IN","bn-BD","bn-IN","ur-PK","fa-IR","tr-TR","ru-RU","uk-UA","pl-PL","cs-CZ","sk-SK","ro-RO","hu-HU","el-GR","sv-SE","da-DK","fi-FI","nb-NO","is-IS","et-EE","lv-LV","lt-LT","sr-RS","hr-HR","bg-BG","sl-SI",
 "vi-VN","th-TH","id-ID","ms-MY","fil-PH","ta-IN","te-IN","ml-IN","mr-IN","gu-IN","pa-IN","ne-NP","si-LK","km-KH","lo-LA","my-MM","he-IL","ka-GE","hy-AM","az-AZ","kk-KZ","uz-UZ","mn-MN",
 "sw-KE","sw-TZ","am-ET","so-SO","ha-NG","yo-NG","ig-NG","zu-ZA","af-ZA","wo-SN","ff-GN","man-GN","bm-ML","rw-RW","ln-CD","mg-MG","om-ET","ti-ET"
] as const;
export type TurnLanguage = "auto" | string;
export type TurnVoicePreferences = {language:TurnLanguage;theme:"normal"|"neige";voiceName:string;rate:number;pitch:number;volume:number;autoSend:boolean};
const KEY="mkapms_turn_voice_preferences_v2";
const defaults=(language="auto"):TurnVoicePreferences=>({language,theme:"normal",voiceName:"",rate:1,pitch:1,volume:1,autoSend:false});
export function validVoiceLocale(value:unknown):value is string {
 if(typeof value!=="string"||value.length>35||!(/^[A-Za-z]{2,8}(-[A-Za-z0-9]{1,8}){0,4}$/).test(value))return false;
 try{return Intl.getCanonicalLocales(value).length===1&&new Intl.Locale(value).language!=="und";}catch{return false;}
}
const storage=(ownerId?:number|null)=>typeof ownerId==="number"&&Number.isSafeInteger(ownerId)&&ownerId>0?{storage:localStorage,key:KEY+":owner:"+ownerId}:{storage:sessionStorage,key:KEY+":guest"};
const clamp=(v:unknown,min:number,max:number,fallback:number)=>typeof v==="number"&&Number.isFinite(v)?Math.max(min,Math.min(max,v)):fallback;
export function readTurnVoicePreferences(initialLanguage:string,ownerId?:number|null):TurnVoicePreferences {
 const fallback=defaults(validVoiceLocale(initialLanguage)?initialLanguage:"auto");
 try{
 const {storage:store,key}=storage(ownerId),p=JSON.parse(store.getItem(key)??"{}") as Partial<TurnVoicePreferences>;
 return {...fallback,language:p.language==="auto"||validVoiceLocale(p.language)?p.language:fallback.language,theme:p.theme==="neige"?"neige":"normal",voiceName:typeof p.voiceName==="string"?p.voiceName.slice(0,200):"",rate:clamp(p.rate,.5,1.5,1),pitch:clamp(p.pitch,.5,1.5,1),volume:clamp(p.volume,0,1,1),autoSend:p.autoSend===true};
 }catch{return fallback;}
}
export function writeTurnVoicePreferences(value:TurnVoicePreferences,ownerId?:number|null):void {
 try{const {storage:store,key}=storage(ownerId);store.setItem(key,JSON.stringify(value));}catch{/* preferences remain in component state */}
}
export function localVoiceOptions(voices:SpeechSynthesisVoice[]) {return voices.filter(v=>v.localService&&validVoiceLocale(v.lang));}
export function localeChoices(voices:SpeechSynthesisVoice[],chosen:string,displayLanguage:string) {
 const tags=[...TURN_LOCALES,...voices.map(v=>v.lang),chosen].filter(validVoiceLocale);
 let names:Intl.DisplayNames|undefined;try{names=new Intl.DisplayNames([displayLanguage],{type:"language"});}catch{}
 return [...new Set(tags)].map(id=>({id,label:(names?.of(id)??id)+" ("+id+")"})).sort((a,b)=>a.label.localeCompare(b.label,displayLanguage));
}
export function chooseLocalVoice(voices:SpeechSynthesisVoice[],locale:string,name:string) {
 const local=localVoiceOptions(voices),language=locale.split("-")[0].toLowerCase();
 const compatible=local.filter(v=>v.lang.split("-")[0].toLowerCase()===language);
 return compatible.find(v=>v.name===name)??compatible.find(v=>v.lang.toLowerCase()===locale.toLowerCase())??compatible.find(v=>v.default)??compatible[0];
}
