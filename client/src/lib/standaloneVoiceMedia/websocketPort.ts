import type {DirectVoiceSessionPort,FinalThreadTurn,VoiceThread} from "./directSession";
import {VOICE_PACKET_BYTES,VOICE_OUTPUT_HEADER_BYTES,VOICE_FRAME_BYTES} from "../../../../shared/standalone-voice-media";

/** Only a future trusted reservation-route response may supply this. Not a
 * user-provided address, bearer URL, provider key, or capability. Socket
 * ticket is single-use, session/owner-bound, short-lived, and held in memory.
 * No opener/route or default activation in the current app. */
export type ReservedSocketTicket=Readonly<{
 sessionId:string;thread:Extract<VoiceThread,{kind:"account"}>;ticket:string;
 expiresAt:number;
}>;
const uuid=(s:unknown):s is string=>typeof s==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(s);
const positive=(n:unknown):n is number=>typeof n==="number"&&Number.isSafeInteger(n)&&n>0;
const text=(s:unknown):s is string=>typeof s==="string"&&s.length<=12000&&s.trim().length>0&&!s.includes("\0");
const MAX_BUFFER=128*1024;
function exactKeys(v:Record<string,unknown>,keys:string[]){return Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));}
/** Real browser WebSocket transport, no direct provider socket and no hidden
 * network call before activateMedia(), which follows explicit OS permission.
 * Production URL can only be same-site HTTPS/WSS; local isolated tests can
 * explicitly use 127.0.0.1. No guest paid activation or fallback. */
export function createReservedVoiceSocketPort(reservation:ReservedSocketTicket,authority:AbortSignal,isolatedLoopbackFixture=false):DirectVoiceSessionPort{
 if(!reservation||!uuid(reservation.sessionId)||reservation.thread?.kind!=="account"||
    !positive(reservation.thread.accountId)||!positive(reservation.thread.conversationId)||!text(reservation.thread.revision)||
    typeof reservation.ticket!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(reservation.ticket)||
    !Number.isFinite(reservation.expiresAt)||reservation.expiresAt<=Date.now()||reservation.expiresAt-Date.now()>120000||authority.aborted)throw Error("VOICE_SOCKET_TICKET");
 const u=new URL(window.location.origin);
 if(u.protocol!=="https:"&&!(isolatedLoopbackFixture&&u.protocol==="http:"&&u.hostname==="127.0.0.1"))throw Error("VOICE_SOCKET_ORIGIN");
 u.protocol=u.protocol==="https:"?"wss:":"ws:";u.pathname="/api/voice/standalone/direct";u.search="";u.hash="";
 const sessionId=reservation.sessionId,expiresAt=reservation.expiresAt,thread=Object.freeze({...reservation.thread});
 let ticket=reservation.ticket,socket:WebSocket|null=null,activated=false,ready=false,dead=false;
 let timer:number|null=null,activationSignal:AbortSignal|null=null,resolveReady:()=>void=()=>{},rejectReady:(e:unknown)=>void=()=>{};
 const output=new Set<(p:Uint8Array)=>void>(),finals=new Set<(t:FinalThreadTurn)=>void>(),closed=new Set<()=>void>();
 const alive=()=>!dead&&!authority.aborted&&activationSignal?.aborted!==true;
 const cleanup=()=>{if(dead)return;dead=true;ready=false;ticket="";
  if(timer!==null)window.clearTimeout(timer);timer=null;
  authority.removeEventListener("abort",stop);activationSignal?.removeEventListener("abort",stop);
  rejectReady(Error("VOICE_SOCKET_CLOSED"));try{socket?.close();}catch{}
  for(const fn of closed)try{fn();}catch{};output.clear();finals.clear();closed.clear();
 };
 const stop=()=>cleanup();
 authority.addEventListener("abort",stop,{once:true});
 return Object.freeze({
  sessionId,thread,
  activateMedia(signal:AbortSignal):Promise<void>{
   if(!alive()||activated||signal.aborted||Date.now()>=expiresAt){cleanup();return Promise.reject(Error("VOICE_SOCKET_ACTIVATION"));}
   activated=true;activationSignal=signal;signal.addEventListener("abort",stop,{once:true});
   const activation=new Promise<void>((ok,err)=>{resolveReady=ok;rejectReady=err;});
   try{
    socket=new WebSocket(u.href,["mka-voice-v1",ticket]);ticket="";socket.binaryType="arraybuffer";
    timer=window.setTimeout(cleanup,Math.max(1,Math.min(8000,expiresAt-Date.now())));
    socket.addEventListener("close",cleanup,{once:true});socket.addEventListener("error",cleanup,{once:true});
    socket.addEventListener("open",()=>{if(!alive()||socket?.protocol!=="mka-voice-v1")cleanup();},{once:true});
    socket.addEventListener("message",e=>{
     if(!alive())return cleanup();
     try{
      if(e.data instanceof ArrayBuffer){
       if(!ready||e.data.byteLength!==VOICE_OUTPUT_HEADER_BYTES&&e.data.byteLength!==VOICE_OUTPUT_HEADER_BYTES+VOICE_FRAME_BYTES||output.size!==1)return cleanup();
       for(const fn of output)fn(new Uint8Array(e.data));return;
      }
      if(typeof e.data!=="string"||e.data.length>100000)return cleanup();
      const p=JSON.parse(e.data) as Record<string,unknown>;
      if(!p||Array.isArray(p)||p.sessionId!==sessionId)return cleanup();
      if(p.type==="ready"){
       if(ready||!exactKeys(p,["type","sessionId"]))return cleanup();
       ready=true;if(timer!==null)window.clearTimeout(timer);timer=null;resolveReady();return;
      }
      if(!ready||p.type!=="final"||!exactKeys(p,["type","sessionId","index","turnId","voiceTurnId","userText","assistantText"])||
         !positive(p.index)||p.index>200||!uuid(p.turnId)||!uuid(p.voiceTurnId)||!text(p.userText)||!text(p.assistantText)||finals.size!==1)return cleanup();
      const event:FinalThreadTurn=Object.freeze({sessionId,thread,index:p.index,turnId:p.turnId,userText:p.userText,assistantText:p.assistantText,
        persistence:Object.freeze({kind:"voice-committed",voiceTurnId:p.voiceTurnId})});
      for(const fn of finals)fn(event);
     }catch{cleanup();}
    });
   }catch{cleanup();}
   return activation;
  },
  media:Object.freeze({
   send:async(packet:Uint8Array)=>{
    if(!alive()||!ready||!socket||socket.readyState!==WebSocket.OPEN||!(packet instanceof Uint8Array)||packet.byteLength!==VOICE_PACKET_BYTES||
       socket.bufferedAmount+packet.byteLength>MAX_BUFFER){cleanup();throw Error("VOICE_SOCKET_OUTPUT");}
    try{socket.send(new Uint8Array(packet));}catch{cleanup();throw Error("VOICE_SOCKET_OUTPUT");}
   },
   onOutput(fn:(p:Uint8Array)=>void){if(dead||output.size){cleanup();throw Error("VOICE_SOCKET_LISTENER");}output.add(fn);return()=>output.delete(fn);},
   onClose(fn:()=>void){if(dead){fn();return()=>{};}closed.add(fn);return()=>closed.delete(fn);},
   close:cleanup,
  }),
  onFinal(fn:(t:FinalThreadTurn)=>void){if(dead||finals.size){cleanup();throw Error("VOICE_SOCKET_LISTENER");}finals.add(fn);return()=>finals.delete(fn);},
  stop:async()=>cleanup(),
 });
}
