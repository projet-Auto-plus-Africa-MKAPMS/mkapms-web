import type {Pool,PoolClient} from "pg";

/** Bound pool checkout independent of pool defaults; if a connection arrives
 * after abort/timeout, release it rather than retaining an unused client.
 */
export function acquireVoiceStorageClient(pool:Pool,signal:AbortSignal):Promise<PoolClient|null>{
 if(signal.aborted)return Promise.resolve(null);
 return new Promise(resolve=>{
  let done=false;
  const finish=(client:PoolClient|null)=>{if(done){try{client?.release();}catch{};return;}done=true;clearTimeout(timer);signal.removeEventListener("abort",abort);resolve(client);};
  const abort=()=>finish(null),timer=setTimeout(abort,3000);
  signal.addEventListener("abort",abort,{once:true});if(signal.aborted){abort();return;}
  Promise.resolve().then(()=>pool.connect()).then(finish,()=>finish(null));
 });
}
export class VoiceStorageAuthorityTimeout extends Error{constructor(){super("VOICE_STORAGE_AUTHORITY_UNPROVEN");}}
/** Callback stays inside existing transaction and has no network calls. Abort
 * or deadline rejects promptly, even if a defective callback ignores abort.
 * Caller MUST destroy (not reuse) the client on failure to avoid a late callback
 * continuing against another request's transaction. No data logged. */
export function boundedVoiceStorageAuthority(signal:AbortSignal,check:(signal:AbortSignal)=>Promise<boolean>):Promise<boolean>{
 return new Promise((resolve,reject)=>{
  const local=new AbortController();let done=false;
  const finish=(result:boolean,error=false)=>{
   if(done)return;done=true;clearTimeout(timer);signal.removeEventListener("abort",abort);
   if(error){local.abort();reject(new VoiceStorageAuthorityTimeout());}else resolve(result===true);
  };
  const abort=()=>finish(false,true),timer=setTimeout(abort,2000);
  signal.addEventListener("abort",abort,{once:true});if(signal.aborted){abort();return;}
  Promise.resolve().then(()=>local.signal.aborted?false:check(local.signal)).then(v=>finish(v),()=>finish(false,true));
 });
}
