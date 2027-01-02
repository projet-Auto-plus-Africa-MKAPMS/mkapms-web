import assert from "node:assert/strict";
import {test} from "node:test";
import {
 commandPwaRouterBasename,intelligencePwaRouterBasename,isCommandPwaPresentation,
 isMainInstalledPresentation,isIntelligenceInstalledPresentation,commandAuthLink,
 isDedicatedAuthPath,isDedicatedVariant,iaScopedAuthLink,COMMAND_PWA_BASENAME,IA_PWA_BASENAME,
} from "../client/src/lib/appVariant";
import {isCommandInternalContinuation} from "../client/src/lib/commandNavigation";
import {commandInstallHtml,intelligenceInstallHtml} from "../server/frontend-static";
import {readFileSync} from "node:fs";

const origin="https://www.mkapms.fr";
function fixture(path:string,standalone=false,ua="Safari",f:(get:()=>URL)=>void){
 const globals=["window","navigator"] as const;
 const descriptors=globals.map(k=>Object.getOwnPropertyDescriptor(globalThis,k));
 let url=new URL(path,origin);
 const values={
  navigator:{userAgent:ua,standalone},
  window:{get location(){return url;},matchMedia:()=>({matches:false}),history:{state:null,replaceState:(_state:unknown,_title:string,next:string)=>{url=new URL(next,origin);}}}
 };
 try{
  globals.forEach(k=>Object.defineProperty(globalThis,k,{value:values[k],configurable:true}));
  f(()=>url);
 }finally{globals.forEach((k,i)=>{const d=descriptors[i];if(d)Object.defineProperty(globalThis,k,d);else delete (globalThis as any)[k];});}
}

test("explicit COMMAND installation and scoped reload preserve identity without changing manifest start",()=>{
 fixture("/admin?app=command",true,"Safari",get=>{
  assert.equal(commandPwaRouterBasename(),COMMAND_PWA_BASENAME);
  assert.equal(get().pathname,"/admin/app/admin");
  assert.equal(get().search,"?app=command");
  assert.equal(isCommandPwaPresentation(),true);
  assert.equal(commandAuthLink(),"/admin/connexion");
  assert.equal(isDedicatedAuthPath("/admin/connexion"),true);
  assert.equal(isMainInstalledPresentation(),false);
  assert.equal(intelligencePwaRouterBasename(),undefined);
 });
 for(const path of ["/admin/app/superadmin/smart-engine","/admin/app/parametres","/admin/app/admin/connexion?tab=register"]){
  fixture(path,true,"Safari",get=>{
   assert.equal(commandPwaRouterBasename(),COMMAND_PWA_BASENAME);
   assert.equal(get().pathname,new URL(path,origin).pathname);
   assert.equal(isCommandPwaPresentation(),true);
  });
 }
 for(const existing of ["/livraison","/demande-publicite","/intelligences"])assert.equal(isCommandInternalContinuation(existing),true);
 assert.equal(isCommandInternalContinuation("/acheter"),false);
});

test("IA stand-alone scopes actual account entry and service paths but retains separate presentation",()=>{
 fixture("/intelligence?assistant=1",true,"Safari",get=>{
  assert.equal(intelligencePwaRouterBasename(),IA_PWA_BASENAME);
  assert.equal(get().pathname,"/intelligence/app/intelligence");
  assert.equal(get().search,"?assistant=1");
  assert.equal(isIntelligenceInstalledPresentation(),true);
  assert.equal(isMainInstalledPresentation(),false);
  assert.equal(iaScopedAuthLink("/connexion?next=%2Fintelligence"),"/intelligence/connexion?next=%2Fintelligence");
 });
 fixture("/intelligence/app/notifications",true,"Safari",get=>{
  assert.equal(intelligencePwaRouterBasename(),IA_PWA_BASENAME);
  assert.equal(get().pathname,"/intelligence/app/notifications");
  assert.equal(isIntelligenceInstalledPresentation(),true);
  assert.equal(isCommandPwaPresentation(),false);
 });
});

test("ordinary websites and Android variants do not acquire a PWA basename",()=>{
 for(const path of ["/","/admin","/superadmin","/parametres","/intelligence","/b2b","/investissement"]){
  fixture(path,false,"Safari",get=>{
   assert.equal(commandPwaRouterBasename(),undefined);
   assert.equal(intelligencePwaRouterBasename(),undefined);
   assert.equal(get().pathname,path);
   assert.equal(isCommandPwaPresentation(),false);
  });
 }
 for(const variant of ["grandpublic","command","pro","intelligence","investor"]){
  fixture("/admin?app=command",true,"Mozilla MKAPMSApp/1.7.34 ("+variant+")",get=>{
   assert.equal(commandPwaRouterBasename(),undefined);
   assert.equal(intelligencePwaRouterBasename(),undefined);
   assert.equal(isDedicatedVariant(variant as any),true);
   assert.equal(get().pathname,"/admin");
  });
 }
});

test("both existing manifest ids, scopes and startup URLs remain identical",()=>{
 for(const [which,start,scope] of [["command","/admin?app=command","/admin"],["intelligence","/intelligence","/intelligence"]]){
  const manifest=JSON.parse(readFileSync("client/public/manifest-"+which+".webmanifest","utf8"));
  assert.equal(manifest.id,start);assert.equal(manifest.start_url,start);assert.equal(manifest.scope,scope);
  assert.equal(manifest.display,"standalone");
 }
 const template=readFileSync("client/index.html","utf8");
 assert.match(commandInstallHtml(template),/rel="manifest" href="\/manifest-command.webmanifest"/);
 assert.match(intelligenceInstallHtml(template),/rel="manifest" href="\/manifest-intelligence.webmanifest"/);
});
