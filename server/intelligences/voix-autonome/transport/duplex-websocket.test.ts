import {test} from "node:test";
import assert from "node:assert/strict";
import {randomBytes,randomUUID} from "node:crypto";
import {createServer} from "node:http";
import {once} from "node:events";
import {WebSocket} from "ws";
import {createInactiveDirectVoiceGateway,DIRECT_VOICE_SOCKET_PATH,type VoiceSocketAdmission} from "./duplex-websocket.js";
import type {VerifiedSpeechEvent,VerifiedCompletedSpeechTurn,VerifiedSpokenDriver} from "./duplex-conversation.js";
import {encodeVoicePacket,decodeVoiceOutput} from "../../../../shared/standalone-voice-media.js";
const delay=(ms=15)=>new Promise(r=>setTimeout(r,ms));
const wait=async(pred:()=>boolean)=>{for(let i=0;i<200;i++){if(pred())return;await delay();}throw Error("fixture timeout");};
async function setup(){
 const server=createServer((_req,res)=>{res.statusCode=404;res.end();});server.listen(0,"127.0.0.1");await once(server,"listening");
 const address=server.address();assert(address&&typeof address!=="string");
 const origin="http://127.0.0.1:"+address.port,url="ws://127.0.0.1:"+address.port+DIRECT_VOICE_SOCKET_PATH;
 const ticket=randomBytes(32).toString("base64url"),id=randomUUID(),lease=randomUUID(),auth=new AbortController();
 let used=false,attached=false,admitted=0,observed=0,frames=0,activations=0,abandoned=0,stop=0;
 const calls:string[]=[],turnIds=new Map<number,string>();
 let speech:(e:VerifiedSpeechEvent)=>boolean=()=>false,complete:(e:VerifiedCompletedSpeechTurn)=>boolean=()=>false,output:(g:number,f:Uint8Array)=>boolean=()=>false;
 const closes=new Set<()=>void>();const bytes=new Uint8Array(960).fill(7);
 const driver:VerifiedSpokenDriver={
  media:{acceptPcm:async f=>{assert.equal(f.byteLength,960);frames++;calls.push("pcm"); // fixture oracle ONLY, not a trained VAD or model
    if(frames===1||frames===2){speech({kind:"started",speechId:frames});speech({kind:"ended",speechId:frames});}},
   onPcm(cb){output=cb;return()=>{};},onClosed(cb){closes.add(cb);return()=>closes.delete(cb);},stop:async()=>{stop++;for(const f of closes)f();}},
  onSpeech(cb){speech=cb;return()=>{};},onCompleted(cb){complete=cb;return()=>{};},
  async beginResponse(g,t){assert.equal(admitted,g);calls.push("begin-"+g);turnIds.set(g,t);assert(output(g,bytes));},
  async cancelResponse(g){calls.push("cancel-"+g);return {generation:g,stopped:true,usageComplete:true,usage:{responses:g,inputTokens:g*10,outputTokens:g*5,extraMicros:0n}};},
 };
 const grant:VoiceSocketAdmission={
  accountId:42,reservationId:id,authority:auth.signal,abandon:()=>{abandoned++;},
  activate:async()=>{
   activations++;return {authenticatedAccountId:42,mediaBinding:{accountId:42,reservationId:id,scope:"general",deadlineMonotonicMs:performance.now()+10_000,maxInputFrames:30,maxOutputFrames:30},
    chatBinding:{accountId:42,conversationId:7,authSessionVersion:1,reservationId:id,originLease:lease,grantId:"fixture",noticeVersion:"fixture-v1",scope:"general",surface:"standalone-personal-chat",retainFinalTurns:true},
    limits:{responses:2,inputPerResponse:100,outputPerResponse:100,extraMicros:0n},driver,
    durable:{claimAttachment:async()=>{if(attached)return false;attached=true;return true;},admit:async(_b,g)=>{if(g!==admitted+1||observed!==g-1)return false;admitted=g;calls.push("admit-"+g);return true;},
     observe:async u=>{observed=u.responses;calls.push("usage-"+observed);return true;},
     store:async(_b,t)=>{assert.equal(observed,t.generation);calls.push("store-"+t.generation);return {kind:"inserted",turn:{id:randomUUID(),turnId:t.turnId,ordinal:t.ordinal,generation:t.generation,userText:t.userText,assistantText:t.assistantText,createdAt:new Date().toISOString()}};},
     halt:r=>{calls.push("halt-"+r);}},
   };
  }
 };
 const gateway=createInactiveDirectVoiceGateway({origins:[origin],isolatedLoopbackFixture:true,authorize:async(req,value)=>{
  // Real production authenticator MUST verify private session and one-time
  // ticket grant atomically; this is a single disposable process fixture.
  if(req.headers.cookie!=="fixture=owner42"||value!==ticket||used)return null;
  used=true;return grant;
 }});
 server.on("upgrade",gateway.upgrade);
 const connect=(opts:{origin?:string;cookie?:string;ticket?:string;url?:string}={})=>new WebSocket(opts.url??url,["mka-voice-v1",opts.ticket??ticket],{origin:opts.origin??origin,headers:{cookie:opts.cookie??"fixture=owner42"}});
 const rejected=async(ws:WebSocket)=>{const [err]=await once(ws,"error");assert(err);};
 return {connect,rejected,id,ticket,url,origin,auth,calls,finishTurn:(g:number)=>complete({generation:g,turnId:turnIds.get(g)!,stopped:true,usageComplete:true,usage:{responses:g,inputTokens:g*10,outputTokens:g*5,extraMicros:0n},userText:"Parole synthétique",assistantText:"Réponse synthétique",finalProofRef:"fixture-final-"+g}),
  counts:()=>({activations,abandoned,stop}),close:async()=>{gateway.close();await new Promise<void>(r=>server.close(()=>r()));}};
}
test("actual loopback WebSocket: unauthorized origin/account/query rejected before activation, ticket not echoed; ordered PCM, VAD fixture, barge-in, final after usage and durable store",async()=>{
 const f=await setup();
 try{
  await f.rejected(f.connect({origin:"https://other.invalid"}));await f.rejected(f.connect({cookie:"guest=true"}));await f.rejected(f.connect({url:f.url+"?ticket="+f.ticket}));
  assert.equal(f.counts().activations,0);
  const c=f.connect();const packets:Buffer[]=[],json:any[]=[];
  c.on("message",(p,b)=>{if(b)packets.push(Buffer.from(p as Buffer));else json.push(JSON.parse(p.toString()));});await once(c,"open");
  assert.equal(c.protocol,"mka-voice-v1");await wait(()=>json[0]?.type==="ready");
  assert.deepEqual(json[0],{type:"ready",sessionId:f.id});
  await f.rejected(f.connect());assert.equal(f.counts().activations,1);
  c.send(encodeVoicePacket(0,new Uint8Array(960)));await wait(()=>packets.length===1);
  c.send(encodeVoicePacket(1,new Uint8Array(960)));await wait(()=>packets.length===3);
  assert.deepEqual(packets.map((p,i)=>{const x=decodeVoiceOutput(p,i);return [x.kind,x.generation];}),[["audio",1],["flush",1],["audio",2]]);
  assert(f.finishTurn(2));await wait(()=>json.length===2);
  assert.equal(json[1].type,"final");assert.equal(json[1].index,1);assert.equal(json[1].userText,"Parole synthétique");
  assert.deepEqual(f.calls,["pcm","admit-1","begin-1","pcm","cancel-1","usage-1","admit-2","begin-2","usage-2","store-2"]);
  const closed=once(c,"close");f.auth.abort();await closed;await wait(()=>f.counts().stop>0);
  assert.equal(f.counts().activations,1);assert(f.calls.includes("halt-closed"));
 }finally{await f.close();}
});
test("actual socket rejects arbitrary client text/command and closes driver, no response",async()=>{
 const f=await setup();
 try{const c=f.connect();const ready=once(c,"message");await once(c,"open");await ready;
  const closed=once(c,"close");c.send(JSON.stringify({type:"response.create",provider:"bad"}));await closed;
  await wait(()=>f.counts().stop>0);assert(!f.calls.some(c=>c.startsWith("begin-")));assert.equal(f.counts().activations,1);
 }finally{await f.close();}
});
test("eight stalled authorization callbacks retain cap after timeout; ninth never enters authorization",async()=>{
 const server=createServer();server.listen(0,"127.0.0.1");await once(server,"listening");
 const address=server.address();assert(address&&typeof address!=="string");const origin="http://127.0.0.1:"+address.port,url="ws://127.0.0.1:"+address.port+DIRECT_VOICE_SOCKET_PATH;
 let entered=0;const releases:Array<()=>void>=[];
 const gateway=createInactiveDirectVoiceGateway({origins:[origin],isolatedLoopbackFixture:true,authorize:async()=>{entered++;await new Promise<void>(r=>releases.push(r));return null;}});
 server.on("upgrade",gateway.upgrade);
 const connect=()=>new WebSocket(url,["mka-voice-v1",randomBytes(32).toString("base64url")],{origin});
 try{
  const stalled=Array.from({length:8},()=>connect());const errors=stalled.map(w=>once(w,"error"));
  await wait(()=>entered===8);await Promise.all(errors); // 3 sec timeout
  await once(connect(),"error");assert.equal(entered,8); // actual callbacks still running
  releases.splice(0).forEach(r=>r());await delay(30);
  const resumed=connect(),err=once(resumed,"error");await wait(()=>entered===9);releases.splice(0).forEach(r=>r());await err;
 }finally{releases.splice(0).forEach(r=>r());gateway.close();await new Promise<void>(r=>server.close(()=>r()));}
});
test("eight disconnected clients cannot free unfinished activation slots; no ninth authorization or activation",async()=>{
 const server=createServer();server.listen(0,"127.0.0.1");await once(server,"listening");
 const address=server.address();assert(address&&typeof address!=="string");const origin="http://127.0.0.1:"+address.port,url="ws://127.0.0.1:"+address.port+DIRECT_VOICE_SOCKET_PATH;
 let authorized=0,activated=0;const releases:Array<()=>void>=[];
 const gateway=createInactiveDirectVoiceGateway({origins:[origin],isolatedLoopbackFixture:true,authorize:async()=>{
  authorized++;return {accountId:1,reservationId:randomUUID(),authority:new AbortController().signal,abandon(){},
    async activate(){activated++;return new Promise<never>((_r,rej)=>releases.push(()=>rej(Error("fixture finished"))));}};
 }});
 server.on("upgrade",gateway.upgrade);
 const connect=()=>new WebSocket(url,["mka-voice-v1",randomBytes(32).toString("base64url")],{origin});
 try{
  const stalled=Array.from({length:8},()=>connect());await Promise.all(stalled.map(c=>once(c,"open")));await wait(()=>activated===8);
  await Promise.all(stalled.map(c=>{const x=once(c,"close");c.terminate();return x;}));await delay(20);
  await once(connect(),"error");assert.equal(authorized,8);assert.equal(activated,8);
  releases.splice(0).forEach(r=>r());await delay(30);
  const resumed=connect();await once(resumed,"open");await wait(()=>activated===9);
  const closed=once(resumed,"close");resumed.terminate();await closed;releases.splice(0).forEach(r=>r());
 }finally{releases.splice(0).forEach(r=>r());gateway.close();await new Promise<void>(r=>server.close(()=>r()));}
});
