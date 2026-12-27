import {and,eq,gt,sql} from 'drizzle-orm';
import {TRPCError} from '@trpc/server';
import {db} from './db.js';
import {users} from './schema.js';
import {comparePassword,type GoogleProfile} from './auth.js';
import {lockRegistrationEmail} from './auth-account-lock.js';
import {identities,identityMfaSecrets,identityLoginAttempts,identityAuditLog} from './identity-os/schema.js';
import {verifyTotp,hashToken} from './identity-os/crypto.js';
import {reviewMarker} from '@shared/review-scope.js';

/** Configuration, not a discovery guess: only an operator-verified exact Google JS origin enables linking. */
export function googleOwnerLinkOriginAllowed(host:string|undefined,origin:string|undefined,configured:string,clientId:string):boolean{
 if(!host||!clientId||!configured||/[\/\s@?#]/.test(host))return false;
 try{const exact=new URL('https://'+host).origin;if(origin&&origin!==exact)return false;return configured.split(',').map(s=>s.trim()).some(s=>s===exact);}catch{return false;}
}

/** Internal verified-owner operation only. No account creation, email change, role change, or session issuance. */
export async function connectVerifiedGoogleOwner(input:{uid:number;authSessionVersion:number;profile:GoogleProfile;password:string;mfaCode?:string;ipAddress?:string|null;userAgent?:string|null}){
 const email=input.profile.email.toLowerCase(),subject=input.profile.googleId;
 const result=await db.transaction(async(tx)=>{
  // Same ordered acquisition as public Google creation (subject then normalized email).
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'google:sub:'+subject}))`);
  await lockRegistrationEmail(tx,email);
  const [u]=await tx.select().from(users).where(eq(users.id,input.uid)).for('update');
  const denied=()=>({ok:false,code:'FORBIDDEN',message:'Liaison refusée. Vérifiez votre adresse e-mail et votre accès au compte.'}) as const;
  if(!u||u.status!=='active'||reviewMarker(u)||u.authSessionVersion!==input.authSessionVersion||!u.emailVerified||u.email.toLowerCase()!==email||!u.passwordHash)return denied();
  const accounts=await tx.select({id:users.id}).from(users).where(sql`lower(${users.email})=${email}`).limit(2);
  if(accounts.length!==1||accounts[0].id!==u.id)return denied();
  const linked=await tx.select({id:users.id}).from(users).where(eq(users.googleId,subject)).limit(2).for('update');
  if(linked.length>1||(linked.length&&linked[0].id!==u.id)||(u.googleId&&u.googleId!==subject))return denied();
  const ids=await tx.select().from(identities).where(eq(identities.legacyUserId,u.id)).limit(2).for('update');
  if(ids.length>1||(ids.length&&ids[0].status!=='active'))return denied();
  const ident=ids[0];
  const since=new Date(Date.now()-15*60*1000),conditions=[eq(identityLoginAttempts.success,false),gt(identityLoginAttempts.createdAt,since)];
  const [recent]=await tx.select({n:sql<number>`count(*)::int`}).from(identityLoginAttempts).where(and(...conditions,eq(identityLoginAttempts.email,email)));
  if(Number(recent?.n??0)>=5)return {ok:false,code:'TOO_MANY_REQUESTS',message:'Trop de tentatives. Réessayez dans quelques minutes.'} as const;
  if(input.ipAddress){const [ip]=await tx.select({n:sql<number>`count(*)::int`}).from(identityLoginAttempts).where(and(...conditions,eq(identityLoginAttempts.ipAddress,input.ipAddress.slice(0,64))));if(Number(ip?.n??0)>=15)return {ok:false,code:'TOO_MANY_REQUESTS',message:'Trop de tentatives. Réessayez dans quelques minutes.'} as const;}
  const failed=async(reason:string,message:string)=>{await tx.insert(identityLoginAttempts).values({email,identityId:ident?.id??null,success:false,reason,ipAddress:input.ipAddress?.slice(0,64)??null,userAgent:input.userAgent?.slice(0,255)??null});return {ok:false,code:'UNAUTHORIZED',message} as const;};
  if(!await comparePassword(input.password,u.passwordHash))return failed('google_owner_reauth_password','Mot de passe actuel incorrect.');
  const [mfa]=ident?await tx.select().from(identityMfaSecrets).where(eq(identityMfaSecrets.identityId,ident.id)).for('update'):[];
  let replacement:string[]|undefined;
  if(u.twoFactorEnabled||ident?.mfaEnabled||mfa?.activatedAt){
   if(!mfa?.activatedAt)return {ok:false,code:'FORBIDDEN',message:'Vérification renforcée requise. Utilisez la procédure de récupération de compte.'} as const;
   if(!input.mfaCode)return {ok:false,code:'PRECONDITION_FAILED',message:'Saisissez votre code de vérification ou un code de secours.'} as const;
   if(!verifyTotp(mfa.secretBase32,input.mfaCode)){
    const hash=hashToken(input.mfaCode.toUpperCase().replace(/\s+/g,''));const i=mfa.backupCodes.indexOf(hash);
    if(i<0)return failed('google_owner_reauth_mfa','Code de vérification incorrect.');
    replacement=mfa.backupCodes.filter((_,index)=>index!==i);
   }
  }
  // The actual binding and one-use backup-code consumption are in the same transaction.
  if(mfa?.activatedAt)await tx.update(identityMfaSecrets).set({...(replacement?{backupCodes:replacement}:{}),lastUsedAt:new Date()}).where(eq(identityMfaSecrets.id,mfa.id));
  if(!u.googleId)await tx.update(users).set({googleId:subject,updatedAt:new Date()}).where(eq(users.id,u.id));
  await tx.insert(identityAuditLog).values({identityId:ident?.id??null,action:'identity.google_owner_linked',metadata:{legacyUserId:u.id,alreadyLinked:!!u.googleId},ipAddress:input.ipAddress?.slice(0,64)??null,userAgent:input.userAgent?.slice(0,255)??null});
  return {ok:true,linked:true,alreadyLinked:!!u.googleId} as const;
 });
 if(!result.ok)throw new TRPCError({code:result.code,message:result.message});
 return result;
}
