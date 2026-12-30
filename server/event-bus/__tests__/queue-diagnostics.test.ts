import assert from "node:assert/strict";
import { test } from "node:test";
import type { Pool } from "pg";
import { inspectQueue, QUEUE_DIAGNOSTICS_SQL } from "../queue-diagnostics.js";

const now = new Date("2026-12-30T22:00:00Z");
const historical = new Date("2026-09-02T05:34:46.952Z");
const row = { total_row: 7, source: null, type: null, status: null, count: "184888", recent_pending: "2", historic_pending: "184885", recent_failed: "1", historic_failed: "0", stale_pending: "184886", oldest: historical, newest: now };
function fixture(rows: object[], fail = false) {
  const commands: Array<{ sql: string; args?: unknown[] }> = [];
  let released: boolean | undefined;
  const pool = { connect: async () => ({ query: async (sql: string, args?: unknown[]) => {
    commands.push({ sql, args });
    if (fail && sql === QUEUE_DIAGNOSTICS_SQL) throw new Error("statement timeout");
    return { rows };
  }, release: (destroy: boolean) => { released = destroy; } }) } as unknown as Pick<Pool, "connect">;
  return { pool, commands, released: () => released };
}

test("queue diagnostics distinguish old and recent, use an uncapped total and return no private payload", async () => {
  const { pool, commands, released } = fixture([row, { ...row, total_row: 0, source: "legacy", type: "engine.probe_failed", status: "pending", count: "184885", recent_pending: "0", recent_failed: "0", stale_pending: "184885", newest: historical, payload: { secret: true } }]);
  const result = await inspectQueue(pool, now);
  assert.equal(result.available, true);
  if (!result.available) return;
  assert.equal(result.totals.total, 184888);
  assert.equal(result.totals.historicPending, 184885);
  assert.equal(result.totals.recentPending, 2);
  assert.equal(result.totals.stalePending, 184886);
  assert.equal(result.omittedEvents, 3);
  assert.equal(result.groups[0].newest, historical.toISOString());
  assert.equal(JSON.stringify(result).includes("secret"), false);
  assert.deepEqual(commands.map(x => x.sql), ["BEGIN READ ONLY", "SET LOCAL statement_timeout = '4s'", QUEUE_DIAGNOSTICS_SQL, "COMMIT"]);
  assert.deepEqual(commands[2].args, ["2026-12-23T22:00:00.000Z", "2026-12-30T21:45:00.000Z"]);
  assert.equal(released(), false);
  assert.match(QUEUE_DIAGNOSTICS_SQL, /GROUP BY GROUPING SETS/);
  assert.doesNotMatch(QUEUE_DIAGNOSTICS_SQL, /payload|targets|\berror\b/i);
});

test("failed measurement returns unavailable, never zero", async () => {
  const { pool, commands, released } = fixture([], true);
  assert.deepEqual(await inspectQueue(pool, now), { available: false, checkedAt: now.toISOString(), cutoff: "2026-12-23T22:00:00.000Z" });
  assert.equal(commands.at(-1)?.sql, "ROLLBACK");
  assert.equal(released(), false);
});
