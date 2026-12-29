/** Fondations de la voix autonome. Aucun droit vocal n'est déduit d'un rôle,
 * d'un abonnement texte, ni des privilèges du PDG. Entrées internes uniquement. */
import { createHash } from "node:crypto";

export const VOICE_PROFILES = [
  "guest",
  "customer",
  "professional",
  "developer",
  "automotive",
  "staff",
  "direction",
] as const;
export type VoiceProfile = (typeof VOICE_PROFILES)[number];
export const VOICE_SCOPES = ["general", "automotive"] as const;
export type VoiceScope = (typeof VOICE_SCOPES)[number];
export const VOICE_LANGUAGES = [
  "auto",
  "fr-FR",
  "en-US",
  "ar-SA",
  "es-ES",
  "pt-PT",
  "de-DE",
  "it-IT",
  "nl-NL",
  "tr-TR",
] as const;
/** Compatibility seed only; a future verified adapter can explicitly approve additional real locales. */
export type VoiceLanguage = string;
export function validVoiceLanguage(value: unknown): value is VoiceLanguage {
  if (value === "auto") return true;
  if (
    typeof value !== "string" ||
    value.length > 35 ||
    !/^[A-Za-z]{2,8}(-[A-Za-z0-9]{1,8}){0,4}$/.test(value)
  )
    return false;
  try {
    return Intl.getCanonicalLocales(value).length === 1 && new Intl.Locale(value).language !== "und";
  } catch {
    return false;
  }
}
export type VoicePrincipal = Readonly<{ accountId: number | null; profile: VoiceProfile }>;
/** Proof must be resolved from an authenticated backend entitlement; never from the browser. */
export type VoiceGrant = Readonly<{
  accountId: number;
  profile: Exclude<VoiceProfile, "guest">;
  scopes: readonly VoiceScope[];
  expiresAt: number;
  enabled: true;
  /** Stable verified grant revision; a commercial text subscription alone is insufficient. */
  grantId: string;
  periodStart: number;
  periodEnd: number;
  sessionDurationMs: number;
  sessionResponses: number;
  dailySessions: number;
  dailyDurationMs: number;
  dailyMicros: bigint;
  periodSessions: number;
  periodDurationMs: number;
  periodMicros: bigint;
}>;
export type VoiceRequest = Readonly<{
  requestId: string;
  scope: VoiceScope;
  language: VoiceLanguage;
  voice: string;
  media: "audio";
}>;
export type VoiceLimits = Readonly<{
  durationMs: number;
  responses: number;
  inputTokensPerResponse: number;
  outputTokensPerResponse: number;
  pcmBytes: number;
  outputPcmBytes: number;
  frameBytes: number;
  minFrameIntervalMs: number;
  accountSessionsPerDay: number;
  globalSessionsPerDay: number;
  globalConcurrent: number;
  accountDurationMsPerDay: number;
  globalDurationMsPerDay: number;
  accountDailyMicros: bigint;
  globalDailyMicros: bigint;
}>;
/** Integer micro-USD for one million tokens, including worst-case uncached input.
 * Separate billed media/transcription/fees must be accounted for before approval. */
export type VoiceTariff = Readonly<{
  provider: string;
  modelSnapshot: string;
  version: string;
  source: string;
  verifiedUntil: number;
  currency: "USD";
  maxInputMicrosPerMillion: bigint;
  maxOutputMicrosPerMillion: bigint;
  /** Conservative total extra cost per session, including transcriptions and fees. No unknown fees. */
  maxExtraMicros: bigint;
}>;
export type VoiceTransportProof = Readonly<{
  transport: "server-owned";
  provider: string;
  modelSnapshot: string;
  tariffVersion: string;
  immutableModel: boolean;
  verifiedHardLimits: boolean;
  verifiedServerStop: boolean;
  verifiedPricing: boolean;
  verifiedUsageCounters: boolean;
  /** The provider adapter must prove these exact enforceable limits, not advertise capabilities. */
  maxDurationMs: number;
  maxInputTokensPerResponse: number;
  maxOutputTokensPerResponse: number;
  maxResponses: number;
  maxExtraMicros: bigint;
}>;
export type VoiceApproval = Readonly<{
  enabled: boolean;
  tariff: VoiceTariff;
  limits: VoiceLimits;
  voices: readonly string[];
  languages: readonly VoiceLanguage[];
  profiles: readonly Exclude<VoiceProfile, "guest">[];
  proof: VoiceTransportProof;
}>;
export const DEFAULT_VOICE_ENABLED = false;
export type VoicePlan = Readonly<{
  actor: string;
  profile: Exclude<VoiceProfile, "guest">;
  scope: VoiceScope;
  requestId: string;
  language: VoiceLanguage;
  voice: string;
  provider: string;
  model: string;
  tariffVersion: string;
  reservedMicros: bigint;
  maxExtraMicros: bigint;
  limits: VoiceLimits;
  grantExpiresAt: number;
  tariffExpiresAt: number;
  grantId: string;
  periodStart: number;
  periodEnd: number;
  accountPeriodSessions: number;
  accountPeriodDurationMs: number;
  accountPeriodMicros: bigint;
}>;
export type VoiceDenial =
  | "disabled"
  | "auth"
  | "entitlement"
  | "request"
  | "configuration"
  | "budget"
  | "capacity"
  | "unavailable";
export class VoiceRejected extends Error {
  constructor(public readonly reason: VoiceDenial) {
    super(`VOICE_${reason.toUpperCase()}`);
    this.name = "VoiceRejected";
  }
}
function reject(r: VoiceDenial): never {
  throw new VoiceRejected(r);
}
const idPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const safeRef = (v: unknown): v is string => typeof v === "string" && /^[a-zA-Z0-9_.-]{1,100}$/.test(v);
const natural = (v: number, max: number) => Number.isSafeInteger(v) && v >= 1 && v <= max;
const micros = (v: unknown, min: bigint, max: bigint): v is bigint =>
  typeof v === "bigint" && v >= min && v <= max;
const MAX_MICROS = 1_000_000_000_000n; // data-type/overflow bound, not a budget recommendation
const million = 1_000_000n;
const ceilDiv = (x: bigint, y: bigint) => (x + y - 1n) / y;

/** Each generated response can re-bill the whole context. Reserve the entire
 * worst-case upper bound for every response; never use cached discounts or a guessed average. */
export function reserveCost(tariff: VoiceTariff, limits: VoiceLimits): bigint {
  const perResponse =
    ceilDiv(BigInt(limits.inputTokensPerResponse) * tariff.maxInputMicrosPerMillion, million) +
    ceilDiv(BigInt(limits.outputTokensPerResponse) * tariff.maxOutputMicrosPerMillion, million);
  return perResponse * BigInt(limits.responses) + tariff.maxExtraMicros;
}
export function authorizeVoice(
  approval: VoiceApproval | null,
  principal: VoicePrincipal,
  grant: VoiceGrant | null,
  request: VoiceRequest,
  now: number,
): VoicePlan {
  if (!approval?.enabled) reject("disabled");
  if (!natural(principal.accountId ?? 0, Number.MAX_SAFE_INTEGER) || principal.profile === "guest")
    reject("auth");
  if (
    !grant ||
    grant.enabled !== true ||
    grant.accountId !== principal.accountId ||
    grant.profile !== principal.profile ||
    !grant.scopes.includes(request.scope) ||
    !natural(grant.expiresAt, Number.MAX_SAFE_INTEGER) ||
    grant.expiresAt <= now ||
    !approval.profiles.includes(grant.profile)
  )
    reject("entitlement");
  if (
    typeof request.requestId !== "string" ||
    !idPattern.test(request.requestId) ||
    !VOICE_SCOPES.includes(request.scope) ||
    !validVoiceLanguage(request.language) ||
    !approval.languages.includes(request.language) ||
    request.media !== "audio" ||
    !safeRef(request.voice) ||
    !approval.voices.includes(request.voice)
  )
    reject("request");
  const { tariff: t, limits: base, proof: p } = approval;
  const l = base;
  let source: URL;
  try {
    source = new URL(t.source);
  } catch {
    return reject("configuration");
  }
  if (
    source.protocol !== "https:" ||
    source.username ||
    source.password ||
    typeof t.source !== "string" ||
    !safeRef(t.provider) ||
    !safeRef(t.modelSnapshot) ||
    !safeRef(t.version) ||
    t.currency !== "USD" ||
    !natural(t.verifiedUntil, Number.MAX_SAFE_INTEGER) ||
    t.verifiedUntil <= now ||
    !micros(t.maxInputMicrosPerMillion, 1n, MAX_MICROS) ||
    !micros(t.maxOutputMicrosPerMillion, 1n, MAX_MICROS) ||
    !micros(t.maxExtraMicros, 0n, MAX_MICROS)
  )
    reject("configuration");
  if (
    !natural(l.durationMs, 3_600_000) ||
    !natural(l.responses, 1_000) ||
    !natural(l.inputTokensPerResponse, 1_000_000) ||
    !natural(l.outputTokensPerResponse, 100_000) ||
    !natural(l.pcmBytes, 172_800_000) ||
    !natural(l.outputPcmBytes, 172_800_000) ||
    l.outputPcmBytes > l.durationMs * 48 ||
    !natural(l.frameBytes, 24_000) ||
    !natural(l.minFrameIntervalMs, 1_000) ||
    l.frameBytes > l.pcmBytes ||
    l.pcmBytes > l.durationMs * 48 ||
    l.frameBytes % 2 !== 0 ||
    !natural(l.accountSessionsPerDay, 10_000) ||
    !natural(l.globalSessionsPerDay, 1_000_000) ||
    !natural(l.globalConcurrent, 10_000) ||
    l.accountSessionsPerDay > l.globalSessionsPerDay ||
    !natural(l.accountDurationMsPerDay, 86_400_000) ||
    !natural(l.globalDurationMsPerDay, 864_000_000_000) ||
    l.accountDurationMsPerDay > l.globalDurationMsPerDay ||
    !micros(l.accountDailyMicros, 1n, MAX_MICROS) ||
    !micros(l.globalDailyMicros, 1n, MAX_MICROS) ||
    l.accountDailyMicros > l.globalDailyMicros
  )
    reject("configuration");
  if (
    p.transport !== "server-owned" ||
    p.provider !== t.provider ||
    p.modelSnapshot !== t.modelSnapshot ||
    p.tariffVersion !== t.version ||
    p.immutableModel !== true ||
    p.verifiedHardLimits !== true ||
    p.verifiedServerStop !== true ||
    p.verifiedPricing !== true ||
    p.verifiedUsageCounters !== true ||
    !micros(p.maxExtraMicros, 0n, MAX_MICROS) ||
    t.maxExtraMicros > p.maxExtraMicros ||
    !natural(p.maxDurationMs, 3_600_000) ||
    !natural(p.maxResponses, 1_000) ||
    !natural(p.maxInputTokensPerResponse, 1_000_000) ||
    !natural(p.maxOutputTokensPerResponse, 100_000) ||
    l.durationMs > p.maxDurationMs ||
    l.responses > p.maxResponses ||
    l.inputTokensPerResponse > p.maxInputTokensPerResponse ||
    l.outputTokensPerResponse > p.maxOutputTokensPerResponse
  )
    reject("configuration");
  if (
    !safeRef(grant.grantId) ||
    !natural(grant.periodStart, Number.MAX_SAFE_INTEGER) ||
    !natural(grant.periodEnd, Number.MAX_SAFE_INTEGER) ||
    grant.periodStart > now ||
    grant.periodEnd <= now ||
    grant.expiresAt > grant.periodEnd ||
    !natural(grant.sessionDurationMs, 3_600_000) ||
    !natural(grant.sessionResponses, 1_000) ||
    !natural(grant.dailySessions, 10_000) ||
    !natural(grant.dailyDurationMs, 86_400_000) ||
    !natural(grant.periodSessions, 10_000_000) ||
    !natural(grant.periodDurationMs, 86_400_000_000) ||
    !micros(grant.dailyMicros, 1n, MAX_MICROS) ||
    !micros(grant.periodMicros, 1n, MAX_MICROS)
  )
    reject("entitlement");
  const effective = {
    ...base,
    durationMs: Math.min(
      base.durationMs,
      grant.sessionDurationMs,
      grant.dailyDurationMs,
      grant.periodDurationMs,
    ),
    responses: Math.min(base.responses, grant.sessionResponses),
    accountSessionsPerDay: Math.min(base.accountSessionsPerDay, grant.dailySessions),
    accountDurationMsPerDay: Math.min(base.accountDurationMsPerDay, grant.dailyDurationMs),
    accountDailyMicros:
      base.accountDailyMicros < grant.dailyMicros ? base.accountDailyMicros : grant.dailyMicros,
  };
  effective.pcmBytes = Math.min(base.pcmBytes, effective.durationMs * 48);
  effective.outputPcmBytes = Math.min(base.outputPcmBytes, effective.durationMs * 48);
  effective.frameBytes = Math.min(base.frameBytes, effective.pcmBytes);
  if (effective.frameBytes % 2 !== 0) effective.frameBytes--;
  if (effective.frameBytes < 2) reject("entitlement");
  const reservedMicros = reserveCost(t, effective);
  if (
    reservedMicros <= 0n ||
    reservedMicros > effective.accountDailyMicros ||
    reservedMicros > effective.globalDailyMicros ||
    reservedMicros > grant.periodMicros
  )
    reject("budget");
  return Object.freeze({
    actor: createHash("sha256").update(`mkapms:voice-account:${principal.accountId}`).digest("hex"),
    profile: grant.profile,
    scope: request.scope,
    requestId: request.requestId.toLowerCase(),
    language: request.language,
    voice: request.voice,
    provider: t.provider,
    model: t.modelSnapshot,
    tariffVersion: t.version,
    reservedMicros,
    maxExtraMicros: t.maxExtraMicros,
    limits: Object.freeze(effective),
    grantExpiresAt: grant.expiresAt,
    tariffExpiresAt: t.verifiedUntil,
    grantId: grant.grantId,
    periodStart: grant.periodStart,
    periodEnd: grant.periodEnd,
    accountPeriodSessions: grant.periodSessions,
    accountPeriodDurationMs: grant.periodDurationMs,
    accountPeriodMicros: grant.periodMicros,
  });
}
