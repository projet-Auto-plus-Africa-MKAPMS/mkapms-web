import { reviewMarker } from "@shared/review-scope.js";
/** Récupération du mot de passe : le compte legacy est l'autorité canonique.
 * Les changements de mot de passe sérialisent leurs écritures sous le même verrou
 * utilisateur que la création d'identité et la révocation de génération JWT.
 */
import { and, eq, gt, isNull, or, sql } from "drizzle-orm";
import { db } from "../db.js";
import { users, sessions } from "../schema.js";
import { comparePassword, hashPassword } from "../auth.js";
import { sendEmail } from "../services/email.js";
import { identities, identityPasswordResets, identitySessions } from "./schema.js";
import { generateOpaqueToken, hashToken } from "./crypto.js";
import { audit } from "./service.js";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Meta = { ip?: string | null; ua?: string | null };
const RESET_TTL_MIN = 30;
const normaliseEmail = (email: string) => email.trim().toLowerCase();
const emailBinding = (email: string) => hashToken(`password-reset-email:${normaliseEmail(email)}`);
const resetTokenValid = (token: string) => /^[A-Za-z0-9_-]{20,128}$/.test(token);
function passwordReason(password: string): "password_too_short" | "password_too_long" | null {
  return password.length < 8 ? "password_too_short" : Buffer.byteLength(password,"utf8") > 72 ? "password_too_long" : null;
}
const escapeHtml = (s:string) => s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));

/** Fragment : le jeton ne traverse pas les journaux d'accès HTTP à la page. */
export function resetPasswordLink(token:string):string {
  let base: URL;
  try { base = new URL(process.env.PUBLIC_APP_URL ?? "https://mkapms.fr"); } catch { base = new URL("https://mkapms.fr"); }
  if (base.protocol !== "https:" || base.username || base.password) base = new URL("https://mkapms.fr");
  const link = new URL("/reset-password",base);
  link.hash = new URLSearchParams({token}).toString();
  return link.toString();
}

/** Le transport est injecté seulement par les tests internes. Le résultat public
 * reste identique qu'un compte existe, soit ambigu/inactif, ou ne reçoive rien.
 */
export async function requestPasswordReset(email:string,meta:Meta={},deliver:typeof sendEmail=sendEmail){
  const neutral = {ok:true as const};
  const normalized = normaliseEmail(email);
  const matches = await db.select().from(users).where(sql`lower(${users.email}) = ${normalized}`).limit(2);
  if (matches.length !== 1 || matches[0].status !== "active" || reviewMarker(matches[0])) return neutral;
  const owner = matches[0];
  const token = generateOpaqueToken();
  const pending = await db.transaction(async(tx)=>{
    const [current] = await tx.select().from(users).where(eq(users.id,owner.id)).for("update");
    if (!current || current.status !== "active" || reviewMarker(current) || normaliseEmail(current.email)!==normalized) return null;
    const sameEmail = await tx.select({id:users.id}).from(users).where(sql`lower(${users.email}) = ${normalized}`).limit(2);
    if (sameEmail.length!==1||sameEmail[0].id!==current.id) return null;
    // Pas de choix arbitraire parmi des identités historiques dupliquées.
    const linkedRows = await tx.select().from(identities).where(eq(identities.legacyUserId,current.id)).orderBy(identities.id).limit(2).for("update");
    if (linkedRows.length>1 || linkedRows[0]&&linkedRows[0].status!=="active") return null;
    let linked=linkedRows[0];let created=false;
    if(!linked){[linked]=await tx.insert(identities).values({legacyUserId:current.id,type:"user",email:current.email,displayName:current.name,status:"active"}).returning();created=true;}
    const [row] = await tx.insert(identityPasswordResets).values({identityId:linked.id,legacyUserId:current.id,
      emailHash:emailBinding(current.email),authSessionVersion:current.authSessionVersion,tokenHash:hashToken(token),
      expiresAt:new Date(Date.now()+RESET_TTL_MIN*60_000),requestedIp:meta.ip??null,userAgent:meta.ua?.slice(0,255)??null}).returning({id:identityPasswordResets.id});
    return {id:row.id,identityId:linked.id,created,email:current.email,name:current.name};
  });
  if (!pending) return neutral;
  if(pending.created) await audit({identityId:pending.identityId,action:"identity.created",metadata:{via:"legacy_user_bridge",legacyUserId:owner.id,type:"user"}});
  const link = resetPasswordLink(token);
  const delivered = await deliver(pending.email,"Réinitialisation de votre mot de passe — MKA.P-MS",`<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;"><h2 style="color:#D4AF37;">MKA.P-MS</h2><p>Bonjour ${escapeHtml(pending.name ?? "")},</p><p>Vous avez demandé à réinitialiser votre mot de passe. Le lien est valable ${RESET_TTL_MIN} minutes.</p><p><a href="${escapeHtml(link)}" style="display:inline-block;background:#D4AF37;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold;">Choisir un nouveau mot de passe</a></p><p>Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.</p></div>`).catch(()=>false);
  // Un lien qui n'a pas pu être envoyé ne doit jamais rester utilisable.
  if (!delivered) await db.update(identityPasswordResets).set({revokedAt:new Date(),revokedReason:"delivery_unavailable"}).where(and(eq(identityPasswordResets.id,pending.id),isNull(identityPasswordResets.usedAt),isNull(identityPasswordResets.revokedAt)));
  await audit({identityId:pending.identityId,action:delivered?"identity.password_reset.requested":"identity.password_reset.delivery_unavailable",ipAddress:meta.ip,userAgent:meta.ua});
  return neutral;
}

async function closeResetTokens(tx:Tx,legacyUserId:number,identityId:number,now:Date,reason:"password_reset"|"password_changed"){
  // Ferme aussi les anciennes lignes non liées au nouvel utilisateur snapshot.
  await tx.update(identityPasswordResets).set({revokedAt:now,revokedReason:reason}).where(and(isNull(identityPasswordResets.usedAt),isNull(identityPasswordResets.revokedAt),or(eq(identityPasswordResets.identityId,identityId),eq(identityPasswordResets.legacyUserId,legacyUserId))));
}

export async function confirmPasswordReset(token:string,newPassword:string,meta:Meta={}){
  const invalid = {ok:false as const,reason:"invalid_or_expired" as const};
  const reason = passwordReason(newPassword);
  if (reason) return {ok:false as const,reason};
  if (!resetTokenValid(token)) return invalid;
  const tokenHash=hashToken(token);
  // Prélecture non verrouillée pour obtenir l'utilisateur à verrouiller, jamais
  // une preuve de consommation. Le token et tous les liens sont relus ensuite.
  const [candidate] = await db.select().from(identityPasswordResets).where(and(eq(identityPasswordResets.tokenHash,tokenHash),isNull(identityPasswordResets.usedAt),isNull(identityPasswordResets.revokedAt),gt(identityPasswordResets.expiresAt,new Date()))).limit(1);
  if (!candidate?.legacyUserId || !candidate.emailHash || candidate.authSessionVersion===null) return invalid;
  const passwordHash=await hashPassword(newPassword);
  const result=await db.transaction(async(tx)=>{
    const [owner]=await tx.select().from(users).where(eq(users.id,candidate.legacyUserId!)).for("update");
    if (!owner || owner.status!=="active" || reviewMarker(owner)) return null;
    const sameEmail=await tx.select({id:users.id}).from(users).where(sql`lower(${users.email}) = ${normaliseEmail(owner.email)}`).limit(2);
    if(sameEmail.length!==1||sameEmail[0].id!==owner.id)return null;
    const linked=await tx.select().from(identities).where(eq(identities.legacyUserId,owner.id)).orderBy(identities.id).limit(2).for("update");
    if(linked.length!==1||linked[0].id!==candidate.identityId||linked[0].status!=="active")return null;
    const now=new Date();
    const [current]=await tx.select().from(identityPasswordResets).where(and(eq(identityPasswordResets.id,candidate.id),eq(identityPasswordResets.tokenHash,tokenHash),isNull(identityPasswordResets.usedAt),isNull(identityPasswordResets.revokedAt),gt(identityPasswordResets.expiresAt,now))).for("update");
    if(!current||current.identityId!==linked[0].id||current.legacyUserId!==owner.id||current.emailHash!==emailBinding(owner.email)||current.authSessionVersion!==owner.authSessionVersion)return null;
    // La consommation, les deux hashes, l'invalidation de tous les anciens
    // liens, et la révocation de la génération sont une transaction unique.
    const [changed]=await tx.update(users).set({passwordHash,authSessionVersion:sql`${users.authSessionVersion}+1`,updatedAt:now}).where(eq(users.id,owner.id)).returning({id:users.id,authSessionVersion:users.authSessionVersion});
    await tx.update(identities).set({passwordHash,updatedAt:now}).where(eq(identities.id,linked[0].id));
    await tx.update(identityPasswordResets).set({usedAt:now}).where(eq(identityPasswordResets.id,current.id));
    await closeResetTokens(tx,owner.id,linked[0].id,now,"password_reset");
    await tx.update(identitySessions).set({revokedAt:now,revokedReason:"password_reset"}).where(and(eq(identitySessions.identityId,linked[0].id),isNull(identitySessions.revokedAt)));
    await tx.update(sessions).set({expiresAt:now}).where(and(eq(sessions.userId,owner.id),gt(sessions.expiresAt,now)));
    return {legacyUserId:changed.id,identityId:linked[0].id,authSessionVersion:changed.authSessionVersion};
  });
  if(!result)return invalid;
  await audit({identityId:result.identityId,action:"identity.password_reset.completed",ipAddress:meta.ip});
  return {ok:true as const,legacyUserId:result.legacyUserId};
}

/** Modification authentifiée : compare et verrouille l'ancien hash courant,
 * ferme tous les liens de récupération antérieurs. Ne change pas l'UX des
 * sessions déjà ouvertes; la récupération oubliée, elle, révoque toutes les sessions.
 */
export async function changePassword(legacyUserId:number,currentPassword:string,newPassword:string,expectedVersion?:number){
  const reason=passwordReason(newPassword);if(reason)return {ok:false as const,reason};
  const [snapshot]=await db.select().from(users).where(eq(users.id,legacyUserId)).limit(1);
  if(!snapshot?.passwordHash)return {ok:false as const,reason:"no_password_set" as const};
  if(snapshot.status!=="active"||reviewMarker(snapshot)||(expectedVersion!==undefined&&snapshot.authSessionVersion!==expectedVersion)||!await comparePassword(currentPassword,snapshot.passwordHash))return {ok:false as const,reason:"wrong_current" as const};
  const passwordHash=await hashPassword(newPassword);
  const result=await db.transaction(async(tx)=>{
    const [owner]=await tx.select().from(users).where(eq(users.id,legacyUserId)).for("update");
    if(!owner||owner.status!=="active"||reviewMarker(owner)||owner.passwordHash!==snapshot.passwordHash||owner.authSessionVersion!==snapshot.authSessionVersion)return {ok:false as const,reason:"wrong_current" as const};
    const rows=await tx.select().from(identities).where(eq(identities.legacyUserId,legacyUserId)).orderBy(identities.id).limit(2).for("update");
    if(rows.length>1||rows[0]&&rows[0].status!=="active")return {ok:false as const,reason:"identity_conflict" as const};
    let identity=rows[0];let created=false;
    if(!identity){[identity]=await tx.insert(identities).values({legacyUserId,type:"user",email:owner.email,displayName:owner.name,status:"active"}).returning();created=true;}
    const now=new Date();
    await tx.update(users).set({passwordHash,updatedAt:now}).where(eq(users.id,legacyUserId));
    await tx.update(identities).set({passwordHash,updatedAt:now}).where(eq(identities.id,identity.id));
    await closeResetTokens(tx,legacyUserId,identity.id,now,"password_changed");
    return {ok:true as const,identityId:identity.id,created};
  });
  if(!result.ok)return result;
  if(result.created)await audit({identityId:result.identityId,action:"identity.created",metadata:{via:"legacy_user_bridge",legacyUserId,type:"user"}});
  await audit({identityId:result.identityId,action:"identity.password_changed"});
  return {ok:true as const};
}
