import {WebSocketServer,WebSocket,type RawData} from "ws";
import type {IncomingMessage} from "node:http";
import type {Duplex} from "node:stream";
import {attachDuplexConversation} from "./duplex-conversation.js";
import type {StoredVoiceTurn} from "./pg-transcript.js";
import {VOICE_PACKET_BYTES} from "../../../../shared/standalone-voice-media.js";

export const DIRECT_VOICE_SOCKET_PATH="/api/voice/standalone/direct";
const PROTOCOL="mka-voice-v1",MAX_SOCKETS=32,MAX_PENDING=8,MAX_BUFFER=128*1024;
type SessionConfig=Parameters<typeof attachDuplexConversation>[0];
type Activation=Omit<SessionConfig,"authority"|"sendMedia"|"sendFinal"|"onClosed">;
/** This is an opaque, already authenticated reservation scope, NOT a browser
 * input. Callback must atomically consume a short-lived single-use activation
 * ticket, check authenticated account/auth revision and Origin, verify approved
 * provider hard limits, grant and consent. The handshake alone creates no
 * provider. Do not mount this unconfigured prototype. */
export type VoiceSocketAdmission=Readonly<{
 accountId:number;reservationId:string;
 authority:AbortSignal;
 /** Opens ONLY the already reserved, approved, server-owned provider after
  * explicit permission and one-time authenticated activation. Must reconcile
  * on refusal/abort/late result. No routes or implementations registered. */
 activate(signal:AbortSignal):Promise<Activation>;
 /** Idempotent reservation cleanup/reconciliation, NEVER infer a zero charge. */
 abandon():void;
}>;
const uuid=(s:unknown):s is string=>typeof s==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(s);
const validToken=(s:unknown):s is string=>typeof s==="string"&&/^[A-Za-z0-9_-]{43}$/.test(s); // 32 cryptographically random bytes, base64url
const sameOrigin=(s:string)=>{try{const u=new URL(s);return u.origin===s&&u.protocol==="https:";}catch{return false;}};
const loopback=(s:string)=>{try{const u=new URL(s);return u.origin===s&&u.protocol==="http:"&&u.hostname==="127.0.0.1";}catch{return false;}};
const reject=(s:Duplex,status=403)=>{s.once("error",()=>{try{s.destroy();}catch{}});try{s.end("HTTP/1.1 "+status+" Rejected\r\nConnection: close\r\nContent-Length: 0\r\n\r\n");}catch{s.destroy();}};
const exactOrigin=(r:IncomingMessage)=>typeof r.headers.origin==="string"?r.headers.origin:"";
const validUpgrade=(r:IncomingMessage)=>{
 const h=r.headers, key=h["sec-websocket-key"];
 return typeof h.upgrade==="string"&&h.upgrade.toLowerCase()==="websocket"&&
  typeof h.connection==="string"&&h.connection.toLowerCase().split(",").some(v=>v.trim()==="upgrade")&&
  h["sec-websocket-version"]==="13"&&typeof key==="string"&&/^[A-Za-z0-9+/]{22}==$/.test(key)&&Buffer.from(key,"base64").length===16;
};
type Options=Readonly<{
 origins:readonly string[];
 /** EXCLUSIVELY for tests served on localhost, never production config. */
 isolatedLoopbackFixture?:true;
 authorize(request:IncomingMessage,ticket:string,signal:AbortSignal):Promise<VoiceSocketAdmission|null>;
}>;
/** Explicit isolated upgrade handler. Nothing registers it with Express/http,
 * no default or environment toggle, no provider connection in this module.
 * No URL credentials, arbitrary text, commands, audio uploads or guest access. */
export function createInactiveDirectVoiceGateway(options:Options){
 const origins=new Set(options.origins);
 if(origins.size===0||[...origins].some(s=>!sameOrigin(s)&&!(options.isolatedLoopbackFixture===true&&loopback(s))))throw Error("VOICE_ORIGIN");
 const wss=new WebSocketServer({noServer:true,clientTracking:true,perMessageDeflate:false,maxPayload:VOICE_PACKET_BYTES,
  handleProtocols:protocols=>protocols.has(PROTOCOL)?PROTOCOL:false});
 let pending=0,activating=0,stopped=false;
 const handshakes=new Set<AbortController>();
 const sessions=new Set<()=>void>();
 const discard=(a:VoiceSocketAdmission|null)=>{try{a?.abandon();}catch{}};
 const retireLate=(config:Activation)=>{try{config.durable.halt("closed");}catch{}try{void config.driver.media.stop().catch(()=>{});}catch{}};
 function upgrade(req:IncomingMessage,socket:Duplex,head:Buffer):void{
  // Reject ambiguous URL/query/credentials and cross-origin. The subprotocol
  // ticket is never reflected, logged, cached, or included in a URL.
  const offered=typeof req.headers["sec-websocket-protocol"]==="string"?req.headers["sec-websocket-protocol"].split(",").map(s=>s.trim()):[];
  if(stopped||req.method!=="GET"||req.url!==DIRECT_VOICE_SOCKET_PATH||!origins.has(exactOrigin(req))||!validUpgrade(req)||
    offered.length!==2||offered[0]!==PROTOCOL||!validToken(offered[1])||
    pending+activating>=MAX_PENDING||wss.clients.size+pending+activating>=MAX_SOCKETS){reject(socket);return;}
  pending++;const life=new AbortController();handshakes.add(life);let handedOff=false,ended=false,admission:VoiceSocketAdmission|null=null,activation:Activation|null=null;
  const abort=()=>{life.abort();};
  socket.once("close",abort);socket.once("error",abort);
  const cleanupHandshake=()=>{if(ended)return;ended=true;clearTimeout(timer);socket.removeListener("close",abort);socket.removeListener("error",abort);};
  const timer=setTimeout(()=>{if(!handedOff){abort();reject(socket,503);cleanupHandshake();discard(admission);}},3000);
  // Authorize only durable local state before upgrade, NO provider.
  // Always observe late result and abandon the reserved lease if applicable.
  // Slot remains occupied until actual authorization settles even if client
  // disappears, timeout fires or callback ignores AbortSignal. No runaway
  // outstanding jobs. A stuck slot intentionally requires operator recovery.
  const releaseAuthorization=()=>{pending--;handshakes.delete(life);};
  void Promise.resolve().then(()=>options.authorize(req,offered[1],life.signal)).then(a=>{
   releaseAuthorization();admission=a;
   if(!a||life.signal.aborted||stopped||!Number.isSafeInteger(a.accountId)||a.accountId<=0||!uuid(a.reservationId)||a.authority.aborted){
    discard(a);if(!ended){reject(socket);cleanupHandshake();}return;
   }
   try{
    wss.handleUpgrade(req,socket,head,ws=>{
     handedOff=true;cleanupHandshake();
     let conversation:Awaited<ReturnType<typeof attachDuplexConversation>>|null=null,closed=false,ready=false,attachStarted=false;
     const finish=()=>{
      if(closed)return;closed=true;clearTimeout(activationTimer);life.abort();sessions.delete(finish);a.authority.removeEventListener("abort",finish);
      if(conversation)void conversation.close().catch(()=>{});else if(activation&&!attachStarted)retireLate(activation);
      discard(a);try{ws.terminate();}catch{}
     };
     const send=(data:Buffer|string,binary:boolean)=>{if(closed||ws.readyState!==WebSocket.OPEN||ws.bufferedAmount+Buffer.byteLength(data)>MAX_BUFFER){finish();return false;}try{ws.send(data,{binary},err=>{if(err)finish();});return true;}catch{finish();return false;}};
     // Not ready until active binding and durable socket attachment succeed.
     const data=(value:RawData,binary:boolean)=>{
      if(!ready||!conversation||!binary||!Buffer.isBuffer(value)||value.byteLength!==VOICE_PACKET_BYTES){finish();return;}
      const copy=new Uint8Array(value); // never alias transport buffers
      void conversation.receive(copy,a.accountId).then(ok=>{if(!ok)finish();},finish);
     };
     ws.on("message",data);ws.once("close",finish);ws.once("error",finish);sessions.add(finish);
     a.authority.addEventListener("abort",finish,{once:true});
     const activationTimer=setTimeout(finish,8000);
     if(a.authority.aborted||life.signal.aborted||stopped){finish();return;}
     activating++;
     // Same independent bound on in-flight activation. Timeout/disconnect does
     // not release this slot until callback resolves/rejects or is proven done.
     void Promise.resolve().then(()=>{if(life.signal.aborted)throw Error("VOICE_AUTHORITY");return a.activate(life.signal);}).then(async cfg=>{
      activating--;activation=cfg;
      if(closed||life.signal.aborted){retireLate(cfg);return;}
      if(cfg.authenticatedAccountId!==a.accountId||cfg.chatBinding.reservationId!==a.reservationId||cfg.mediaBinding.reservationId!==a.reservationId){finish();return;}
      const sendFinal=(t:StoredVoiceTurn)=>send(JSON.stringify({type:"final",sessionId:a.reservationId,index:t.ordinal,turnId:t.turnId,voiceTurnId:t.id,userText:t.userText,assistantText:t.assistantText}),false);
      try{
       attachStarted=true;
       const active=await attachDuplexConversation({...cfg,authority:life.signal,sendMedia:p=>send(Buffer.from(p),true),sendFinal,onClosed:finish});
       conversation=active;
       if(closed||life.signal.aborted){void active.close().catch(()=>{});return;}
       clearTimeout(activationTimer);ready=true;
       if(!send(JSON.stringify({type:"ready",sessionId:a.reservationId}),false))finish();
      }catch{finish();}
     },()=>{activating--;finish();});
    });
   }catch{discard(a);cleanupHandshake();reject(socket);}
  },()=>{releaseAuthorization();cleanupHandshake();reject(socket);});
 }
 return Object.freeze({upgrade,close(){stopped=true;for(const x of handshakes)x.abort();for(const f of [...sessions])f();wss.close();}});
}
