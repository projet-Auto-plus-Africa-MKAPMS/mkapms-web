import { randomUUID } from "node:crypto";
import {
  authorizeVoice,
  VoiceRejected,
  type VoiceApproval,
  type VoiceGrant,
  type VoicePlan,
  type VoicePrincipal,
  type VoiceRequest,
} from "./policy.js";
import type {
  VoiceCloseEvidence,
  VoiceConnection,
  VoiceLedger,
  VoiceProvider,
  VoiceReservation,
  VoiceStopReason,
  VoiceEventSink,
  VoiceProviderEventSink,
} from "./contracts.js";
import { voiceProviderReferenceValid } from "./ledger.js";

/** No provider fallback, no registration in router.ts, no ambient env switch.
 * Production must explicitly configure a verified adapter + approval and route
 * with authenticated grants in a later reviewed change. */
const OPEN_TIMEOUT_MS = 8_000;
const CALL_TIMEOUT_MS = 8_000;
const STOP_TIMEOUT_MS = 8_000;
const RECHECK_IDLE_MS = 1_000;
const STORE_TIMEOUT_MS = 5_000;
const ZERO: VoiceCloseEvidence = { kind: "never-opened" };
const unavailable = () => new VoiceRejected("unavailable");

/** A bounded promise even when a defective adapter ignores AbortSignal. The
 * original promise remains observed so a late open can be terminated. */
function bounded<T>(operation: Promise<T>, controller: AbortController, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (controller.signal.aborted) {
      operation.catch(() => undefined);
      reject(unavailable());
      return;
    }
    let complete = false;
    const finish = (err: unknown, value?: T) => {
      if (complete) return;
      complete = true;
      clearTimeout(timer);
      controller.signal.removeEventListener("abort", abort);
      if (err) reject(err);
      else resolve(value as T);
    };
    const abort = () => finish(unavailable());
    const timer = setTimeout(() => controller.abort(), Math.max(1, ms));
    controller.signal.addEventListener("abort", abort, { once: true });
    operation.then(
      (value) => finish(null, value),
      () => finish(unavailable()),
    );
  });
}
function storeCall<T>(fn: () => Promise<T>, limit = STORE_TIMEOUT_MS): Promise<T> {
  const controller = new AbortController();
  return bounded(Promise.resolve().then(fn), controller, limit);
}
const grantStillValid = (grant: VoiceGrant | null, principal: VoicePrincipal, plan: VoicePlan) =>
  !!grant &&
  grant.enabled === true &&
  grant.accountId === principal.accountId &&
  grant.profile === plan.profile &&
  grant.scopes.includes(plan.scope) &&
  grant.expiresAt > Date.now() &&
  grant.expiresAt >= plan.grantExpiresAt &&
  grant.grantId === plan.grantId &&
  grant.periodStart === plan.periodStart &&
  grant.periodEnd === plan.periodEnd &&
  grant.sessionDurationMs >= plan.limits.durationMs &&
  grant.sessionResponses >= plan.limits.responses &&
  grant.dailyMicros >= plan.limits.accountDailyMicros &&
  grant.dailyDurationMs >= plan.limits.accountDurationMsPerDay &&
  grant.dailySessions >= plan.limits.accountSessionsPerDay &&
  grant.periodMicros >= plan.accountPeriodMicros &&
  grant.periodDurationMs >= plan.accountPeriodDurationMs &&
  grant.periodSessions >= plan.accountPeriodSessions;

export type VoiceHandle = Readonly<{
  sessionId: string;
  appendPcm(frame: Uint8Array): Promise<void>;
  respond(): Promise<void>;
  stop(reason?: "user" | "transport"): Promise<void>;
}>;
export type VoiceStart =
  | { kind: "existing"; sessionId: string }
  | { kind: "started"; sessionId: string; handle: VoiceHandle };
export type GrantResolver = (principal: VoicePrincipal) => Promise<VoiceGrant | null>;

export class AutonomousVoiceRuntime {
  constructor(
    private readonly ledger: VoiceLedger,
    private readonly resolveGrant: GrantResolver,
    private readonly approval: VoiceApproval | null = null,
    private readonly providers: ReadonlyMap<string, VoiceProvider> = new Map(),
  ) {}

  private async terminate(
    provider: VoiceProvider,
    ref: string,
    reservation: VoiceReservation,
  ): Promise<VoiceCloseEvidence | null> {
    if (!voiceProviderReferenceValid(ref)) return null;
    const controller = new AbortController();
    try {
      return await bounded(
        Promise.resolve().then(() =>
          provider.terminate(
            ref,
            { model: reservation.model, tariffVersion: reservation.tariffVersion },
            controller.signal,
          ),
        ),
        controller,
        STOP_TIMEOUT_MS,
      );
    } catch {
      return null;
    }
  }
  private async finalize(
    provider: VoiceProvider,
    connection: VoiceConnection | null,
    reservation: VoiceReservation,
    lease: string,
    reason: VoiceStopReason,
    requiresReview = false,
    boundRef?: string,
    observedWrites?: Promise<boolean>,
  ): Promise<void> {
    // Transport closure must not depend on database availability or browser cooperation.
    try {
      connection?.close();
    } catch {
      /* still try provider termination */
    }
    const rawRef = boundRef ?? connection?.ref ?? reservation.providerRef ?? undefined;
    const ref = voiceProviderReferenceValid(rawRef) ? rawRef : undefined;
    requiresReview = requiresReview || (connection !== null && !ref);
    // A reference already bound to this reservation can be terminated despite a
    // database outage. An unbound/duplicate reference must never hang up another
    // user's call: close the owned local transport, then prove binding first.
    let stopping = ref && boundRef ? this.terminate(provider, ref, reservation) : null;
    const conflict = () =>
      storeCall(() => this.ledger.recordConflict(reservation.id, lease, ref)).catch(() => false);
    let conflictPersisted = !requiresReview || (await conflict());
    const bound = await storeCall(() =>
      this.ledger.markClosing(reservation.id, lease, reason, ref, requiresReview),
    ).catch(() => false);
    if (ref && !stopping && bound) stopping = this.terminate(provider, ref, reservation);
    if (ref && !bound && !boundRef)
      await storeCall(() => this.ledger.markClosing(reservation.id, lease, reason, undefined, true)).catch(
        () => false,
      );
    let evidence = stopping ? await stopping : null;
    if (observedWrites && !(await storeCall(() => observedWrites).catch(() => false)))
      conflictPersisted = (await conflict()) && conflictPersisted;
    // If even the contradiction write failed, never settle/refund this lease
    // against previously clean evidence. A lost lease plus unavailable durable
    // storage still requires an independent recovery proof before activation.
    if (!conflictPersisted) evidence = null;
    // Failure leaves a durable liability and recovery eligible row. No guessed refund.
    await storeCall(() => this.ledger.finish(reservation.id, lease, evidence, reason)).catch(() => undefined);
  }
  async start(
    principal: VoicePrincipal,
    request: VoiceRequest,
    sink: VoiceEventSink = () => true,
  ): Promise<VoiceStart> {
    if (!this.approval?.enabled) throw new VoiceRejected("disabled"); // even grant lookup is skipped
    const grant = await storeCall(() => this.resolveGrant(principal)).catch(() => null);
    const plan = authorizeVoice(this.approval, principal, grant, request, Date.now());
    const provider = this.providers.get(plan.provider);
    if (!provider || provider.id !== plan.provider) throw unavailable();
    const decision = await storeCall(() => this.ledger.reserve(plan)).catch(() => {
      throw unavailable();
    });
    if (decision.kind === "existing") return { kind: "existing", sessionId: decision.reservation.id };
    if (decision.kind !== "new") throw new VoiceRejected(decision.kind);
    const lease = randomUUID();
    const claimClock = performance.now();
    const reservation = await storeCall(() => this.ledger.claim(decision.reservation.id, lease)).catch(
      () => null,
    );
    if (!reservation) throw unavailable();
    // DB remaining is measured before the network response; subtract the entire
    // round trip using monotonic time, not an app clock that may run behind DB.
    let durationMs = Math.min(
      plan.limits.durationMs,
      reservation.remainingMs - (performance.now() - claimClock),
      reservation.deadlineMs - Date.now(),
    );
    const claimEnd = performance.now() + durationMs;
    const noOpen = async (reason: VoiceStopReason) => {
      await storeCall(() => this.ledger.markClosing(reservation.id, lease, reason)).catch(() => false);
      await storeCall(() => this.ledger.finish(reservation.id, lease, ZERO, reason)).catch(() => undefined);
    };
    if (durationMs <= 0) {
      await noOpen("opening");
      throw unavailable();
    }
    const stillGranted = () =>
      storeCall(
        () => this.resolveGrant(principal).then((g) => grantStillValid(g, principal, plan)),
        Math.min(STORE_TIMEOUT_MS, claimEnd - performance.now()),
      ).catch(() => false);
    if (!(await stillGranted())) {
      await noOpen("revoked");
      throw new VoiceRejected("entitlement");
    }
    if (performance.now() >= claimEnd) {
      await noOpen("opening");
      throw unavailable();
    }
    const beginClock = performance.now();
    const beginRemaining = await storeCall(
      () => this.ledger.beginProvider(reservation.id, lease),
      Math.min(STORE_TIMEOUT_MS, claimEnd - beginClock),
    ).catch(() => null);
    if (beginRemaining === null) {
      await noOpen("opening");
      throw unavailable();
    }
    const beginEnd = performance.now() + Math.max(0, beginRemaining - (performance.now() - beginClock));
    // Recheck immediately before the actual provider call. If the right was
    // revoked after the durable attempt marker, do not call; retain liability
    // conservatively (future transactional entitlement linkage can avoid this).
    if (!(await stillGranted())) {
      await this.finalize(provider, null, reservation, lease, "revoked");
      throw new VoiceRejected("entitlement");
    }
    durationMs = Math.floor(
      Math.min(
        claimEnd - performance.now(),
        beginEnd - performance.now(),
        reservation.deadlineMs - Date.now(),
      ),
    );
    if (durationMs <= 0) {
      await this.finalize(provider, null, reservation, lease, "opening");
      throw unavailable();
    }
    const ends = performance.now() + durationMs;
    const maxInputPcm = Math.min(plan.limits.pcmBytes, durationMs * 48),
      maxOutputPcm = Math.min(plan.limits.outputPcmBytes, durationMs * 48);
    const openAbort = new AbortController();
    let abandoned = false;
    let earlyOutput = false;
    let eventGuard: VoiceProviderEventSink | null = null;
    const pending = Promise.resolve().then(() =>
      provider.open(
        {
          model: plan.model,
          tariffVersion: plan.tariffVersion,
          scope: plan.scope,
          language: plan.language,
          voice: plan.voice,
          durationMs,
          maxResponses: plan.limits.responses,
          maxInputTokens: plan.limits.inputTokensPerResponse,
          maxOutputTokens: plan.limits.outputTokensPerResponse,
          maxExtraMicros: plan.maxExtraMicros,
          maxPcmBytes: maxInputPcm,
          maxOutputPcmBytes: maxOutputPcm,
        },
        openAbort.signal,
        (event) => {
          if (eventGuard) return eventGuard(event);
          if (!event || typeof event !== "object" || event.type !== "state" || event.state !== "listening")
            earlyOutput = true;
          return false;
        },
      ),
    );
    pending.then(
      (connection) => {
        if (abandoned) void this.finalize(provider, connection, reservation, lease, "opening", earlyOutput);
      },
      () => undefined,
    );
    let connection: VoiceConnection;
    try {
      connection = await bounded(pending, openAbort, Math.min(OPEN_TIMEOUT_MS, durationMs));
    } catch {
      abandoned = true;
      await this.finalize(provider, null, reservation, lease, "opening");
      throw unavailable();
    }
    const providerRef = connection.ref;
    const activated =
      !earlyOutput &&
      voiceProviderReferenceValid(providerRef) &&
      performance.now() < ends &&
      (await storeCall(
        () => this.ledger.activate(reservation.id, lease, providerRef),
        Math.min(STORE_TIMEOUT_MS, ends - performance.now()),
      ).catch(() => false));
    if (!activated || earlyOutput || performance.now() >= ends) {
      await this.finalize(
        provider,
        connection,
        reservation,
        lease,
        "opening",
        earlyOutput,
        activated ? providerRef : undefined,
      );
      throw unavailable();
    }
    let closed = false,
      inFlight = false,
      pcm = 0,
      outputPcm = 0,
      responses = 0,
      responding = false,
      lastFrame = -Infinity;
    let usedResponses = 0,
      usedInput = 0,
      usedOutput = 0,
      usedExtra = 0n,
      providerProofConflict = false;
    let usageWrites: Promise<boolean> = Promise.resolve(true),
      queuedUsage = 0;
    let operationAbort: AbortController | null = null;
    let idleCheck: AbortController | null = null;
    let closing: Promise<void> | null = null;
    const stop = (reason: VoiceStopReason): Promise<void> => {
      if (closing) return closing;
      closed = true;
      eventGuard = null;
      clearTimeout(timeout);
      clearInterval(recheck);
      operationAbort?.abort();
      idleCheck?.abort();
      closing = this.finalize(
        provider,
        connection,
        reservation,
        lease,
        reason,
        providerProofConflict,
        providerRef,
        usageWrites,
      );
      return closing;
    };
    const timeout = setTimeout(
      () => {
        void stop("deadline");
      },
      Math.max(1, ends - performance.now()),
    );
    const recheck = setInterval(() => {
      if (closed || idleCheck) return;
      const controller = new AbortController();
      idleCheck = controller;
      void bounded(
        Promise.resolve()
          .then(() => this.resolveGrant(principal))
          .then((g) => grantStillValid(g, principal, plan)),
        controller,
        Math.min(CALL_TIMEOUT_MS, ends - performance.now()),
      )
        .then(
          (ok) => {
            if (!ok) void stop("revoked");
          },
          () => {
            void stop("revoked");
          },
        )
        .finally(() => {
          if (idleCheck === controller) idleCheck = null;
        });
    }, RECHECK_IDLE_MS);
    // Only actual adapter audio/events are forwarded. No raw technical payload,
    // fake state, arbitrary text, unsolicited output, or audio persistence.
    eventGuard = (event) => {
      if (closed || performance.now() >= ends) {
        void stop("deadline");
        return false;
      }
      if (!event || typeof event !== "object") {
        providerProofConflict = true;
        void stop("abuse");
        return false;
      }
      if (event.type === "usage") {
        const { responses: count, inputTokens: input, outputTokens: output, extraMicros: extra } = event;
        if (
          (!responding && (count !== usedResponses || input !== usedInput || output !== usedOutput)) ||
          !Number.isSafeInteger(count) ||
          !Number.isSafeInteger(input) ||
          !Number.isSafeInteger(output) ||
          count < usedResponses ||
          count > responses ||
          input < usedInput ||
          output < usedOutput ||
          input > responses * plan.limits.inputTokensPerResponse ||
          output > responses * plan.limits.outputTokensPerResponse ||
          typeof extra !== "bigint" ||
          extra < usedExtra ||
          extra > plan.maxExtraMicros ||
          queuedUsage >= 32
        ) {
          providerProofConflict = true;
          void stop("abuse");
          return false;
        }
        if (count === usedResponses && input === usedInput && output === usedOutput && extra === usedExtra)
          return true;
        usedResponses = count;
        usedInput = input;
        usedOutput = output;
        usedExtra = extra;
        queuedUsage++;
        const counters = { responses: count, inputTokens: input, outputTokens: output, extraMicros: extra };
        usageWrites = usageWrites
          .then(async (prior) => {
            if (!prior) return false;
            const ok = await storeCall(() =>
              this.ledger.recordUsage(reservation.id, lease, providerRef, counters),
            ).catch(() => false);
            if (!ok) {
              providerProofConflict = true;
              void storeCall(() => this.ledger.recordConflict(reservation.id, lease, providerRef)).catch(
                () => false,
              );
              void stop("abuse");
            }
            return ok;
          })
          .finally(() => queuedUsage--);
        return true;
      }
      if (event.type === "audio") {
        const frame = event.pcm;
        if (
          !responding ||
          !(frame instanceof Uint8Array) ||
          frame.byteLength < 2 ||
          frame.byteLength % 2 !== 0 ||
          frame.byteLength > 24_000 ||
          outputPcm + frame.byteLength > maxOutputPcm
        ) {
          providerProofConflict = true;
          void stop("abuse");
          return false;
        }
        outputPcm += frame.byteLength;
        try {
          if (sink({ type: "audio", pcm: new Uint8Array(frame) })) return true;
        } catch {
          /* disconnect */
        }
      } else if (
        event.type === "state" &&
        ["listening", "thinking", "speaking"].includes(event.state) &&
        (event.state === "listening" || responding)
      ) {
        try {
          if (sink({ type: "state", state: event.state })) return true;
        } catch {
          /* disconnect */
        }
      } else {
        providerProofConflict = true;
        void stop("abuse");
        return false;
      }
      void stop("transport");
      return false;
    };
    const perform = async (
      validate: () => void,
      fn: (signal: AbortSignal) => Promise<void>,
    ): Promise<void> => {
      if (closed) throw unavailable();
      if (inFlight) throw new VoiceRejected("capacity");
      inFlight = true;
      try {
        if (performance.now() >= ends) {
          await stop("deadline");
          throw unavailable();
        }
        operationAbort = new AbortController();
        const allowed = await bounded(
          Promise.resolve()
            .then(() => this.resolveGrant(principal))
            .then((g) => grantStillValid(g, principal, plan)),
          operationAbort,
          Math.min(CALL_TIMEOUT_MS, ends - performance.now()),
        ).catch(() => false);
        if (!allowed) {
          await stop("revoked");
          throw new VoiceRejected("entitlement");
        }
        if (closed || performance.now() >= ends) {
          await stop("deadline");
          throw unavailable();
        }
        try {
          validate();
        } catch (e) {
          await stop("abuse");
          throw e;
        }
        operationAbort = new AbortController();
        const signal = operationAbort.signal;
        await bounded(
          Promise.resolve().then(() => fn(signal)),
          operationAbort,
          Math.min(CALL_TIMEOUT_MS, ends - performance.now()),
        );
        if (
          !(await storeCall(() => usageWrites, Math.min(STORE_TIMEOUT_MS, ends - performance.now())).catch(
            () => false,
          ))
        ) {
          providerProofConflict = true;
          await stop("abuse");
          throw unavailable();
        }
        if (closed) throw unavailable();
      } catch (e) {
        await stop("transport");
        throw e instanceof VoiceRejected ? e : unavailable();
      } finally {
        operationAbort = null;
        inFlight = false;
      }
    };
    const handle: VoiceHandle = Object.freeze({
      sessionId: reservation.id,
      appendPcm: async (frame: Uint8Array) =>
        perform(
          () => {
            const now = performance.now();
            if (
              !(frame instanceof Uint8Array) ||
              frame.byteLength < 2 ||
              frame.byteLength % 2 !== 0 ||
              frame.byteLength > plan.limits.frameBytes ||
              pcm + frame.byteLength > maxInputPcm ||
              now - lastFrame < plan.limits.minFrameIntervalMs
            ) {
              throw new VoiceRejected("request");
            }
            pcm += frame.byteLength;
            lastFrame = now;
          },
          (signal) => connection.appendPcm(new Uint8Array(frame), signal),
        ), // no persistence, no other media
      respond: async () => {
        await perform(
          () => {
            if (responses >= plan.limits.responses) throw new VoiceRejected("capacity");
            responses++; // spent even if the provider fails, never retry silently
          },
          async (signal) => {
            responding = true;
            try {
              await connection.respond(signal);
              if (usedResponses !== responses) {
                providerProofConflict = true;
                throw unavailable();
              }
            } finally {
              responding = false;
            }
          },
        );
        if (responses >= plan.limits.responses) await stop("quota");
      },
      stop: (reason: "user" | "transport" = "user") => stop(reason),
    });
    return { kind: "started", sessionId: reservation.id, handle };
  }
  /** Explicit internal sweep. Do not mount/schedule until the provider-specific
   * stop, hard expiry, usage and restart behavior have been verified. */
  async recover(limit = 20): Promise<number> {
    const lease = randomUUID();
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 20)
      throw new RangeError("VOICE_RECOVERY_BATCH_LIMIT");
    const rows = await storeCall(() => this.ledger.claimExpired(lease, limit));
    await Promise.all(
      rows.map(async (row) => {
        const provider = this.providers.get(row.provider);
        const evidence = !row.attempted
          ? ZERO
          : row.providerRef && provider?.id === row.provider
            ? await this.terminate(provider, row.providerRef, row)
            : null;
        await storeCall(() => this.ledger.finish(row.id, lease, evidence, "recovery"));
      }),
    );
    return rows.length;
  }
}
