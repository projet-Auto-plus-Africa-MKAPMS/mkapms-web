import {test} from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {attachDuplexConversation,type VerifiedCompletedSpeechTurn,type VerifiedSpeechEvent,type VerifiedSpokenDriver} from "./duplex-conversation.js";
import type {VoiceUsage} from "../contracts.js";
import {decodeVoiceOutput,encodeVoicePacket} from "../../../../shared/standalone-voice-media.js";
const tick=async()=>{await new Promise(r=>setTimeout(r,10));};
const frame=()=>new Uint8Array(960).fill(5);
const usage=(n:number):VoiceUsage=>({responses:n,inputTokens:n*12,outputTokens:n*8,extraMicros:0n});
function fixture(){
 const life=new AbortController(),account=12,reservationId=randomUUID(),originLease=randomUUID();
 const calls:string[]=[],output:Uint8Array[]=[],finals:string[]=[];let admitted=0,observed=0,attached=false,permit=true,hold=false,release!:()=>void;
 let speech:(e:VerifiedSpeechEvent)=>boolean=()=>false,done:(e:VerifiedCompletedSpeechTurn)=>boolean=()=>false,pcm:(g:number,f:Uint8Array)=>boolean=()=>false;
 const closed=new Set<()=>void>();const turns=new Map<number,string>();
 const driver:VerifiedSpokenDriver={
  media:{acceptPcm:async f=>{assert.equal(f.byteLength,960);calls.push("pcm");},onPcm(fn){pcm=fn;return()=>{pcm=()=>false;}},onClosed(fn){closed.add(fn);return()=>closed.delete(fn);},stop:async()=>{calls.push("stop");for(const fn of closed)fn();}},
  onSpeech(fn){speech=fn;return()=>{};},onCompleted(fn){done=fn;return()=>{};},
  async beginResponse(g,id){assert.equal(admitted,g);calls.push("begin-"+g);turns.set(g,id);},
  async cancelResponse(g){calls.push("cancel-"+g);return {generation:g,stopped:true,usageComplete:true,usage:usage(g)};}
 };
 const config={
  mediaBinding:{accountId:account,reservationId,scope:"general" as const,deadlineMonotonicMs:performance.now()+20_000,maxInputFrames:50,maxOutputFrames:50},
  chatBinding:{accountId:account,conversationId:34,authSessionVersion:2,reservationId,originLease,grantId:"fixture",noticeVersion:"fixture-v1",surface:"standalone-personal-chat" as const,scope:"general" as const,retainFinalTurns:true as const},
  authenticatedAccountId:account,limits:{responses:3,inputPerResponse:100,outputPerResponse:100,extraMicros:0n},authority:life.signal,driver,
  durable:{
   claimAttachment:async()=>{calls.push("attach");if(attached)return false;attached=true;return true;},
   admit:async(_b:unknown,g:number)=>{calls.push("admit-"+g);if(hold)await new Promise<void>(r=>{release=r;});if(!permit||g!==admitted+1||observed!==g-1)return false;admitted=g;return true;},
   observe:async(u:VoiceUsage)=>{calls.push("usage-"+u.responses);observed=u.responses;return true;},
   store:async(_b:unknown,t:any)=>{assert.equal(observed,t.generation);calls.push("store-"+t.generation);return {kind:"inserted" as const,turn:{...t,id:randomUUID(),createdAt:new Date().toISOString()}};},
   halt:(reason:string)=>{calls.push("halt-"+reason);},
  },
  sendMedia:(p:Uint8Array)=>{output.push(new Uint8Array(p));if(p[0]===2)calls.push("flush");return true;},
  sendFinal:(t:{userText:string;assistantText:string})=>{finals.push(t.userText+" / "+t.assistantText);calls.push("final");return true;},
 };
 const start=(id:number)=>speech({kind:"started",speechId:id}),end=(id:number)=>speech({kind:"ended",speechId:id});
 const complete=(g:number)=>done({generation:g,turnId:turns.get(g)!,usage:usage(g),stopped:true,usageComplete:true,userText:"Question "+g,assistantText:"Réponse "+g,finalProofRef:"proof-"+g});
 return {config,life,calls,output,finals,start,end,pcm:(g:number)=>pcm(g,frame()),complete,deny:()=>{permit=false;},hold:()=>{hold=true;},release:()=>release?.()};
}
test("automatic semantic speech end creates one durable response, simultaneous PCM, barge-in flush then cancel + usage before next permit; committed final only",async()=>{
 const f=fixture(),session=await attachDuplexConversation(f.config);
 try{
  assert.deepEqual(f.calls,["attach"]);assert(await session.receive(encodeVoicePacket(0,frame()),12));
  assert(f.start(1));assert(f.end(1));await tick();
  assert(f.pcm(1));assert(await session.receive(encodeVoicePacket(1,frame()),12));
  assert(f.start(2));assert(f.end(2));await tick();
  assert(f.pcm(2));assert(f.complete(2));await tick();
  assert.deepEqual(f.finals,["Question 2 / Réponse 2"]);
  assert.deepEqual(f.calls.slice(0,12),["attach","pcm","admit-1","begin-1","pcm","flush","cancel-1","usage-1","admit-2","begin-2","usage-2","store-2"]);
  assert.equal(f.calls[12],"final");
  assert.deepEqual(f.output.map((p,i)=>{const q=decodeVoiceOutput(p,i);return [q.kind,q.generation];}),[["audio",1],["flush",1],["audio",2]]);
  assert(f.start(3));assert(f.end(3));await tick();assert(f.complete(3));await tick();
  assert.equal(f.finals.length,2);
  assert(f.start(4));assert(f.end(4));await tick();assert(session.closed);
  assert(!f.calls.includes("begin-4"));
 }finally{await session.close();}
});
test("no speech/completion from browser and crossed account fails; no command or final",async()=>{
 const f=fixture(),s=await attachDuplexConversation(f.config);
 assert.equal(await s.receive(encodeVoicePacket(0,frame()),99),false);assert(s.closed);await s.close();
 assert(!f.calls.some(c=>c.startsWith("begin-")));assert.deepEqual(f.finals,[]);
});
test("missing durable permit fails closed before command, even when a model emits unapproved audio",async()=>{
 const f=fixture();f.deny();const s=await attachDuplexConversation(f.config);f.start(1);f.end(1);await tick();assert(s.closed);await s.close();
 assert(!f.calls.includes("begin-1"));assert(f.calls.includes("halt-proof-conflict"));assert.deepEqual(f.finals,[]);
 const g=fixture();g.hold();const t=await attachDuplexConversation(g.config);g.start(1);g.end(1);await tick();assert.equal(g.pcm(1),false);g.release();await t.close();assert(!g.calls.includes("begin-1"));
});
test("authority loss while durable permit pending never starts provider; close independent of pending call",async()=>{
 const f=fixture();f.hold();const s=await attachDuplexConversation(f.config);f.start(1);f.end(1);await tick();f.life.abort();await s.close();f.release();await tick();
 assert(s.closed);assert(!f.calls.includes("begin-1"));assert(f.calls.includes("stop"));assert.deepEqual(f.finals,[]);
});
test("illegal duplicate semantic ending/duplicate attachment/proof mismatch no second generation",async()=>{
 const f=fixture(),s=await attachDuplexConversation(f.config);f.start(1);f.end(1);await tick();f.end(1);await tick();assert(s.closed);await s.close();assert.equal(f.calls.filter(c=>c==="begin-1").length,1);
 const g=fixture(),t=await attachDuplexConversation(g.config);await assert.rejects(attachDuplexConversation(g.config),/VOICE_ATTACHMENT/);await t.close();assert.equal(g.calls.filter(c=>c==="attach").length,2);
});
test("bad output closes whole lifecycle without upstream close event; subsequent VAD cannot call provider",async()=>{
 const f=fixture();f.config.driver.media.onClosed=()=>()=>{}; // defective adapter never emits close
 const s=await attachDuplexConversation(f.config);
 assert.equal(f.pcm(1),false);assert.equal(s.closed,true);
 f.start(1);f.end(1);await tick();await s.close();
 assert(!f.calls.includes("begin-1"));assert(f.calls.includes("stop"));
});
test("barge-in purges immediately while response command ack waits, or closes before command if permit is still pending",async()=>{
 const f=fixture();const original=f.config.driver.beginResponse;let ack!:()=>void;
 f.config.driver.beginResponse=async(g,id,signal)=>{await original(g,id,signal);await new Promise<void>(r=>{ack=r;});};
 const s=await attachDuplexConversation(f.config);
 f.start(1);f.end(1);await tick();assert(f.pcm(1));
 f.start(2); // verified event; before queued cancellation/response ack finishes
 assert(f.output.some(p=>p[0]===2));assert(!f.calls.includes("cancel-1"));
 assert(f.pcm(1));assert.equal(f.output.length,2); // stale frame discarded
 ack();await tick();assert(f.calls.includes("cancel-1"));await s.close();
 const g=fixture();g.hold();const q=await attachDuplexConversation(g.config);g.start(1);g.end(1);await tick();g.start(2);
 assert(q.closed);g.release();await q.close();assert(!g.calls.includes("begin-1"));
});
test("synchronous close emitted while subscribing cleans listener and never installs further callbacks",async()=>{
 const f=fixture();let un=0,others=0;
 f.config.driver.media.onClosed=fn=>{fn();return()=>{un++;};};
 f.config.driver.onSpeech=()=>{others++;return()=>{};};
 await assert.rejects(attachDuplexConversation(f.config));
 // relay handles first early-close subscription and cleans the returned off.
 assert.equal(un,1);assert.equal(others,0);
});
test("same-tick silence then renewed speech skips stale response before permit",async()=>{
 const f=fixture(),s=await attachDuplexConversation(f.config);
 assert(f.start(1));assert(f.end(1));assert(f.start(2));assert(f.end(2));await tick();
 assert.deepEqual(f.calls,["attach","admit-1","begin-1"]);assert(!s.closed);await s.close();
});
