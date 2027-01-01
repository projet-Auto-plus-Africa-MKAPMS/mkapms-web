import test from "node:test";
import assert from "node:assert/strict";
import { standaloneGreeting } from "../../components/StandaloneGreeting";
import { chooseLocalVoice, localeChoices, readTurnVoicePreferences, writeTurnVoicePreferences, TURN_LOCALES, validVoiceLocale, searchableLocaleChoices, compatibleLocalVoices, ISO_LANGUAGE_CODES } from "../standaloneVoicePreferences";
test("Greeting uses clock hour, selected language and no owner name",()=>{
 assert.equal(standaloneGreeting(new Date(2026,11,29,8)).greeting,"Bonjour");assert.equal(standaloneGreeting(new Date(2026,11,29,16,59)).greeting,"Bonjour");assert.equal(standaloneGreeting(new Date(2026,11,29,17)).greeting,"Bonsoir");assert.equal(standaloneGreeting(new Date(2026,11,29,18)).greeting,"Bonsoir");assert.equal(standaloneGreeting(new Date(2026,11,29,20)).greeting,"Bonsoir");assert.equal(standaloneGreeting(new Date(2026,11,29,20),"en").greeting,"Good evening");
});
test("Locale choices are valid BCP-47 preferences not device voice promises",()=>{
 assert(TURN_LOCALES.length>90);
 assert(TURN_LOCALES.every(validVoiceLocale));assert(!validVoiceLocale("bad locale"));
 assert(localeChoices([],"auto","fr").some(x=>x.id==="ff-GN"));
 const voices=[{name:"remote",lang:"fr-FR",localService:false},{name:"local",lang:"en-US",localService:true}] as SpeechSynthesisVoice[];
 assert.equal(chooseLocalVoice(voices,"fr-FR","remote"),undefined);
 assert.equal(chooseLocalVoice(voices,"en-US","remote")?.name,"local");
});
test("Explicit auto-send preference never crosses account and guest scopes",()=>{
 const memory=new Map<string,string>(),guest=new Map<string,string>();
 const store=(m:Map<string,string>)=>({getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>m.set(k,v)});
 Object.defineProperty(globalThis,"localStorage",{value:store(memory),configurable:true});
 Object.defineProperty(globalThis,"sessionStorage",{value:store(guest),configurable:true});
 assert.equal(readTurnVoicePreferences("auto",1).autoSend,false);
 writeTurnVoicePreferences({...readTurnVoicePreferences("auto",1),autoSend:true,language:"fr-GN"},1);
 assert.equal(readTurnVoicePreferences("auto",1).autoSend,true);
 assert.equal(readTurnVoicePreferences("auto",1).language,"fr-GN");
 assert.equal(readTurnVoicePreferences("auto",2).autoSend,false);
 assert.equal(readTurnVoicePreferences("auto").autoSend,false);
 writeTurnVoicePreferences({...readTurnVoicePreferences("auto"),autoSend:true});
 assert.equal(readTurnVoicePreferences("auto").autoSend,true);
 assert.equal(readTurnVoicePreferences("auto",2).autoSend,false);
});

test("Independent multilingual lists, autonyms, additional locales and actual local voices",()=>{
 const available=[{name:"FR",lang:"fr-FR",localService:true},{name:"English",lang:"en-US",localService:true},{name:"Remote",lang:"en-GB",localService:false}] as SpeechSynthesisVoice[];
 assert(ISO_LANGUAGE_CODES.length>=180);
 assert(localeChoices(available,"auto","fr").length>250);
 assert(searchableLocaleChoices(available,"auto","fr","English").some(x=>x.id==="en-US"));
 assert(searchableLocaleChoices(available,"auto","fr","Wolof").some(x=>x.id==="wo-SN"));
 assert(searchableLocaleChoices(available,"auto","fr","yue-HK").some(x=>x.id==="yue-HK"));
 assert.deepEqual(compatibleLocalVoices(available,"en").map(v=>v.name),["English"]);
 const prefs={...readTurnVoicePreferences("auto",1),language:"fr-GN",voiceLanguage:"en-US"};
 writeTurnVoicePreferences(prefs,1);
 assert.equal(readTurnVoicePreferences("auto",1).language,"fr-GN");
 assert.equal(readTurnVoicePreferences("auto",1).voiceLanguage,"en-US");
 assert.equal(readTurnVoicePreferences("auto",2).voiceLanguage,"auto");
});
