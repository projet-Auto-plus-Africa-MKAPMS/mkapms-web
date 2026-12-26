import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { OAuth2Client } from "google-auth-library";
import { eq } from "drizzle-orm";
import { db } from "./db.js";
import { env } from "./env.js";
import { users } from "./schema.js";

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

export function verifyToken(token: string): JwtPayload | null {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] });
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

/**
 * Compte derrière un jeton, relu en base à chaque requête : suspendu ou supprimé,
 * il perd l'accès aussitôt, même avec un jeton encore valable 30 jours.
 */
export async function sessionActive(token: string | null | undefined): Promise<(JwtPayload & { coffreAcces: boolean }) | null> {
  const payload = token ? verifyToken(token) : null;
  if (!payload) return null;
  const [compte] = await db
    .select({ status: users.status, role:users.role,email:users.email,coffreAcces: users.coffreAcces,authSessionVersion: users.authSessionVersion })
    .from(users)
    .where(eq(users.id, payload.uid))
    .limit(1);
  if (compte?.status !== "active" || (payload.authSessionVersion ?? 0) !== compte.authSessionVersion) return null;
  return { uid: payload.uid, role: compte.role, email: compte.email, coffreAcces: compte.coffreAcces, authSessionVersion: compte.authSessionVersion };
}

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

export async function verifyGoogleIdToken(
  idToken: string,
): Promise<GoogleProfile | null> {
  if (!env.GOOGLE_CLIENT_ID) return null;
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: env.GOOGLE_CLIENT_ID,
    });
    const p = ticket.getPayload();
    if (!p || !p.email) return null;
    // Un compte existant est rattaché par son adresse : on n'accepte qu'une adresse que Google dit vérifiée.
    if (p.email_verified !== true) return null;
    return {
      googleId: p.sub,
      email: p.email,
      name: p.name || p.email.split("@")[0],
      picture: p.picture,
    };
  } catch {
    return null;
  }
}
