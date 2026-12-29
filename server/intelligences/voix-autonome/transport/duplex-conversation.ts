import {randomUUID} from "node:crypto";
import {bindGeneralVoiceMedia,type GeneralVoiceBinding,type VerifiedDuplexPort} from "./relay.js";
import {createTurnGate,type VerifiedTurnEnd} from "./turn-control.js";
import type {VoiceUsage} from "../contracts.js";
import type {StoredVoiceTurn,StoreDecision,VerifiedChatBinding,VerifiedFinalVoiceTurn} from "./pg-transcript.js";

/** Only an independently validated semantic detector may emit these events.
 * Client PCM/JSON never directly requests a response or marks speech ended.
 * A driver must suppress provider automatic generation. */
export type VerifiedSpeechEvent=Readonly<{kind:"started"|"ended";speechId:number}>;
export type VerifiedCompletedSpeechTurn=Readonly<{
 generation:number;turnId:string;usage:VoiceUsage;stopped:true;usageComplete:true;
 userText:string;assistantText:string;finalProofRef:string;
}>;
export interface VerifiedSpokenDriver {
 readonly media:VerifiedDuplexPort;
 onSpeech(receive:(event:VerifiedSpeechEvent)=>boolean):()=>void;
 onCompleted(receive:(event:VerifiedCompletedSpeechTurn)=>boolean):()=>void;
 /** Ack of an explicitly created response, NOT its completion. Must not open
  * a provider or create another response. No instructions/tool from client. */
 beginResponse(generation:number,turnId:string,signal:AbortSignal):Promise<void>;
 /** Only matching canceled terminal event, with usage; completed events are
  * delivered separately. No success inferred from transport write or timer. */
 cancelResponse(generation:number,signal:AbortSignal):Promise<VerifiedTurnEnd>;
}
export type DurableDuplexAuthority=Readonly<{
 claimAttachment(binding:VerifiedChatBinding,signal:AbortSignal):Promise<boolean>;
 admit(binding:VerifiedChatBinding,generation:number,signal:AbortSignal):Promise<boolean>;
 observe(usage:VoiceUsage,signal:AbortSignal):Promise<boolean>;
 store(binding:VerifiedChatBinding,turn:VerifiedFinalVoiceTurn,signal:AbortSignal):Promise<StoreDecision>;
 /** Independent origin-lease stop/reconcile. A socket close is not proof.
  * Must be tied to the exact runtime reservation, never an arbitrary ref. */
 halt(reason:"closed"|"proof-conflict"):void;
}>;
type Limits=Readonly<{responses:number;inputPerResponse:number;outputPerResponse:number;extraMicros:bigint}>;
type Config=Readonly<{
 mediaBinding:GeneralVoiceBinding;chatBinding:VerifiedChatBinding;authenticatedAccountId:number;
 limits:Limits; authority:AbortSignal;driver:VerifiedSpokenDriver;durable:DurableDuplexAuthority;
 sendMedia(packet:Uint8Array):boolean;sendFinal(turn:StoredVoiceTurn):boolean;
 onClosed?():void;
 now?:()=>number;
}>;
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const text=(v:unknown):v is string=>typeof v==="string"&&v.length<=12000&&v.trim().length>0&&!v.includes("\0");
const safeRef=(v:unknown):v is string=>typeof v==="string"&&/^[A-Za-z0-9._:-]{1,200}$/.test(v);
const pos=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>0;
/** Absolute bounded operation. Late resolution cannot restart a stopped
 * session, and its durable outcome is reconciled rather than retried. */
function bounded<T>(signal:AbortSignal,timeoutMs:number,fn:()=>Promise<T>):Promise<T>{
 return new Promise((resolve,reject)=>{
  let done=false;const finish=(error:unknown,value?:T)=>{if(done)return;done=true;clearTimeout(t);signal.removeEventListener("abort",abort);error?reject(error):resolve(value as T);};
  const abort=()=>finish(Error("VOICE_AUTHORITY"));const t=setTimeout(()=>finish(Error("VOICE_OPERATION_TIMEOUT")),Math.max(1,timeoutMs));
  signal.addEventListener("abort",abort,{once:true});if(signal.aborted){abort();return;}
  Promise.resolve().then(()=>{if(signal.aborted)throw Error("VOICE_AUTHORITY");return fn();}).then(v=>finish(null,v),e=>finish(e||Error("VOICE_OPERATION")));
 });
}
/** Unmounted application-level bridge from verified acoustic start/end to
 * automatic, bounded responses while PCM input/output run concurrently.
 * Cannot choose a provider, open a reservation, or grant access. A future
 * authenticated route resolves the approved adapter, obtains/activates a
 * durable reserved lease after consent, binds the original thread, then
 * attaches exactly once. All dependencies must be real and verified. */
export async function attachDuplexConversation(input:Config){
 const {driver,durable,authenticatedAccountId}=input,now=input.now??(()=>performance.now());
 const mediaBinding=Object.freeze({...input.mediaBinding}),chatBinding=Object.freeze({...input.chatBinding}),limits=Object.freeze({...input.limits});
 const life=new AbortController();
 let outputAuthorized:number|null=null;
 let dead=false,conflict=false,stopTask:Promise<void>|null=null,relay:ReturnType<typeof bindGeneralVoiceMedia>|null=null,gate:ReturnType<typeof createTurnGate>|null=null;
 let unSpeech=()=>{},unCompleted=()=>{},unClosed=()=>{},deadline:ReturnType<typeof setTimeout>|null=null;
 const current=()=>!dead&&relay?.closed!==true&&!life.signal.aborted&&!input.authority.aborted&&Number.isFinite(now())&&now()<mediaBinding.deadlineMonotonicMs;
 const report=(reason:"closed"|"proof-conflict")=>{try{durable.halt(reason);}catch{/* unproven stop remains reservation liability */}};
 function close(reason:"closed"|"proof-conflict"="closed"):Promise<void>{
  if(reason==="proof-conflict"&&!conflict){conflict=true;report("proof-conflict");}
  if(stopTask)return stopTask;
  let resolve!:()=>void,reject!:(e:unknown)=>void;
  stopTask=new Promise<void>((ok,err)=>{resolve=ok;reject=err});void stopTask.catch(()=>{});
  dead=true;life.abort();if(deadline)clearTimeout(deadline);
  try{input.onClosed?.();}catch{}
  input.authority.removeEventListener("abort",aborted);
  for(const off of [unSpeech,unCompleted,unClosed])try{off();}catch{}
  try{gate?.close();}catch{}
  if(!conflict)report("closed");
  // Terminate media independently even when no relay could be attached.
  // Local completion is not provider/billing attestation.
  const call=relay?()=>relay!.close():()=>driver.media.stop();
  const timer=setTimeout(()=>reject(Error("VOICE_STOP_UNPROVEN")),8000);
  Promise.resolve().then(call).then(()=>{clearTimeout(timer);resolve();},e=>{clearTimeout(timer);reject(e);});
  return stopTask;
 }
 const aborted=()=>{void close();};
 const broken=()=>{void close("proof-conflict");return false;};
 const call=<T>(fn:()=>Promise<T>)=>bounded(life.signal,Math.min(5000,mediaBinding.deadlineMonotonicMs-now()),fn);
 if(!current()||chatBinding.scope!=="general"||chatBinding.surface!=="standalone-personal-chat"||chatBinding.retainFinalTurns!==true||
    mediaBinding.scope!=="general"||!pos(authenticatedAccountId)||chatBinding.accountId!==authenticatedAccountId||mediaBinding.accountId!==authenticatedAccountId||
    chatBinding.reservationId!==mediaBinding.reservationId||!uuid(chatBinding.reservationId)||!uuid(chatBinding.originLease)||!pos(chatBinding.conversationId)){
  await close().catch(()=>{});throw Error("VOICE_SCOPE");
 }
 input.authority.addEventListener("abort",aborted,{once:true});
 deadline=setTimeout(aborted,Math.max(1,mediaBinding.deadlineMonotonicMs-now()));
 try{
  if(await call(()=>durable.claimAttachment(chatBinding,life.signal))!==true||!current())throw Error("VOICE_ATTACHMENT");
  let purged=0,commandIssued:number|null=null;
  const purge=(g:number)=>{if(g===purged)return true;if(g<purged||relay?.flushPlayback(g)!==true)return false;purged=g;outputAuthorized=null;return true;};
  gate=createTurnGate({
   cancel:(g,s)=>driver.cancelResponse(g,s),persistObservedUsage:(u,s)=>durable.observe(u,s),
   flushPlayback:purge,halt:r=>{void close(r);},
  },life.signal,limits);
  relay=bindGeneralVoiceMedia(mediaBinding,authenticatedAccountId,driver.media,input.sendMedia,life.signal,g=>outputAuthorized===g&&gate?.canDeliverAudio(g)===true,now,()=>{void close();});
  let wireSpeaking:number|null=null,latestStartedId=0;
  let speaking:number|null=null,speechCount=0,active:Readonly<{generation:number;turnId:string}>|null=null,lastCompleted:number|null=null,ordinal=0;
  let backlog=0,chain=Promise.resolve();
  const enqueue=(operation:()=>Promise<void>):boolean=>{
   if(!current()||backlog>=6)return broken();
   backlog++;chain=chain.then(async()=>{if(current())await operation();}).catch(()=>{broken();}).finally(()=>{backlog--;});
   return true;
  };
  const register=(subscribe:()=>()=>void)=>{
   if(!current())throw Error("VOICE_CLOSED");
   const off=subscribe();
   if(!current()){try{off();}catch{}throw Error("VOICE_CLOSED");}
   return off;
  };
  unClosed=register(()=>driver.media.onClosed(()=>{void close();}));
  unSpeech=register(()=>driver.onSpeech(raw=>{
   if(!raw||(raw.kind!=="started"&&raw.kind!=="ended")||!pos(raw.speechId)||raw.speechId>1000)return broken();
   const event=Object.freeze({...raw});
   if(event.kind==="started"){
    if(wireSpeaking!==null||event.speechId!==latestStartedId+1)return broken();
    wireSpeaking=event.speechId;latestStartedId=event.speechId;
    // Purge/fence immediately on verified speech, NOT behind awaited DB or
    // provider ack. If admission is still pending, fail closed before command;
    // a consumed permit is never retried. Actual cancel/accounting is ordered.
    if(active){if(commandIssued!==active.generation)return broken();if(!purge(active.generation))return broken();}
    else if(lastCompleted!==null&&!purge(lastCompleted))return broken();
   }else{
    if(wireSpeaking!==event.speechId)return broken();
    wireSpeaking=null;
   }
   return enqueue(async()=>{
    if(event.kind==="started"){
     if(speaking!==null||event.speechId!==speechCount+1)return void broken();
     speaking=event.speechId;speechCount++;
     // Genuine barge-in: local media purge first, independently cancel exact
     // generation and persist its actual completed usage before next permit.
     if(active){
      const canceled=active; if(!await gate!.interrupt(canceled.generation)||!current())return void broken();
      active=null;outputAuthorized=null;commandIssued=null;lastCompleted=null;
     }else if(lastCompleted!==null){
      if(!gate!.flushCompleted(lastCompleted))return void broken();
      lastCompleted=null;
     }
    }else{
     if(speaking!==event.speechId||active!==null)return void broken();
     speaking=null;
     // A newer verified speech event may have arrived in the same tick before
     // this queued end was processed. Do not spend a response on stale silence.
     if(latestStartedId>event.speechId)return;
     const generation=gate!.allocate();
     if(generation===null){void close();return;} // reserved response quota spent
     const turnId=randomUUID();active=Object.freeze({generation,turnId});
     // Durable permit before any provider response command. No retry.
     if(await call(()=>durable.admit(chatBinding,generation,life.signal))!==true||!current())return void broken();
     if(latestStartedId>event.speechId)return void broken();
     await call(()=>{
      if(!current()||latestStartedId>event.speechId)throw Error("VOICE_STALE_SPEECH");
      outputAuthorized=generation;commandIssued=generation;
      return driver.beginResponse(generation,turnId,life.signal);
     });
     if(!current())return void close();
    }
   });
  }));
  unCompleted=register(()=>driver.onCompleted(raw=>{
   if(!raw||!pos(raw.generation)||!uuid(raw.turnId)||raw.stopped!==true||raw.usageComplete!==true||
      !text(raw.userText)||!text(raw.assistantText)||!safeRef(raw.finalProofRef)||!raw.usage)return broken();
   const event=Object.freeze({...raw,usage:Object.freeze({...raw.usage})});
   return enqueue(async()=>{
    if(!active||active.generation!==event.generation||active.turnId!==event.turnId)return void broken();
    if(!await gate!.complete(event)||!current())return void broken();
    const pair:VerifiedFinalVoiceTurn=Object.freeze({turnId:event.turnId,ordinal:ordinal+1,generation:event.generation,userText:event.userText,
     assistantText:event.assistantText,finalProofRef:event.finalProofRef});
    const result=await call(()=>durable.store(chatBinding,pair,life.signal));
    if(!current()||result.kind!=="inserted"&&result.kind!=="existing")return void broken();
    const stored=result.turn;
    if(stored.turnId!==pair.turnId||stored.ordinal!==pair.ordinal||stored.generation!==pair.generation||
       stored.userText!==pair.userText||stored.assistantText!==pair.assistantText||!uuid(stored.id))return void broken();
    ordinal++;lastCompleted=event.generation;active=null;outputAuthorized=null;commandIssued=null;
    if(input.sendFinal(Object.freeze({...stored}))!==true)return void close();
   });
  }));
  if(!current())throw Error("VOICE_AUTHORITY");
  return Object.freeze({
   receive:async(packet:Uint8Array,accountId:number)=>{if(!current()||!await relay!.receive(packet,accountId)){void close();return false;}return true;},
   close:()=>close(),
   get closed(){return dead||relay?.closed===true;},
  });
 }catch(e){await close("proof-conflict").catch(()=>{});throw e;}
}
