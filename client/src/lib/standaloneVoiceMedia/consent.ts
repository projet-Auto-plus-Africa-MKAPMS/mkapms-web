import { validVoiceThread, type VoiceThread } from "./directSession";
export interface DirectVoiceConsentMemory {
  read(thread:VoiceThread,noticeVersion:string):boolean;
  remember(thread:VoiceThread,noticeVersion:string):void;
  revoke(thread:VoiceThread,noticeVersion:string):void;
  endGuestVisit(visitId:string):void;
}
export const validVoiceNoticeVersion=(s:unknown):s is string=>typeof s==="string"&&/^[a-zA-Z0-9._-]{1,80}$/.test(s);
/** Explicit user opt-in only. Signed choices remain on this device, scoped to
 * account + reviewed processing notice version. Guest consent is memory only
 * for that visit (not localStorage or server); account sign-out does not grant
 * the next account or guest consent. OS permissions are separate.
 */
export function createDirectVoiceConsentMemory(storage:Pick<Storage,"getItem"|"setItem"|"removeItem">):DirectVoiceConsentMemory{
  const visits=new Map<string,Set<string>>(),revoked=new Set<string>();
  const key=(thread:VoiceThread,version:string)=>{
    if(!validVoiceThread(thread)||!validVoiceNoticeVersion(version))throw Error("VOICE_CONSENT_SCOPE");
    return thread.kind==="account"?"alhud-direct-voice-consent:"+thread.accountId+":"+version:thread.visitId;
  };
  return Object.freeze({
    read(thread:VoiceThread,version:string){
      try{const k=key(thread,version);return thread.kind==="account"?!revoked.has(k)&&storage.getItem(k)==="yes":visits.get(k)?.has(version)===true;}catch{return false;}
    },
    remember(thread:VoiceThread,version:string){
      try{
        const k=key(thread,version);
        if(thread.kind==="account"){storage.setItem(k,"yes");revoked.delete(k);return;}
        if(!visits.has(k)&&visits.size>=8)visits.delete(visits.keys().next().value!);
        const versions=visits.get(k)??new Set<string>();if(versions.size>=4)versions.clear();versions.add(version);visits.set(k,versions);
      }catch{/* fallback ask on next opening */}
    },
    revoke(thread:VoiceThread,version:string){try{const k=key(thread,version);if(thread.kind==="account"){revoked.add(k);storage.removeItem(k);}else visits.get(k)?.delete(version);}catch{/* fallback deny */}},
    endGuestVisit(visitId:string){visits.delete(visitId);},
  });
}
