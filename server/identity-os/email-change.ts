import {createHmac,randomBytes,timingSafeEqual} from "node:crypto";
import {and,eq,gt,isNull,or,sql} from "drizzle-orm";
import {TRPCError} from "@trpc/server";
import {db} from "../db.js";
import {users,sessions} from "../schema.js";
import {comparePassword} from "../auth.js";
import {lockRegistrationEmail} from "../auth-account-lock.js";
import {transactionalMailConfig} from "../services/transactional-mail.js";
import {sendEmail} from "../services/email.js";
import {singleEmail} from "../../shared/email-transport-config.js";
import {reviewMarker} from "@shared/review-scope.js";
import {hashToken,verifyTotp} from "./crypto.js";
import {identities,identityAuditLog,identityEmailChanges,identityEmailVerifications,identityLoginAttempts,identityMfaSecrets,identityPasswordResets,identitySessions} from "./schema.js";
const TTL=15*60_000, MAX_ATTEMPTS=5;
const normalize=(s:string)=>s.trim().toLowerCase();
const validEmail=(s:string)=>s.length<=254&&singleEmail.test(s);
const validCode=(s:string)=>/^[A-Za-z0-9_-]{32}$/.test(s);
const invalid=()=>new TRPCError({code:"BAD_REQUEST",message:"Preuves invalides, expirées ou demande indisponible. Recommencez depuis vos paramètres."});
const notAvailable=()=>new TRPCError({code:"PRECONDITION_FAILED",message:"La modification de l’adresse e-mail n’est pas disponible pour ce compte."});
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
type User=typeof users.$inferSelect;
type Dependencies={key?:Buffer;enabled:boolean;deliver:typeof sendEmail};
export function emailChangeConfig(vars:NodeJS.ProcessEnv=process.env):Dependencies{
 const raw=vars.IDENTITY_EMAIL_CHANGE_SECRET??"";
 const key=/^[0-9a-f]{64}$/i.test(raw)&&raw!==vars.JWT_SECRET?Buffer.from(raw,"hex"):undefined;
 // Separate explicit activation, dedicated secret, and pre-existing transactional transport.
 return {key,enabled:vars.IDENTITY_EMAIL_CHANGE_ENABLED==="true"&&!!key&&transactionalMailConfig(vars).available,deliver:sendEmail};
}
const mac=(key:Buffer,scope:string,...parts:string[])=>createHmac("sha256",key).update(JSON.stringify([scope,...parts])).digest("hex");
const same=(a:string,b:string)=>/^[a-f0-9]{64}$/.test(a)&&/^[a-f0-9]{64}$/.test(b)&&timingSafeEqual(Buffer.from(a,"hex"),Buffer.from(b,"hex"));
function supported(u:User|undefined):u is User{
 return !!u&&u.status==="active"&&!reviewMarker(u)&&u.emailVerified&&!!u.passwordHash&&validEmail(normalize(u.email))&&!["admin","super_admin","employee"].includes(u.role);
}
export async function emailChangeAvailable(uid:number){
 if(!emailChangeConfig().enabled)return {available:false};
 const [u]=await db.select().from(users).where(eq(users.id,uid)).limit(1);
 return {available:supported(u)};
}
const requireKey=(deps:Dependencies)=>{if(!deps.enabled||!deps.key||deps.key.length!==32)throw notAvailable();return deps.key;};
const freshCode=()=>randomBytes(24).toString("base64url");
const credentialBinding=(key:Buffer,id:string,u:User,identity:typeof identities.$inferSelect|undefined,mfa:typeof identityMfaSecrets.$inferSelect|undefined)=>mac(key,"credentials",id,u.passwordHash??"",String(u.twoFactorEnabled),String(identity?.mfaEnabled??false),mfa?.activatedAt?.toISOString()??"",mfa?.secretBase32??"");
async function addressesLocked(tx:Tx,oldEmail:string,newEmail:string){
 for(const email of [...new Set([oldEmail,newEmail])].sort())await lockRegistrationEmail(tx,email);
}
async function uniqueAddress(tx:Tx,old:string,newEmail:string,uid:number){
 const matches=await tx.select({id:users.id}).from(users).where(sql`lower(${users.email})=${old}`).limit(2);
 if(matches.length!==1||matches[0].id!==uid)return false;
 const occupied=await tx.select({id:users.id}).from(users).where(sql`lower(${users.email})=${newEmail}`).limit(1);
 const ident=await tx.select({id:identities.id}).from(identities).where(sql`lower(${identities.email})=${newEmail}`).limit(1);
 return !occupied.length&&!ident.length;
}
const currentRequest=(uid:number,now:Date)=>and(eq(identityEmailChanges.legacyUserId,uid),isNull(identityEmailChanges.usedAt),isNull(identityEmailChanges.revokedAt),gt(identityEmailChanges.expiresAt,now));
export async function requestOwnerEmailChange(input:{uid:number;authSessionVersion:number;newEmail:string;password:string;mfaCode?:string},deps=emailChangeConfig()){
 const key=requireKey(deps),next=normalize(input.newEmail);
 if(!validEmail(next))throw invalid();
 const [snapshot]=await db.select().from(users).where(eq(users.id,input.uid)).limit(1);
 if(!supported(snapshot)||snapshot.authSessionVersion!==input.authSessionVersion||normalize(snapshot.email)===next)throw notAvailable();
 const old=normalize(snapshot.email),id=freshCode(),oldCode=freshCode(),newCode=freshCode();
 const pending=await db.transaction(async(tx)=>{
  await addressesLocked(tx,old,next);
  const [u]=await tx.select().from(users).where(eq(users.id,input.uid)).for("update");
  if(!supported(u)||normalize(u.email)!==old||u.authSessionVersion!==input.authSessionVersion||u.passwordHash!==snapshot.passwordHash)return {ok:false,reason:"unavailable"} as const;
  const ids=await tx.select().from(identities).where(eq(identities.legacyUserId,u.id)).limit(2).for("update");
  if(ids.length>1||ids.length===1&&(ids[0].status!=="active"||normalize(ids[0].email??"")!==old))return {ok:false,reason:"unavailable"} as const;
  const identity=ids[0],now=new Date(),since=new Date(now.getTime()-30*60_000);
  const [recent]=await tx.select({n:sql<number>`count(*)::int`}).from(identityEmailChanges).where(and(eq(identityEmailChanges.legacyUserId,u.id),gt(identityEmailChanges.createdAt,since)));
  const [failures]=await tx.select({n:sql<number>`count(*)::int`}).from(identityLoginAttempts).where(and(eq(identityLoginAttempts.email,old),eq(identityLoginAttempts.success,false),gt(identityLoginAttempts.createdAt,since)));
  if(Number(recent?.n??0)>=3||Number(failures?.n??0)>=5)return {ok:false,reason:"rate"} as const;
  const failure=async()=>{await tx.insert(identityLoginAttempts).values({email:old,identityId:identity?.id??null,success:false,reason:"email_change_owner_reauth"});return {ok:false,reason:"reauth"} as const;};
  if(!await comparePassword(input.password,u.passwordHash!))return failure();
  const [mfa]=identity?await tx.select().from(identityMfaSecrets).where(eq(identityMfaSecrets.identityId,identity.id)).for("update"):[];
  let backup:string[]|undefined;
  if(u.twoFactorEnabled||identity?.mfaEnabled||mfa?.activatedAt){
   if(!mfa?.activatedAt||!input.mfaCode)return {ok:false,reason:"mfa"} as const;
   if(!verifyTotp(mfa.secretBase32,input.mfaCode)){
    const index=mfa.backupCodes.indexOf(hashToken(input.mfaCode.toUpperCase().replace(/\s+/g,"")));
    if(index<0)return failure();backup=mfa.backupCodes.filter((_,i)=>i!==index);
   }
  }
  if(!await uniqueAddress(tx,old,next,u.id))return {ok:false,reason:"unavailable"} as const;
  if(mfa?.activatedAt)await tx.update(identityMfaSecrets).set({...(backup?{backupCodes:backup}:{}),lastUsedAt:now}).where(eq(identityMfaSecrets.id,mfa.id));
  await tx.update(identityEmailChanges).set({revokedAt:now}).where(currentRequest(u.id,now));
  await tx.insert(identityEmailChanges).values({id,legacyUserId:u.id,oldEmailMac:mac(key,"old",id,old),newEmailMac:mac(key,"new",id,next),passwordMac:credentialBinding(key,id,u,identity,mfa),oldCodeMac:mac(key,"old-code",id,oldCode),newCodeMac:mac(key,"new-code",id,newCode),authSessionVersion:u.authSessionVersion,expiresAt:new Date(now.getTime()+TTL)});
  await tx.insert(identityAuditLog).values({identityId:identity?.id??null,action:"identity.email_change.requested",metadata:{legacyUserId:u.id}});
  return {ok:true} as const;
 });
 if(!pending.ok){
  if(pending.reason==="rate")throw new TRPCError({code:"TOO_MANY_REQUESTS",message:"Trop de tentatives. Réessayez plus tard."});
  if(pending.reason==="mfa")throw new TRPCError({code:"PRECONDITION_FAILED",message:"Code de vérification renforcée requis."});
  if(pending.reason==="reauth")throw new TRPCError({code:"UNAUTHORIZED",message:"Mot de passe ou code de vérification incorrect."});
  throw notAvailable();
 }
 const message=(which:string,code:string)=>`<p>Modification d’adresse MKA.P-MS — preuve ${which}.</p><p>Votre code, valable 15 minutes : <strong>${code}</strong></p><p>Ne partagez pas ce code. Ignorez ce message si vous n’avez pas demandé cette modification.</p>`;
 const [a,b]=await Promise.all([deps.deliver(old,"Vérification de l’ancienne adresse MKA.P-MS",message("ancienne adresse",oldCode)).catch(()=>false),deps.deliver(next,"Vérification de la nouvelle adresse MKA.P-MS",message("nouvelle adresse",newCode)).catch(()=>false)]);
 const now=new Date();
 if(!a||!b){await db.update(identityEmailChanges).set({revokedAt:now}).where(and(eq(identityEmailChanges.id,id),eq(identityEmailChanges.legacyUserId,input.uid),isNull(identityEmailChanges.usedAt),isNull(identityEmailChanges.revokedAt)));throw new TRPCError({code:"SERVICE_UNAVAILABLE",message:"L’envoi des deux codes n’a pas été confirmé. Votre adresse reste inchangée."});}
 const [ready]=await db.update(identityEmailChanges).set({deliveredAt:now}).where(and(eq(identityEmailChanges.id,id),currentRequest(input.uid,now))).returning({id:identityEmailChanges.id});
 if(!ready)throw invalid();
 return {requestId:id,expiresInSeconds:TTL/1000};
}
export async function confirmOwnerEmailChange(input:{uid:number;authSessionVersion:number;requestId:string;newEmail:string;oldCode:string;newCode:string},deps=emailChangeConfig()){
 const key=requireKey(deps),next=normalize(input.newEmail);
 if(!validCode(input.requestId)||!validEmail(next)||!validCode(input.oldCode)||!validCode(input.newCode))throw invalid();
 const [snapshot]=await db.select().from(users).where(eq(users.id,input.uid)).limit(1);
 if(!supported(snapshot)||snapshot.authSessionVersion!==input.authSessionVersion)throw invalid();
 const old=normalize(snapshot.email);
 const applied=await db.transaction(async(tx)=>{
  await addressesLocked(tx,old,next);
  const [u]=await tx.select().from(users).where(eq(users.id,input.uid)).for("update");
  if(!supported(u)||normalize(u.email)!==old||u.authSessionVersion!==input.authSessionVersion)return false;
  const now=new Date();
  const [row]=await tx.select().from(identityEmailChanges).where(and(eq(identityEmailChanges.id,input.requestId),currentRequest(u.id,now))).for("update");
  if(!row||!row.deliveredAt||row.attempts>=MAX_ATTEMPTS)return false;
  const ids=await tx.select().from(identities).where(eq(identities.legacyUserId,u.id)).limit(2).for("update");
  if(ids.length>1||ids.length===1&&(ids[0].status!=="active"||normalize(ids[0].email??"")!==old))return false;
  const identity=ids[0];
  const [mfa]=identity?await tx.select().from(identityMfaSecrets).where(eq(identityMfaSecrets.identityId,identity.id)).for("update"):[];
  const valid=row.authSessionVersion===u.authSessionVersion&&same(row.oldEmailMac,mac(key,"old",row.id,old))&&same(row.newEmailMac,mac(key,"new",row.id,next))&&same(row.passwordMac,credentialBinding(key,row.id,u,identity,mfa))&&same(row.oldCodeMac,mac(key,"old-code",row.id,input.oldCode))&&same(row.newCodeMac,mac(key,"new-code",row.id,input.newCode));
  if(!valid){await tx.update(identityEmailChanges).set({attempts:row.attempts+1,...(row.attempts+1>=MAX_ATTEMPTS?{revokedAt:now}:{})}).where(eq(identityEmailChanges.id,row.id));return false;}
  if(!await uniqueAddress(tx,old,next,u.id))return false;
  await tx.update(users).set({email:next,emailVerified:true,authSessionVersion:sql`${users.authSessionVersion}+1`,twoFactorCode:null,twoFactorExpiresAt:null,updatedAt:now}).where(eq(users.id,u.id));
  if(identity){
   await tx.update(identities).set({email:next,emailVerified:true,updatedAt:now}).where(eq(identities.id,identity.id));
   await tx.update(identityEmailVerifications).set({expiresAt:now}).where(and(eq(identityEmailVerifications.identityId,identity.id),isNull(identityEmailVerifications.verifiedAt),gt(identityEmailVerifications.expiresAt,now)));
   await tx.update(identitySessions).set({revokedAt:now,revokedReason:"email_changed"}).where(and(eq(identitySessions.identityId,identity.id),isNull(identitySessions.revokedAt)));
  }
  await tx.update(identityPasswordResets).set({revokedAt:now,revokedReason:"email_changed"}).where(and(isNull(identityPasswordResets.usedAt),isNull(identityPasswordResets.revokedAt),identity?or(eq(identityPasswordResets.legacyUserId,u.id),eq(identityPasswordResets.identityId,identity.id)):eq(identityPasswordResets.legacyUserId,u.id)));
  await tx.update(sessions).set({expiresAt:now}).where(and(eq(sessions.userId,u.id),gt(sessions.expiresAt,now)));
  await tx.update(identityEmailChanges).set({usedAt:now}).where(eq(identityEmailChanges.id,row.id));
  await tx.update(identityEmailChanges).set({revokedAt:now}).where(currentRequest(u.id,now));
  await tx.insert(identityAuditLog).values({identityId:identity?.id??null,action:"identity.email_change.completed",metadata:{legacyUserId:u.id}});
  return true;
 });
 if(!applied)throw invalid();
 return {ok:true as const,reauthenticationRequired:true as const};
}

/** Cancel only the currently authenticated owner's unused proof. No provider or secret needed. */
export async function cancelOwnerEmailChange(input:{uid:number;authSessionVersion:number;requestId:string}){
 if(!validCode(input.requestId))throw invalid();
 const cancelled=await db.transaction(async(tx)=>{
  const [u]=await tx.select().from(users).where(eq(users.id,input.uid)).for("update");
  if(!u||u.status!=="active"||reviewMarker(u)||u.authSessionVersion!==input.authSessionVersion)return false;
  const now=new Date();
  const [row]=await tx.update(identityEmailChanges).set({revokedAt:now}).where(and(eq(identityEmailChanges.id,input.requestId),currentRequest(input.uid,now),eq(identityEmailChanges.authSessionVersion,input.authSessionVersion))).returning({id:identityEmailChanges.id});
  return !!row;
 });
 // An absent or already-expired request is indistinguishable from another owner's request.
 return {ok:cancelled};
}
