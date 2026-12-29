import test from "node:test";
import assert from "node:assert/strict";
globalThis.sampleRate=48000;
globalThis.AudioWorkletProcessor=class {
  constructor(){this.messages=[];this.port={postMessage:(m)=>this.messages.push(m),onmessage:null};}
};
const {CaptureResampler,StandaloneVoiceProcessor}=await import("../client/public/ia-audio/pcm-worklet.js");
const level=(messages)=>messages.filter(m=>m.type==="level").at(-1);
const pcm=(value)=>{const a=new Uint8Array(960),v=new DataView(a.buffer);for(let i=0;i<960;i+=2)v.setInt16(i,value,true);return a;};
const command=(p,data)=>p.port.onmessage({data});
const quantum=(p,value=0)=>{const src=new Float32Array(128).fill(value),out=new Float32Array(128);return {active:p.process([[src]],[[out]]),out};};
test("24kHz 20ms PCM from 44.1/48/96kHz; no gap at quantum boundaries",()=>{
 for(const rate of [44100,48000,96000]){
  const frames=[], r=new CaptureResampler(rate,f=>{frames.push(f);});
  const total=rate/10; for(let i=0;i<total;i+=128)r.push(new Float32Array(Math.min(128,total-i)).fill(.5));
  assert.equal(frames.length,5,rate);
  for(const frame of frames){assert.equal(frame.length,960);assert.equal(new DataView(frame.buffer).getInt16(0,true),16384);}
 }
 assert.throws(()=>new CaptureResampler(8000,()=>{}));
});
test("real input and rendered output RMS simultaneously; no microphone monitor",()=>{
 const p=new StandaloneVoiceProcessor();
 command(p,{type:"output",generation:1,frame:pcm(8192)});command(p,{type:"output",generation:1,frame:pcm(8192)});
 for(let i=0;i<15;i++){const {out}=quantum(p,.5);assert.ok(out.every(v=>v===.25));}
 assert.ok(Math.abs(level(p.messages).capture-.5)<1e-6);
 assert.ok(Math.abs(level(p.messages).output-.25)<1e-6);
 assert.equal(p.messages.filter(m=>m.type==="output-rendered").length,2);
 for(let i=0;i<15;i++)assert.ok(quantum(p,.5).out.every(v=>v===0));
 assert.equal(level(p.messages).output,0);assert.equal(level(p.messages).capture,.5);
});
test("mute zeroes source, volume affects rendered RMS rather than packet RMS",()=>{
 const p=new StandaloneVoiceProcessor();
 command(p,{type:"mute",value:true,generation:1});command(p,{type:"volume",value:.5});
 command(p,{type:"output",generation:1,frame:pcm(16384)});command(p,{type:"output",generation:1,frame:pcm(16384)});
 for(let i=0;i<15;i++)quantum(p,.9);
 assert.equal(p.messages.filter(m=>m.type==="capture").length,0);
 assert.equal(level(p.messages).capture,0);assert.equal(level(p.messages).output,.25);
 command(p,{type:"mute",value:false,generation:2});
 for(let i=0;i<15;i++)quantum(p,.25);
 assert.equal(p.messages.filter(m=>m.type==="capture").length,2);assert.ok(p.messages.filter(m=>m.type==="capture").every(m=>m.generation===2));
 assert.equal(level(p.messages).capture,.25);assert.equal(level(p.messages).output,0);
 command(p,{type:"close"});assert.equal(quantum(p,.25).active,false);
});
test("bounded queue and missing capture acknowledgement fail closed",()=>{
 const p=new StandaloneVoiceProcessor(); for(let i=0;i<80;i++)quantum(p,.5);
 assert.equal(p.closed,true);assert.ok(p.messages.some(m=>m.type==="fault"));
 const q=new StandaloneVoiceProcessor();for(let i=0;i<26;i++)command(q,{type:"output",generation:1,frame:pcm(0)});
 assert.equal(q.closed,true);assert.ok(q.messages.some(m=>m.type==="fault"));
});

test("flush discards the currently rendered frame and old queued/stale audio; new generation renders",()=>{
 const p=new StandaloneVoiceProcessor();
 command(p,{type:"output",generation:1,frame:pcm(8192)});
 command(p,{type:"output",generation:1,frame:pcm(8192)});
 assert.ok(quantum(p,.25).out.every(v=>v===.25));
 command(p,{type:"flush-output",generation:1});
 assert.deepEqual(p.messages.at(-1),{type:"output-flushed",generation:1});
 command(p,{type:"output",generation:1,frame:pcm(32767)});
 assert.ok(quantum(p,.25).out.every(v=>v===0));
 command(p,{type:"output",generation:2,frame:pcm(16384)});
 for(let i=0;i<5;i++)assert.ok(quantum(p,.25).out.every(v=>v===.5));
 assert.equal(p.closed,false);
});
