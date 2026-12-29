import { pcmRms } from "../../../../shared/standalone-voice-media.js";
import type { VoiceUsage } from "../contracts.js";

/** A measured energy detector, NOT a trained speech classifier. Non-speech noise
 * may cross the threshold. No text inference, no provider call, no automatic
 * response. Use a verified acoustic/semantic detector before auto-turn activation.
 */
export function createEnergyActivityDetector(config:Readonly<{
  startThreshold:number; endThreshold:number; startFrames:number; endFrames:number;
}>) {
  const {startThreshold,endThreshold,startFrames,endFrames}=config;
  if(!Number.isFinite(startThreshold)||!Number.isFinite(endThreshold)||endThreshold<0||startThreshold<=endThreshold||startThreshold>1||
     !Number.isSafeInteger(startFrames)||startFrames<1||startFrames>50||
     !Number.isSafeInteger(endFrames)||endFrames<2||endFrames>100)throw Error("VOICE_ACTIVITY_CONFIG");
  let active=false,consecutive=0;
  return Object.freeze({
    observe(frame:Uint8Array):"begin"|"end"|null{
      const level=pcmRms(frame);
      if(!active){
        consecutive=level>=startThreshold?consecutive+1:0;
        if(consecutive>=startFrames){active=true;consecutive=0;return "begin";}
      }else{
        consecutive=level<=endThreshold?consecutive+1:0;
        if(consecutive>=endFrames){active=false;consecutive=0;return "end";}
      }
      return null;
    },
    reset(){active=false;consecutive=0;},
  });
}

export type VerifiedTurnEnd=Readonly<{
  generation:number;
  stopped:true;
  usageComplete:true;
  usage:VoiceUsage;
}>;
/** Internal trusted adapter contract ONLY, bound by future runtime to exact
 * reservation id, provider ref, approved model and tariff. Counter persistence
 * must be the existing durable ledger's origin lease; this is not billing proof.
 */
export interface BudgetedTurnPort {
  cancel(generation:number,signal:AbortSignal):Promise<VerifiedTurnEnd>;
  persistObservedUsage(usage:VoiceUsage,signal:AbortSignal):Promise<boolean>;
  flushPlayback(generation:number):boolean; // ordered authenticated local control, not remote stop proof
  /** proof-conflict requires the durable origin-lease sticky conflict marker,
   * even if a different stop was already initiated; never refund unknown proof.
   * Implementation must stop the provider independently of database latency.
   */
  halt(reason:"closed"|"proof-conflict"):void;
}

/** One authorized generation at a time; no provider/model opening or command
 * submission here. A caller must separately obtain the active financial lease
 * and durably reserve/count a response before sending any provider command.
 * Exactly one gate may exist per origin lease; no reinitialization after
 * reconnect/crash. A canceled response consumes its
 * response quota. Never reopen/continue after missing stop/usage evidence.
 */
export function createTurnGate(
  port:BudgetedTurnPort,
  authority:AbortSignal,
  limits:Readonly<{responses:number;inputPerResponse:number;outputPerResponse:number;extraMicros:bigint}>,
) {
  const cap=Object.freeze({...limits});
  if(authority.aborted||!Number.isSafeInteger(cap.responses)||cap.responses<1||cap.responses>200||
     !Number.isSafeInteger(cap.inputPerResponse)||cap.inputPerResponse<1||cap.inputPerResponse>1_000_000||
     !Number.isSafeInteger(cap.outputPerResponse)||cap.outputPerResponse<1||cap.outputPerResponse>1_000_000||
     typeof cap.extraMicros!=="bigint"||cap.extraMicros<0n)throw Error("VOICE_TURN_CONFIG");
  const lifecycle=new AbortController();
  let stopped=false,conflictSent=false,generation=0,active:number|null=null,settling=false,lastFlushRequested=0;
  let previous:VoiceUsage={responses:0,inputTokens:0,outputTokens:0,extraMicros:0n};
  function close(reason:"closed"|"proof-conflict"="closed"){
    const first=!stopped,conflict=reason==="proof-conflict"&&!conflictSent;
    if(conflict)conflictSent=true;
    if(first){
      stopped=true;active=null;lifecycle.abort();
      authority.removeEventListener("abort",closeFromAuthority);
    }
    // A late contradiction after a normal stop must still mark the durable
    // origin lease; normal stop and conflict writes are idempotent in runtime.
    if(first||conflict)try{port.halt(reason);}catch{/* uncertain runtime stop, no more admission */}
  }
  const closeFromAuthority=()=>close();
  authority.addEventListener("abort",closeFromAuthority,{once:true});
  // Deadline is independently enforced by the reservation and transport.
  // Limit each adapter operation and observe late errors; timeout stops session.
  function bounded<T>(fn:()=>Promise<T>):Promise<T|null>{
    return new Promise(resolve=>{
      let done=false;
      const finish=(v:T|null)=>{if(done)return;done=true;clearTimeout(timer);lifecycle.signal.removeEventListener("abort",abort);resolve(v);};
      const abort=()=>finish(null);
      const timer=setTimeout(()=>{close("proof-conflict");finish(null);},2000);
      lifecycle.signal.addEventListener("abort",abort,{once:true});
      if(lifecycle.signal.aborted){abort();return;}
      Promise.resolve().then(()=>lifecycle.signal.aborted?null:fn()).then(finish,()=>{close("proof-conflict");finish(null);});
    });
  }
  const valid=(e:VerifiedTurnEnd|null,id:number):e is VerifiedTurnEnd=>{
    if(!e||e.generation!==id||e.stopped!==true||e.usageComplete!==true||!e.usage)return false;
    const u=e.usage;
    return Number.isSafeInteger(u.responses)&&u.responses===id&&u.responses>=previous.responses&&
      Number.isSafeInteger(u.inputTokens)&&u.inputTokens>=previous.inputTokens&&u.inputTokens-previous.inputTokens<=cap.inputPerResponse&&u.inputTokens<=id*cap.inputPerResponse&&
      Number.isSafeInteger(u.outputTokens)&&u.outputTokens>=previous.outputTokens&&u.outputTokens-previous.outputTokens<=cap.outputPerResponse&&u.outputTokens<=id*cap.outputPerResponse&&
      typeof u.extraMicros==="bigint"&&u.extraMicros>=previous.extraMicros&&u.extraMicros<=cap.extraMicros;
  };
  async function settle(e:VerifiedTurnEnd|null,id:number){
    if(stopped||!valid(e,id)){close("proof-conflict");return false;}
    const usage=Object.freeze({...e.usage});
    if(await bounded(()=>port.persistObservedUsage(usage,lifecycle.signal))!==true||stopped){
      close("proof-conflict");return false;
    }
    previous=usage;active=null;settling=false;
    return true;
  }
  return Object.freeze({
    allocate():number|null{
      if(stopped||settling||active!==null||generation>=cap.responses)return null;
      active=++generation;return active;
    },
    canDeliverAudio(id:number):boolean{
      return !stopped&&!settling&&active!==null&&Number.isSafeInteger(id)&&id>0&&active===id;
    },
    /** Normal final response from the trusted adapter, with completed usage.
     * Duplicate/contradictory terminal events fail closed rather than refund.
     */
    async complete(e:VerifiedTurnEnd):Promise<boolean>{
      if(stopped||settling||active===null||e?.generation!==active){close("proof-conflict");return false;}
      const id=active;settling=true;return settle(e,id);
    },
    /** Invoke only on verified user control/accepted acoustic event. Locally
     * discard the generation *before* remote cancellation; next generation
     * remains forbidden until matching stopped/usage evidence is persisted.
     * No text/audio synthesis in this module.
     */
    async interrupt(id:number):Promise<boolean>{
      if(stopped||settling||active===null||!Number.isSafeInteger(id)||id<1||active!==id)return false;
      settling=true;
      try{if(port.flushPlayback(id)!==true){close();return false;}lastFlushRequested=id;}catch{close();return false;}
      const evidence=await bounded(()=>port.cancel(id,lifecycle.signal));
      return settle(evidence,id);
    },
    /** Provider completion can precede playback: allow an ordered local
     * purge of the last completed generation, without canceling it again or
     * changing budget counters. New active generations use interrupt(active).
     */
    flushCompleted(id:number):boolean{
      if(stopped||settling||active!==null||!Number.isSafeInteger(id)||id<1||id!==previous.responses||id<=lastFlushRequested)return false;
      try{if(port.flushPlayback(id)!==true){close();return false;}lastFlushRequested=id;return true;}
      catch{close();return false;}
    },
    close:()=>close(),
  });
}
