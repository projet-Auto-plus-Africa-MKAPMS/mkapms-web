import { decodeVoicePacket, encodeVoiceOutput, validVoiceGeneration, VOICE_FRAME_BYTES, VOICE_FRAME_MS } from "../../../../shared/standalone-voice-media.js";

/** Only a future SERVER-OWNED adapter which can prove simultaneous PCM input
 * and output under the durable reservation may supply this port. Current
 * AutonomousVoiceRuntime is deliberately NOT wired: its handle is sequential.
 * This module cannot open a provider, reserve money or authorize a session.
 */
export interface VerifiedDuplexPort {
  acceptPcm(frame:Uint8Array, signal:AbortSignal):Promise<void>;
  onPcm(receive:(generation:number,frame:Uint8Array)=>boolean):()=>void;
  onClosed(receive:()=>void):()=>void;
  stop():Promise<void>;
}
export type GeneralVoiceBinding = Readonly<{
  accountId:number;
  reservationId:string;
  scope:"general";
  deadlineMonotonicMs:number;
  maxInputFrames:number;
  maxOutputFrames:number;
}>;
const validBinding=(b:GeneralVoiceBinding,now:number)=> b.scope==="general"&&Number.isSafeInteger(b.accountId)&&b.accountId>0&&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(b.reservationId)&&
  Number.isFinite(b.deadlineMonotonicMs)&&b.deadlineMonotonicMs>now&&b.deadlineMonotonicMs-now<=30*60_000&&
  Number.isSafeInteger(b.maxInputFrames)&&b.maxInputFrames>0&&b.maxInputFrames<=90_000&&
  Number.isSafeInteger(b.maxOutputFrames)&&b.maxOutputFrames>0&&b.maxOutputFrames<=90_000;

/** Closed, non-mounted binary relay. Identity & reservation are resolved by
 * future authenticated middleware, NEVER parsed from client packets.
 * Strict ordering, bounded queue, rate and total frames, independent stop.
 * No arbitrary provider session.update, text, file, tool or billing message.
 */
export function bindGeneralVoiceMedia(
  binding:GeneralVoiceBinding,
  authenticatedAccountId:number,
  port:VerifiedDuplexPort,
  send:(packet:Uint8Array)=>boolean,
  authoritySignal:AbortSignal,
  authorizeOutput:(generation:number)=>boolean,
  now:()=>number=()=>performance.now(),
  onClose?:()=>void,
) {
  const started=now();
  if(authoritySignal.aborted||!validBinding(binding,started)||authenticatedAccountId!==binding.accountId)throw Error("VOICE_BINDING");
  const b=Object.freeze({...binding});
  let closed=false,input=0,output=0,outputSequence=0,queued=0,lastGeneration=0,flushedThrough=0;
  let chain=Promise.resolve();
  let unsub:()=>void=()=>{},unsubClosed:()=>void=()=>{};
  const operation=new AbortController();
  let stopTask:Promise<void>|null=null;
  // Stop is called even if incoming frame processing has not resolved.
  // Its outcome is NOT billing evidence: future runtime must reconcile the call.
  const close=()=>{
    if(stopTask)return stopTask;
    let resolveStop!:()=>void,rejectStop!:(e:unknown)=>void;
    // Publish the stop promise before abort/unsubscribe callbacks can reenter.
    stopTask=new Promise<void>((resolve,reject)=>{resolveStop=resolve;rejectStop=reject;});
    stopTask.catch(()=>{});
    closed=true;clearTimeout(timer);operation.abort();
    try{onClose?.();}catch{}
    authoritySignal.removeEventListener("abort",stopFromAuthority);
    for(const fn of [unsub,unsubClosed])try{fn();}catch{/* still stop owned port */}
    // Bound the caller's wait even if a defective port ignores termination.
    // Always observe late result, but never treat timeout as provider stop proof.
    const deadline=setTimeout(()=>rejectStop(Error("VOICE_STOP_UNPROVEN")),8000);
    Promise.resolve().then(()=>port.stop()).then(
      ()=>{clearTimeout(deadline);resolveStop();},
      e=>{clearTimeout(deadline);rejectStop(e);},
    ); // no unhandled rejection, caller can inspect stop result
    return stopTask;
  };
  const stopFromAuthority=()=>{void close();};
  const timer=setTimeout(()=>{void close();},Math.max(1,b.deadlineMonotonicMs-started));
  const alive=()=>!closed&&!authoritySignal.aborted&&now()<b.deadlineMonotonicMs;
  // Token buckets cap *stored* credits. Idle sessions never accumulate a
  // machine-speed burst of thousands of frames. A backward clock fails closed.
  const bucket=(capacity:number)=>{
    let tokens=capacity,last=started;
    return ()=>{
      const t=now();
      if(!Number.isFinite(t)||t<last)return false;
      tokens=Math.min(capacity,tokens+(t-last)/VOICE_FRAME_MS);last=t;
      if(tokens<1)return false;
      tokens--;return true;
    };
  };
  const inputToken=bucket(8),outputToken=bucket(25);
  const fail=()=>{void close();return false;};
  const accept=(frame:Uint8Array):Promise<boolean>=>new Promise(resolve=>{
    let done=false;
    const finish=(ok:boolean)=>{if(done)return;done=true;clearTimeout(timer);operation.signal.removeEventListener("abort",cancel);resolve(ok);};
    const cancel=()=>finish(false);
    const timer=setTimeout(()=>{fail();finish(false);},Math.max(1,Math.min(2000,b.deadlineMonotonicMs-now())));
    operation.signal.addEventListener("abort",cancel,{once:true});
    if(operation.signal.aborted){cancel();return;}
    // Observe late completion/rejection after closure, but never resume queue.
    Promise.resolve().then(()=>operation.signal.aborted?undefined:port.acceptPcm(frame,operation.signal))
      .then(()=>finish(alive()),()=>finish(fail()));
  });
  try {
    authoritySignal.addEventListener("abort",stopFromAuthority,{once:true});
    unsubClosed=port.onClosed(stopFromAuthority);if(closed){unsubClosed();throw Error("VOICE_CLOSED");}
    unsub=port.onPcm((generation,frame)=>{
      if(!alive()||output>=b.maxOutputFrames||!outputToken()||!validVoiceGeneration(generation))return fail();
      output++; // count even canceled/late adapter audio against reservation
      try{
        // Validate every frame, even when it will be discarded. Stale output
        // after an ordered flush never reaches the browser; it still consumed
        // adapter/media allowance and must remain in financial usage evidence.
        if(!(frame instanceof Uint8Array)||frame.byteLength!==VOICE_FRAME_BYTES)return fail();
        if(generation<=flushedThrough)return true;
        if(generation<lastGeneration||authorizeOutput(generation)!==true)return fail();
        lastGeneration=generation;
        const packet=encodeVoiceOutput(outputSequence++,{kind:"audio",generation,pcm:frame});
        return send(packet)===true||fail();
      }catch{return fail();}
    });
    if(closed)unsub();
  } catch {void close();throw Error("VOICE_BINDING");}
  return Object.freeze({
    /** Every call bound to the identity of the authenticated socket, not JSON.
     * Caller MUST close on revocation/re-authentication/logout/disconnect.
     * Per-packet grant checks and financial accounting belong to reserved runtime.
     */
    receive(packet:Uint8Array, transportAccountId:number):Promise<boolean>{
      if(!alive()||transportAccountId!==b.accountId||queued>=8||input>=b.maxInputFrames||!inputToken())return Promise.resolve(fail());
      let frame:Uint8Array;
      try{frame=decodeVoicePacket(packet,input++);}catch{return Promise.resolve(fail());}
      queued++;
      const work=chain.then(async()=>{
        if(!alive())return fail();
        return (await accept(frame))&&alive()||fail();
      }).catch(fail).finally(()=>{queued--;});
      chain=work.then(()=>{});
      return work;
    },
    /** Internal gate only. True means flush control was handed to the ordered
     * media transport, not acknowledged remote stop nor financial evidence.
     * The browser will discard queued samples at its next audio render quantum.
     */
    flushPlayback(generation:number):boolean{
      if(!alive()||!validVoiceGeneration(generation)||generation<=flushedThrough||generation<lastGeneration)return fail();
      flushedThrough=generation;
      try{return send(encodeVoiceOutput(outputSequence++,{kind:"flush",generation}))===true||fail();}
      catch{return fail();}
    },
    close,
    get closed(){return closed;},
  });
}
