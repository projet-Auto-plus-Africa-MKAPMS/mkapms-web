import {createHmac,randomBytes} from "node:crypto";
import {and,eq,gt,isNull,isNotNull,lt,ne,or,sql} from "drizzle-orm";
import {db} from "../db.js";
import {env} from "../env.js";
import {newsletterSubscribers as s,newsletterRateLimits as rate} from "../schema.js";
import {logAction} from "../audit.js";
import {CONSENT_VERSION,CONSENT_PURPOSE,digest} from "./marketing-consent-policy.js";
import {confirmationHtml,marketingAttemptKey,marketingMail,type MarketingMail} from "./marketing-mail.js";

type Signup={email:string;pays?:string;langue?:string;audienceRole?:string;source:string};
const token=()=>randomBytes(32).toString("base64url");
const validToken=(v:string)=>/^[a-zA-Z0-9_-]{43}$/.test(v);
async function throttle(kind:string,value:string,max:number,windowMs:number){
  const bucket=Math.floor(Date.now()/windowMs);
  // HMAC plutôt que journalisation des IP/adresses en clair.
  const key=createHmac("sha256",env.JWT_SECRET).update(kind+":"+bucket+":"+value).digest("hex");
  const [accepted]=await db.insert(rate).values({key,n:1,expiresAt:new Date((bucket+2)*windowMs)})
    .onConflictDoUpdate({target:rate.key,set:{n:sql`${rate.n}+1`},setWhere:lt(rate.n,max)}).returning({key:rate.key});
  return !!accepted;
}
export async function requestNewsletter(input:Signup,ip:string,mail:MarketingMail=marketingMail()){
  // Réponse identique pour une adresse existante, inconnue, suspendue, et quota dépassé.
  const response={ok:true as const,confirmationAvailable:mail.available};
  if(!mail.available||!mail.base||!mail.legalName||!mail.postalAddress)return {ok:true as const,confirmationAvailable:false};
  const email=input.email.trim().toLowerCase();
  if(!(await throttle("ip",ip,12,3600000))||!(await throttle("email",email,2,3600000)))return response;
  await db.delete(rate).where(lt(rate.expiresAt,new Date()));
  const raw=token(),now=new Date(),expiry=new Date(now.getTime()+24*3600000);
  const pending={confirmationHash:digest(raw),confirmationExpiresAt:expiry,pendingCountry:input.pays??null,pendingLanguage:input.langue??null,pendingRole:input.audienceRole??null,pendingSource:input.source,updatedAt:now};
  const [row]=await db.insert(s).values({email,active:false,source:input.source,...pending})
    .onConflictDoUpdate({target:s.email,set:pending,setWhere:or(eq(s.active,false),isNull(s.consentConfirmedAt),
      isNull(s.consentVersion),ne(s.consentVersion,CONSENT_VERSION),isNull(s.consentPurpose),ne(s.consentPurpose,CONSENT_PURPOSE),isNotNull(s.suppressedAt))})
    .returning({id:s.id});
  if(!row)return response;
  // Seul le clic explicite de la personne sur son lien pourra activer l'adresse.
  const result=await mail.send(email,"Confirmez votre inscription à la lettre MKA.P-MS",confirmationHtml(mail.base,raw,mail.legalName,mail.postalAddress),undefined,marketingAttemptKey("confirmation",pending.confirmationHash));
  await logAction(null,"newsletter.confirmation_requested","newsletter_subscriber",row.id,{transport:result,version:CONSENT_VERSION});
  return response;
}
export async function confirmNewsletter(raw:string){
  if(!validToken(raw))return false;
  const now=new Date();
  const [row]=await db.update(s).set({
    active:true,consentConfirmedAt:now,consentVersion:CONSENT_VERSION,consentPurpose:CONSENT_PURPOSE,suppressedAt:null,
    pays:sql`${s.pendingCountry}`,langue:sql`${s.pendingLanguage}`,audienceRole:sql`${s.pendingRole}`,
    source:sql`coalesce(${s.pendingSource},${s.source})`,unsubscribeToken:sql`coalesce(${s.unsubscribeToken},${token()})`,
    confirmationHash:null,confirmationExpiresAt:null,pendingCountry:null,pendingLanguage:null,pendingRole:null,pendingSource:null,updatedAt:now,
  }).where(and(eq(s.confirmationHash,digest(raw)),gt(s.confirmationExpiresAt,now))).returning({id:s.id});
  if(row)await logAction(null,"newsletter.consent_confirmed","newsletter_subscriber",row.id,{version:CONSENT_VERSION,purpose:CONSENT_PURPOSE});
  return !!row;
}
export async function unsubscribeByToken(raw:string):Promise<boolean>{
  // Compatibilité des anciens liens hexadécimaux. Pas de réactivation par ce lien.
  if(!/^(?:[a-f0-9]{48}|[A-Za-z0-9_-]{43})$/.test(raw))return false;
  const now=new Date();
  const [row]=await db.update(s).set({active:false,suppressedAt:now,confirmationHash:null,confirmationExpiresAt:null,
    pendingCountry:null,pendingLanguage:null,pendingRole:null,pendingSource:null,updatedAt:now})
    .where(and(eq(s.unsubscribeToken,raw),or(eq(s.active,true),isNull(s.suppressedAt),isNotNull(s.confirmationHash))))
    .returning({id:s.id});
  if(row)await logAction(null,"newsletter.unsubscribed","newsletter_subscriber",row.id,{version:CONSENT_VERSION});
  // Idempotence pour les scanners/client mail et anciens liens déjà utilisés.
  return !!row||!!(await db.select({id:s.id}).from(s).where(and(eq(s.unsubscribeToken,raw),eq(s.active,false))).limit(1))[0];
}
