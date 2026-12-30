import type { Pool, PoolClient } from "pg";

/** Keep the diagnostic window identical to the existing dispatch window.
 * Counts are observational: recent does not mean safe or eligible to replay.
 */
export const DISPATCH_WINDOW_MS = 7 * 24 * 3600 * 1000;
const STALE_PENDING_MS = 15 * 60 * 1000;
export const QUEUE_GROUP_LIMIT = 20;

// One snapshot, including the grand total BEFORE the group limit. Never select
// the payload, targets or raw error. Dates use the same cutoff as dispatchPending.
export const QUEUE_DIAGNOSTICS_SQL = `
SELECT grouping(source, type, status) AS total_row, source, type, status,
       count(*)::text AS count,
       count(*) FILTER (WHERE status = 'pending' AND created_at >= ($1::timestamptz AT TIME ZONE 'UTC'))::text AS recent_pending,
       count(*) FILTER (WHERE status = 'pending' AND created_at < ($1::timestamptz AT TIME ZONE 'UTC'))::text AS historic_pending,
       count(*) FILTER (WHERE status = 'failed' AND created_at >= ($1::timestamptz AT TIME ZONE 'UTC'))::text AS recent_failed,
       count(*) FILTER (WHERE status = 'failed' AND created_at < ($1::timestamptz AT TIME ZONE 'UTC'))::text AS historic_failed,
       count(*) FILTER (WHERE status = 'pending' AND created_at < ($2::timestamptz AT TIME ZONE 'UTC'))::text AS stale_pending,
       min(created_at) AT TIME ZONE 'UTC' AS oldest, max(created_at) AT TIME ZONE 'UTC' AS newest
FROM engine_events
WHERE status IN ('pending', 'failed')
GROUP BY GROUPING SETS ((), (source, type, status))
ORDER BY total_row DESC, count(*) DESC, source, type, status
LIMIT ${QUEUE_GROUP_LIMIT + 1}`;

interface QueueRow {
  total_row: number;
  source: string | null;
  type: string | null;
  status: string | null;
  count: string;
  recent_pending: string;
  historic_pending: string;
  recent_failed: string;
  historic_failed: string;
  stale_pending: string;
  oldest: Date | null;
  newest: Date | null;
}

function exactCount(raw: string): number {
  const n = Number(raw);
  if (!Number.isSafeInteger(n) || n < 0) throw new Error("Invalid queue count");
  return n;
}

function summarize(row: QueueRow) {
  return {
    total: exactCount(row.count),
    recentPending: exactCount(row.recent_pending),
    historicPending: exactCount(row.historic_pending),
    recentFailed: exactCount(row.recent_failed),
    historicFailed: exactCount(row.historic_failed),
    stalePending: exactCount(row.stale_pending),
    oldest: row.oldest?.toISOString() ?? null,
    newest: row.newest?.toISOString() ?? null,
  };
}

export type QueueDiagnostics =
  | { available: false; checkedAt: string; cutoff: string }
  | {
      available: true;
      checkedAt: string;
      cutoff: string;
      totals: ReturnType<typeof summarize>;
      groups: (ReturnType<typeof summarize> & { source: string; type: string; status: string })[];
      omittedEvents: number;
    };

/** Bounded read-only diagnostic; a timeout or DB failure is NOT a zero count. */
export async function inspectQueue(pool: Pick<Pool, "connect">, now = new Date()): Promise<QueueDiagnostics> {
  const cutoff = new Date(now.getTime() - DISPATCH_WINDOW_MS);
  const checkedAt = now.toISOString();
  const unavailable = { available: false as const, checkedAt, cutoff: cutoff.toISOString() };
  let client: PoolClient | undefined;
  let destroy = false;
  try {
    client = await pool.connect();
    await client.query("BEGIN READ ONLY");
    await client.query("SET LOCAL statement_timeout = '4s'");
    const { rows } = await client.query<QueueRow>(QUEUE_DIAGNOSTICS_SQL, [cutoff.toISOString(), new Date(now.getTime() - STALE_PENDING_MS).toISOString()]);
    await client.query("COMMIT");
    if (!rows.length || rows[0].total_row !== 7) throw new Error("Missing queue total");
    const totals = summarize(rows[0]);
    const groups = rows.slice(1).map((row) => {
      if (row.total_row !== 0 || row.source === null || row.type === null || row.status === null) throw new Error("Invalid queue group");
      return { source: row.source, type: row.type, status: row.status, ...summarize(row) };
    });
    return {
      available: true,
      checkedAt,
      cutoff: cutoff.toISOString(),
      totals,
      groups,
      omittedEvents: totals.total - groups.reduce((sum, group) => sum + group.total, 0),
    };
  } catch {
    if (client) {
      try { await client.query("ROLLBACK"); } catch { destroy = true; }
    }
    return unavailable;
  } finally {
    client?.release(destroy);
  }
}
