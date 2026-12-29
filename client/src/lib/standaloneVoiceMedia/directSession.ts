import { openStandaloneVoiceMedia, isPreparedStandaloneVoiceGesture, type PreparedVoiceGesture, type RealAudioLevel, type ReservedVoiceMediaPort } from "./controller";

/** Inactive direct voice target. No route, provider or entitled session factory
 * is configured. A future adapter must bind the reservation and immutable
 * account/thread on the authenticated server; these client values are not proof.
 */
export type VoiceThread =
  | Readonly<{ kind:"account"; accountId:number; conversationId:number; revision:string }>
  | Readonly<{ kind:"guest"; visitId:string; threadId:string }>;
export type FinalThreadTurn=Readonly<{
  sessionId:string; thread:VoiceThread; index:number; turnId:string; userText:string; assistantText:string;
  persistence:Readonly<{kind:"committed"; userMessageId:number; assistantMessageId:number}>|Readonly<{kind:"local"}>;
}>;
export interface DirectVoiceSessionPort {
  readonly sessionId:string;
  readonly thread:VoiceThread;
  readonly media:ReservedVoiceMediaPort;
  /** Only reservation existed before OS permission. Future runtime may open
   * the provider here, once, with its approved durable reservation and abort
   * handling; waits for actual readiness, never guesses capability. */
  activateMedia(signal:AbortSignal):Promise<void>;
  onFinal(receive:(event:FinalThreadTurn)=>void):()=>void;
  /** Server-side owned transport stop; idempotent and financially reconciled by
   * future adapter. Promise completion alone is not verified provider stop. */
  stop():Promise<void>;
}
export type DirectVoiceDependencies=Readonly<{
  /** Authenticated reservation only, no provider connection/paid invocation.
   * The upstream transport must not open until activateMedia after permission. */
  open(thread:VoiceThread,signal:AbortSignal):Promise<DirectVoiceSessionPort>;
  isCurrent(thread:VoiceThread):boolean;
  /** Merge confirmed IDs/guest pair into the existing chat only, never issue a
   * new assistant question; preserve draft. For an account the server already
   * committed both messages in the exact conversation transaction. */
  projectFinal(event:FinalThreadTurn):boolean;
  restoreThread(thread:VoiceThread):void;
  /** Optional non-content setup telemetry, never displayed in voice screen. */
  onSetupFault?(code:string):void;
}>;
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const pos=(n:unknown):n is number=>typeof n==="number"&&Number.isSafeInteger(n)&&n>0;
const textOk=(s:unknown):s is string=>typeof s==="string"&&s.trim().length>0&&s.length<=12000&&!s.includes("\0");
export function validVoiceThread(v:unknown):v is VoiceThread{
  if(!v||typeof v!=="object")return false;
  const t=v as VoiceThread;
  return t.kind==="account"?pos(t.accountId)&&pos(t.conversationId)&&typeof t.revision==="string"&&t.revision.length>0&&t.revision.length<=128:
    t.kind==="guest"&&uuid(t.visitId)&&uuid(t.threadId);
}
export function sameVoiceThread(a:VoiceThread,b:VoiceThread):boolean{
  return validVoiceThread(a)&&validVoiceThread(b)&&a.kind===b.kind&&
    (a.kind==="account"&&b.kind==="account"?a.accountId===b.accountId&&a.conversationId===b.conversationId&&a.revision===b.revision:
      a.kind==="guest"&&b.kind==="guest"&&a.visitId===b.visitId&&a.threadId===b.threadId);
}
function immutableThread(thread:VoiceThread):VoiceThread{
  if(!validVoiceThread(thread))throw Error("VOICE_THREAD");
  return thread.kind==="account"?Object.freeze({kind:"account",accountId:thread.accountId,conversationId:thread.conversationId,revision:thread.revision}):
    Object.freeze({kind:"guest",visitId:thread.visitId,threadId:thread.threadId});
}

/** Stateful dedup & projection bound to the exact original chat. No account
 * switch, cross-visit, partial, missing reference or forged local persistence.
 * Never stores the transcript in browser storage. Callback only merges once.
 */
export function createFinalVoiceProjection(thread:VoiceThread,sessionId:string,deps:Pick<DirectVoiceDependencies,"isCurrent"|"projectFinal">){
  const origin=immutableThread(thread);
  if(!uuid(sessionId))throw Error("VOICE_SESSION");
  let next=1,closed=false,projecting=false;
  const seen=new Map<string,FinalThreadTurn>(),messageIds=new Set<number>();
  const accept=(event:FinalThreadTurn):boolean=>{
    if(closed||projecting)return false;
    try{
      if(!deps.isCurrent(origin)||!event||event.sessionId!==sessionId||!sameVoiceThread(origin,event.thread)||
         !uuid(event.turnId)||!pos(event.index)||event.index>200||!textOk(event.userText)||!textOk(event.assistantText)){
        closed=true;return false;
      }
      let persistence:FinalThreadTurn["persistence"];
      if(origin.kind==="account"){
        if(event.persistence?.kind!=="committed"||!pos(event.persistence.userMessageId)||!pos(event.persistence.assistantMessageId)||
           event.persistence.userMessageId===event.persistence.assistantMessageId){closed=true;return false;}
        persistence=Object.freeze({kind:"committed",userMessageId:event.persistence.userMessageId,assistantMessageId:event.persistence.assistantMessageId});
      }else{
        if(event.persistence?.kind!=="local"){closed=true;return false;}
        persistence=Object.freeze({kind:"local"});
      }
      const owned=Object.freeze({sessionId,thread:origin,index:event.index,turnId:event.turnId,userText:event.userText,assistantText:event.assistantText,persistence});
      const prior=seen.get(owned.turnId);
      if(prior){
        const same=prior.index===owned.index&&prior.userText===owned.userText&&prior.assistantText===owned.assistantText&&
          JSON.stringify(prior.persistence)===JSON.stringify(owned.persistence);
        if(!same)closed=true;
        return same; // idempotent delivery of already projected pair
      }
      if(owned.index!==next||(persistence.kind==="committed"&&(messageIds.has(persistence.userMessageId)||messageIds.has(persistence.assistantMessageId)))){
        closed=true;return false;
      }
      projecting=true;
      try{if(!deps.projectFinal(owned)){closed=true;return false;}}finally{projecting=false;}
      if(closed)return false;
      seen.set(owned.turnId,owned);next++;
      if(persistence.kind==="committed"){messageIds.add(persistence.userMessageId);messageIds.add(persistence.assistantMessageId);}
      return true;
    }catch{closed=true;return false;}
  };
  return Object.freeze({accept,close(){closed=true;seen.clear();messageIds.clear();}});
}

export type DirectVoicePhase="connecting"|"active"|"muted"|"closed"|"failed";
export interface DirectVoiceControl {
  mute(value:boolean):void;
  volume(value:number):void;
  close():void;
}
/** Opens exactly one reserved voice session and one local graph. No capture
 * until explicit consent and exact authorized thread binding. Closing this
 * lifecycle does not cancel unrelated backend work or rewrite chat drafts.
 */
export function startDirectVoiceSession(options:Readonly<{
  thread:VoiceThread;
  consent:true;
  gesture:PreparedVoiceGesture;
  dependencies:DirectVoiceDependencies;
  authority:AbortSignal;
  onPhase(phase:DirectVoicePhase):void;
  onLevel(level:RealAudioLevel):void;
}>):DirectVoiceControl{
  const thread=immutableThread(options.thread),deps=options.dependencies;
  const life=new AbortController();
  let dead=false,active=false,muted=false,upstreamReady=false,session:DirectVoiceSessionPort|null=null,media:Awaited<ReturnType<typeof openStandaloneVoiceMedia>>|null=null;
  let unsubscribe=()=>{},projection:ReturnType<typeof createFinalVoiceProjection>|null=null;
  let timer:number|null=null,stopped=false;
  const emit=(phase:DirectVoicePhase)=>{try{options.onPhase(phase);}catch{/* disposed view */}};
  const stopSession=(s:DirectVoiceSessionPort)=>{if(stopped)return;stopped=true;try{void s.stop().catch(()=>{});}catch{/* future runtime must recover */}};
  const close=(failed=false)=>{
    if(dead)return;dead=true;active=false;life.abort();
    if(timer!==null)window.clearTimeout(timer);timer=null;
    options.authority.removeEventListener("abort",cancel);
    document.removeEventListener("visibilitychange",visibility);window.removeEventListener("pagehide",cancel);
    try{unsubscribe();}catch{/* disposed */}
    projection?.close();try{options.gesture.close();}catch{};try{media?.close();}catch{};if(session)stopSession(session);
    try{options.onLevel({capture:0,output:0});}catch{/* disposed */}
    emit(failed?"failed":"closed");
    try{if(deps.isCurrent(thread))deps.restoreThread(thread);}catch{/* existing thread may have changed */}
  };
  const cancel=()=>close(),visibility=()=>{if(document.hidden)close();};
  const guard=()=>{try{return !dead&&!life.signal.aborted&&!document.hidden&&deps.isCurrent(thread);}catch{return false;}};
  if(options.consent!==true||options.authority.aborted||!isPreparedStandaloneVoiceGesture(options.gesture)||!guard()){close(true);return Object.freeze({mute(){},volume(){},close:cancel});}
  options.authority.addEventListener("abort",cancel,{once:true});
  document.addEventListener("visibilitychange",visibility);window.addEventListener("pagehide",cancel,{once:true});
  emit("connecting");
  // A stalled reservation cannot keep the modal/capture pending indefinitely.
  timer=window.setTimeout(()=>close(true),7800);
  void Promise.resolve().then(()=>guard()?deps.open(thread,life.signal):null).then(async s=>{
    if(!s){close(true);return;}
    if(dead){stopSession(s);return;} // independently terminate late reservation
    session=s;
    if(!guard()||!uuid(s.sessionId)||!sameVoiceThread(thread,s.thread)){close(true);return;}
    if(timer!==null)window.clearTimeout(timer);timer=null;
    projection=createFinalVoiceProjection(thread,s.sessionId,deps);
    unsubscribe=s.onFinal(event=>{if(!active||!guard()||!projection?.accept(event))close(true);});
    if(dead){unsubscribe();return;}
    const scopedMedia:ReservedVoiceMediaPort={
      async send(packet){if(!guard()||!upstreamReady){close(true);throw Error("VOICE_THREAD");}await s.media.send(packet);if(!guard()){close(true);throw Error("VOICE_THREAD");}},
      onOutput(receive){return s.media.onOutput(packet=>{if(!guard()||!upstreamReady){close(true);return;}receive(packet);});},
      onClose(receive){return s.media.onClose(receive);},
      close(){s.media.close();},
    };
    media=await openStandaloneVoiceMedia({
      consent:true,gesture:options.gesture,port:scopedMedia,signal:life.signal,
      onLevel(level){if(!guard()){close();return;}if(active)options.onLevel(level);},
      beforeCapture:async signal=>{
        if(!guard()||signal.aborted)throw Error("VOICE_THREAD");
        await s.activateMedia(signal);
        if(!guard()||signal.aborted){close(true);throw Error("VOICE_THREAD");}
        upstreamReady=true;
      },
      onEnd(){close(true);},
    });
    if(!guard()){media.close();close();return;}
    active=true;emit("active");
  }).catch(error=>{
    const code=error instanceof Error&&/^VOICE_[A-Z_]{1,48}$/.test(error.message)?error.message:"VOICE_SETUP_FAILED";
    try{deps.onSetupFault?.(code);}catch{/* telemetry only */}
    close(true);
  });
  return Object.freeze({
    mute(value:boolean){
      if(dead||!active||typeof value!=="boolean"||!guard()||muted===value)return;
      muted=value;media?.mute(value);emit(value?"muted":"active");
    },
    volume(value:number){if(active&&!dead&&guard())media?.volume(value);},
    close:cancel,
  });
}

/** Actual future chat integration merges by durable account message IDs or
 * guest turn IDs into its original thread, including messages already restored
 * from history across sessions. This helper never modifies a draft or creates
 * a conversation. A partial/mismatched existing pair is a conflict, not an
 * invitation to append duplicates. Caller must hold the original thread.
 */
export type VoiceChatRecord=Readonly<{key:string;role:"user"|"assistant";text:string}>;
export function mergeFinalVoiceIntoChat(
  thread:VoiceThread,existing:readonly VoiceChatRecord[],event:FinalThreadTurn,
):Readonly<{messages:readonly VoiceChatRecord[];added:boolean}>|null{
  if(!sameVoiceThread(thread,event.thread)||!uuid(event.turnId)||!uuid(event.sessionId)||!textOk(event.userText)||!textOk(event.assistantText))return null;
  let userKey:string,assistantKey:string;
  if(thread.kind==="account"){
    if(event.persistence.kind!=="committed"||!pos(event.persistence.userMessageId)||!pos(event.persistence.assistantMessageId)||
       event.persistence.userMessageId===event.persistence.assistantMessageId)return null;
    userKey="message:"+event.persistence.userMessageId;assistantKey="message:"+event.persistence.assistantMessageId;
  }else{
    if(event.persistence.kind!=="local")return null;
    userKey="guest-turn:"+event.turnId+":user";assistantKey="guest-turn:"+event.turnId+":assistant";
  }
  const user=existing.filter(m=>m.key===userKey),assistant=existing.filter(m=>m.key===assistantKey);
  if(user.length||assistant.length){
    if(user.length===1&&assistant.length===1&&user[0].role==="user"&&assistant[0].role==="assistant"&&
       user[0].text===event.userText&&assistant[0].text===event.assistantText)return {messages:existing,added:false};
    return null;
  }
  return {messages:[...existing,Object.freeze({key:userKey,role:"user",text:event.userText}),Object.freeze({key:assistantKey,role:"assistant",text:event.assistantText})],added:true};
}
