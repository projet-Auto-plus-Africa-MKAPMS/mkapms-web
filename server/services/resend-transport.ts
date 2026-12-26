/** Low-level HTTPS only. Credentials and purpose gates belong to the separate
 * calling transport. Never returns raw provider response, never retries. */
import {singleEmail,officialSender,resendKey} from "../../shared/email-transport-config.js";
export {singleEmail,officialSender,resendKey} from "../../shared/email-transport-config.js";
export type TransportResult="accepted"|"failed"|"uncertain";
export async function sendResend(input:{
  apiKey:string;fromName:string;from:string;to:string;subject:string;html:string;
  attemptKey:string;headers?:Record<string,string>;
},fetchImpl:typeof fetch=fetch):Promise<TransportResult>{
  if(!resendKey.test(input.apiKey)||!singleEmail.test(input.from)||!officialSender.test(input.from)||!singleEmail.test(input.to)||/[\r\n]/.test(input.subject)||/[\x00-\x1f\x7f]/.test(input.fromName)||!/^mkapms-main-(?:transactional|marketing)\/[a-f0-9]{64}$/.test(input.attemptKey))return "failed";
  const displayName='"'+input.fromName.replace(/\\/g,"\\\\").replace(/"/g,'\\"')+'"';
  try{
    const response=await fetchImpl("https://api.resend.com/emails",{method:"POST",redirect:"error",signal:AbortSignal.timeout(10000),
      headers:{Authorization:"Bearer "+input.apiKey,"Content-Type":"application/json","Idempotency-Key":input.attemptKey},
      body:JSON.stringify({from:displayName+" <"+input.from+">",to:[input.to],subject:input.subject,html:input.html,...(input.headers?{headers:input.headers}:{})})});
    if(!response.ok)return [400,401,403,422].includes(response.status)?"failed":"uncertain";
    const result:unknown=await response.json();
    return typeof result==="object"&&result!==null&&"id" in result&&typeof result.id==="string"&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(result.id)?"accepted":"uncertain";
  }catch{return "uncertain";}
}
