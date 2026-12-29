import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
/** Isolated accounting ledger. No foreign provider credentials or content. */
export const inVoiceReservations = pgTable(
  "in_voice_reservations",
  {
    id: uuid("id").primaryKey(),
    actor: varchar("actor", { length: 64 }).notNull(),
    requestId: uuid("request_id").notNull(),
    profile: varchar("profile", { length: 24 }).notNull(),
    scope: varchar("scope", { length: 16 }).notNull(),
    provider: varchar("provider", { length: 100 }).notNull(),
    model: varchar("model", { length: 100 }).notNull(),
    tariffVersion: varchar("tariff_version", { length: 100 }).notNull(),
    grantId: varchar("grant_id", { length: 100 }).notNull(),
    periodStartAt: timestamp("period_start_at", { withTimezone: true }).notNull(),
    reservedDurationMs: integer("reserved_duration_ms").notNull(),
    providerAttemptedAt: timestamp("provider_attempted_at", { withTimezone: true }),
    state: varchar("state", { length: 16 }).notNull(),
    reservedMicros: bigint("reserved_micros", { mode: "bigint" }).notNull(),
    chargedMicros: bigint("charged_micros", { mode: "bigint" }).notNull(),
    providerRef: varchar("provider_ref", { length: 160 }),
    lease: uuid("lease"),
    originLease: uuid("origin_lease"),
    maxResponses: integer("max_responses").notNull(),
    maxInputTokens: integer("max_input_tokens").notNull(),
    maxOutputTokens: integer("max_output_tokens").notNull(),
    maxExtraMicros: bigint("max_extra_micros", { mode: "bigint" }).notNull(),
    observedResponses: integer("observed_responses").notNull().default(0),
    observedInputTokens: integer("observed_input_tokens").notNull().default(0),
    observedOutputTokens: integer("observed_output_tokens").notNull().default(0),
    observedExtraMicros: bigint("observed_extra_micros", { mode: "bigint" }).notNull().default(0n),
    finalResponses: integer("final_responses"),
    finalInputTokens: integer("final_input_tokens"),
    finalOutputTokens: integer("final_output_tokens"),
    finalExtraMicros: bigint("final_extra_micros", { mode: "bigint" }),
    billingProofHash: varchar("billing_proof_hash", { length: 64 }),
    deadlineAt: timestamp("deadline_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .default(sql`clock_timestamp()`),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .default(sql`clock_timestamp()`),
    stopReason: varchar("stop_reason", { length: 24 }),
    usageVerified: boolean("usage_verified").notNull().default(false),
    stopVerified: boolean("stop_verified").notNull().default(false),
    reconciliationRequired: boolean("reconciliation_required").notNull().default(false),
    nextRecoveryAt: timestamp("next_recovery_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("in_voice_reservations_actor_request_idx").on(t.actor, t.requestId),
    index("in_voice_reservations_day_idx").on(t.createdAt),
    index("in_voice_reservations_actor_idx").on(t.actor, t.createdAt),
    index("in_voice_reservations_recovery_idx")
      .on(t.deadlineAt, t.nextRecoveryAt)
      .where(sql`${t.state} <> 'closed'`),
    index("in_voice_reservations_active_idx")
      .on(t.state, t.actor)
      .where(sql`${t.state} <> 'closed'`),
    uniqueIndex("in_voice_reservations_provider_ref_idx")
      .on(t.provider, t.providerRef)
      .where(sql`${t.providerRef} IS NOT NULL`),
    check("in_voice_reservations_actor_check", sql`${t.actor} ~ '^[0-9a-f]{64}$'`),
    check(
      "in_voice_reservations_profile_check",
      sql`${t.profile} IN ('customer','professional','developer','automotive','staff','direction')`,
    ),
    check("in_voice_reservations_scope_check", sql`${t.scope} IN ('general','automotive')`),
    check(
      "in_voice_reservations_state_check",
      sql`${t.state} IN ('reserved','opening','active','closing','closed','uncertain')`,
    ),
    check("in_voice_reservations_duration_check", sql`${t.reservedDurationMs} > 0`),
    check("in_voice_reservations_reserved_check", sql`${t.reservedMicros} > 0`),
    check("in_voice_reservations_charged_check", sql`${t.chargedMicros} >= 0`),
    check(
      "in_voice_reservations_ref_check",
      sql`${t.providerRef} IS NULL OR (${t.providerAttemptedAt} IS NOT NULL AND ${t.providerRef} ~ '^[A-Za-z0-9_.:-]{1,160}$')`,
    ),
    check(
      "in_voice_reservations_attempt_owner_check",
      sql`${t.providerAttemptedAt} IS NULL OR ${t.originLease} IS NOT NULL`,
    ),
    check(
      "in_voice_reservations_active_ref_check",
      sql`${t.state} <> 'active' OR (${t.providerRef} IS NOT NULL AND ${t.providerAttemptedAt} IS NOT NULL AND ${t.originLease} IS NOT NULL)`,
    ),
    check("in_voice_reservations_max_responses_check", sql`${t.maxResponses}>0`),
    check("in_voice_reservations_max_input_tokens_check", sql`${t.maxInputTokens}>0`),
    check("in_voice_reservations_max_output_tokens_check", sql`${t.maxOutputTokens}>0`),
    check("in_voice_reservations_max_extra_micros_check", sql`${t.maxExtraMicros}>=0`),
    check("in_voice_reservations_observed_responses_check", sql`${t.observedResponses}>=0`),
    check("in_voice_reservations_observed_input_tokens_check", sql`${t.observedInputTokens}>=0`),
    check("in_voice_reservations_observed_output_tokens_check", sql`${t.observedOutputTokens}>=0`),
    check("in_voice_reservations_observed_extra_micros_check", sql`${t.observedExtraMicros}>=0`),
    check(
      "in_voice_reservations_observed_cap_check",
      sql`${t.observedResponses}<=${t.maxResponses} AND ${t.observedInputTokens}<=${t.maxInputTokens} AND ${t.observedOutputTokens}<=${t.maxOutputTokens} AND ${t.observedExtraMicros}<=${t.maxExtraMicros}`,
    ),
    check(
      "in_voice_reservations_closed_proof_check",
      sql`${t.state} <> 'closed' OR (${t.stopVerified} AND ${t.usageVerified} AND (${t.providerAttemptedAt} IS NULL OR (${t.billingProofHash} IS NOT NULL AND ${t.billingProofHash} ~ '^[0-9a-f]{64}$' AND ${t.finalResponses} IS NOT NULL AND ${t.finalInputTokens} IS NOT NULL AND ${t.finalOutputTokens} IS NOT NULL AND ${t.finalExtraMicros} IS NOT NULL AND ${t.finalResponses} >= ${t.observedResponses} AND ${t.finalInputTokens} >= ${t.observedInputTokens} AND ${t.finalOutputTokens} >= ${t.observedOutputTokens} AND ${t.finalExtraMicros} >= ${t.observedExtraMicros} AND ${t.finalResponses} <= ${t.maxResponses} AND ${t.finalInputTokens} <= ${t.maxInputTokens} AND ${t.finalOutputTokens} <= ${t.maxOutputTokens} AND ${t.finalExtraMicros} <= ${t.maxExtraMicros})))`,
    ),
    check(
      "in_voice_reservations_liability_check",
      sql`${t.chargedMicros} >= ${t.reservedMicros} OR (${t.state} = 'closed' AND ${t.usageVerified})`,
    ),
  ],
);
