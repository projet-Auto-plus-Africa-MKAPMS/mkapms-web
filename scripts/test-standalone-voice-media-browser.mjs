/** Isolated actual WebAudio graph. Synthetic test signal only; never opens
 * a physical microphone, external provider, account or browser session. */
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {build} from "esbuild";
import {pathToFileURL} from "node:url";
const playwright=await import(process.env.PLAYWRIGHT_ENTRY?pathToFileURL(process.env.PLAYWRIGHT_ENTRY).href:"playwright");
const js=(await build({entryPoints:["client/src/lib/standaloneVoiceMedia/controller.ts"],bundle:true,format:"esm",platform:"browser",write:false})).outputFiles[0].text;
const worklet=await readFile("client/public/ia-audio/pcm-worklet.js");
const html=`<!doctype html><meta charset="utf-8"><button id="go">Test signal</button><button id="mute">Mute</button><button id="interrupt">Interrupt</button><button id="resume-output">New generation</button><button id="close">Close</button><button id="abort">Abort</button><button id="volume">Volume zero</button><script type="module">
import {openStandaloneVoiceMedia} from '/controller.js';
window.fixture={levels:[],sent:0,opened:false,closed:false,errors:[],requested:0};
let onOutput=null,onClose=null,sequence=0,outputGeneration=1,outputOn=true,timer=null,ctrl=null,signalContext=null,track=null,authority=null,releasePermission=null;
const f=window.fixture;
navigator.mediaDevices.getUserMedia=async()=>{
 f.requested++;
 signalContext=new AudioContext();await signalContext.resume();
 const oscillator=signalContext.createOscillator(),gain=signalContext.createGain(),dst=signalContext.createMediaStreamDestination();
 oscillator.frequency.value=300;gain.gain.value=.5;oscillator.connect(gain);gain.connect(dst);oscillator.start();track=dst.stream.getAudioTracks()[0];if(f.delayPermission)await new Promise(r=>{releasePermission=r;f.permissionPending=true;});return dst.stream;
};
function outputPacket(kind,generation,amplitude=8192){
 if(!onOutput)return;
 const p=new Uint8Array(kind===1?969:9),d=new DataView(p.buffer);
 d.setUint8(0,kind);d.setUint32(1,sequence++);d.setUint32(5,generation);
 if(kind===1)for(let i=9;i<p.length;i+=2)d.setInt16(i,amplitude,true);
 onOutput(p);
}
const createPort=()=>({send:async(packet)=>{if(packet.byteLength!==964)throw Error('length');f.sent++;},onOutput(cb){onOutput=cb;return()=>{onOutput=null}},onClose(cb){onClose=cb;return()=>{onClose=null}},close(){f.closed=true;clearInterval(timer);}});
const args=()=>({consent:true,port:createPort(),signal:(authority=new AbortController()).signal,onLevel:v=>f.levels.push(v),onEnd:()=>{f.ended=true}});
window.readTrackState=()=>track?.readyState;
void openStandaloneVoiceMedia(args()).then(()=>{f.noGestureRejected=false;},()=>{f.noGestureRejected=true;});
document.querySelector('#go').onclick=async()=>{try{f.closed=false;f.ended=false;ctrl=await openStandaloneVoiceMedia(args());f.opened=true;
 timer=setInterval(()=>{if(outputOn)outputPacket(1,outputGeneration);},20);
 }catch(e){f.errors.push(String(e));}};
document.querySelector('#abort').onclick=()=>{authority?.abort();releasePermission?.();};
document.querySelector('#volume').onclick=()=>ctrl?.volume(0);
document.querySelector('#interrupt').onclick=()=>{outputOn=false;outputPacket(2,outputGeneration);outputPacket(1,outputGeneration,32767);};
document.querySelector('#resume-output').onclick=()=>{outputGeneration++;outputOn=true;};
document.querySelector('#mute').onclick=()=>ctrl?.mute(true);
document.querySelector('#close').onclick=()=>{ctrl?.close();f.trackState=track?.readyState;void signalContext?.close();};
</script>`;
const server=createServer((req,res)=>{
 if(req.url==="/controller.js"){res.setHeader("Content-Type","text/javascript");res.end(js);}
 else if(req.url==="/ia-audio/pcm-worklet.js"){res.setHeader("Content-Type","text/javascript");res.end(worklet);}
 else {res.setHeader("Content-Type","text/html");res.end(html);}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const base="http://127.0.0.1:"+server.address().port;
const webkit=process.env.QA_ENGINE==="webkit";
const browser=await (webkit?playwright.webkit:playwright.chromium).launch({headless:true,...(!webkit?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--mute-audio"]}:{})});
try{
 let page=await browser.newPage();await page.route("**/*",route=>route.request().url().startsWith(base)?route.continue():route.abort());
 await page.goto(base);await page.waitForFunction(()=>window.fixture);
 await page.waitForFunction(()=>typeof window.fixture.noGestureRejected==="boolean");
 assert.equal(await page.evaluate(()=>window.fixture.noGestureRejected),true);
 assert.equal(await page.evaluate(()=>window.fixture.requested),0);
 await page.click("#go");
 await page.waitForFunction(()=>window.fixture.opened||window.fixture.errors.length,{},{timeout:10000});
 assert.deepEqual(await page.evaluate(()=>window.fixture.errors),[]);
 await page.waitForFunction(()=>window.fixture.sent>6&&window.fixture.levels.some(v=>v.capture>.15&&v.output>.1),{},{timeout:10000});
 console.log("PASS actual AudioWorklet: simultaneous capture/playout measured PCM");
 const sentBeforeInterrupt=await page.evaluate(()=>window.fixture.sent);
 await page.click("#interrupt");
 await page.waitForFunction(()=>window.fixture.levels.slice(-5).length===5&&window.fixture.levels.slice(-5).every(v=>v.output===0)&&window.fixture.levels.slice(-5).some(v=>v.capture>.15));
 assert.ok(await page.evaluate(()=>window.fixture.sent)>sentBeforeInterrupt);
 await page.click("#resume-output");
 await page.waitForFunction(()=>window.fixture.levels.slice(-5).some(v=>v.output>.1&&v.capture>.15));
 console.log("PASS ordered generation flush rejects late PCM, actual playout RMS zero while capture continues, next generation audible graph resumes");
 await page.click("#mute");
 await page.waitForFunction(()=>window.fixture.levels.slice(-5).length===5&&window.fixture.levels.slice(-5).every(v=>v.capture===0)&&window.fixture.levels.slice(-5).some(v=>v.output>.1));
 const sent=await page.evaluate(()=>window.fixture.sent);await page.waitForTimeout(160);
 await page.click("#volume");await page.waitForFunction(()=>window.fixture.levels.slice(-5).every(v=>v.capture===0&&v.output===0));
 assert.equal(await page.evaluate(()=>window.fixture.sent),sent);
 await page.click("#close");await page.waitForFunction(()=>window.fixture.closed&&window.fixture.ended&&window.fixture.trackState==="ended");
 assert.deepEqual(await page.evaluate(()=>window.fixture.levels.at(-1)),{capture:0,output:0});
 console.log("PASS explicit permission, mute stops new input, volume zero and close end signal");
 await page.close();page=await browser.newPage();await page.route("**/*",route=>route.request().url().startsWith(base)?route.continue():route.abort());await page.goto(base);await page.waitForFunction(()=>window.fixture?.noGestureRejected===true);
 await page.evaluate(()=>{window.fixture.delayPermission=true;});
 await page.click("#go");await page.waitForFunction(()=>window.fixture.permissionPending===true||window.fixture.errors.length,{},{timeout:10000});assert.deepEqual(await page.evaluate(()=>window.fixture.errors),[]);
 await page.click("#abort");await page.waitForFunction(()=>window.fixture.ended&&window.readTrackState()==="ended");
 assert.equal(await page.evaluate(()=>window.fixture.sent),0);
 assert.equal(await page.evaluate(()=>window.fixture.opened),false);
 console.log("PASS abort during outstanding permission ends late track, sends no PCM");
}finally{await browser.close();await new Promise(r=>server.close(r));}
