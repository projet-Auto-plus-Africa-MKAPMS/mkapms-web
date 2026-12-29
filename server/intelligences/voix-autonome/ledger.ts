import { createHash, randomUUID } from "node:crypto";
import type { Pool, PoolClient } from "pg";
import type {
  VoiceCloseEvidence,
  VoiceLedger,
  VoiceReservation,
  VoiceReserveDecision,
  VoiceState,
  VoiceStopReason,
  VoiceUsage,
} from "./contracts.js";
import type { VoicePlan } from "./policy.js";

type Row = {
  id: string;
  actor: string;
  request_id: string;
  state: VoiceState;
  provider: string;
  model: string;
  tariff_version: string;
  provider_attempted_at: Date | null;
  reserved_duration_ms: number;
  usage_verified: boolean;
  stop_verified: boolean;
  reconciliation_required: boolean;
  provider_ref: string | null;
  reserved_micros: string;
  charged_micros: string;
  deadline_at: Date;
  db_now?: Date;
  lease: string | null;
  origin_lease: string | null;
  max_responses: number;
  max_input_tokens: number;
  max_output_tokens: number;
  max_extra_micros: string;
  observed_responses: number;
  observed_input_tokens: number;
  observed_output_tokens: number;
  observed_extra_micros: string;
  final_responses: number | null;
  final_input_tokens: number | null;
  final_output_tokens: number | null;
  final_extra_micros: string | null;
  billing_proof_hash: string | null;
};
const map = (r: Row): VoiceReservation =>
  Object.freeze({
    id: r.id,
    actor: r.actor,
    requestId: r.request_id,
    state: r.state,
    provider: r.provider,
    model: r.model,
    tariffVersion: r.tariff_version,
    attempted: r.provider_attempted_at !== null,
    reconciliationRequired: r.reconciliation_required,
    reservedDurationMs: r.reserved_duration_ms,
    providerRef: r.provider_ref,
    reservedMicros: BigInt(r.reserved_micros),
    chargedMicros: BigInt(r.charged_micros),
    deadlineMs: r.deadline_at.getTime(),
    remainingMs: r.db_now ? Math.max(0, r.deadline_at.getTime() - r.db_now.getTime()) : 0,
    lease: r.lease,
  });
const REFERENCE = /^[a-zA-Z0-9_.:-]{1,160}$/;
export const voiceProviderReferenceValid = (v: unknown): v is string =>
  typeof v === "string" && REFERENCE.test(v);
const intUsage = (n: unknown): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= 0 && n <= 2_147_483_647;
const validUsage = (u: unknown): u is VoiceUsage => {
  const x = u as VoiceUsage | undefined;
  return (
    !!x &&
    intUsage(x.responses) &&
    intUsage(x.inputTokens) &&
    intUsage(x.outputTokens) &&
    typeof x.extraMicros === "bigint" &&
    x.extraMicros >= 0n &&
    x.extraMicros <= 9_000_000_000_000_000_000n
  );
};
const within = (r: Row, u: VoiceUsage) =>
  u.responses <= r.max_responses &&
  u.inputTokens <= r.max_input_tokens &&
  u.outputTokens <= r.max_output_tokens &&
  u.extraMicros <= BigInt(r.max_extra_micros);
const coversObserved = (r: Row, u: VoiceUsage) =>
  u.responses >= r.observed_responses &&
  u.inputTokens >= r.observed_input_tokens &&
  u.outputTokens >= r.observed_output_tokens &&
  u.extraMicros >= BigInt(r.observed_extra_micros);
const coveredByFinal = (r: Row, u: VoiceUsage) =>
  r.final_responses !== null &&
  r.final_input_tokens !== null &&
  r.final_output_tokens !== null &&
  r.final_extra_micros !== null &&
  u.responses <= r.final_responses &&
  u.inputTokens <= r.final_input_tokens &&
  u.outputTokens <= r.final_output_tokens &&
  u.extraMicros <= BigInt(r.final_extra_micros);
const RECOVERY_MS = 30_000;

/** A single admission lock makes both account and global liabilities atomic across
 * replicas. This deliberately favors correctness over maximum starts/sec; media
 * streaming never holds this lock. All times and date boundaries come from Postgres. */
export class PgVoiceLedger implements VoiceLedger {
  constructor(private readonly pool: Pool) {}
  private async tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
    const c = await this.pool.connect();
    try {
      await c.query("BEGIN");
      await c.query("SET LOCAL statement_timeout = '4s'");
      await c.query("SET LOCAL lock_timeout = '3s'");
      const result = await fn(c);
      await c.query("COMMIT");
      return result;
    } catch (e) {
      await c.query("ROLLBACK").catch(() => undefined);
      throw e;
    } finally {
      c.release();
    }
  }
  async reserve(plan: VoicePlan): Promise<VoiceReserveDecision> {
    return this.tx(async (c) => {
      await c.query("SELECT pg_advisory_xact_lock(27711, 1)");
      const existing = (
        await c.query<Row>("SELECT * FROM in_voice_reservations WHERE actor=$1 AND request_id=$2", [
          plan.actor,
          plan.requestId,
        ])
      ).rows[0];
      if (existing) return { kind: "existing", reservation: map(existing) };
      const { now, next_day } = (
        await c.query<{ now: Date; next_day: Date }>(
          "WITH instant AS MATERIALIZED (SELECT clock_timestamp() AS now) SELECT now, ((date_trunc('day',now AT TIME ZONE 'UTC')+interval '1 day') AT TIME ZONE 'UTC') AS next_day FROM instant",
        )
      ).rows[0];
      const deadline = Math.min(
        now.getTime() + plan.limits.durationMs,
        next_day.getTime(),
        plan.grantExpiresAt,
        plan.tariffExpiresAt,
        plan.periodEnd,
      );
      if (deadline <= now.getTime() || plan.periodStart > now.getTime()) return { kind: "unavailable" };
      const duration = deadline - now.getTime();
      const day = new Date(next_day.getTime() - 86_400_000);
      const row = (
        await c.query<{
          account_count: string;
          global_count: string;
          account_micros: string;
          global_micros: string;
          account_duration: string;
          global_duration: string;
          period_count: string;
          period_duration: string;
          period_micros: string;
          active_count: string;
          actor_active: string;
          unresolved: string;
        }>(
          `
        WITH daily AS (SELECT
          count(*) FILTER(WHERE actor=$1)::text AS account_count, count(*)::text AS global_count,
          coalesce(sum(charged_micros) FILTER(WHERE actor=$1),0)::text AS account_micros,
          coalesce(sum(charged_micros),0)::text AS global_micros,
          coalesce(sum(reserved_duration_ms) FILTER(WHERE actor=$1),0)::text AS account_duration,
          coalesce(sum(reserved_duration_ms),0)::text AS global_duration
          FROM in_voice_reservations WHERE created_at >= $2),
        period AS (SELECT count(*)::text AS period_count,coalesce(sum(reserved_duration_ms),0)::text AS period_duration,
          coalesce(sum(charged_micros),0)::text AS period_micros FROM in_voice_reservations WHERE actor=$1 AND created_at >= $4),
        live AS (SELECT count(*)::text AS active_count,count(*) FILTER(WHERE actor=$1)::text AS actor_active,
          count(*) FILTER(WHERE state = 'uncertain' OR reconciliation_required OR deadline_at <= $3)::text AS unresolved
          FROM in_voice_reservations WHERE state <> 'closed')
        SELECT * FROM daily CROSS JOIN period CROSS JOIN live`,
          [plan.actor, day, now, new Date(plan.periodStart)],
        )
      ).rows[0];
      if (BigInt(row.unresolved) > 0n) return { kind: "unavailable" }; // unresolved spend/call: global fail-closed
      if (
        Number(row.account_count) >= plan.limits.accountSessionsPerDay ||
        Number(row.global_count) >= plan.limits.globalSessionsPerDay ||
        Number(row.active_count) >= plan.limits.globalConcurrent ||
        Number(row.actor_active) > 0 ||
        Number(row.period_count) >= plan.accountPeriodSessions ||
        BigInt(row.account_duration) + BigInt(duration) > BigInt(plan.limits.accountDurationMsPerDay) ||
        BigInt(row.global_duration) + BigInt(duration) > BigInt(plan.limits.globalDurationMsPerDay) ||
        BigInt(row.period_duration) + BigInt(duration) > BigInt(plan.accountPeriodDurationMs)
      )
        return { kind: "capacity" };
      if (
        BigInt(row.account_micros) + plan.reservedMicros > plan.limits.accountDailyMicros ||
        BigInt(row.global_micros) + plan.reservedMicros > plan.limits.globalDailyMicros ||
        BigInt(row.period_micros) + plan.reservedMicros > plan.accountPeriodMicros
      )
        return { kind: "budget" };
      const inserted = (
        await c.query<Row>(
          `INSERT INTO in_voice_reservations(id, actor, request_id, profile, scope, provider, model, tariff_version, grant_id, period_start_at, reserved_duration_ms, state, reserved_micros, charged_micros, deadline_at, created_at,max_responses,max_input_tokens,max_output_tokens,max_extra_micros)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'reserved',$12,$12,$13,$14,$15,$16,$17,$18) RETURNING *`,
          [
            randomUUID(),
            plan.actor,
            plan.requestId,
            plan.profile,
            plan.scope,
            plan.provider,
            plan.model,
            plan.tariffVersion,
            plan.grantId,
            new Date(plan.periodStart),
            duration,
            plan.reservedMicros.toString(),
            new Date(deadline),
            now,
            plan.limits.responses,
            plan.limits.responses * plan.limits.inputTokensPerResponse,
            plan.limits.responses * plan.limits.outputTokensPerResponse,
            plan.maxExtraMicros.toString(),
          ],
        )
      ).rows[0];
      return { kind: "new", reservation: map(inserted) };
    });
  }
  async claim(id: string, lease: string): Promise<VoiceReservation | null> {
    const row = (
      await this.pool.query<Row>(
        `UPDATE in_voice_reservations SET state='opening', lease=$2, origin_lease=$2, updated_at=clock_timestamp()
      WHERE id=$1 AND state='reserved' AND deadline_at > clock_timestamp() RETURNING *, clock_timestamp() AS db_now`,
        [id, lease],
      )
    ).rows[0];
    return row ? map(row) : null;
  }
  async beginProvider(id: string, lease: string): Promise<number | null> {
    const row = (
      await this.pool.query<{ remaining: number }>(
        `UPDATE in_voice_reservations SET provider_attempted_at=clock_timestamp(),updated_at=clock_timestamp()
      WHERE id=$1 AND lease=$2 AND state='opening' AND provider_attempted_at IS NULL AND deadline_at > clock_timestamp()
      RETURNING floor(extract(epoch from (deadline_at-clock_timestamp()))*1000)::integer AS remaining`,
        [id, lease],
      )
    ).rows[0];
    return row ? Math.max(0, row.remaining) : null;
  }
  async activate(id: string, lease: string, providerRef: string): Promise<boolean> {
    if (!voiceProviderReferenceValid(providerRef)) return false;
    return (
      (
        await this.pool.query(
          `UPDATE in_voice_reservations SET state='active', provider_ref=$3, updated_at=clock_timestamp()
      WHERE id=$1 AND lease=$2 AND state='opening' AND provider_attempted_at IS NOT NULL AND deadline_at > clock_timestamp()`,
          [id, lease, providerRef],
        )
      ).rowCount === 1
    );
  }
  async markClosing(
    id: string,
    lease: string,
    reason: VoiceStopReason,
    providerRef?: string,
    requiresReview = false,
  ): Promise<boolean> {
    if (providerRef !== undefined && !voiceProviderReferenceValid(providerRef)) return false;
    return (
      (
        await this.pool.query(
          `UPDATE in_voice_reservations SET state='closing', provider_ref=coalesce(provider_ref,$4::varchar), stop_reason=$3,reconciliation_required=reconciliation_required OR $6,
      next_recovery_at=clock_timestamp()+($5::integer * interval '1 millisecond'), updated_at=clock_timestamp()
      WHERE id=$1 AND lease=$2 AND state IN ('opening','active','closing','uncertain') AND NOT stop_verified AND ($4::varchar IS NULL OR provider_ref IS NULL OR provider_ref=$4)`,
          [id, lease, reason, providerRef ?? null, RECOVERY_MS, requiresReview],
        )
      ).rowCount === 1
    );
  }
  async recordConflict(id: string, originLease: string, providerRef?: string): Promise<boolean> {
    if (providerRef !== undefined && !voiceProviderReferenceValid(providerRef)) return false;
    return (
      (
        await this.pool.query(
          `UPDATE in_voice_reservations SET reconciliation_required=true,charged_micros=greatest(charged_micros,reserved_micros),
      state=CASE WHEN state='closed' THEN 'uncertain' ELSE state END,updated_at=clock_timestamp()
      WHERE id=$1 AND origin_lease=$2 AND ($3::varchar IS NULL OR provider_ref IS NULL OR provider_ref=$3)`,
          [id, originLease, providerRef ?? null],
        )
      ).rowCount === 1
    );
  }
  async recordUsage(
    id: string,
    originLease: string,
    providerRef: string,
    usage: VoiceUsage,
  ): Promise<boolean> {
    if (!voiceProviderReferenceValid(providerRef)) return false;
    return this.tx(async (c) => {
      const row = (
        await c.query<Row>(
          `SELECT * FROM in_voice_reservations WHERE id=$1 AND origin_lease=$2 AND provider_ref=$3 FOR UPDATE`,
          [id, originLease, providerRef],
        )
      ).rows[0];
      if (!row) return false;
      const defensible = validUsage(usage) && within(row, usage) && coversObserved(row, usage);
      const compatible = defensible && (row.state !== "closed" || coveredByFinal(row, usage));
      if (!compatible || row.reconciliation_required) {
        // Preserve the actual later monotonic lower bound if it fits the agreed
        // caps, and reopen any already-settled contradiction at full liability.
        await c.query(
          `UPDATE in_voice_reservations SET reconciliation_required=true,charged_micros=greatest(charged_micros,reserved_micros),state=CASE WHEN state='closed' THEN 'uncertain' ELSE state END,
          observed_responses=coalesce($2::integer,observed_responses),observed_input_tokens=coalesce($3::integer,observed_input_tokens),observed_output_tokens=coalesce($4::integer,observed_output_tokens),observed_extra_micros=coalesce($5::bigint,observed_extra_micros),updated_at=clock_timestamp() WHERE id=$1`,
          [
            id,
            defensible ? usage.responses : null,
            defensible ? usage.inputTokens : null,
            defensible ? usage.outputTokens : null,
            defensible ? usage.extraMicros.toString() : null,
          ],
        );
        return false;
      }
      await c.query(
        `UPDATE in_voice_reservations SET observed_responses=$2,observed_input_tokens=$3,observed_output_tokens=$4,observed_extra_micros=$5,updated_at=clock_timestamp() WHERE id=$1`,
        [id, usage.responses, usage.inputTokens, usage.outputTokens, usage.extraMicros.toString()],
      );
      return true;
    });
  }
  async finish(
    id: string,
    lease: string,
    evidence: VoiceCloseEvidence | null,
    reason: VoiceStopReason,
  ): Promise<void> {
    await this.tx(async (c) => {
      const row = (
        await c.query<Row>(
          `SELECT * FROM in_voice_reservations WHERE id=$1 AND lease=$2 AND state IN ('closing','uncertain') FOR UPDATE`,
          [id, lease],
        )
      ).rows[0];
      if (!row) return;
      let amount: bigint | null = null,
        reported: bigint | null = null,
        terminal: VoiceUsage | null = null,
        billingHash: string | null = null,
        stopped = false;
      if (
        evidence?.kind === "never-opened" &&
        row.provider_attempted_at === null &&
        row.provider_ref === null
      ) {
        amount = 0n;
        stopped = true;
      }
      if (
        evidence?.kind === "provider" &&
        row.provider_attempted_at !== null &&
        row.provider_ref !== null &&
        evidence.providerRef === row.provider_ref &&
        evidence.model === row.model &&
        evidence.tariffVersion === row.tariff_version &&
        evidence.stopped === true
      ) {
        stopped = true;
        if (
          typeof evidence.billedMicros === "bigint" &&
          evidence.billedMicros >= 0n &&
          evidence.billedMicros <= 9_000_000_000_000_000_000n
        )
          reported = evidence.billedMicros;
        if (
          evidence.usageComplete === true &&
          reported !== null &&
          validUsage(evidence.usage) &&
          within(row, evidence.usage) &&
          voiceProviderReferenceValid(evidence.billingProofRef)
        ) {
          terminal = evidence.usage;
          billingHash = createHash("sha256").update(evidence.billingProofRef).digest("hex");
          if (
            coversObserved(row, terminal) &&
            reported >= terminal.extraMicros &&
            !(
              reported === 0n &&
              (terminal.inputTokens > 0 || terminal.outputTokens > 0 || terminal.extraMicros > 0n)
            )
          )
            amount = reported;
          // After a previously verified terminal report, any changed evidence is contradictory.
          if (
            row.billing_proof_hash !== null &&
            (row.billing_proof_hash !== billingHash ||
              row.final_responses !== terminal.responses ||
              row.final_input_tokens !== terminal.inputTokens ||
              row.final_output_tokens !== terminal.outputTokens ||
              row.final_extra_micros !== terminal.extraMicros.toString() ||
              (row.usage_verified &&
                row.stop_verified &&
                row.state === "closed" &&
                BigInt(row.charged_micros) !== amount))
          )
            amount = null;
        }
      }
      const reserved = BigInt(row.reserved_micros),
        prior = BigInt(row.charged_micros);
      const review =
        row.reconciliation_required ||
        (evidence !== null && amount === null) ||
        (reported !== null && reported > reserved) ||
        prior > reserved;
      const closed = amount !== null && amount <= reserved && prior <= reserved && !review;
      const charged = closed ? amount! : [prior, reserved, reported ?? 0n].reduce((a, b) => (a > b ? a : b));
      // Sticky conflicts and late observed counters cannot be erased by settlement/recovery.
      await c.query(
        `UPDATE in_voice_reservations SET state=$3::varchar,charged_micros=$4,usage_verified=$5,stop_reason=$6,stop_verified=stop_verified OR $7,reconciliation_required=$8,
        final_responses=coalesce(final_responses,$9::integer),final_input_tokens=coalesce(final_input_tokens,$10::integer),final_output_tokens=coalesce(final_output_tokens,$11::integer),final_extra_micros=coalesce(final_extra_micros,$12::bigint),billing_proof_hash=coalesce(billing_proof_hash,$13::varchar),
        next_recovery_at=CASE WHEN $3::varchar='closed' OR stop_verified OR $7 THEN NULL ELSE clock_timestamp()+interval '1 minute' END,updated_at=clock_timestamp() WHERE id=$1 AND lease=$2`,
        [
          id,
          lease,
          closed ? "closed" : "uncertain",
          charged.toString(),
          row.usage_verified || amount !== null,
          reason,
          stopped,
          review,
          terminal?.responses ?? null,
          terminal?.inputTokens ?? null,
          terminal?.outputTokens ?? null,
          terminal?.extraMicros.toString() ?? null,
          billingHash,
        ],
      );
    });
  }
  /** Internal operational aggregates: no actor, session, provider reference or content. No route is mounted. */
  async summary(): Promise<{
    states: Partial<Record<VoiceState, number>>;
    todayReservedMicros: string;
    todayChargedMicros: string;
    requiresReview: number;
  }> {
    const result = await this.pool.query<{
      state: VoiceState;
      n: string;
      reserved: string;
      charged: string;
      review: string;
    }>(`SELECT state,count(*)::text AS n,
      coalesce(sum(reserved_micros) FILTER(WHERE created_at >= (date_trunc('day',clock_timestamp() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC')),0)::text AS reserved,
      coalesce(sum(charged_micros) FILTER(WHERE created_at >= (date_trunc('day',clock_timestamp() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC')),0)::text AS charged,
      count(*) FILTER(WHERE reconciliation_required)::text AS review FROM in_voice_reservations GROUP BY state`);
    const states: Partial<Record<VoiceState, number>> = {};
    let reserved = 0n,
      charged = 0n,
      requiresReview = 0;
    for (const row of result.rows) {
      states[row.state] = Number(row.n);
      reserved += BigInt(row.reserved);
      charged += BigInt(row.charged);
      requiresReview += Number(row.review);
    }
    return {
      states,
      todayReservedMicros: reserved.toString(),
      todayChargedMicros: charged.toString(),
      requiresReview,
    };
  }
  async claimExpired(lease: string, limit: number): Promise<VoiceReservation[]> {
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100)
      throw new RangeError("VOICE_RECOVERY_LIMIT");
    return this.tx(async (c) => {
      // SKIP LOCKED allows multiple sweepers. Opening/active are only claimed at
      // their hard deadline; closing/uncertain are retried after a durable lease.
      const rows = (
        await c.query<Row>(
          `SELECT * FROM in_voice_reservations WHERE
        ((state IN ('reserved','opening','active') AND deadline_at <= clock_timestamp()) OR
         (state IN ('closing','uncertain') AND NOT stop_verified AND next_recovery_at <= clock_timestamp()))
        ORDER BY deadline_at,id LIMIT $1 FOR UPDATE SKIP LOCKED`,
          [limit],
        )
      ).rows;
      for (const r of rows)
        await c.query(
          `UPDATE in_voice_reservations SET state='closing', lease=$2, stop_reason='recovery',
        next_recovery_at=clock_timestamp()+($3::integer * interval '1 millisecond'), updated_at=clock_timestamp() WHERE id=$1`,
          [r.id, lease, RECOVERY_MS],
        );
      // Preserve the original state and durable attempted marker; an opening
      // that may have contacted upstream is NEVER presumed free.
      return rows.map((r) => map({ ...r, lease }));
    });
  }
}
