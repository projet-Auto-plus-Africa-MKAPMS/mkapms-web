import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { OAuth2Client } from "google-auth-library";
import { eq } from "drizzle-orm";
import { db } from "./db.js";
import { env } from "./env.js";
import { users } from "./schema.js";
import { reviewMarker, type ReviewMarker } from "@shared/review-scope.js";

export interface JwtPayload {
  uid: number;
  role: string;
  email: string;
  /** Absent sur les anciens JWT légitimes : génération initiale 0. */
  authSessionVersion?: number;
}

const googleClient = new OAuth2Client(env.GOOGLE_CLIENT_ID);

export function signToken(payload: JwtPayload): string {
  return jwt.sign({ ...payload, t: "session", authSessionVersion: payload.authSessionVersion ?? 0 }, env.JWT_SECRET, { expiresIn: "30d", algorithm: "HS256" });
}

function readSignedSession(token:string,ignoreExpiration=false):JwtPayload|null {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"], ignoreExpiration });
    // Les tickets Google et états OAuth sont signés, mais ne sont pas des
    // sessions. Seuls les JWT historiques complets ou purpose=session passent.
    if (!payload || typeof payload !== "object" ||
      (payload.t !== undefined && payload.t !== "session") ||
      typeof payload.exp !== "number" || !Number.isFinite(payload.exp) ||
      !Number.isSafeInteger(payload.uid) || payload.uid <= 0 ||
      typeof payload.role !== "string" || !payload.role ||
      typeof payload.email !== "string" || !payload.email ||
      (payload.authSessionVersion !== undefined && (!Number.isSafeInteger(payload.authSessionVersion) || payload.authSessionVersion < 0))) return null;
    return payload as JwtPayload;
  } catch {
    return null;
  }
}

export function verifyToken(token:string):JwtPayload|null{return readSignedSession(token);}

/**
 * Compte derrière un jeton, relu en base à chaque requête : suspendu ou supprimé,
 * il perd l'accès aussitôt, même avec un jeton encore valable 30 jours.
 */
export type ActiveSession = JwtPayload & { coffreAcces: boolean; reviewScope: ReviewMarker };
/** Keep an explicit fail-closed classification for a revoked/rotated review
 * JWT that is still cryptographically valid. It must not fall through to a
 * public mutation as an anonymous visitor merely because its session ended. */
export async function inspectSession(token: string | null | undefined): Promise<{user:ActiveSession|null;reviewBlocked:boolean}> {
  const activePayload=token?verifyToken(token):null;
  // Expired *signed* session can be identified for denial only, never accepted.
  const payload=activePayload??(token?readSignedSession(token,true):null);
  if(!payload)return {user:null,reviewBlocked:false};
  const [compte] = await db.select({status:users.status,role:users.role,email:users.email,coffreAcces:users.coffreAcces,authSessionVersion:users.authSessionVersion,reviewScope:users.reviewScope,isReviewDemoAccount:users.isReviewDemoAccount}).from(users).where(eq(users.id,payload.uid)).limit(1);
  // L'effacement légal d'une ancienne démo COMMAND déjà révoquée avant 0194
  // anonymise son e-mail (son ancien drapeau avait été effacé). Le JWT signé
  // ne peut alors servir qu'au REFUS, jamais à rétablir une identité.
  const reviewScope=reviewMarker(compte)??(compte?.status==="deleted"&&reviewMarker({email:payload.email})==="blocked"?"blocked":null);
  if(reviewScope==="blocked"||!activePayload||compte?.status!=="active"||(payload.authSessionVersion??0)!==compte.authSessionVersion)return {user:null,reviewBlocked:!!reviewScope};
  return {user:{uid:payload.uid,role:reviewScope?"user":compte.role,email:compte.email,coffreAcces:reviewScope?false:compte.coffreAcces,authSessionVersion:compte.authSessionVersion,reviewScope},reviewBlocked:false};
}
export async function sessionActive(token: string | null | undefined):Promise<ActiveSession|null>{return (await inspectSession(token)).user;}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 10);
}

export async function comparePassword(
  plain: string,
  hash: string,
): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export interface GoogleProfile {
  googleId: string;
  email: string;
  name: string;
  picture?: string;
}

/** Defense in depth after Google's cryptographic verification. Never infer identity from email. */
export function verifiedGoogleProfile(payload: unknown, audience: string): GoogleProfile | null {
  if (!payload || typeof payload !== "object" || !audience) return null;
  const p = payload as Record<string, unknown>;
  if (p.iss !== "accounts.google.com" && p.iss !== "https://accounts.google.com") return null;
  if (p.aud !== audience || p.email_verified !== true || typeof p.sub !== "string" || !p.sub || p.sub.length > 255 || /\s/.test(p.sub)) return null;
  if (typeof p.email !== "string" || p.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)) return null;
  return {googleId:p.sub,email:p.email.toLowerCase(),name:typeof p.name==='string'&&p.name?p.name.slice(0,160):p.email.split('@')[0].slice(0,160),...(typeof p.picture==='string'?{picture:p.picture}:{})};
}

export async function verifyGoogleIdToken(idToken: string): Promise<GoogleProfile | null> {
  if (!env.GOOGLE_CLIENT_ID) return null;
  try {
    const ticket = await googleClient.verifyIdToken({ idToken, audience: env.GOOGLE_CLIENT_ID });
    return verifiedGoogleProfile(ticket.getPayload(), env.GOOGLE_CLIENT_ID);
  } catch { return null; }
}
