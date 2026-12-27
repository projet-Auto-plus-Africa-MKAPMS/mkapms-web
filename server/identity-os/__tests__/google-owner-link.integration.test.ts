/** New disposable local-only database; no real OAuth provider, email or customer account. */
import assert from 'node:assert/strict';
const url=new URL(process.env.DATABASE_URL||'');assert.ok(['127.0.0.1','localhost'].includes(url.hostname));assert.equal(url.pathname,'/mka_identity_link_fixture');
const {db,pool}=await import('../../db.js');const {users}=await import('../../schema.js');const {identities,identityMfaSecrets,identityAuditLog}=await import('../schema.js');
const {hashPassword}=await import('../../auth.js');const {hashToken,computeTotp,generateTotpSecret}=await import('../crypto.js');const {eq}=await import('drizzle-orm');
const {connectVerifiedGoogleOwner,googleOwnerLinkOriginAllowed}=await import('../../auth-google-owner-link.js');
const {mfaVerify}=await import('../complete.js');const {compteDepuisGoogle}=await import('../../auth-google.js');
const {authRouter}=await import('../../routers/auth.js');
const fixtureCtx={user:null,req:{headers:{}},res:{}} as any;
try{
 await assert.rejects(authRouter.createCaller(fixtureCtx).connectGoogle({idToken:'fixture-not-a-real-google-id-token',password:'fixture-password'}),e=>(e as {code?:string}).code==='UNAUTHORIZED');
 assert.equal(googleOwnerLinkOriginAllowed('www.example.invalid','https://www.example.invalid','https://www.example.invalid','fixture-client'),true);assert.equal(googleOwnerLinkOriginAllowed('www.example.invalid','https://other.invalid','https://www.example.invalid','fixture-client'),false);assert.equal(googleOwnerLinkOriginAllowed('www.example.invalid',undefined,'','fixture-client'),false);
 const password='fixture-PASSWORD-only',pHash=await hashPassword(password);
 const fixture=async(name:string,verified=true,role:'user'|'super_admin'='user')=>(await db.insert(users).values({email:`${name}@example.invalid`,name,passwordHash:pHash,emailVerified:verified,role}).returning())[0];
 const a=await fixture('link-owner'),b=await fixture('other-owner'),c=await fixture('unverified',false),pdg=await fixture('pdg-link',true,'super_admin');
 const profile=(email:string,googleId:string)=>({email,googleId,name:'Fixture'});
 const call=(u:typeof a,p:ReturnType<typeof profile>,options:Record<string,unknown>={})=>connectVerifiedGoogleOwner({uid:u.id,authSessionVersion:u.authSessionVersion,profile:p,password,...options});
 await assert.rejects(call(a,profile(b.email,'subject-b')),/Liaison refusée/);await assert.rejects(call(c,profile(c.email,'subject-c')),/Liaison refusée/);
 await assert.rejects(call(a,profile(a.email,'subject-a'),{password:'wrong'}),/incorrect/);await assert.rejects(call(a,profile(a.email,'subject-a'),{authSessionVersion:1}),/Liaison refusée/);
 assert.equal((await db.select().from(users).where(eq(users.id,a.id)))[0].googleId,null);
 const bound=await call(a,profile(a.email,'subject-a'));assert.equal(bound.linked,true);assert.equal(bound.alreadyLinked,false);
 await assert.rejects(call(b,profile(b.email,'subject-a')),/Liaison refusée/);await assert.rejects(call(a,profile(a.email,'replacement')),/Liaison refusée/);
 const login=await compteDepuisGoogle(profile(a.email,'subject-a'));assert.equal(login.id,a.id);assert.equal(login.role,'user');assert.equal(login.authSessionVersion,a.authSessionVersion);
 const [identity]=await db.insert(identities).values({legacyUserId:pdg.id,email:pdg.email,type:'admin',mfaEnabled:true}).returning();
 await db.update(users).set({twoFactorEnabled:true}).where(eq(users.id,pdg.id));
 await assert.rejects(call(pdg,profile(pdg.email,'subject-pdg')),/récupération/);
 const secret=generateTotpSecret(),backup='FIXTURE-CODE';
 await db.insert(identityMfaSecrets).values({identityId:identity.id,secretBase32:secret,activatedAt:new Date(),backupCodes:[hashToken(backup)]});
 await assert.rejects(call(pdg,profile(pdg.email,'subject-pdg')),/Saisissez/);await assert.rejects(call(pdg,profile(pdg.email,'subject-pdg'),{mfaCode:'0000000000'}),/incorrect/);
 const results=await Promise.allSettled([call(pdg,profile(pdg.email,'subject-pdg'),{mfaCode:backup}),call(pdg,profile(pdg.email,'subject-pdg'),{mfaCode:backup})]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 const [mfa]=await db.select().from(identityMfaSecrets).where(eq(identityMfaSecrets.identityId,identity.id));assert.deepEqual(mfa.backupCodes,[]);
 assert.equal((await db.select().from(users).where(eq(users.id,pdg.id)))[0].role,'super_admin');assert.equal((await db.select().from(users).where(eq(users.id,pdg.id)))[0].googleId,'subject-pdg');
 const totpOwner=await fixture('totp-owner');const [totpIdentity]=await db.insert(identities).values({legacyUserId:totpOwner.id,email:totpOwner.email,type:'user',mfaEnabled:true}).returning();const totpSecret=generateTotpSecret();await db.insert(identityMfaSecrets).values({identityId:totpIdentity.id,secretBase32:totpSecret,activatedAt:new Date(),backupCodes:[]});assert.equal((await call(totpOwner,profile(totpOwner.email,'subject-totp'),{mfaCode:computeTotp(totpSecret)})).linked,true);
 const crossOwner=await fixture('cross-mfa-owner');const [crossId]=await db.insert(identities).values({legacyUserId:crossOwner.id,email:crossOwner.email,type:'user',mfaEnabled:true}).returning();const crossCode='CROSS-FIXTURE-CODE';await db.insert(identityMfaSecrets).values({identityId:crossId.id,secretBase32:generateTotpSecret(),activatedAt:new Date(),backupCodes:[hashToken(crossCode)]});const cross=await Promise.allSettled([call(crossOwner,profile(crossOwner.email,'subject-cross'),{mfaCode:crossCode}),mfaVerify(crossId.id,crossCode)]);const validCross=cross.filter(x=>x.status==='fulfilled'&&(x.value===true||typeof x.value==='object'&&x.value.linked)).length;assert.equal(validCross,1);const [crossRow]=await db.select().from(identityMfaSecrets).where(eq(identityMfaSecrets.identityId,crossId.id));assert.deepEqual(crossRow.backupCodes,[]);
 const events=await db.select().from(identityAuditLog).where(eq(identityAuditLog.action,'identity.google_owner_linked'));assert.equal(events.length,cross[0].status==='fulfilled'?4:3);assert.doesNotMatch(JSON.stringify(events),/fixture-PASSWORD|FIXTURE-CODE|subject-pdg/);
 const d=await fixture('link-rate-limit');for(let i=0;i<5;i++)await assert.rejects(call(d,profile(d.email,'subject-rate-limit'),{password:'wrong'}));await assert.rejects(call(d,profile(d.email,'subject-rate-limit')),/Trop de tentatives/);
 console.log('Owner-only verified email, fresh credentials, stale sessions, unique subject, protected MFA atomic backup, no role/token elevation and rate limit PASS');
}finally{await pool.end();}
