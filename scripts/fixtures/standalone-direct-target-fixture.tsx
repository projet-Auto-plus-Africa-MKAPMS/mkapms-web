/** Browser laboratory only. Synthetic audio, mocked reservation/commit/work
 * states. Never imported by product routes, no network/provider/account. */
import React,{useEffect,useRef,useState} from "react";
import {createRoot} from "react-dom/client";
import {useStandaloneDirectVoiceTarget} from "../../client/experimental/standalone-voice/StandaloneDirectVoiceTarget";
import {createDirectVoiceConsentMemory} from "../../client/src/lib/standaloneVoiceMedia/consent";
import {sameVoiceThread,mergeFinalVoiceIntoChat,type VoiceChatRecord,type DirectVoiceSessionPort,type FinalThreadTurn,type VoiceThread} from "../../client/src/lib/standaloneVoiceMedia/directSession";
import {encodeVoiceOutput} from "../../shared/standalone-voice-media";
import {createReservedVoiceSocketPort,type ReservedSocketTicket} from "../../client/src/lib/standaloneVoiceMedia/websocketPort";
const fixture={
  opens:0,activation:0,permission:0,stops:0,cleanup:0,mediaClosed:0,input:0,projected:[] as FinalThreadTurn[],restores:0,workTicks:0,deny:false,fault:"",delayPermission:false,permissionPending:false,releasePermission:()=>{},replaceAuthority:()=>{},changeNotice:()=>{},
  trackState:()=>"none",switchOwner:()=>{},emitLast:()=>{},
};
Object.assign(window,{voiceFixture:fixture});
let generatedContext:AudioContext|null=null,track:MediaStreamTrack|null=null,preparedSignal:Promise<MediaStream>|null=null;
function prepareFixtureSignal(){
  if(preparedSignal)return;
  // Browser lab only: create a synthetic source during the real click to
  // avoid WebKit autoplay restrictions on an extra (non-microphone) context.
  // The actual device permission call below still happens once after consent.
  generatedContext=new AudioContext();
  const oscillator=generatedContext.createOscillator(),gain=generatedContext.createGain(),dst=generatedContext.createMediaStreamDestination();
  oscillator.frequency.value=300;gain.gain.value=.45;oscillator.connect(gain);gain.connect(dst);oscillator.start();track=dst.stream.getAudioTracks()[0];
  fixture.trackState=()=>track?.readyState??"none";
  preparedSignal=generatedContext.resume().then(()=>dst.stream);
}
document.addEventListener("click",event=>{
 const button=(event.target as HTMLElement)?.closest("button");
 if((button?.textContent==="Conversation vocale"||button?.textContent==="Autoriser")&&!fixture.deny)prepareFixtureSignal();
},true);
const syntheticDevices=Object.freeze({async getUserMedia(){
  fixture.permission++;
  if(fixture.deny)throw Error("fixture permission denied");
  if(!preparedSignal)throw Error("fixture signal not prepared");
  const source=await preparedSignal;
  if(fixture.delayPermission)await new Promise<void>(r=>{fixture.permissionPending=true;fixture.releasePermission=r;});
  return source;
}});
// Stable own property, rather than replacing method on WebKit's potentially
// re-created MediaDevices object; the real device API is never reached.
Object.defineProperty(navigator,"mediaDevices",{configurable:true,value:syntheticDevices});
const signal=()=>{const p=new Uint8Array(960),d=new DataView(p.buffer);for(let i=0;i<960;i+=2)d.setInt16(i,8192,true);return p;};
function mockReservation(thread:VoiceThread):DirectVoiceSessionPort{
  fixture.opens++;
  const sessionId=crypto.randomUUID();
  let output:(packet:Uint8Array)=>void=()=>{},final:(event:FinalThreadTurn)=>void=()=>{};
  let seq=0,localInput=0,timer:number|null=null,ended=false,activated=false,last:FinalThreadTurn|null=null;
  const closeMedia=()=>{if(timer!==null){window.clearInterval(timer);timer=null;}fixture.mediaClosed++;};
  const media={
    async send(packet:Uint8Array){
      if(!activated||ended||packet.byteLength!==964)throw Error("fixture unauthorized PCM");
      fixture.input++;localInput++;
      if(localInput===6||localInput===18){
        const index=localInput===6?1:2;
        last={sessionId,thread,index,turnId:crypto.randomUUID(),userText:"Parole finale "+index,assistantText:"Réponse audio finale "+index,
          persistence:thread.kind==="account"?{kind:"voice-committed",voiceTurnId:crypto.randomUUID()}:{kind:"local"}};
        final(last);final(last); // duplicate transport delivery must be idempotent
      }
    },
    onOutput(cb:(p:Uint8Array)=>void){output=cb;return()=>{output=()=>{}};},
    onClose(){return()=>{};},
    close:closeMedia,
  };
  return {
    sessionId,thread,media,
    async activateMedia(){
      if(ended||activated||track?.readyState!=="live")throw Error("fixture permission not granted");
      activated=true;fixture.activation++;
      timer=window.setInterval(()=>{if(!ended)output(encodeVoiceOutput(seq++,{kind:"audio",generation:1,pcm:signal()}));},20);
    },
    onFinal(cb){final=cb;fixture.emitLast=()=>{if(last)cb(last);};return()=>{final=()=>{};};},
    async stop(){
      if(ended)return;ended=true;fixture.stops++;closeMedia();
      const ctx=generatedContext;generatedContext=null;preparedSignal=null;
      try{await ctx?.close();}catch{};fixture.cleanup++;
    },
  };
}
const memory=createDirectVoiceConsentMemory(localStorage);
function App(){
  const guest=new URL(location.href).searchParams.has("guest");
  const [thread,setThread]=useState<VoiceThread>(()=>guest?{kind:"guest",visitId:crypto.randomUUID(),threadId:crypto.randomUUID()}:
    {kind:"account",accountId:7,conversationId:12,revision:"fixture-epoch-1"});
  const [authority,setAuthority]=useState(()=>new AbortController());
  const [notice,setNotice]=useState("fixture-no-provider-v1");
  fixture.replaceAuthority=()=>setAuthority(new AbortController());
  fixture.changeNotice=()=>setNotice("fixture-no-provider-v2");
  const current=useRef(thread);current.current=thread;
  const record=useRef<readonly VoiceChatRecord[]>([]);
  const [draft,setDraft]=useState("Brouillon initial intact"),[pairs,setPairs]=useState<FinalThreadTurn[]>([]);
  const [work,setWork]=useState(false),[ticks,setTicks]=useState(0);
  useEffect(()=>{
    if(!work)return;const t=window.setInterval(()=>{fixture.workTicks++;setTicks(fixture.workTicks);},50);return()=>window.clearInterval(t);
  },[work]);
  fixture.switchOwner=()=>{
    authority.abort();
    setThread({kind:"account",accountId:8,conversationId:13,revision:"fixture-epoch-2"});
    setAuthority(new AbortController());setPairs([]);record.current=[];setDraft("Brouillon nouveau compte");
  };
  const voice=useStandaloneDirectVoiceTarget({
    thread,authority:authority.signal,consentMemory:memory,noticeVersion:notice,
    disclosure:"Fixture hors production : flux audio de test local, aucune connexion à un modèle réel. Les tours finaux restent dans le fil de cette fixture.",
    dependencies:{
      async open(t,signal){await new Promise(r=>setTimeout(r,150));if(signal.aborted)throw Error("fixture aborted");
        const ticket=(window as typeof window&{__localVoiceSocketFixture?:ReservedSocketTicket}).__localVoiceSocketFixture;
        if(!ticket)return mockReservation(t);
        if(t.kind!=="account"||!sameVoiceThread(ticket.thread,t))throw Error("fixture thread");
        fixture.opens++;const socket=createReservedVoiceSocketPort(ticket,signal,true);
        return {...socket,media:{...socket.media,async send(packet){fixture.input++;await socket.media.send(packet);}},
          async activateMedia(a){if(track?.readyState!=="live")throw Error("fixture permission");await socket.activateMedia(a);fixture.activation++;},
          async stop(){fixture.stops++;await socket.stop();const ctx=generatedContext;generatedContext=null;preparedSignal=null;try{await ctx?.close();}catch{};fixture.cleanup++;}};
      },
      isCurrent:t=>sameVoiceThread(t,current.current),
      projectFinal(e){const merged=mergeFinalVoiceIntoChat(current.current,record.current,e);if(!merged)return false;record.current=merged.messages;if(merged.added){fixture.projected.push(e);setPairs(p=>[...p,e]);}return true;},
      restoreThread(t){if(sameVoiceThread(t,current.current))fixture.restores++;},onSetupFault(code){fixture.fault=code;},
    },
  });
  return <main><h1>Fil de conversation d'origine</h1>
    <textarea aria-label="Brouillon" value={draft} onChange={e=>setDraft(e.target.value)}/>
    <button type="button" onClick={voice.open}>Conversation vocale</button>
    <button type="button" onClick={()=>setWork(true)}>Démarrer travail fixture</button>
    <output aria-label="Travail">{work?"Travail fixture "+ticks:"Aucun travail"}</output>
    <ul aria-label="Historique">{pairs.map(p=><li key={p.turnId}><p>{p.userText}</p><p>{p.assistantText}</p></li>)}</ul>{voice.dialog}
  </main>;
}
createRoot(document.getElementById("app")!).render(<App/>);
