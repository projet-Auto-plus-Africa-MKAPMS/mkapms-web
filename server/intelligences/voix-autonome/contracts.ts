import type { VoiceLanguage, VoicePlan, VoiceScope } from "./policy.js";
export type VoiceState = "reserved" | "opening" | "active" | "closing" | "closed" | "uncertain";
export type VoiceReservation = Readonly<{
  id: string;
  actor: string;
  requestId: string;
  state: VoiceState;
  provider: string;
  model: string;
  tariffVersion: string;
  attempted: boolean;
  reconciliationRequired: boolean;
  providerRef: string | null;
  reservedMicros: bigint;
  reservedDurationMs: number;
  chargedMicros: bigint;
  deadlineMs: number;
  remainingMs: number;
  lease: string | null;
}>;
export type VoiceReserveDecision =
  | { kind: "new" | "existing"; reservation: VoiceReservation }
  | { kind: "budget" | "capacity" | "unavailable" };
export type VoiceStopReason =
  | "user"
  | "deadline"
  | "quota"
  | "transport"
  | "abuse"
  | "revoked"
  | "recovery"
  | "opening";
export type VoiceUsage = Readonly<{
  responses: number;
  inputTokens: number;
  outputTokens: number;
  extraMicros: bigint;
}>;
export type VoiceCloseEvidence =
  | Readonly<{ kind: "never-opened" }>
  | Readonly<{
      kind: "provider";
      providerRef: string;
      model: string;
      tariffVersion: string;
      stopped: true;
      usageComplete: true;
      billedMicros: bigint;
      usage: VoiceUsage;
      billingProofRef: string;
    }>;
/** No arbitrary browser RPC, no access to PDG memory, documents, tools or secrets.
 * Adapters must own the upstream transport and reject unmetered commands/media.
 * There is intentionally no live adapter in this foundation. */
export type VoicePublicEvent =
  | Readonly<{ type: "state"; state: "listening" | "thinking" | "speaking" }>
  | Readonly<{ type: "audio"; pcm: Uint8Array }>;
/** Output audio is ephemeral, not persisted; returning false instructs adapter to stop delivery. */
export type VoiceProviderEvent =
  | VoicePublicEvent
  | Readonly<{
      type: "usage";
      responses: number;
      inputTokens: number;
      outputTokens: number;
      extraMicros: bigint;
    }>;
export type VoiceProviderEventSink = (event: VoiceProviderEvent) => boolean;
export type VoiceEventSink = (event: VoicePublicEvent) => boolean;
export interface VoiceProvider {
  readonly id: string;
  open(
    config: Readonly<{
      model: string;
      tariffVersion: string;
      scope: VoiceScope;
      language: VoiceLanguage;
      voice: string;
      durationMs: number;
      maxResponses: number;
      maxInputTokens: number;
      maxOutputTokens: number;
      maxExtraMicros: bigint;
      maxPcmBytes: number;
      maxOutputPcmBytes: number;
    }>,
    signal: AbortSignal,
    events: VoiceProviderEventSink,
  ): Promise<VoiceConnection>;
  /** Idempotent server-side termination, independent of the client or original process. */
  terminate(
    providerRef: string,
    pricing: Readonly<{ model: string; tariffVersion: string }>,
    signal: AbortSignal,
  ): Promise<VoiceCloseEvidence | null>;
}
export interface VoiceConnection {
  /** Opaque provider reference stays exclusively in the ledger. */
  readonly ref: string;
  /** Only PCM s16le at 24kHz mono. No text/tool/session.update passthrough. */
  appendPcm(frame: Uint8Array, signal: AbortSignal): Promise<void>;
  /** One explicitly authorized output, never implicit VAD-triggered generation. Resolve only after final output frame and verified cumulative usage event. */
  respond(signal: AbortSignal): Promise<void>;
  /** Local transport close in addition to provider-side termination. */
  close(): void;
}
export interface VoiceLedger {
  reserve(plan: VoicePlan): Promise<VoiceReserveDecision>;
  claim(id: string, lease: string): Promise<VoiceReservation | null>;
  beginProvider(id: string, lease: string): Promise<number | null>;
  activate(id: string, lease: string, providerRef: string): Promise<boolean>;
  markClosing(
    id: string,
    lease: string,
    reason: VoiceStopReason,
    providerRef?: string,
    requiresReview?: boolean,
  ): Promise<boolean>;
  /** Sticky conflict tied to the immutable original lease, even after a recovery lease or close. */
  recordConflict(id: string, originLease: string, providerRef?: string): Promise<boolean>;
  /** Persist monotonic observed usage independent of the current recovery lease. */
  recordUsage(id: string, originLease: string, providerRef: string, usage: VoiceUsage): Promise<boolean>;
  finish(
    id: string,
    lease: string,
    evidence: VoiceCloseEvidence | null,
    reason: VoiceStopReason,
  ): Promise<void>;
  /** Recover durable deadlines; unknown calls remain charged and block admission. */
  claimExpired(lease: string, limit: number): Promise<VoiceReservation[]>;
}
