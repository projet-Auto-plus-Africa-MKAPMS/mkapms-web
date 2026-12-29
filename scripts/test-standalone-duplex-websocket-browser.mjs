/** Real loopback WebSocket + actual browser AudioWorklet + direct target.
 * Acoustic/semantic events, PCM output, usage and store are explicit synthetic
 * fixtures; no model, actual microphone, provider, paid account, or public route. */
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {randomBytes,randomUUID} from "node:crypto";
import {readFile} from "node:fs/promises";
import {build} from "esbuild";
import {pathToFileURL} from "node:url";
import {createInactiveDirectVoiceGateway} from "../server/intelligences/voix-autonome/transport/duplex-websocket.ts";
const playwright=await import(process.env.PLAYWRIGHT_ENTRY?pathToFileURL(process.env.PLAYWRIGHT_ENTRY).href:"playwright");
const compiled=await build({entryPoints:["scripts/fixtures/standalone-direct-target-fixture.tsx"],bundle:true,format:"esm",platform:"browser",outdir:"fixture",write:false,jsx:"automatic"});
const js=compiled.outputFiles.find(f=>f.path.endsWith(".js")).text,css=compiled.outputFiles.find(f=>f.path.endsWith(".css")).text;
const worklet=await readFile("client/public/ia-audio/pcm-worklet.js"),thread={kind:"account",accountId:7,conversationId:12,revision:"fixture-epoch-1"};
const ticket={sessionId:randomUUID(),thread,ticket:randomBytes(32).toString("base64url"),expiresAt:Date.now()+90000};
let calls=[],used=false,admitted=0,observed=0,attached=false,frames=0,outputFrames=0,stopped=false,barge=false,signalActive=false,turns=[];
const auth=new AbortController(),closeHandlers=new Set();
let onSpeech=()=>false,onDone=()=>false,onPcm=()=>false,timer=null,active=null;
const sample=()=>{const p=new Uint8Array(960),d=new DataView(p.buffer);for(let i=0;i<960;i+=2)d.setInt16(i,8192,true);return p;};
const stopSignal=()=>{if(timer!==null)clearInterval(timer);timer=null;signalActive=false;};
const usage=g=>({responses:g,inputTokens:g*10,outputTokens:g*8,extraMicros:0n});
let speechId=0;
function startSpeech(){speechId++;onSpeech({kind:"started",speechId});}
const endSpeech=()=>onSpeech({kind:"ended",speechId});
const driver={
 media:{async acceptPcm(frame){
  frames++;assert.equal(frame.byteLength,960);
  // Deterministic acoustic-event fixture from actual incoming frame count.
  // Never claim this is trained VAD or a model.
  if(frames===2)startSpeech();if(frames===6)endSpeech();
  if(frames===18){barge=signalActive;startSpeech();}
  if(frames===24)endSpeech();
  if(frames===60)startSpeech();if(frames===66)endSpeech();
 },onPcm(fn){onPcm=fn;return()=>{};},onClosed(fn){closeHandlers.add(fn);return()=>closeHandlers.delete(fn);},
 async stop(){if(stopped)return;stopped=true;stopSignal();for(const fn of closeHandlers)fn();}},
 onSpeech(fn){onSpeech=fn;return()=>{};},onCompleted(fn){onDone=fn;return()=>{};},
 async beginResponse(g,turnId){assert.equal(admitted,g);calls.push("begin-"+g);active=g;signalActive=true;let n=0;
  timer=setInterval(()=>{if(!onPcm(g,sample())){stopSignal();return;}outputFrames++;n++;
   if(g>1&&n>=12){stopSignal();active=null;onDone({generation:g,turnId,stopped:true,usageComplete:true,usage:usage(g),userText:"Parole finale "+(g-1),assistantText:"Réponse audio finale "+(g-1),finalProofRef:"fixture-final-"+g});}
  },20);
 },
 async cancelResponse(g){assert.equal(active,g);stopSignal();active=null;calls.push("cancel-"+g);return {generation:g,stopped:true,usageComplete:true,usage:usage(g)};}
};
const server=createServer((req,res)=>{
 if(req.url==="/fixture.js"){res.setHeader("Content-Type","text/javascript");res.end(js);}
 else if(req.url==="/fixture.css"){res.setHeader("Content-Type","text/css");res.end(css);}
 else if(req.url==="/ia-audio/pcm-worklet.js"){res.setHeader("Content-Type","text/javascript");res.end(worklet);}
 else {res.setHeader("Content-Type","text/html");res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta charset="utf-8"><link rel="stylesheet" href="/fixture.css"><div id="app"></div><script>window.__localVoiceSocketFixture='+JSON.stringify(ticket).replace(/</g,"\\u003c")+'</script><script type="module" src="/fixture.js"></script>');}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));const base="http://127.0.0.1:"+server.address().port;
const gateway=createInactiveDirectVoiceGateway({origins:[base],isolatedLoopbackFixture:true,authorize:async(_req,value)=>{
 if(value!==ticket.ticket||used)return null;used=true;
 return {accountId:7,reservationId:ticket.sessionId,authority:auth.signal,abandon(){},
  async activate(){calls.push("activate");return {authenticatedAccountId:7,
   mediaBinding:{accountId:7,reservationId:ticket.sessionId,scope:"general",deadlineMonotonicMs:performance.now()+15000,maxInputFrames:700,maxOutputFrames:700},
   chatBinding:{accountId:7,conversationId:12,authSessionVersion:1,reservationId:ticket.sessionId,originLease:randomUUID(),grantId:"fixture",noticeVersion:"fixture-no-provider-v1",scope:"general",surface:"standalone-personal-chat",retainFinalTurns:true},
   limits:{responses:3,inputPerResponse:100,outputPerResponse:100,extraMicros:0n},driver,
   durable:{async claimAttachment(){if(attached)return false;attached=true;return true;},async admit(_b,g){if(g!==admitted+1||observed!==g-1)return false;admitted=g;calls.push("admit-"+g);return true;},
    async observe(u){observed=u.responses;calls.push("usage-"+observed);return true;},
    async store(_b,t){assert.equal(observed,t.generation);calls.push("store-"+t.generation);const row={id:randomUUID(),turnId:t.turnId,ordinal:t.ordinal,generation:t.generation,userText:t.userText,assistantText:t.assistantText,createdAt:new Date().toISOString()};turns.push(row);return {kind:"inserted",turn:row};},
    halt(reason){calls.push("halt-"+reason);}},
  };}};
}});
server.on("upgrade",gateway.upgrade);
const webkit=process.env.QA_ENGINE==="webkit";
const browser=await (webkit?playwright.webkit:playwright.chromium).launch({headless:true,...(!webkit?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--mute-audio"]}:{})});
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 await page.route("**/*",route=>route.request().url().startsWith(base)?route.continue():route.abort());
 await page.goto(base);await page.getByRole("button",{name:"Démarrer travail fixture"}).click();
 const draft=page.getByRole("textbox",{name:"Brouillon"});assert.equal(await draft.inputValue(),"Brouillon initial intact");
 await page.getByRole("button",{name:"Conversation vocale",exact:true}).click();
 const dialog=page.getByRole("dialog",{name:"Communication vocale"});await dialog.waitFor();
 assert.equal(used,false);assert.equal(await page.evaluate(()=>window.voiceFixture.permission),0);
 await dialog.getByRole("checkbox").check();await dialog.getByRole("button",{name:"Autoriser",exact:true}).click();
 await dialog.getByRole("button",{name:"Couper le microphone"}).waitFor();await page.waitForFunction(()=>window.voiceFixture.activation===1);
 assert.equal(await dialog.locator("textarea").count(),0);assert.equal(await dialog.getByRole("button",{name:/^Envoyer|^Parler$/}).count(),0);
 await page.waitForFunction(()=>{const e=document.querySelector(".alhud-direct-orb");return parseFloat(e.style.getPropertyValue("--direct-capture"))>.08&&parseFloat(e.style.getPropertyValue("--direct-output"))>.08;},{},{timeout:12000});
 await page.waitForFunction(()=>window.voiceFixture.projected.length===2,{},{timeout:12000});
 assert(barge);assert(frames>=66&&outputFrames>20);assert.deepEqual(turns.map(t=>t.generation),[2,3]);assert.equal(await page.evaluate(()=>window.voiceFixture.permission),1);
 const workTicks=await page.evaluate(()=>window.voiceFixture.workTicks);
 await dialog.getByRole("button",{name:"Terminer la communication"}).click();await dialog.waitFor({state:"detached"});
 await page.getByText("Parole finale 1",{exact:true}).waitFor();await page.getByText("Réponse audio finale 2",{exact:true}).waitFor();
 assert.equal(await draft.inputValue(),"Brouillon initial intact");await page.waitForFunction(t=>window.voiceFixture.workTicks>t,workTicks);
 await page.waitForFunction(()=>window.voiceFixture.trackState()==="ended"&&window.voiceFixture.stops===1);
 assert.deepEqual(calls.slice(0,12),["activate","admit-1","begin-1","cancel-1","usage-1","admit-2","begin-2","usage-2","store-2","admit-3","begin-3","usage-3"]);
 assert.equal(calls[12],"store-3");assert(stopped);
 console.log("PASS actual browser WebAudio over loopback WebSocket, one consent, automatic synthetic acoustic turns/cancel, both measured levels, same-thread 2 final pairs, draft and independent work fixture; NO real model/device/provider");
}finally{gateway.close();await browser.close();await new Promise(r=>server.close(r));}
