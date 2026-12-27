import { reviewMarker } from "@shared/review-scope.js";
/**
 * Connexion Google — compte unique et parcours des applications Android.
 *
 * Le site utilise le bouton Google Identity Services (jeton d'identité vérifié
 * par auth.googleLogin). Google refuse ce bouton dans une WebView embarquée :
 * les applications ouvrent donc le navigateur du téléphone sur
 * /api/auth/google/app/demarrer, Google renvoie sur /api/auth/google/app/retour,
 * et le serveur rend la main à l'application par son schéma (applicationId) avec
 * un ticket à usage unique, échangé ensuite par auth.googleTicket.
 *
 * Sur les domaines dont l'adresse de retour est déclarée (GOOGLE_RETOUR_HOTES),
 * le site emprunte le même parcours serveur (/api/auth/google/app/site) et
 * reçoit le ticket sur /connexion : aucune origine JavaScript n'y est requise.
 */
import { randomUUID } from "node:crypto";
import { Router, type Request } from "express";
import jwt from "jsonwebtoken";
import { eq, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import {lockRegistrationEmail} from "./auth-account-lock.js";
import { OAuth2Client } from "google-auth-library";
import { db } from "./db.js";
import { env } from "./env.js";
import { users } from "./schema.js";
import { makeReference } from "./reference.js";
import { verifyGoogleIdToken, type GoogleProfile } from "./auth.js";

export const APPLICATION_ID = /^com\.mkapms\.[a-z]+$/;
const DUREE_ETAT = "10m";
const DUREE_TICKET_S = 120;
const ticketsUtilises = new Map<string, number>();

type Compte = typeof users.$inferSelect;

export function googleApplicationConfiguree(): boolean {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

export function retourSiteDeclare(hote: string | undefined): boolean {
  if (!hote) return false;
  const nom = hote.toLowerCase().split(":")[0];
  return env.GOOGLE_RETOUR_HOTES.split(",").some((h) => h.trim().toLowerCase() === nom);
}

export function googleSiteParRedirection(req: Request): boolean {
  return googleApplicationConfiguree() && retourSiteDeclare(req.get("host"));
}

/** Resolve only the authenticated Google subject. Email-only matches require explicit owner reauthentication. */
export async function compteDepuisGoogle(profile: GoogleProfile): Promise<Compte> {
  const email=profile.email.toLowerCase();
  const refused=()=>new TRPCError({code:"UNAUTHORIZED",message:"Un compte existe déjà pour cette adresse. Connectez-vous avec vos identifiants habituels ou utilisez la récupération de compte vérifiée. Aucune liaison Google automatique n’a été effectuée."});
  return db.transaction(async(tx)=>{
    // Same subject/email acquisitions serialize, including first-time sign-in (no DB migration needed).
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'google:sub:'+profile.googleId}))`);
    await lockRegistrationEmail(tx,email);
    const linked=await tx.select().from(users).where(eq(users.googleId,profile.googleId)).limit(2).for("update");
    if(linked.length>1)throw new TRPCError({code:"UNAUTHORIZED",message:"Connexion Google à vérifier avec l’assistance."});
    if(linked.length===1){
      const u=linked[0];
      if(reviewMarker(u))throw new TRPCError({code:"UNAUTHORIZED",message:"Compte de démonstration : connexion par identifiants uniquement."});
      if(u.status!=="active")throw new TRPCError({code:"FORBIDDEN",message:"Ce compte n’est plus actif."});
      // A linked provider may change its email. The immutable subject remains the account,
      // but never changes or verifies the canonical email on the strength of a different address.
      if(u.email.toLowerCase()===email&&!u.emailVerified){
        const [verified]=await tx.update(users).set({emailVerified:true}).where(eq(users.id,u.id)).returning();
        return verified;
      }
      return u;
    }
    const existing=await tx.select({id:users.id}).from(users).where(sql`lower(${users.email})=${email}`).limit(1).for("update");
    if(existing.length)throw refused();
    // Both public password registration routes share the email lock. Historically unrestricted
    // administrative provisioning remains a separate uniqueness/preflight audit.
    const [u]=await tx.insert(users).values({email,name:profile.name,googleId:profile.googleId,avatarUrl:profile.picture,emailVerified:true,role:"user"}).returning();
    if(!u)throw refused();
    const reference=makeReference("U",u.id);
    await tx.update(users).set({reference}).where(eq(users.id,u.id));
    return {...u,reference};
  });
}

export function creerTicketApplication(uid: number, authSessionVersion = 0): string {
  return jwt.sign({ uid, t: "google-app", jti: randomUUID(), authSessionVersion }, env.JWT_SECRET, { expiresIn: DUREE_TICKET_S, algorithm: "HS256" });
}

/** Ticket valide une seule fois, pendant deux minutes ; compte et génération capturés avant le retour. */
export function consommerTicketApplication(ticket: string): { uid: number; authSessionVersion: number } | null {
  let charge: { uid?: unknown; t?: unknown; jti?: unknown; exp?: unknown; authSessionVersion?: unknown };
  try {
    charge = jwt.verify(ticket, env.JWT_SECRET, { algorithms: ["HS256"] }) as typeof charge;
  } catch {
    return null;
  }
  if (!charge || typeof charge !== "object" || charge.t !== "google-app" || typeof charge.uid !== "number" || !Number.isSafeInteger(charge.uid) || charge.uid <= 0 || typeof charge.jti !== "string" || !charge.jti || typeof charge.exp !== "number" || !Number.isFinite(charge.exp)) return null;
  // Un ticket ancien a une génération 0. Un reset ultérieur invalide son échange.
  const generation = charge.authSessionVersion === undefined ? 0 : charge.authSessionVersion;
  if (typeof generation !== "number" || !Number.isSafeInteger(generation) || generation < 0) return null;
  const maintenant = Date.now();
  for (const [cle, expire] of ticketsUtilises) if (expire < maintenant) ticketsUtilises.delete(cle);
  if (ticketsUtilises.has(charge.jti)) return null;
  ticketsUtilises.set(charge.jti, typeof charge.exp === "number" ? charge.exp * 1000 : maintenant + DUREE_TICKET_S * 1000);
  return { uid: charge.uid, authSessionVersion: generation };
}

function origine(req: Request): string {
  const proto = String(req.headers["x-forwarded-proto"] ?? req.protocol).split(",")[0].trim();
  return `${proto}://${req.get("host")}`;
}

const adresseRetour = (req: Request) => `${origine(req)}/api/auth/google/app/retour`;

function retourApplication(app: string, params: Record<string, string>): string {
  return `${app}://auth/google?${new URLSearchParams(params).toString()}`;
}

export function retourSite(params: { ticket?: string; erreur?: string }): string {
  const q = new URLSearchParams();
  if (params.ticket) q.set("google_ticket", params.ticket);
  if (params.erreur) q.set("google_erreur", params.erreur);
  return `/connexion?${q.toString()}`;
}

export const googleApplicationRouter = Router();

googleApplicationRouter.get("/demarrer", (req, res) => {
  const app = String(req.query.app ?? "");
  if (!APPLICATION_ID.test(app)) return res.status(400).type("text").send("Application inconnue.");
  if (!googleApplicationConfiguree()) {
    return res.redirect(retourApplication(app, { erreur: "La connexion Google n'est pas configurée sur ce site." }));
  }
  const etat = jwt.sign({ app, t: "google-app-etat" }, env.JWT_SECRET, { expiresIn: DUREE_ETAT });
  const client = new OAuth2Client(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET, adresseRetour(req));
  res.redirect(
    client.generateAuthUrl({
      scope: ["openid", "email", "profile"],
      state: etat,
      prompt: "select_account",
    }),
  );
});

googleApplicationRouter.get("/site", (req, res) => {
  if (!googleSiteParRedirection(req)) {
    return res.redirect(retourSite({ erreur: "La connexion Google par redirection n'est pas déclarée pour ce domaine." }));
  }
  const etat = jwt.sign({ t: "google-site-etat" }, env.JWT_SECRET, { expiresIn: DUREE_ETAT });
  const client = new OAuth2Client(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET, adresseRetour(req));
  res.redirect(
    client.generateAuthUrl({
      scope: ["openid", "email", "profile"],
      state: etat,
      prompt: "select_account",
    }),
  );
});

googleApplicationRouter.get("/retour", async (req, res) => {
  let rendre: (params: { ticket?: string; erreur?: string }) => string;
  try {
    const etat = jwt.verify(String(req.query.state ?? ""), env.JWT_SECRET) as { app?: unknown; t?: unknown };
    if (etat.t === "google-site-etat") {
      rendre = retourSite;
    } else if (etat.t === "google-app-etat" && typeof etat.app === "string" && APPLICATION_ID.test(etat.app)) {
      const app = etat.app;
      rendre = (params) => retourApplication(app, params as Record<string, string>);
    } else {
      throw new Error();
    }
  } catch {
    return res.status(400).type("text").send("Demande de connexion expirée. Recommencez la connexion.");
  }
  if (req.query.error) return res.redirect(rendre({ erreur: "Connexion Google annulée." }));
  try {
    const client = new OAuth2Client(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET, adresseRetour(req));
    const { tokens } = await client.getToken(String(req.query.code ?? ""));
    const profile = tokens.id_token ? await verifyGoogleIdToken(tokens.id_token) : null;
    if (!profile) return res.redirect(rendre({ erreur: "Google n'a pas confirmé cette adresse." }));
    const u = await compteDepuisGoogle(profile);
    if (u.status !== "active") {
      return res.redirect(rendre({ erreur: u.status === "suspended" ? "Ce compte a été suspendu." : "Ce compte n'est plus actif." }));
    }
    res.redirect(rendre({ ticket: creerTicketApplication(u.id, u.authSessionVersion) }));
  } catch (e) {
    if(e instanceof TRPCError)return res.redirect(rendre({erreur:e.message}));
    console.warn("[auth-google] retour échoué");
    res.redirect(rendre({ erreur: "La connexion Google a échoué. Réessayez." }));
  }
});
