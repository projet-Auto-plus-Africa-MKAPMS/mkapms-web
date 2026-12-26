/** Actual password recovery, account bridge, JWT and Google ticket exchange.
 * Disposable loopback database only; a synthetic mail sink; no provider calls.
 */
import assert from "node:assert/strict";
const target=new URL(process.env.DATABASE_URL??"postgresql://localhost/forbidden");
assert(["postgres:","postgresql:"].includes(target.protocol)&&["localhost","127.0.0.1","[::1]"].includes(target.hostname)&&target.pathname==="/test_password_recovery","Base jetable loopback test_password_recovery obligatoire.");
assert(!process.env.SMTP_USER&&!process.env.SMTP_PASS,"Aucun transport mail réel." );
let external=0;globalThis.fetch=async()=>{external++;throw Error("External call forbidden in recovery fixture");};
const {db,pool}=await import("../../db.js");
const {eq,and,isNull}=await import("drizzle-orm");
const {users,sessions}=await import("../../schema.js");
const {identities,identitySessions,identityPasswordResets,identityAuditLog}=await import("../../identity-os/schema.js");
const {resolveIdentityForUser}=await import("../../identity-os/service.js");
const {requestPasswordReset,confirmPasswordReset}=await import("../../identity-os/password-recovery.js");
const {transactionalMail}=await import("../../services/transactional-mail.js");
const {hashToken}=await import("../../identity-os/crypto.js");
const {hashPassword,comparePassword,signToken,sessionActive,verifyToken}=await import("../../auth.js");
const {creerTicketApplication}=await import("../../auth-google.js");
const {authRouter}=await import("../auth.js");
const {identityRouter}=await import("../../identity-os/router.js");
const {env}=await import("../../env.js");
const {default:jwt}=await import("jsonwebtoken");
const PASSWORD="Fixture-original-2026";
const req={headers:{"user-agent":"Synthetic recovery fixture"},socket:{remoteAddress:"127.0.0.1"}} as never;
const res={} as never;
const guest={req,res,user:null};
const login=authRouter.createCaller(guest);
const identityGuest=identityRouter.createCaller(guest);
const typedError=(code:string)=>(e:unknown)=>typeof e==="object"&&e!==null&&"code" in e&&e.code===code;
const invalid={ok:false,reason:"invalid_or_expired"};
const links:{to:string;token:string}[]=[];
const transportFixture={TRANSACTIONAL_EMAIL_TRANSPORT:"resend",TRANSACTIONAL_EMAIL_ENABLED:"true",TRANSACTIONAL_RESEND_DOMAIN_VERIFIED:"true",TRANSACTIONAL_RESEND_TRACKING_DISABLED:"true",TRANSACTIONAL_RESEND_API_KEY:"re_fixture_only",TRANSACTIONAL_RESEND_FROM:"fixture@auth.mkapms.fr"};
let failDelivery=false;const requestKeys=new Set<string>();
const fetchMock:typeof fetch=async(url,init)=>{
  assert.equal(url,"https://api.resend.com/emails");assert.equal(init?.redirect,"error");
  const headers=new Headers(init?.headers);assert.equal(headers.get("authorization"),"Bearer re_fixture_only");
  const key=headers.get("idempotency-key")!;assert.match(key,/^mkapms-main-transactional\/[a-f0-9]{64}$/);assert(!requestKeys.has(key));requestKeys.add(key);
  const payload=JSON.parse(String(init?.body));assert.equal(payload.from,'"MKA.P-MS" <fixture@auth.mkapms.fr>');assert.equal(payload.to.length,1);assert.equal(payload.headers,undefined);
  const {subject,html}=payload;const to=payload.to[0];assert(to.endsWith("@example.invalid"));

  assert.match(subject,/Réinitialisation/);
  const href=html.match(/href="([^"]+)"/)?.[1];assert.ok(href);
  const link=new URL(href.replace(/&amp;/g,"&"));assert.equal(link.pathname,"/reset-password");assert.equal(link.search,"");
  const token=new URLSearchParams(link.hash.slice(1)).get("token")!;assert.match(token,/^[A-Za-z0-9_-]{43}$/);
  links.push({to,token});if(failDelivery)throw Error("synthetic transport timeout");return Response.json({id:"12345678-1234-1234-1234-123456789abc"});
};
const mailSink=transactionalMail(transportFixture,fetchMock).send;
const request=async(email:string)=>{
  const before=links.length;assert.deepEqual(await requestPasswordReset(email,{},mailSink),{ok:true});
  assert.equal(links.length,before+1);assert.equal(links.at(-1)?.to,email);return links.at(-1)!.token;
};
const owner=async(id:number)=>{const [u]=await db.select().from(users).where(eq(users.id,id));assert.ok(u);return u;};
const sessionContext=async(token:string)=>({req,res,user:await sessionActive(token)});
try{
 const hash=await hashPassword(PASSWORD);
 const [a,b,c,d]=await db.insert(users).values([
   {email:"recovery-a@example.invalid",name:"Fixture A",role:"user",passwordHash:hash},
   {email:"recovery-b@example.invalid",name:"Fixture B",role:"user",passwordHash:hash},
   {email:"recovery-c@example.invalid",name:"Fixture C",role:"user",passwordHash:hash},
   {email:"recovery-duplicate@example.invalid",name:"Fixture duplicate link",role:"user",passwordHash:hash},
 ]).returning();
 const created=await Promise.all([resolveIdentityForUser(a.id,{email:a.email}),resolveIdentityForUser(a.id,{email:a.email})]);
 assert.ok(created[0]);assert.equal(created[0].id,created[1]?.id);
 const aIdentity=created[0].id;
 assert.equal((await db.select().from(identities).where(eq(identities.legacyUserId,a.id))).length,1);
 await db.insert(identities).values([{legacyUserId:d.id,type:"user",status:"active"},{legacyUserId:d.id,type:"user",status:"active"}]);
 assert.deepEqual(await identityGuest.password.forgot({email:"nonexistent@example.invalid"}),{ok:true});
 assert.deepEqual(await requestPasswordReset(d.email,{},mailSink),{ok:true});assert.equal(links.length,0);
 const cToken=await request(c.email);await db.update(users).set({status:"suspended"}).where(eq(users.id,c.id));
 assert.deepEqual(await confirmPasswordReset(cToken,"Different-fixture-password"),invalid);
 const n=links.length;assert.deepEqual(await requestPasswordReset(c.email,{},mailSink),{ok:true});assert.equal(links.length,n);
 // Real public router -> default sendEmail -> selected HTTPS adapter, with
 // only a synthetic fetch. Restore fixture environment before subsequent tests.
 const originalFetch=globalThis.fetch;
 const previous=Object.fromEntries(Object.keys(transportFixture).map(k=>[k,process.env[k]]));
 try{
   Object.assign(process.env,transportFixture);globalThis.fetch=fetchMock;
   const before=links.length;
   assert.deepEqual(await identityGuest.password.forgot({email:b.email}),{ok:true});
   assert.equal(links.length,before+1);assert.equal(links.at(-1)?.to,b.email);
 }finally{
   globalThis.fetch=originalFetch;
   for(const [k,v] of Object.entries(previous))if(v===undefined)delete process.env[k];else process.env[k]=v;
 }

 // Both real password login lanes before any reset, plus an old legacy JWT.
 const pre=await login.login({email:a.email,password:PASSWORD});
 const identityPre=await identityGuest.login({email:a.email,password:PASSWORD});assert.ok(identityPre.token);
 const legacy=jwt.sign({uid:a.id,role:"super_admin",email:"old-claim@example.invalid"},env.JWT_SECRET,{expiresIn:"30d"});
 assert.equal((await sessionActive(legacy))?.role,"user");assert.equal((await sessionActive(legacy))?.email,a.email);
 const other=await login.login({email:b.email,password:PASSWORD});
 const oldTicket=creerTicketApplication(a.id,0);assert.equal(await sessionActive(oldTicket),null);assert.equal(verifyToken(oldTicket),null);
 const oldCtx=await sessionContext(pre.token);assert.ok(oldCtx.user);
 await db.insert(sessions).values({userId:a.id,tokenHash:hashToken("synthetic-legacy-session"),expiresAt:new Date(Date.now()+3600000)});
 const t1=await request(a.email),t2=await request(a.email);
 const [stored]=await db.select().from(identityPasswordResets).where(eq(identityPasswordResets.tokenHash,hashToken(t1)));
 assert.equal(stored.legacyUserId,a.id);assert.equal(stored.identityId,aIdentity);assert.equal(stored.authSessionVersion,0);assert.notEqual(stored.emailHash,a.email);assert.ok(!JSON.stringify(stored).includes(t1));
 // One token, two concurrent real router calls: exactly one may win.
 const passwords=["Fixture-race-alpha","Fixture-race-beta"];
 const racers=await Promise.allSettled([identityRouter.createCaller(oldCtx).password.reset({token:t1,newPassword:passwords[0]}),identityGuest.password.reset({token:t1,newPassword:passwords[1]})]);
 const winner=racers.findIndex(x=>x.status==="fulfilled");assert.ok(winner>=0);assert.equal(racers.filter(x=>x.status==="fulfilled").length,1);
 assert.ok(await comparePassword(passwords[winner],(await owner(a.id)).passwordHash!));
 assert.ok(await comparePassword(passwords[winner],(await db.select().from(identities).where(eq(identities.id,aIdentity)))[0].passwordHash!));
 assert.equal((await owner(a.id)).authSessionVersion,1);
 assert.deepEqual(await confirmPasswordReset(t2,"Fixture-closed-link"),invalid);
 const [consumed]=await db.select().from(identityPasswordResets).where(eq(identityPasswordResets.tokenHash,hashToken(t1)));assert.ok(consumed.usedAt);assert.equal(consumed.revokedAt,null);
 const [revoked]=await db.select().from(identityPasswordResets).where(eq(identityPasswordResets.tokenHash,hashToken(t2)));assert.equal(revoked.usedAt,null);assert.ok(revoked.revokedAt);assert.equal(revoked.revokedReason,"password_reset");
 assert.equal((await db.select().from(identityPasswordResets).where(and(eq(identityPasswordResets.identityId,aIdentity),isNull(identityPasswordResets.usedAt),isNull(identityPasswordResets.revokedAt)))).length,0);
 assert.equal((await db.select().from(identitySessions).where(and(eq(identitySessions.identityId,aIdentity),isNull(identitySessions.revokedAt)))).length,0);
 const legacySessions=await db.select().from(sessions).where(eq(sessions.userId,a.id));assert.ok(legacySessions.every(s=>s.expiresAt<=new Date()));
 for(const token of [pre.token,identityPre.token,legacy])assert.equal(await sessionActive(token),null);
 assert.ok(await sessionActive(other.token));
 await assert.rejects(identityRouter.createCaller(oldCtx).refreshToken(),typedError("UNAUTHORIZED"));
 await assert.rejects(login.googleTicket({ticket:oldTicket}),typedError("UNAUTHORIZED"));
 await assert.rejects(login.login({email:a.email,password:PASSWORD}),typedError("UNAUTHORIZED"));
 let currentPassword=passwords[winner];
 let authenticated=await login.login({email:a.email,password:currentPassword});
 assert.equal((await sessionActive(authenticated.token))?.authSessionVersion,1);
 const freshTicket=creerTicketApplication(a.id,1);
 const google=await login.googleTicket({ticket:freshTicket});assert.ok(await sessionActive(google.token));
 await assert.rejects(login.googleTicket({ticket:freshTicket}),typedError("UNAUTHORIZED"));
 const legacyGoogle=jwt.sign({uid:b.id,t:"google-app",jti:"legacy-compat-fixture"},env.JWT_SECRET,{expiresIn:120});
 assert.ok(await sessionActive((await login.googleTicket({ticket:legacyGoogle})).token));
 // Different unused links are serialized at the same owner too.
 const t3=await request(a.email),t4=await request(a.email);
 const pair=await Promise.all([confirmPasswordReset(t3,"Fixture-two-links-A"),confirmPasswordReset(t4,"Fixture-two-links-B")]);
 assert.equal(pair.filter(x=>x.ok).length,1);
 currentPassword=pair[0].ok?"Fixture-two-links-A":"Fixture-two-links-B";
 assert.equal((await owner(a.id)).authSessionVersion,2);
 authenticated=await login.login({email:a.email,password:currentPassword});
 const versionBeforeChange=(await owner(a.id)).authSessionVersion;
 const t5=await request(a.email);
 const ctx=await sessionContext(authenticated.token);
 const race=await Promise.allSettled([identityRouter.createCaller(ctx).changePassword({currentPassword,newPassword:"Fixture-change-race"}),identityGuest.password.reset({token:t5,newPassword:"Fixture-reset-race"})]);
 assert.equal(race.filter(x=>x.status==="fulfilled").length,1);
 const changeWon=race[0].status==="fulfilled";
 currentPassword=changeWon?"Fixture-change-race":"Fixture-reset-race";
 assert.equal((await owner(a.id)).authSessionVersion,versionBeforeChange+(changeWon?0:1));
 assert.ok(await comparePassword(currentPassword,(await owner(a.id)).passwordHash!));
 if(changeWon)assert.ok(await sessionActive(authenticated.token));else assert.equal(await sessionActive(authenticated.token),null);
 authenticated=await login.login({email:a.email,password:currentPassword});
 const own=await request(a.email);
 const success=await identityRouter.createCaller(await sessionContext(authenticated.token)).password.reset({token:own,newPassword:"Fixture-final-password"});
 assert.deepEqual(success,{ok:true,signInAgain:true});assert.equal(await sessionActive(authenticated.token),null);
 const finalIdentity=await identityGuest.login({email:a.email,password:"Fixture-final-password"});assert.ok(finalIdentity.token&&await sessionActive(finalIdentity.token));
 // An email duplicated after link issuance is ambiguous, not an arbitrary account reset.
 const ambiguous=await request(b.email);
 const [duplicateEmail]=await db.insert(users).values({email:b.email,name:"Fixture ambiguous email",role:"user",passwordHash:hash}).returning();
 assert.deepEqual(await confirmPasswordReset(ambiguous,"Fixture-ambiguous-invalid"),invalid);
 const beforeAmbiguous=links.length;assert.deepEqual(await requestPasswordReset(b.email,{},mailSink),{ok:true});assert.equal(links.length,beforeAmbiguous);
 await db.update(users).set({email:"recovery-distinct@example.invalid"}).where(eq(users.id,duplicateEmail.id));
 // Binding to current user address: a previous email link cannot reset after address change.
 const staleEmail=await request(b.email);await db.update(users).set({email:"recovery-b-new@example.invalid"}).where(eq(users.id,b.id));
 assert.deepEqual(await confirmPasswordReset(staleEmail,"Fixture-old-email-invalid"),invalid);assert.ok(await comparePassword(PASSWORD,(await owner(b.id)).passwordHash!));
 const bIdentity=(await db.select().from(identities).where(eq(identities.legacyUserId,b.id)))[0];
 const preMigration="a".repeat(43);await db.insert(identityPasswordResets).values({identityId:bIdentity.id,tokenHash:hashToken(preMigration),expiresAt:new Date(Date.now()+60000)});
 assert.deepEqual(await confirmPasswordReset(preMigration,"Fixture-legacy-invalid"),invalid);
 failDelivery=true;assert.deepEqual(await requestPasswordReset("recovery-b-new@example.invalid",{},mailSink),{ok:true});const failedLink=links.at(-1)!.token;failDelivery=false;
 assert.deepEqual(await confirmPasswordReset(failedLink,"Fixture-failed-delivery"),invalid);
 const [failed]=await db.select().from(identityPasswordResets).where(eq(identityPasswordResets.tokenHash,hashToken(failedLink)));assert.equal(failed.usedAt,null);assert.ok(failed.revokedAt);assert.equal(failed.revokedReason,"delivery_unavailable");
 const allAudit=await db.select().from(identityAuditLog).where(eq(identityAuditLog.action,"identity.password_reset.completed"));assert.equal(allAudit.length,changeWon?3:4);assert.ok(allAudit.every(x=>!JSON.stringify(x).includes("Fixture-final-password")&&!JSON.stringify(x).includes(t1)));
 // Actual registry projection: previous usage must not certify current mail
 // provider; only selected, strictly configured transport counts.
 const {providerStates,dependencyReport}=await import("../../ai-fabric/service.js");
 const {afProviders}=await import("../../ai-fabric/schema.js");
 const registryVars={...transportFixture,SMTP_USER:"fixture@example.invalid",SMTP_PASS:"fixture"};
 const restoreRegistry=Object.fromEntries(Object.keys(registryVars).map(k=>[k,process.env[k]]));
 try{
   Object.assign(process.env,registryVars);
   await providerStates();
   await db.update(afProviders).set({lastUsedAt:new Date()}).where(eq(afProviders.code,"resend"));
   let states=await providerStates();
   assert.equal(states.find(s=>s.code==="resend")?.status,"configure");
   assert.equal(states.find(s=>s.code==="smtp_prive")?.status,"non_configure");
   assert.deepEqual((await dependencyReport()).capacites.find(c=>c.capability==="email")?.disponibles,["Resend transactionnel MAIN"]);
   process.env.TRANSACTIONAL_RESEND_TRACKING_DISABLED="false";
   assert.deepEqual((await dependencyReport()).capacites.find(c=>c.capability==="email")?.disponibles,[]);
   process.env.TRANSACTIONAL_EMAIL_TRANSPORT="smtp";
   states=await providerStates();
   assert.equal(states.find(s=>s.code==="resend")?.status,"non_configure");
   assert.equal(states.find(s=>s.code==="smtp_prive")?.status,"configure");
 }finally{for(const [k,v] of Object.entries(restoreRegistry))if(v===undefined)delete process.env[k];else process.env[k]=v;}
 assert.equal(external,0);
 console.log("PASS actual recovery: neutral mail, identity uniqueness, token races, email binding, both login routes, Google ticket exchange, refresh race, session revocation and ordinary change behavior.");
} finally { await pool.end(); }
