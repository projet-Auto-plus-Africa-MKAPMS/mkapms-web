import assert from "node:assert/strict";
import test from "node:test";
import { encodeVoicePacket,decodeVoicePacket,encodeVoiceOutput,decodeVoiceOutput,createVoiceOutputQueue,pcmRms,VOICE_FRAME_BYTES } from "../../../../shared/standalone-voice-media.js";
import { bindGeneralVoiceMedia } from "./relay.js";
import { bindPersonalTranscript } from "./transcript.js";
import { createTurnGate, type VerifiedTurnEnd } from "./turn-control.js";
const id="ab123456-1234-1234-1234-123456789012";
const pcm=(v=0)=>{
  const a=new Uint8Array(VOICE_FRAME_BYTES), view=new DataView(a.buffer);
  for(let i=0;i<a.length;i+=2)view.setInt16(i,v,true);
  return a;
};
const fixture=()=>{
  let t=1000, stops=0, disconnected=()=>{}, callback:(g:number,f:Uint8Array)=>boolean=()=>false;
  const received:Uint8Array[]=[], sent:Uint8Array[]=[];
  const authority=new AbortController();
  const port={onClosed(fn:()=>void){disconnected=fn;return()=>{disconnected=()=>{};};},acceptPcm:async(f:Uint8Array)=>{received.push(f);},onPcm(fn:typeof callback){callback=fn;return()=>{callback=()=>false;};},stop:async()=>{stops++;}};
  const binding={accountId:7,reservationId:id,scope:"general" as const,deadlineMonotonicMs:5000,maxInputFrames:30,maxOutputFrames:30};
  return {binding,port,authority,disconnect:()=>disconnected(),received,sent,get stops(){return stops;},now:()=>t,advance:(ms:number)=>{t+=ms;},
    output:(f:Uint8Array,g=1)=>callback(g,f),sink:(p:Uint8Array)=>{sent.push(p);return true;}};
};
test("PCM RMS is measured from exact little-endian samples; packet owns a copy",()=>{
  assert.equal(pcmRms(pcm()),0);assert.equal(pcmRms(pcm(-32768)),1);assert.equal(pcmRms(pcm(16384)),.5);
  const a=pcm(123),packet=encodeVoicePacket(7,a);a.fill(0);
  assert.equal(new DataView(decodeVoicePacket(packet,7).buffer).getInt16(0,true),123);
  assert.throws(()=>decodeVoicePacket(packet,8));assert.throws(()=>pcmRms(new Uint8Array(10)));
});
test("relay rejects anonymous, other account and automotive scope",()=>{
 const f=fixture();assert.throws(()=>bindGeneralVoiceMedia(f.binding,0,f.port,f.sink,f.authority.signal,()=>true,f.now));
 assert.throws(()=>bindGeneralVoiceMedia(f.binding,99,f.port,f.sink,f.authority.signal,()=>true,f.now));
 assert.throws(()=>bindGeneralVoiceMedia({...f.binding,scope:"automotive" as "general"},7,f.port,f.sink,f.authority.signal,()=>true,f.now));
 assert.equal(f.stops,0);
});
test("real PCM flows in both directions concurrently without echo or arbitrary commands",async()=>{
 const f=fixture();let release!:()=>void;
 f.port.acceptPcm=async(frame)=>{f.received.push(frame);await new Promise<void>(r=>{release=r;});};
 const bridge=bindGeneralVoiceMedia(f.binding,7,f.port,f.sink,f.authority.signal,()=>true,f.now);
 const pending=bridge.receive(encodeVoicePacket(0,pcm(2000)),7);await Promise.resolve();await Promise.resolve();
 assert.equal(f.output(pcm(16000)),true);assert.equal(f.sent.length,1);assert.equal(pcmRms((decodeVoiceOutput(f.sent[0],0) as {pcm:Uint8Array}).pcm),16000/32768);
 release();assert.equal(await pending,true);assert.equal(f.received.length,1);
 await bridge.close();assert.equal(f.stops,1);await bridge.close();assert.equal(f.stops,1);
});
test("malformed, wrong owner, duplicate/out-of-order and over-rate input stop exactly once",async()=>{
 for(const bad of ["malformed","owner","duplicate","rate"]){
 const f=fixture(),bridge=bindGeneralVoiceMedia(f.binding,7,f.port,f.sink,f.authority.signal,()=>true,f.now);
 if(bad==="duplicate")assert.equal(await bridge.receive(encodeVoicePacket(0,pcm()),7),true);
 if(bad==="rate")for(let i=0;i<8;i++)assert.equal(await bridge.receive(encodeVoicePacket(i,pcm()),7),true);
 assert.equal(await bridge.receive(bad==="malformed"?new Uint8Array(2):encodeVoicePacket(bad==="rate"?8:0,pcm()),bad==="owner"?8:7),false);
 await bridge.close();assert.equal(f.stops,1);assert.equal(bridge.closed,true);
 }
});
test("deadline and output backpressure stop even when input remains pending",async()=>{
 const f=fixture();let release!:()=>void;f.port.acceptPcm=async()=>await new Promise<void>(r=>{release=r;});
 const bridge=bindGeneralVoiceMedia(f.binding,7,f.port,()=>false,f.authority.signal,()=>true,f.now);
 const pending=bridge.receive(encodeVoicePacket(0,pcm()),7);await Promise.resolve();await Promise.resolve();
 assert.equal(f.output(pcm()),false);await bridge.close();assert.equal(f.stops,1);release();assert.equal(await pending,false);
 const t=fixture(),b=bindGeneralVoiceMedia(t.binding,7,t.port,t.sink,t.authority.signal,()=>true,t.now);
 t.advance(4001);assert.equal(await b.receive(encodeVoicePacket(0,pcm()),7),false);await b.close();assert.equal(t.stops,1);
});
test("final pair projection strictly binds owner, scope, stable turn and text; no guest storage",async()=>{
 const calls:unknown[]=[];
 const store={appendFinalPair:async(b:unknown,v:unknown)=>{calls.push([b,v]);return "inserted" as const;}};
 const binding={accountId:7,conversationId:12,reservationId:id,scope:"general" as const,retainFinalTurns:true as const};
 assert.throws(()=>bindPersonalTranscript(binding,0,store,10,new AbortController().signal));assert.throws(()=>bindPersonalTranscript(binding,8,store,10,new AbortController().signal));
 assert.throws(()=>bindPersonalTranscript({...binding,scope:"automotive" as "general"},7,store,10,new AbortController().signal));
 const p=bindPersonalTranscript(binding,7,store,10,new AbortController().signal);
 assert.equal(await p.appendFinal({turnId:id,user:"",assistant:"partial"}),false);
 assert.equal(await p.appendFinal({turnId:"invalid",user:"bonjour",assistant:"hello"}),false);
 assert.equal(await p.appendFinal({turnId:id,user:"bonjour",assistant:"hello"}),true);
 assert.deepEqual(calls,[[binding,{turnId:id,user:"bonjour",assistant:"hello"}]]);
 p.close();assert.equal(await p.appendFinal({turnId:id,user:"bonjour",assistant:"hello"}),false);
});
test("transcript store denial/conflict stops projection, no guessed save",async()=>{
 const b={accountId:7,conversationId:12,reservationId:id,scope:"general" as const,retainFinalTurns:true as const};
 for(const result of ["denied","conflict"] as const){
 let calls=0;const p=bindPersonalTranscript(b,7,{appendFinalPair:async()=>{calls++;return result;}},10,new AbortController().signal);
 assert.equal(await p.appendFinal({turnId:id,user:"bonjour",assistant:"hello"}),false);
 assert.equal(await p.appendFinal({turnId:id,user:"bonjour",assistant:"hello"}),false);assert.equal(calls,1);
 }
});

test("authority revocation and upstream disconnect abort pending PCM and stop independently",async()=>{
 const f=fixture();let signal:AbortSignal|undefined,release!:()=>void;
 const p={...f.port,acceptPcm:async(_:Uint8Array,s:AbortSignal)=>{signal=s;await new Promise<void>(r=>{release=r;});}};
 const b=bindGeneralVoiceMedia(f.binding,7,p,f.sink,f.authority.signal,()=>true,f.now);
 const pending=b.receive(encodeVoicePacket(0,pcm()),7);await Promise.resolve();await Promise.resolve();
 f.authority.abort();await b.close();assert.equal(signal?.aborted,true);assert.equal(f.stops,1);release();assert.equal(await pending,false);
 const t=fixture(),x=bindGeneralVoiceMedia(t.binding,7,t.port,t.sink,t.authority.signal,()=>true,t.now);
 t.disconnect();await x.close();assert.equal(x.closed,true);assert.equal(t.stops,1);
});

test("idle time cannot bank arbitrarily large capture or playout burst",async()=>{
 const f=fixture(),b=bindGeneralVoiceMedia({...f.binding,maxInputFrames:150},7,f.port,f.sink,f.authority.signal,()=>true,f.now);
 f.advance(3000);for(let i=0;i<8;i++)assert.equal(await b.receive(encodeVoicePacket(i,pcm()),7),true);
 assert.equal(await b.receive(encodeVoicePacket(8,pcm()),7),false);await b.close();
 const g=fixture(),o=bindGeneralVoiceMedia({...g.binding,maxOutputFrames:150},7,g.port,g.sink,g.authority.signal,()=>true,g.now);
 g.advance(3000);for(let i=0;i<25;i++)assert.equal(g.output(pcm()),true);
 assert.equal(g.output(pcm()),false);await o.close();
});

test("Buffer transport packet cannot mutate copied PCM while queued",async()=>{
 const f=fixture();let firstRelease!:()=>void;
 const p={...f.port,acceptPcm:async(frame:Uint8Array)=>{f.received.push(frame);if(f.received.length===1)await new Promise<void>(r=>{firstRelease=r;});}};
 const b=bindGeneralVoiceMedia(f.binding,7,p,f.sink,f.authority.signal,()=>true,f.now);
 const first=b.receive(encodeVoicePacket(0,pcm(2)),7);await Promise.resolve();await Promise.resolve();
 const packet=Buffer.from(encodeVoicePacket(1,pcm(100)));
 const second=b.receive(packet,7);packet.fill(0);firstRelease();
 assert.equal(await first,true);assert.equal(await second,true);
 assert.equal(new DataView(f.received[1].buffer).getInt16(0,true),100);
 await b.close();
});
test("transcript projection revocation aborts pending write signal; no local success claim",async()=>{
 const binding={accountId:7,conversationId:12,reservationId:id,scope:"general" as const,retainFinalTurns:true as const};
 const controller=new AbortController();let release!:()=>void,signal!:AbortSignal;
 const p=bindPersonalTranscript(binding,7,{appendFinalPair:async(_b,_t,s)=>{signal=s;await new Promise<void>(r=>{release=r;});return "inserted";}},10,controller.signal);
 const pending=p.appendFinal({turnId:id,user:"bonjour",assistant:"hello"});controller.abort();assert.equal(signal.aborted,true);release();assert.equal(await pending,false);
});

test("unresponsive adapter input cannot retain queued receive promises after closure",async()=>{
 const f=fixture();let calls=0;
 const p={...f.port,acceptPcm:()=>{calls++;return new Promise<void>(()=>{});}};
 const b=bindGeneralVoiceMedia(f.binding,7,p,f.sink,f.authority.signal,()=>true,f.now);
 const pending=Array.from({length:8},(_,i)=>b.receive(encodeVoicePacket(i,pcm()),7));
 await Promise.resolve();await Promise.resolve();f.authority.abort();
 assert.deepEqual(await Promise.race([Promise.all(pending),new Promise(r=>setTimeout(()=>r("timeout"),100))]),Array(8).fill(false));
 assert.equal(calls,1);await b.close();assert.equal(f.stops,1);
});

test("ordered flush prevents stale generation audio, following generation requires explicit gate",async()=>{
 const f=fixture();let active=1;const b=bindGeneralVoiceMedia(f.binding,7,f.port,f.sink,f.authority.signal,g=>g===active,f.now);
 assert.equal(f.output(pcm(100),1),true);
 assert.equal(b.flushPlayback(1),true);
 assert.deepEqual(decodeVoiceOutput(f.sent[1],1),{kind:"flush",generation:1});
 assert.equal(f.output(pcm(200),1),true,"late canceled PCM discarded, counted");
 assert.equal(f.sent.length,2);
 active=2;assert.equal(f.output(pcm(300),2),true);
 const event=decodeVoiceOutput(f.sent[2],2);assert.equal(event.kind,"audio");assert.equal(event.generation,2);
 assert.equal(f.output(pcm(400),3),false);await b.close();assert.equal(f.stops,1);
});
test("discarded canceled audio still consumes frames; flush has strict bounded generation",async()=>{
 const f=fixture(),b=bindGeneralVoiceMedia({...f.binding,maxOutputFrames:2},7,f.port,f.sink,f.authority.signal,()=>true,f.now);
 assert.equal(b.flushPlayback(1),true);assert.equal(f.output(pcm(),1),true);assert.equal(f.output(pcm(),1),true);
 assert.equal(f.output(pcm(),1),false);assert.equal(f.sent.length,1);await b.close();
 const g=fixture(),x=bindGeneralVoiceMedia(g.binding,7,g.port,g.sink,g.authority.signal,()=>true,g.now);
 assert.equal(x.flushPlayback(0),false);await x.close();
});
test("output packet format rejects wrong sequence, generation and appended control data",()=>{
 const p=encodeVoiceOutput(3,{kind:"flush",generation:2});
 assert.deepEqual(decodeVoiceOutput(p,3),{kind:"flush",generation:2});
 assert.throws(()=>decodeVoiceOutput(p,4));assert.throws(()=>decodeVoiceOutput(new Uint8Array([...p,1]),3));
 assert.throws(()=>encodeVoiceOutput(1,{kind:"flush",generation:201}));
 const a=Buffer.from(encodeVoiceOutput(1,{kind:"audio",generation:2,pcm:pcm(123)})),d=decodeVoiceOutput(a,1);
 a.fill(0);assert.equal(d.kind,"audio");if(d.kind==="audio")assert.equal(new DataView(d.pcm.buffer).getInt16(0,true),123);
});

test("integrated inactive gate + relay orders flush before cancel; no next PCM until usage persisted",async()=>{
 const f=fixture();let gate:ReturnType<typeof createTurnGate>|undefined;
 const relay=bindGeneralVoiceMedia(f.binding,7,f.port,f.sink,f.authority.signal,g=>gate?.canDeliverAudio(g)===true,f.now);
 let finishCancel!:(e:VerifiedTurnEnd)=>void,save!:()=>void;
 const evidence:VerifiedTurnEnd={generation:1,stopped:true,usageComplete:true,usage:{responses:1,inputTokens:10,outputTokens:20,extraMicros:0n}};
 gate=createTurnGate({cancel:()=>new Promise(r=>{finishCancel=r;}),persistObservedUsage:async()=>{await new Promise<void>(r=>{save=r;});return true;},flushPlayback:relay.flushPlayback,halt:()=>{void relay.close();}},f.authority.signal,{responses:2,inputPerResponse:100,outputPerResponse:100,extraMicros:1n});
 assert.equal(gate.allocate(),1);assert.equal(f.output(pcm(100),1),true);
 const pending=gate.interrupt(1);await Promise.resolve();
 assert.deepEqual(decodeVoiceOutput(f.sent[1],1),{kind:"flush",generation:1});
 assert.equal(f.output(pcm(200),1),true);assert.equal(f.sent.length,2);
 assert.equal(gate.allocate(),null);finishCancel(evidence);
 for(let i=0;i<10&&!save;i++)await Promise.resolve();
 assert.equal(gate.allocate(),null);save();assert.equal(await pending,true);
 assert.equal(gate.allocate(),2);assert.equal(f.output(pcm(300),2),true);
 assert.equal(decodeVoiceOutput(f.sent[2],2).generation,2);
 gate.close();await relay.close();assert.equal(f.stops,1);
});

test("browser credits remain reserved until exact worklet flush ack; stalled worklet cannot queue more",()=>{
 const q=createVoiceOutputQueue();
 for(let i=0;i<25;i++)q.receive(encodeVoiceOutput(i,{kind:"audio",generation:1,pcm:pcm()}));
 q.receive(encodeVoiceOutput(25,{kind:"flush",generation:1}));
 assert.equal(q.pendingFrames,25);assert.equal(q.pendingFlushes,1);
 assert.throws(()=>q.receive(encodeVoiceOutput(26,{kind:"audio",generation:2,pcm:pcm()})));
 const r=createVoiceOutputQueue();
 r.receive(encodeVoiceOutput(0,{kind:"audio",generation:1,pcm:pcm()}));
 r.receive(encodeVoiceOutput(1,{kind:"audio",generation:1,pcm:pcm()}));
 r.receive(encodeVoiceOutput(2,{kind:"flush",generation:1}));
 r.ackRendered(1);assert.equal(r.pendingFrames,1);
 r.receive(encodeVoiceOutput(3,{kind:"audio",generation:2,pcm:pcm()}));
 r.ackFlushed(1);assert.equal(r.pendingFrames,1);
 r.ackRendered(2);assert.equal(r.pendingFrames,0);
 assert.throws(()=>r.ackRendered(1));
});
test("flush ack must match exact FIFO issued generation, no unbounded control queue",()=>{
 const q=createVoiceOutputQueue();
 q.receive(encodeVoiceOutput(0,{kind:"flush",generation:1}));
 q.receive(encodeVoiceOutput(1,{kind:"flush",generation:3}));
 assert.throws(()=>q.ackFlushed(2));assert.throws(()=>q.ackFlushed(3));
 q.ackFlushed(1);q.ackFlushed(3);assert.equal(q.pendingFlushes,0);
 for(let i=0;i<4;i++)q.receive(encodeVoiceOutput(i+2,{kind:"flush",generation:i+4}));
 assert.throws(()=>q.receive(encodeVoiceOutput(6,{kind:"flush",generation:8})));
});
