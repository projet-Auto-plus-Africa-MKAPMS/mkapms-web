import { test, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import pg from "pg";
import { PgVoiceLedger } from "../ledger.js";
import { AutonomousVoiceRuntime } from "../runtime.js";
import type { VoicePlan, VoiceLimits, VoiceApproval, VoiceGrant } from "../policy.js";
import type { VoiceReservation, VoiceProvider } from "../contracts.js";
const url = new URL(process.env.VOICE_LEDGER_TEST_DB || "http://invalid");
assert(
  ["127.0.0.1", "localhost"].includes(url.hostname) &&
    url.pathname === "/voice_autonomous_fixture" &&
    url.protocol === "postgresql:",
  "Disposable PostgreSQL fixture only",
);
const pool = new pg.Pool({ connectionString: url.toString(), max: 20 });
after(() => pool.end());
const store = new PgVoiceLedger(pool);
const migration = await readFile(
  new URL("../../../../drizzle/0204_voice_autonomous_reservations.sql", import.meta.url),
  "utf8",
);
await pool.query(migration);
const limits: VoiceLimits = {
  durationMs: 600_000,
  responses: 2,
  inputTokensPerResponse: 100,
  outputTokensPerResponse: 10,
  pcmBytes: 1000,
  outputPcmBytes: 1000,
  frameBytes: 16,
  minFrameIntervalMs: 1,
  accountSessionsPerDay: 10,
  globalSessionsPerDay: 100,
  globalConcurrent: 10,
  accountDurationMsPerDay: 10_000_000,
  globalDurationMsPerDay: 50_000_000,
  accountDailyMicros: 900n,
  globalDailyMicros: 300n,
};
function plan(actor: number, patch: Partial<VoicePlan> = {}): VoicePlan {
  return {
    actor: actor.toString(16).padStart(64, "0"),
    profile: "customer",
    scope: "general",
    requestId: randomUUID(),
    language: "fr-FR",
    voice: "fixture",
    provider: "fixture",
    model: "fixture-v1",
    tariffVersion: "fixture-price",
    reservedMicros: 100n,
    maxExtraMicros: 0n,
    limits,
    grantExpiresAt: Date.now() + 1_200_000,
    tariffExpiresAt: Date.now() + 1_200_000,
    grantId: "fixture-grant",
    periodStart: Date.now() - 3_600_000,
    periodEnd: Date.now() + 86_400_000,
    accountPeriodSessions: 100,
    accountPeriodDurationMs: 86_400_000,
    accountPeriodMicros: 10_000n,
    ...patch,
  };
}
const reset = () => pool.query("TRUNCATE in_voice_reservations");
const evidence = (r: VoiceReservation, billedMicros: bigint) => ({
  kind: "provider" as const,
  providerRef: `rtc_${r.id}`,
  model: r.model,
  tariffVersion: r.tariffVersion,
  stopped: true as const,
  usageComplete: true as const,
  billedMicros,
  usage: {
    responses: billedMicros > 0n ? 1 : 0,
    inputTokens: billedMicros > 0n ? 1 : 0,
    outputTokens: billedMicros > 0n ? 1 : 0,
    extraMicros: 0n,
  },
  billingProofRef: `bill_${r.id}`,
});
async function reserve(p: VoicePlan): Promise<VoiceReservation> {
  const d = await store.reserve(p);
  assert.equal(d.kind, "new");
  if (d.kind !== "new") assert.fail();
  return d.reservation;
}
async function active(p: VoicePlan) {
  const r = await reserve(p),
    lease = randomUUID();
  const claimed = await store.claim(r.id, lease);
  assert(claimed && claimed.remainingMs > 0);
  assert((await store.beginProvider(r.id, lease))! > 0);
  assert(await store.activate(r.id, lease, `rtc_${r.id}`));
  return { r, lease };
}
async function close(r: VoiceReservation, lease: string, billed: bigint) {
  assert(await store.markClosing(r.id, lease, "user"));
  await store.finish(r.id, lease, evidence(r, billed), "user");
}
async function raw(id: string) {
  return (
    await pool.query(
      "SELECT state,charged_micros,reserved_micros,usage_verified,stop_verified,reconciliation_required,provider_ref,lease,deadline_at,created_at FROM in_voice_reservations WHERE id=$1",
      [id],
    )
  ).rows[0];
}

test("PostgreSQL: account/global reservation limits remain atomic across concurrent clients and idempotent retries", async () => {
  await reset();
  const same = plan(1);
  const idempotent = await Promise.all(Array.from({ length: 8 }, () => store.reserve(same)));
  assert.equal(idempotent.filter((x) => x.kind === "new").length, 1);
  assert.equal(idempotent.filter((x) => x.kind === "existing").length, 7);
  const account = await Promise.all(Array.from({ length: 7 }, () => store.reserve(plan(1))));
  assert(account.every((x) => x.kind === "capacity"));
  const other = await Promise.all(Array.from({ length: 10 }, (_, i) => store.reserve(plan(i + 2))));
  assert.equal(other.filter((x) => x.kind === "new").length, 2);
  assert.equal(other.filter((x) => x.kind === "budget").length, 8);
  const aggregate = (
    await pool.query(
      "SELECT count(*)::int AS n,sum(charged_micros)::text AS total FROM in_voice_reservations",
    )
  ).rows[0];
  assert.deepEqual(aggregate, { n: 3, total: "300" });
});
test("PostgreSQL: verify lease fencing, own session activation and only proven refunds", async () => {
  await reset();
  const { r, lease } = await active(plan(1));
  assert.equal(await store.claim(r.id, randomUUID()), null);
  assert.equal(await store.activate(r.id, randomUUID(), "rtc_foreign"), false);
  assert.equal(await store.markClosing(r.id, randomUUID(), "user"), false);
  assert.equal(await store.markClosing(r.id, lease, "user", "wrong-ref"), false);
  await close(r, lease, 20n);
  const settled = await raw(r.id);
  assert.equal(settled.state, "closed");
  assert.equal(settled.charged_micros, "20");
  assert.equal(settled.usage_verified, true);
  await store.finish(r.id, lease, evidence(r, 0n), "user");
  assert.equal((await raw(r.id)).charged_micros, "20");
  const b = await active(plan(1));
  await store.markClosing(b.r.id, b.lease, "transport");
  await store.finish(b.r.id, b.lease, null, "transport");
  const unresolved = await raw(b.r.id);
  assert.equal(unresolved.state, "uncertain");
  assert.equal(unresolved.charged_micros, "100");
  assert.equal(unresolved.usage_verified, false);
  assert.equal((await store.reserve(plan(9))).kind, "unavailable");
});
test("PostgreSQL: provider overrun recorded and cannot be hidden by smaller retry evidence", async () => {
  await reset();
  const { r, lease } = await active(plan(1));
  await store.markClosing(r.id, lease, "deadline");
  await store.finish(r.id, lease, evidence(r, 123n), "deadline");
  assert.equal((await raw(r.id)).charged_micros, "123");
  assert.equal((await raw(r.id)).state, "uncertain");
  await store.finish(r.id, lease, evidence(r, 1n), "recovery");
  assert.equal((await raw(r.id)).charged_micros, "123");
  assert.equal((await raw(r.id)).state, "uncertain");
  assert.equal((await store.reserve(plan(2))).kind, "unavailable");
});
test("PostgreSQL: durable recovery distinguishes never-opened, unknown opening, known provider; concurrent sweepers do not double claim", async () => {
  await reset();
  const a = await reserve(plan(1));
  const b = await reserve(plan(2));
  const bLease = randomUUID();
  assert(await store.claim(b.id, bLease));
  assert((await store.beginProvider(b.id, bLease))! > 0);
  const { r: c } = await active(plan(3));
  await pool.query("UPDATE in_voice_reservations SET deadline_at=clock_timestamp()-interval '1 second'");
  assert.equal((await store.reserve(plan(9))).kind, "unavailable");
  const l1 = randomUUID(),
    l2 = randomUUID();
  const [one, two] = await Promise.all([store.claimExpired(l1, 20), store.claimExpired(l2, 20)]);
  const recovered = [...one, ...two];
  assert.equal(recovered.length, 3);
  assert.equal(new Set(recovered.map((x) => x.id)).size, 3);
  assert.equal(recovered.find((x) => x.id === a.id)?.state, "reserved");
  assert.equal(recovered.find((x) => x.id === b.id)?.state, "opening");
  assert.equal(recovered.find((x) => x.id === c.id)?.state, "active");
  for (const x of recovered)
    await store.finish(
      x.id,
      x.lease!,
      !x.attempted ? { kind: "never-opened" } : x.providerRef ? evidence(x, 5n) : null,
      "recovery",
    );
  assert.equal((await raw(a.id)).charged_micros, "0");
  assert.equal((await raw(c.id)).charged_micros, "5");
  assert.equal((await raw(b.id)).state, "uncertain");
  assert.equal((await raw(b.id)).charged_micros, "100");
  assert.equal((await store.reserve(plan(9))).kind, "unavailable");
});
test("PostgreSQL: UTC accounting, entitlement and tariff expiry cap duration; per-account count applies after close", async () => {
  await reset();
  const past = await active(plan(1));
  await close(past.r, past.lease, 100n);
  await pool.query(
    "UPDATE in_voice_reservations SET created_at=(date_trunc('day',clock_timestamp() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC')-interval '1 second'",
  );
  const expires = Date.now() + 30_000;
  const a = await active(
    plan(1, {
      grantExpiresAt: expires,
      tariffExpiresAt: expires + 10_000,
      limits: { ...limits, accountDailyMicros: 100n, accountSessionsPerDay: 1 },
    }),
  );
  assert(a.r.deadlineMs <= expires);
  await close(a.r, a.lease, 0n);
  assert.equal(
    (await store.reserve(plan(1, { limits: { ...limits, accountSessionsPerDay: 1 } }))).kind,
    "capacity",
  );
  const cols = (
    await pool.query(
      "SELECT column_name FROM information_schema.columns WHERE table_name='in_voice_reservations'",
    )
  ).rows.map((x) => x.column_name);
  assert(
    !cols.some((x) => /audio|transcript|prompt|secret|email|memory|access_token|auth_token|api_key/.test(x)),
  );
});

test("PostgreSQL: period liability and duration remain cumulative after close and across UTC days", async () => {
  await reset();
  const periodStart = Date.now() - 172_800_000;
  const a = await active(plan(1, { periodStart, accountPeriodMicros: 100n }));
  await close(a.r, a.lease, 80n);
  await pool.query(
    "UPDATE in_voice_reservations SET created_at=(date_trunc('day',clock_timestamp() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC')-interval '1 second'",
  );
  assert.equal((await store.reserve(plan(1, { periodStart, accountPeriodMicros: 100n }))).kind, "budget");
  await reset();
  const l = { ...limits, durationMs: 10_000, accountDurationMsPerDay: 10_000 };
  const b = await active(plan(1, { limits: l }));
  await close(b.r, b.lease, 0n);
  assert.equal((await store.reserve(plan(1, { limits: l }))).kind, "capacity");
  await reset();
  const c = await active(plan(1, { accountPeriodSessions: 1, periodStart }));
  await close(c.r, c.lease, 0n);
  assert.equal((await store.reserve(plan(1, { accountPeriodSessions: 1, periodStart }))).kind, "capacity");
});
test("PostgreSQL: exact provider binding, never-opened proof, and durable proof conflict freeze", async () => {
  await reset();
  const a = await active(plan(1));
  const b = await reserve(plan(2));
  const lease = randomUUID();
  assert(await store.claim(b.id, lease));
  assert((await store.beginProvider(b.id, lease))! > 0);
  await assert.rejects(store.activate(b.id, lease, `rtc_${a.r.id}`), { code: "23505" });
  assert.equal((await raw(a.r.id)).state, "active");
  assert.equal((await raw(b.id)).provider_ref, null);
  await store.markClosing(b.id, lease, "opening", undefined, true);
  await store.finish(b.id, lease, { kind: "never-opened" }, "opening");
  assert.equal((await raw(b.id)).state, "uncertain");
  assert.equal((await raw(b.id)).charged_micros, "100");
  await store.markClosing(a.r.id, a.lease, "abuse", undefined, true);
  await store.finish(a.r.id, a.lease, evidence(a.r, 1n), "abuse");
  const proof = await raw(a.r.id);
  assert.equal(proof.state, "uncertain");
  assert.equal(proof.reconciliation_required, true);
  assert.equal(proof.stop_verified, true);
  assert.equal(proof.charged_micros, "100");
  await pool.query("UPDATE in_voice_reservations SET next_recovery_at=clock_timestamp()-interval '1 second'");
  const recovered = await store.claimExpired(randomUUID(), 20);
  assert(!recovered.some((x) => x.id === a.r.id));
  assert.equal((await store.reserve(plan(3))).kind, "unavailable");
  await reset();
  const c = await reserve(plan(3));
  assert(await store.claim(c.id, randomUUID()));
  await pool.query("UPDATE in_voice_reservations SET deadline_at=clock_timestamp()-interval '1 second'");
  const [unopened] = await store.claimExpired(randomUUID(), 20);
  assert(!unopened.attempted);
  await store.finish(unopened.id, unopened.lease!, { kind: "never-opened" }, "recovery");
  assert.equal((await raw(c.id)).charged_micros, "0");
  assert.equal((await raw(c.id)).state, "closed");
});

test("PostgreSQL plus mocked runtime: actual admission, live PCM event contract and verified settlement", async () => {
  await reset();
  const now = Date.now();
  const approval: VoiceApproval = {
    enabled: true,
    profiles: ["customer"],
    voices: ["fixture"],
    languages: ["fr-FR"],
    tariff: {
      provider: "fixture",
      modelSnapshot: "fixture-snapshot",
      version: "fixture-price",
      source: "https://example.invalid/fixture",
      verifiedUntil: now + 60_000,
      currency: "USD",
      maxInputMicrosPerMillion: 1_000_000n,
      maxOutputMicrosPerMillion: 1_000_000n,
      maxExtraMicros: 0n,
    },
    limits: {
      ...limits,
      globalDailyMicros: 1_000n,
      durationMs: 3_000,
      responses: 1,
      inputTokensPerResponse: 100,
      outputTokensPerResponse: 10,
    },
    proof: {
      transport: "server-owned",
      provider: "fixture",
      modelSnapshot: "fixture-snapshot",
      tariffVersion: "fixture-price",
      immutableModel: true,
      verifiedHardLimits: true,
      verifiedServerStop: true,
      verifiedPricing: true,
      verifiedUsageCounters: true,
      maxExtraMicros: 0n,
      maxDurationMs: 3_000,
      maxResponses: 1,
      maxInputTokensPerResponse: 100,
      maxOutputTokensPerResponse: 10,
    },
  };
  const grant: VoiceGrant = {
    accountId: 7,
    profile: "customer",
    scopes: ["general"],
    enabled: true,
    expiresAt: now + 60_000,
    grantId: "fixture-grant",
    periodStart: now - 1_000,
    periodEnd: now + 60_000,
    sessionDurationMs: 3_000,
    sessionResponses: 1,
    dailySessions: 10,
    dailyDurationMs: 10_000_000,
    dailyMicros: 900n,
    periodSessions: 100,
    periodDurationMs: 10_000_000,
    periodMicros: 900n,
  };
  let opened = 0,
    ended = 0;
  const ref = "rtc_real_pg_mock";
  const provider: VoiceProvider = {
    id: "fixture",
    open: async (config, signal, events) => {
      opened++;
      const row = (
        await pool.query("SELECT state,provider_attempted_at,charged_micros FROM in_voice_reservations")
      ).rows[0];
      assert.equal(row.state, "opening");
      assert(row.provider_attempted_at);
      assert.equal(row.charged_micros, "110");
      return {
        ref,
        appendPcm: async (frame) => assert.equal(frame.byteLength, 8),
        respond: async () => {
          assert(events({ type: "audio", pcm: new Uint8Array(10) }));
          assert(events({ type: "usage", responses: 1, inputTokens: 12, outputTokens: 4, extraMicros: 0n }));
        },
        close: () => undefined,
      };
    },
    terminate: async (id, price) => {
      ended++;
      assert.equal(id, ref);
      return {
        kind: "provider",
        providerRef: id,
        model: price.model,
        tariffVersion: price.tariffVersion,
        stopped: true,
        usageComplete: true,
        billedMicros: 16n,
        usage: { responses: 1, inputTokens: 12, outputTokens: 4, extraMicros: 0n },
        billingProofRef: "fixture-final-billing",
      };
    },
  };
  const runtime = new AutonomousVoiceRuntime(
    store,
    async () => grant,
    approval,
    new Map([[provider.id, provider]]),
  );
  const audio: number[] = [];
  const a = await runtime.start(
    { accountId: 7, profile: "customer" },
    { requestId: randomUUID(), scope: "general", language: "fr-FR", media: "audio", voice: "fixture" },
    (e) => {
      if (e.type === "audio") audio.push(e.pcm.byteLength);
      return true;
    },
  );
  if (a.kind !== "started") assert.fail();
  await a.handle.appendPcm(new Uint8Array(8));
  await a.handle.respond();
  assert.deepEqual(audio, [10]);
  assert.equal(opened, 1);
  assert.equal(ended, 1);
  assert.equal((await raw(a.sessionId)).charged_micros, "16");
  assert.deepEqual(await store.summary(), {
    states: { closed: 1 },
    todayReservedMicros: "110",
    todayChargedMicros: "16",
    requiresReview: 0,
  });
});

test("PostgreSQL: global concurrency and duration are enforced separately from money", async () => {
  await reset();
  const l = { ...limits, globalDailyMicros: 10_000n, globalConcurrent: 2 };
  const a = await Promise.all(Array.from({ length: 8 }, (_, i) => store.reserve(plan(i + 1, { limits: l }))));
  assert.equal(a.filter((x) => x.kind === "new").length, 2);
  assert.equal(a.filter((x) => x.kind === "capacity").length, 6);
  await reset();
  const d = {
    ...limits,
    globalDailyMicros: 10_000n,
    durationMs: 10_000,
    accountDurationMsPerDay: 10_000,
    globalDurationMsPerDay: 20_000,
  };
  const b = await Promise.all(Array.from({ length: 8 }, (_, i) => store.reserve(plan(i + 1, { limits: d }))));
  assert.equal(b.filter((x) => x.kind === "new").length, 2);
  assert.equal(b.filter((x) => x.kind === "capacity").length, 6);
});
test("PostgreSQL: mismatched model/price/reference evidence never refunds and recovery cannot erase contradiction", async () => {
  await reset();
  const { r, lease } = await active(plan(1));
  assert(await store.markClosing(r.id, lease, "transport"));
  await store.finish(r.id, lease, { ...evidence(r, 3n), model: "wrong-model" }, "transport");
  let row = await raw(r.id);
  assert.equal(row.state, "uncertain");
  assert.equal(row.charged_micros, "100");
  assert.equal(row.reconciliation_required, true);
  await store.finish(r.id, lease, evidence(r, 3n), "recovery");
  row = await raw(r.id);
  assert.equal(row.state, "uncertain");
  assert.equal(row.charged_micros, "100");
  assert.equal(row.stop_verified, true);
  assert.equal((await store.reserve(plan(2))).kind, "unavailable");
});

test("PostgreSQL: original lease review remains sticky after recovery settled a lower amount", async () => {
  await reset();
  const { r, lease } = await active(plan(1));
  await pool.query("UPDATE in_voice_reservations SET deadline_at=clock_timestamp()-interval '1 second'");
  const newLease = randomUUID();
  const [recover] = await store.claimExpired(newLease, 1);
  assert.equal(recover.id, r.id);
  await store.finish(r.id, newLease, evidence(r, 1n), "recovery");
  assert.equal((await raw(r.id)).state, "closed");
  assert.equal(await store.recordConflict(r.id, randomUUID(), `rtc_${r.id}`), false);
  assert.equal(await store.recordConflict(r.id, lease, "another_ref"), false);
  assert(await store.recordConflict(r.id, lease, `rtc_${r.id}`));
  const x = await raw(r.id);
  assert.equal(x.state, "uncertain");
  assert.equal(x.charged_micros, "100");
  assert.equal(x.reconciliation_required, true);
  assert.equal((await store.reserve(plan(2))).kind, "unavailable");
});
test("PostgreSQL: persisted usage lower bound and extra cap defeat understated terminal evidence", async () => {
  await reset();
  const { r, lease } = await active(plan(1));
  assert(
    await store.recordUsage(r.id, lease, `rtc_${r.id}`, {
      responses: 1,
      inputTokens: 80,
      outputTokens: 5,
      extraMicros: 0n,
    }),
  );
  await store.markClosing(r.id, lease, "user");
  await store.finish(r.id, lease, evidence(r, 1n), "user");
  const x = await raw(r.id);
  assert.equal(x.state, "uncertain");
  assert.equal(x.charged_micros, "100");
  assert.equal(x.reconciliation_required, true);
  assert.equal(
    (await pool.query("SELECT observed_input_tokens FROM in_voice_reservations WHERE id=$1", [r.id])).rows[0]
      .observed_input_tokens,
    80,
  );
  await reset();
  const b = await active(plan(2));
  assert.equal(
    await store.recordUsage(b.r.id, b.lease, `rtc_${b.r.id}`, {
      responses: 0,
      inputTokens: 0,
      outputTokens: 0,
      extraMicros: 1n,
    }),
    false,
  );
  assert((await raw(b.r.id)).reconciliation_required);
});
test("PostgreSQL: strict reference refuses coerced values; database disallows active without bound reference", async () => {
  await reset();
  const r = await reserve(plan(1));
  const lease = randomUUID();
  assert(await store.claim(r.id, lease));
  assert((await store.beginProvider(r.id, lease))! > 0);
  for (const ref of [undefined, null, 42, "", {}])
    assert.equal(await store.activate(r.id, lease, ref as string), false);
  await assert.rejects(pool.query("UPDATE in_voice_reservations SET state='active' WHERE id=$1", [r.id]), {
    code: "23514",
  });
});

test("PostgreSQL: late monotonic usage above a settled final report restores liability and persists observed proof", async () => {
  await reset();
  const { r, lease } = await active(plan(1));
  await close(r, lease, 1n);
  assert.equal((await raw(r.id)).state, "closed");
  assert.equal(
    await store.recordUsage(r.id, lease, `rtc_${r.id}`, {
      responses: 1,
      inputTokens: 30,
      outputTokens: 4,
      extraMicros: 0n,
    }),
    false,
  );
  const row = (
    await pool.query(
      "SELECT state,charged_micros,reconciliation_required,observed_input_tokens,final_input_tokens FROM in_voice_reservations WHERE id=$1",
      [r.id],
    )
  ).rows[0];
  assert.deepEqual(row, {
    state: "uncertain",
    charged_micros: "100",
    reconciliation_required: true,
    observed_input_tokens: 30,
    final_input_tokens: 1,
  });
});

test("PostgreSQL: zero billing with actual nonzero observed tokens cannot refund", async () => {
  await reset();
  const { r, lease } = await active(plan(1));
  const usage = { responses: 1, inputTokens: 10, outputTokens: 5, extraMicros: 0n };
  assert(await store.recordUsage(r.id, lease, `rtc_${r.id}`, usage));
  await store.markClosing(r.id, lease, "user");
  await store.finish(r.id, lease, { ...evidence(r, 0n), usage }, "user");
  const row = await raw(r.id);
  assert.equal(row.state, "uncertain");
  assert.equal(row.charged_micros, "100");
  assert(row.reconciliation_required);
});
