import test from "node:test";
import assert from "node:assert/strict";
import { standaloneGreeting } from "../../components/StandaloneGreeting";
import { chooseLocalVoice, localeChoices, readTurnVoicePreferences, writeTurnVoicePreferences, TURN_LOCALES, validVoiceLocale, searchableLocaleChoices, compatibleLocalVoices, ISO_LANGUAGE_CODES, hasLocalVoiceQualityLabel, localVoicePreview } from "../standaloneVoicePreferences";
import {installedIaDockOffset} from "../useInstalledIaViewport";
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


test("Automatic local speech prioritises device-labelled quality within locale, never replaces explicit selection",()=>{
 const voice=(name:string,lang:string,localService=true,defaultVoice=false)=>({name,lang,localService,default:defaultVoice,voiceURI:name}) as SpeechSynthesisVoice;
 const frStandard=voice("Voix standard","fr-FR",true,true),frEnhanced=voice("Voix (Enhanced)","fr-FR"),frPremium=voice("Voix Premium","fr-CA"),enNatural=voice("English (Natural)","en-US");
 const remote=voice("Remote Natural","fr-FR",false),all=[frStandard,frPremium,remote,enNatural,frEnhanced];
 assert.equal(chooseLocalVoice(all,"fr-FR","")?.name,frEnhanced.name);
 assert.equal(chooseLocalVoice(all,"fr-FR",frStandard.name)?.name,frStandard.name);
 assert.equal(chooseLocalVoice(all,"fr-FR",remote.name)?.name,frEnhanced.name);
 assert.equal(chooseLocalVoice(all,"fr-CA","")?.name,frPremium.name);
 assert.deepEqual(compatibleLocalVoices(all,"fr-FR").map(v=>v.name),[frEnhanced.name,frStandard.name,frPremium.name]);
 assert(hasLocalVoiceQualityLabel(frEnhanced));assert(!hasLocalVoiceQualityLabel(frStandard));
 assert(!hasLocalVoiceQualityLabel(voice("Unenhanced","fr-FR")));
 assert.equal(chooseLocalVoice([remote],"fr-FR",""),undefined);
 assert.match(localVoicePreview("fr-FR"),/^Bonjour/);assert.match(localVoicePreview("en-US"),/^Hello/);assert(localVoicePreview("wo-SN"));
});

test("Installed dock removes only overlapping safe reserve, never grows the visible rectangle",()=>{
 const full={layoutHeight:844,visibleTop:0,visibleHeight:844,visibleWidth:390,screenHeight:844,screenWidth:390,safeTop:47,safeBottom:34,fullScreenIphone:true,editing:false,zoomed:false};
 assert.equal(installedIaDockOffset(full),0);
 // Layout and visual viewport both already exclude physical space (76px):
 // conservatively keep top 47px, reclaim only the remaining 29px of the inset.
 const shortened={...full,layoutHeight:768,visibleHeight:768};
 assert.equal(installedIaDockOffset(shortened),29);
 assert.equal(installedIaDockOffset({...shortened,fullScreenIphone:false}),0);
 assert.equal(installedIaDockOffset({...shortened,visibleWidth:320}),0);
 assert.equal(installedIaDockOffset({...shortened,editing:true}),0);
 assert.equal(installedIaDockOffset({...shortened,zoomed:true}),0);
 assert.equal(installedIaDockOffset({...full,visibleHeight:768}),76);
 assert.equal(installedIaDockOffset({...full,visibleTop:100,visibleHeight:390,editing:true}),354);
 assert.equal(installedIaDockOffset({...full,layoutHeight:540,visibleHeight:540}),0);
});
