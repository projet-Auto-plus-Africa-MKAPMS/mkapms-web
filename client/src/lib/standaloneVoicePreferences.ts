/** Preferences for standalone turn-taking only. No country/address inference or permission claims. */
export const TURN_LOCALES = [
 "fr-FR","fr-CA","fr-BE","fr-CH","fr-GN","fr-SN","fr-CI","fr-CD","fr-CM","en-US","en-GB","en-CA","en-AU","en-NZ","en-IN","en-NG","en-GH","en-KE","en-ZA",
 "es-ES","es-MX","es-AR","es-CO","es-CL","es-PE","pt-PT","pt-BR","pt-AO","pt-MZ","de-DE","de-AT","de-CH","it-IT","nl-NL","nl-BE","ar-SA","ar-EG","ar-MA","ar-DZ","ar-TN","ar-AE","ar-IQ","ar-JO","ar-LB",
 "zh-CN","zh-TW","zh-HK","ja-JP","ko-KR","hi-IN","bn-BD","bn-IN","ur-PK","fa-IR","tr-TR","ru-RU","uk-UA","pl-PL","cs-CZ","sk-SK","ro-RO","hu-HU","el-GR","sv-SE","da-DK","fi-FI","nb-NO","is-IS","et-EE","lv-LV","lt-LT","sr-RS","hr-HR","bg-BG","sl-SI",
 "vi-VN","th-TH","id-ID","ms-MY","fil-PH","ta-IN","te-IN","ml-IN","mr-IN","gu-IN","pa-IN","ne-NP","si-LK","km-KH","lo-LA","my-MM","he-IL","ka-GE","hy-AM","az-AZ","kk-KZ","uz-UZ","mn-MN",
 "sw-KE","sw-TZ","am-ET","so-SO","ha-NG","yo-NG","ig-NG","zu-ZA","af-ZA","wo-SN","ff-GN","man-GN","bm-ML","rw-RW","ln-CD","mg-MG","om-ET","ti-ET"
] as const;
/** All ISO 639-1 language codes, alongside explicit regional preferences and
 * languages reported by the device. Additional valid language tags can be searched.
 * A preference is not a guarantee of speech recognition or synthesis support. */
export const ISO_LANGUAGE_CODES = "aa ab ae af ak am an ar as av ay az ba be bg bh bi bm bn bo br bs ca ce ch co cr cs cu cv cy da de dv dz ee el en eo es et eu fa ff fi fj fo fr fy ga gd gl gn gu gv ha he hi ho hr ht hu hy hz ia id ie ig ii ik io is it iu ja jv ka kg ki kj kk kl km kn ko kr ks ku kv kw ky la lb lg li ln lo lt lu lv mg mh mi mk ml mn mr ms mt my na nb nd ne ng nl nn no nr nv ny oc oj om or os pa pi pl ps pt qu rm rn ro ru rw sa sc sd se sg si sk sl sm sn so sq sr ss st su sv sw ta te tg th ti tk tl tn to tr ts tt tw ty ug uk ur uz ve vi vo wa wo xh yi yo za zh zu".split(" ");
export type TurnLanguage = "auto" | string;
export type TurnVoicePreferences = {language:TurnLanguage;voiceLanguage:TurnLanguage;theme:"normal"|"neige";voiceName:string;rate:number;pitch:number;volume:number;autoSend:boolean};
const KEY="mkapms_turn_voice_preferences_v2";
const defaults=(language="auto"):TurnVoicePreferences=>({language,voiceLanguage:"auto",theme:"normal",voiceName:"",rate:1,pitch:1,volume:1,autoSend:false});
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
 return {...fallback,language:p.language==="auto"||validVoiceLocale(p.language)?p.language:fallback.language,voiceLanguage:p.voiceLanguage==="auto"||validVoiceLocale(p.voiceLanguage)?p.voiceLanguage:"auto",theme:p.theme==="neige"?"neige":"normal",voiceName:typeof p.voiceName==="string"?p.voiceName.slice(0,200):"",rate:clamp(p.rate,.5,1.5,1),pitch:clamp(p.pitch,.5,1.5,1),volume:clamp(p.volume,0,1,1),autoSend:p.autoSend===true};
 }catch{return fallback;}
}
export function writeTurnVoicePreferences(value:TurnVoicePreferences,ownerId?:number|null):void {
 try{const {storage:store,key}=storage(ownerId);store.setItem(key,JSON.stringify(value));}catch{/* preferences remain in component state */}
}
export function localVoiceOptions(voices:SpeechSynthesisVoice[]) {return voices.filter(v=>v.localService&&validVoiceLocale(v.lang));}
export function localeChoices(voices:SpeechSynthesisVoice[],chosen:string,displayLanguage:string) {
 const tags=[...TURN_LOCALES,...ISO_LANGUAGE_CODES,...voices.map(v=>v.lang),chosen].filter(validVoiceLocale);
 let names:Intl.DisplayNames|undefined;try{names=new Intl.DisplayNames([displayLanguage],{type:"language"});}catch{}
 return [...new Set(tags)].map(id=>{
  let nativeLabel=id;try{nativeLabel=new Intl.DisplayNames([id],{type:"language"}).of(id)??id;}catch{}
  const label=(names?.of(id)??id)+" ("+id+")";
  return {id,label,nativeLabel};
 }).sort((a,b)=>a.label.localeCompare(b.label,displayLanguage));
}
export function normalizedVoiceSearch(value:string) {return value.normalize("NFD").replace(/\p{M}/gu,"").toLocaleLowerCase().trim();}
export function matchesVoiceSearch(value:string,query:string) {return normalizedVoiceSearch(value).includes(normalizedVoiceSearch(query));}
export function searchableLocaleChoices(voices:SpeechSynthesisVoice[],chosen:string,displayLanguage:string,query:string) {
 const choices=localeChoices(voices,chosen,displayLanguage);
 const input=query.trim();
 // Permit additional BCP-47 preferences (including three-letter languages) without inventing support.
 if((/^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{1,8}){0,4}$/).test(input)&&validVoiceLocale(input)&&!choices.some(v=>v.id.toLowerCase()===input.toLowerCase())){
  const id=Intl.getCanonicalLocales(input)[0];
  const entry=localeChoices([],id,displayLanguage).find(v=>v.id===id);
  if(entry)choices.unshift(entry);
 }
 return choices.filter(v=>v.id===chosen||matchesVoiceSearch(v.label,query)||matchesVoiceSearch(v.nativeLabel,query)||matchesVoiceSearch(v.id,query));
}
/** The browser exposes installed voice names, not an acoustic quality score.
 * Only an explicit quality designation in a device-reported name is ranked.
 * No cloud voice or fictitious named voice is added. */
export function hasLocalVoiceQualityLabel(voice:SpeechSynthesisVoice) {
 return /(?:^|[^\p{L}\p{N}])(?:premium|enhanced|natural|neural|amelioree?|optimisee?)(?=$|[^\p{L}\p{N}])/u.test(normalizedVoiceSearch(voice.name));
}
export function compatibleLocalVoices(voices:SpeechSynthesisVoice[],locale:string) {
 const base=locale.split("-")[0].toLowerCase();
 const exact=locale.toLowerCase();
 const rank=(v:SpeechSynthesisVoice)=>Number(v.lang.toLowerCase()===exact)*4+Number(hasLocalVoiceQualityLabel(v))*2+Number(v.default);
 return localVoiceOptions(voices).filter(v=>v.lang.split("-")[0].toLowerCase()===base)
  .sort((a,b)=>rank(b)-rank(a));
}
export function chooseLocalVoice(voices:SpeechSynthesisVoice[],locale:string,name:string) {
 const compatible=compatibleLocalVoices(voices,locale);
 // Respect explicit preferences, even when the owner prefers the standard voice.
 return compatible.find(v=>v.name===name)??compatible[0];
}
/** Local preview only, in the chosen reading language when known. */
export function localVoicePreview(locale:string) {
 const phrases:Record<string,string>={fr:"Bonjour. Voici un aperçu de ma voix. Comment puis-je vous aider ?",en:"Hello. This is a sample of my voice. How can I help you?",ar:"مرحباً. هذا نموذج لصوتي. كيف يمكنني مساعدتك؟",es:"Hola. Esta es una muestra de mi voz. ¿En qué puedo ayudarte?",pt:"Olá. Esta é uma amostra da minha voz. Como posso ajudar?",de:"Hallo. Das ist eine Hörprobe meiner Stimme. Wie kann ich Ihnen helfen?",it:"Ciao. Questo è un esempio della mia voce. Come posso aiutarti?",nl:"Hallo. Dit is een voorbeeld van mijn stem. Hoe kan ik u helpen?",zh:"您好，这是我的声音示例。有什么可以帮助您的？"};
 const base=locale.split("-")[0].toLowerCase();
 if(phrases[base])return phrases[base];
 try{return new Intl.DisplayNames([locale],{type:"language"}).of(locale)??locale;}catch{return locale;}
}
