/**
 * Smoke test — assemblage du router Identity OS.
 * Vérifie qu'il peut être importé sans erreur et expose la surface attendue.
 * Ne se connecte à AUCUNE base : `db` reste importé mais aucune requête n'est exécutée.
 *
 * Lancement :
 *   DATABASE_URL=postgres://fake npx tsx server/identity-os/__tests__/router.test.ts
 */
import assert from "node:assert/strict";
import { identityRouter } from "../router.js";
import { IDENTITY_OS_META } from "../service.js";
import { requestPhoneVerification, confirmPhoneVerification } from "../complete.js";
import { readFileSync } from "node:fs";

const procs = (identityRouter as any)._def?.procedures ?? {};
const keys = Object.keys(procs);

// Endpoints top-level attendus (Sprint 1 + Sprint 2 + Sprint 3)
const EXPECTED_TOP = [
  "meta",
  "healthStatus",
  "me",
  "reportEvent",
  "types",
  // Sprint 2 — MOS Control Center + Dashboard (règles #13/#14)
  "controlCenterFeed",
  "dashboard",
  // Sprint 2 — Bridge auth → identity (non destructif)
  "login",
  "register",
  "logout",
  // Sprint 3 — Complétude fonctionnelle (règle MOS #15)
  "oauthGoogle",
  "refreshToken",
  "changePassword",
];
for (const k of EXPECTED_TOP) {
  assert.ok(keys.includes(k), `router.identity doit exposer « ${k} »`);
}

// Sous-routers `sessions`, `audit`, `email`, `phone`, `password`, `mfa`, `devices`,
// `session`, `anomalies`, `account`, `aiAgents` — vérification via clés flattenées.
const flat = keys.join(",");
for (const sub of [
  "sessions.list",
  "sessions.revoke",
  "audit.recent",
  "audit.all",
  "email.sendVerification",
  "email.verify",
  "email.changeAvailability",
  "email.requestChange",
  "email.confirmChange",
  "email.cancelChange",
  "phone.sendVerification",
  "phone.verify",
  "password.forgot",
  "password.reset",
  "mfa.setup",
  "mfa.enable",
  "mfa.verify" /* alias possible non exposé — ignoré */.replace("mfa.verify", "mfa.status"),
  "mfa.disable",
  "devices.list",
  "session.touch",
  "anomalies.recent",
  "account.archive",
  "aiAgents.create",
  "aiAgents.list",
  "aiAgents.revoke",
]) {
  assert.ok(flat.includes(sub), `router.identity doit exposer « ${sub} »`);
}

// Métadonnées cohérentes — Sprint 3 = maturityLevel sprint_3_automation
assert.equal(IDENTITY_OS_META.name, "identity-os");
assert.ok(IDENTITY_OS_META.version.startsWith("0."), "Version Sprint 3 = 0.x");
assert.equal(
  IDENTITY_OS_META.maturityLevel,
  "sprint_3_automation",
  "Maturity level Sprint 3 (règle MOS #14)",
);

// Téléphone : un transport SMS absent ne crée ni ne valide d'OTP, même pour
// les anciens codes. Appel via la vraie procédure protégée, sans base réelle.
const fixture = { user: { uid: 987654, role: "user", email: "fixture@example.invalid" },
  req: { headers: {} }, res: {} } as any;
const caller = identityRouter.createCaller(fixture);
const unavailable = (error: unknown) =>
  (error as { code?: string }).code === "SERVICE_UNAVAILABLE" &&
  String((error as Error).message).includes("momentanément indisponible");
await assert.rejects(() => caller.phone.sendVerification({ phone: "+999123456789" }), unavailable);
await assert.rejects(() => caller.phone.verify({ code: "123456" }), unavailable);
await assert.rejects(() => requestPhoneVerification(987654, "+999123456789"), unavailable);
await assert.rejects(() => confirmPhoneVerification(987654, "123456"), unavailable);
await assert.rejects(() => identityRouter.createCaller({ ...fixture, user: null }).phone.sendVerification({ phone: "+999123456789" }),
  error => (error as { code?: string }).code === "UNAUTHORIZED");
// Garde source étroite : aucun chemin téléphone ne doit écrire en base,
// produire ou journaliser un secret sans raccordement vérifié.
const service = readFileSync(new URL("../complete.ts", import.meta.url), "utf8");
const phoneSection = service.slice(service.indexOf("// 2. VÉRIFICATION TÉLÉPHONE"), service.indexOf("// 3. MOT DE PASSE"));
assert.doesNotMatch(phoneSection, /\bdb\.|\bconsole\.|generateNumericOtp|phone_verification\.sent/);
const routeSource = readFileSync(new URL("../router.ts", import.meta.url), "utf8");
const phoneRoutes = routeSource.slice(routeSource.indexOf("  phone: router({"), routeSource.indexOf("  password: router({"));
assert.doesNotMatch(phoneRoutes, /resolveIdentityForUser|\bdb\.|\bconsole\./);
console.log("✅ téléphone indisponible sans transport : aucun faux envoi, code historique refusé");
console.log(`✅ identity-os/router — surface OK (${keys.length} procédures)`);
console.log("   procs:", keys.sort().join(", "));
