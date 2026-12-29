/** Inactive final-turn projection. No client chat RPC, storage by default,
 * audio bytes, raw provider logs, partial text or privileged chat/work context.
 *
 * The future repository MUST atomically recheck ownership, general conversation
 * scope, account retention/consent and active reservation within transaction,
 * then insert user+assistant messages (or idempotently return the matching
 * existing pair) using reservationId+turnId unique key. Store only finalized
 * text. Reject contradictory retries. Never call the model or learning engine.
 * Do not use the existing PDG-only enregistrerEchangeVocal RPC.
 */
export type TranscriptBinding=Readonly<{
  accountId:number;
  conversationId:number;
  reservationId:string;
  scope:"general";
  retainFinalTurns:true;
}>;
export type FinalVoiceTurn=Readonly<{
  turnId:string;
  user:string;
  assistant:string;
}>;
export interface PersonalVoiceTranscriptStore {
  appendFinalPair(binding:TranscriptBinding,turn:FinalVoiceTurn,signal:AbortSignal):Promise<"inserted"|"existing"|"denied"|"conflict">;
}
const uuid=(s:unknown)=>typeof s==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const allowedText=(text:unknown):text is string=>typeof text==="string"&&text.trim().length>0&&text.length<=12_000&&!text.includes("\0");

/** Dedicated trusted adapter event: pair references verified speech turns only.
 * Guest (no account) must remain in local in-memory chat; no server write.
 * Store receives no caller-supplied owner or conversation id.
 */
export function bindPersonalTranscript(
  binding:TranscriptBinding,
  accountId:number,
  store:PersonalVoiceTranscriptStore,
  maxTurns:number,
  authoritySignal:AbortSignal,
){
  if(authoritySignal.aborted||binding.scope!=="general"||binding.retainFinalTurns!==true||!Number.isSafeInteger(accountId)||accountId<=0||
     accountId!==binding.accountId||!Number.isSafeInteger(binding.conversationId)||binding.conversationId<=0||
     !uuid(binding.reservationId)||!Number.isSafeInteger(maxTurns)||maxTurns<1||maxTurns>200)throw Error("VOICE_TRANSCRIPT_BINDING");
  const b=Object.freeze({...binding});
  let closed=false, pending=false, accepted=0;
  const lifetime=new AbortController();
  const close=()=>{if(closed)return;closed=true;authoritySignal.removeEventListener("abort",close);lifetime.abort();};
  authoritySignal.addEventListener("abort",close,{once:true});
  // Retries are delegated to the transaction's stable unique idempotency key.
  // Counting attempts conservatively means no unbounded retry floods.
  return Object.freeze({
    async appendFinal(turn:FinalVoiceTurn):Promise<boolean>{
      if(closed||authoritySignal.aborted||pending||accepted>=maxTurns||!uuid(turn?.turnId)||!allowedText(turn?.user)||!allowedText(turn?.assistant))return false;
      pending=true;accepted++;
      try {
        const result=await store.appendFinalPair(b,Object.freeze({turnId:turn.turnId,user:turn.user,assistant:turn.assistant}),lifetime.signal);
        if(result!=="inserted"&&result!=="existing"){close();return false;}
        return !closed;
      }catch{close();return false;}finally{pending=false;}
    },
    close,
  });
}
