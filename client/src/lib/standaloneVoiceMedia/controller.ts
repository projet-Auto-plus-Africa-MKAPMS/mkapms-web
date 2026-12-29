import { createVoiceOutputQueue, encodeVoicePacket } from "../../../../shared/standalone-voice-media";

/** The caller must obtain a real authenticated, reserved session before providing
 * this port. No URL/credential/provider in this module. Never imported by UI today.
 * A transport implementation must enforce server deadlines independently.
 */
export interface ReservedVoiceMediaPort {
  send(packet: Uint8Array): Promise<void>;
  onOutput(receive: (packet: Uint8Array) => void): () => void;
  onClose(receive: () => void): () => void;
  close(): void;
}
export type RealAudioLevel = Readonly<{ capture: number; output: number }>;
const zero:RealAudioLevel = {capture:0,output:0};

/** A short-lived one-shot audio context prepared during the actual blue button
 * or initial-consent gesture. Does not request, open or record a microphone.
 * Lets an authenticated reservation resolve asynchronously without a second
 * artificial mic/send click. Expired/hidden/reused tickets fail closed.
 */
export type PreparedVoiceGesture=Readonly<{close():void}>;
type GestureState={context:AudioContext;resumed:Promise<void>;expires:number;transfer():void;releaseAnchor():void};
const preparedGestures=new WeakMap<object,GestureState>();
export function prepareStandaloneVoiceGesture():PreparedVoiceGesture{
  if(!window.isSecureContext||document.hidden||navigator.userActivation?.isActive!==true||
     !navigator.mediaDevices?.getUserMedia||typeof AudioWorkletNode!=="function")throw Error("VOICE_PERMISSION_OR_SUPPORT");
  const context=new AudioContext(),expires=performance.now()+8000;
  // A silent zero-valued graph keeps the prepared context alive on WebKit
  // until permission/reservation completes. No microphone or audible signal.
  let anchor:ConstantSourceNode|null=null,resumed:Promise<void>;
  let anchorReleased=false;
  const releaseAnchor=()=>{if(anchorReleased)return;anchorReleased=true;try{anchor?.stop();}catch{};try{anchor?.disconnect();}catch{};};
  try{
    anchor=context.createConstantSource();anchor.offset.value=0;anchor.connect(context.destination);anchor.start();
    resumed=context.resume();
  }catch{releaseAnchor();try{void context.close().catch(()=>{});}catch{};throw Error("VOICE_CONTEXT_RESUME");}
  let closed=false;
  resumed.catch(()=>close());
  const cleanup=()=>{
    window.clearTimeout(timer);document.removeEventListener("visibilitychange",visibility);window.removeEventListener("pagehide",close);
    preparedGestures.delete(ticket);
  };
  const close=()=>{if(closed)return;closed=true;cleanup();releaseAnchor();try{void context.close().catch(()=>{});}catch{/* already closed */}};
  const visibility=()=>{if(document.hidden)close();};
  const ticket=Object.freeze({close});
  const timer=window.setTimeout(close,8000);
  document.addEventListener("visibilitychange",visibility);
  window.addEventListener("pagehide",close,{once:true});
  preparedGestures.set(ticket,{context,resumed,expires,transfer:()=>{closed=true;cleanup();},releaseAnchor});
  return ticket;
}
export function isPreparedStandaloneVoiceGesture(ticket:PreparedVoiceGesture):boolean{
  const state=preparedGestures.get(ticket);
  return !!state&&!document.hidden&&performance.now()<state.expires;
}
function consumePreparedGesture(ticket:PreparedVoiceGesture):GestureState{
  const state=preparedGestures.get(ticket);
  if(!state||document.hidden||performance.now()>=state.expires){ticket.close();throw Error("VOICE_GESTURE_EXPIRED");}
  state.transfer();
  return state;
}


/** Starting capture requires active user gesture, explicit feature-specific consent,
 * visible document, secure origin and an already reserved authenticated port.
 * Native OS/device permission remains outside this module; no prompt spoofing.
 * No recording or localStorage, microphone never feeds the speaker.
 */
export async function openStandaloneVoiceMedia(options: Readonly<{
  consent: true;
  port: ReservedVoiceMediaPort;
  onLevel(level: RealAudioLevel): void;
  onEnd(): void;
  signal: AbortSignal;
  gesture?:PreparedVoiceGesture;
  /** Reserved runtime activation only after OS permission granted and before
   * any PCM is connected/sent. Future adapter must retain independent quota,
   * billing and stop guarantees; never call a paid adapter from this module. */
  beforeCapture?:(signal:AbortSignal)=>Promise<void>;
}>): Promise<Readonly<{ mute(value:boolean):void; volume(value:number):void; close():void }>> {
  let stream:MediaStream|null=null, context:AudioContext|null=null, node:AudioWorkletNode|null=null;
  let source:MediaStreamAudioSourceNode|null=null,releasePreparedAnchor:()=>void=()=>{};
  let closed=false, muted=false, generation=0, input=0;
  let flushTimeout:number|null=null;
  const outputQueue=createVoiceOutputQueue();
  let inputChain=Promise.resolve();
  const lifetime=new AbortController();
  let unsubOutput:()=>void=()=>{},unsubClose:()=>void=()=>{};
  const close=()=>{
    if(closed)return;closed=true;lifetime.abort();
    if(flushTimeout!==null)window.clearTimeout(flushTimeout);flushTimeout=null;
    options.signal.removeEventListener("abort",close);
    document.removeEventListener("visibilitychange",visibility);
    window.removeEventListener("pagehide",close);
    for(const fn of [unsubOutput,unsubClose,()=>node?.port.postMessage({type:"close"}),()=>source?.disconnect(),()=>node?.disconnect(),()=>node?.port.close(),releasePreparedAnchor,()=>options.port.close()])try{fn();}catch{/* cleanup continues */}
    stream?.getTracks().forEach(t=>{try{t.stop();}catch{/* already stopped */}});
    try{if(context)void context.close().catch(()=>{});}catch{/* already closed */}
    try{options.onLevel(zero);}catch{/* consumer disposed */}
    try{options.onEnd();}catch{/* consumer disposed */}
  };
  const visibility=()=>{if(document.hidden)close();};
  const watchFlush=()=>{
    if(flushTimeout!==null)window.clearTimeout(flushTimeout);
    flushTimeout=outputQueue.pendingFlushes?window.setTimeout(close,1000):null;
  };
  const guard=()=>{
    if(closed||options.signal.aborted||document.hidden)throw Error("VOICE_CLOSED");
  };
  // Reject immediately on local/authority abort, even if a browser permission
  // sheet is unresolved; always observe late grants and release their tracks.
  function bounded<T>(pending:Promise<T>,limit:number,code:string,disposeLate?:(v:T)=>void):Promise<T>{
    return new Promise<T>((resolve,reject)=>{
      let done=false;
      const finish=(error?:unknown,value?:T)=>{
        if(done){if(!error&&value!==undefined)try{disposeLate?.(value);}catch{/* cleanup */}return;}
        done=true;clearTimeout(timer);lifetime.signal.removeEventListener("abort",cancel);
        if(error)reject(error);else resolve(value as T);
      };
      const cancel=()=>finish(Error("VOICE_CLOSED"));
      const timer=window.setTimeout(()=>{finish(Error("VOICE_SETUP_TIMEOUT"));close();},limit);
      lifetime.signal.addEventListener("abort",cancel,{once:true});
      if(lifetime.signal.aborted)cancel();
      pending.then(v=>finish(undefined,v),()=>finish(Error(code)));
    });
  }
  const stopTracks=(media:MediaStream)=>media.getTracks().forEach(t=>{try{t.stop();}catch{/* already stopped */}});
  try {
    if(options.consent!==true||!window.isSecureContext||(!options.gesture&&navigator.userActivation?.isActive!==true)||
       !navigator.mediaDevices?.getUserMedia||typeof AudioWorkletNode!=="function")throw Error("VOICE_PERMISSION_OR_SUPPORT");
    guard();
    options.signal.addEventListener("abort",close,{once:true});
    document.addEventListener("visibilitychange",visibility);
    window.addEventListener("pagehide",close,{once:true});
    unsubClose=options.port.onClose(close);
    if(closed){unsubClose();throw Error("VOICE_CLOSED");}
    // If session authorization awaited the network, consume the context that
    // was opened on the genuine earlier gesture. Still no mic until authorized.
    const prepared=options.gesture?consumePreparedGesture(options.gesture):null;
    context=prepared?.context??new AudioContext();releasePreparedAnchor=prepared?.releaseAnchor??(()=>{});
    await bounded(prepared?.resumed??context.resume(),8000,"VOICE_CONTEXT_RESUME");guard();
    context.addEventListener("statechange",()=>{if(context?.state!=="running")close();});
    if(context.state!=="running")throw Error("VOICE_CONTEXT");
    await bounded(context.audioWorklet.addModule("/ia-audio/pcm-worklet.js"),8000,"VOICE_WORKLET_LOAD");guard();
    if(context.state!=="running")throw Error("VOICE_CONTEXT");
    const granted=await bounded(navigator.mediaDevices.getUserMedia({video:false,audio:{channelCount:1,echoCancellation:true,noiseSuppression:true}}),60000,"VOICE_MIC_PERMISSION",stopTracks);
    if(closed||options.signal.aborted||document.hidden||context.state!=="running"||
       !granted.getAudioTracks().some(t=>t.readyState==="live")){stopTracks(granted);throw Error("VOICE_CLOSED");}
    stream=granted;
    for(const track of stream.getAudioTracks())track.addEventListener("ended",close,{once:true});
    source=context.createMediaStreamSource(stream);
    node=new AudioWorkletNode(context,"alhud-standalone-pcm",{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1]});
    const worklet=node;
    worklet.addEventListener("processorerror",close,{once:true});
    node.port.onmessage=({data:m})=>{
      if(closed)return;
      if(m?.type==="fault"){close();return;}
      if(m?.type==="capture"){
        // Frames posted before mute are deliberately discarded, not sent later.
        if(muted||m.generation!==generation){worklet.port.postMessage({type:"capture-ack"});return;}
        const frame=m.frame as Uint8Array, capturedGeneration=generation;
        inputChain=inputChain.then(async()=>{
          if(closed)return;
          if(!muted&&capturedGeneration===generation)await options.port.send(encodeVoicePacket(input++,frame));
          if(!closed)worklet.port.postMessage({type:"capture-ack"});
        }).catch(close);
      }else if(m?.type==="output-rendered"){
        try{outputQueue.ackRendered(m.generation);}catch{close();}
      }else if(m?.type==="output-flushed"){
        try{outputQueue.ackFlushed(m.generation);watchFlush();}catch{close();}
        // Graph acknowledgment only, never provider stop evidence.
      }else if(m?.type==="level"&&Number.isFinite(m.capture)&&Number.isFinite(m.output)&&m.capture>=0&&m.capture<=1&&m.output>=0&&m.output<=1){
        // RMS produced only from real audio graph. No estimate from ASR/words.
        try{options.onLevel({capture:muted?0:m.capture,output:m.output});}catch{close();}
      }else close();
    };
    unsubOutput=options.port.onOutput(packet=>{
      if(closed)return;
      try{
        const event=outputQueue.receive(packet);
        if(!event)return; // canceled generation already purged
        if(event.kind==="flush"){
          if(outputQueue.pendingFlushes===1)watchFlush();
          worklet.port.postMessage({type:"flush-output",generation:event.generation});
        }else worklet.port.postMessage({type:"output",frame:event.pcm,generation:event.generation},[event.pcm.buffer]);
      }catch{close();}
    });
    if(closed){unsubOutput();throw Error("VOICE_CLOSED");}
    if(context.state!=="running"||!stream.getAudioTracks().some(t=>t.readyState==="live"))throw Error("VOICE_CLOSED");
    guard();
    if(options.beforeCapture)await bounded(Promise.resolve().then(()=>{guard();return options.beforeCapture!(lifetime.signal);}),8000,"VOICE_ACTIVATION_FAILED");
    guard();if(context.state!=="running"||!stream.getAudioTracks().some(t=>t.readyState==="live"))throw Error("VOICE_CLOSED");
    source.connect(node);node.connect(context.destination);releasePreparedAnchor();
    return Object.freeze({
      mute(value:boolean){
        if(closed||typeof value!=="boolean"||muted===value)return;muted=value;generation++;
        stream?.getAudioTracks().forEach(t=>{t.enabled=!value;});
        worklet.port.postMessage({type:"mute",value,generation});
      },
      volume(value:number){
        if(!closed&&Number.isFinite(value)&&value>=0&&value<=1)worklet.port.postMessage({type:"volume",value});
      },
      close,
    });
  }catch(error){options.gesture?.close();close();throw error;}
}
