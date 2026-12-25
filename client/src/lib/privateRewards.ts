import { useEffect, useRef, useState } from "react";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@server/router.js";
import { trpc } from "./trpc";
import { getToken, useAuth } from "./auth";

type Account = inferRouterOutputs<AppRouter>["loyalty"]["me"];
type Snapshot = { token: string; userId: number; attempt: number; account?: Account; error?: true };
/** The credential is checked against the current session, not used as a shared query-cache key. */
export function rewardsSessionMatches(snapshot: Pick<Snapshot, "token" | "userId" | "attempt">, token: string | null, userId: number | undefined, attempt: number) {
  return !!token && snapshot.token === token && snapshot.userId === userId && snapshot.attempt === attempt;
}
/** An authenticated API response is accepted only for its server-confirmed owner. */
export function rewardsOwnerMatches(account: { userId: number }, userId: number) { return account.userId === userId; }
/** No shared query data: old responses, cached balances and account changes cannot leak into this screen. */
export function usePrivateRewards(active = true) {
  const { user, token, isSessionLoading } = useAuth();
  const utils = trpc.useUtils();
  const client = useRef(utils.client);
  client.current = utils.client;
  const userId = user?.id;
  const enabled = active && !isSessionLoading && typeof userId === "number" && !!token && token === getToken();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Snapshot>();
  useEffect(() => {
    setResult(undefined);
    if (!enabled || !token || userId === undefined) return;
    const controller = new AbortController();
    const session = { token, userId, attempt };
    const stillCurrent = () => !controller.signal.aborted && getToken() === token;
    // Direct tRPC client query bypasses the common loyalty.me(undefined) React Query cache.
    void client.current.loyalty.me.query(undefined, { signal: controller.signal }).then(account => {
      if (!stillCurrent()) return;
      setResult(rewardsOwnerMatches(account, userId) ? { ...session, account } : { ...session, error: true });
    }).catch(() => {
      if (stillCurrent()) setResult({ ...session, error: true });
    });
    return () => controller.abort();
  }, [enabled, token, userId, attempt]);
  // Synchronous render guard: never wait for the effect/refetch to hide prior identity's data.
  const current = enabled && result && rewardsSessionMatches(result, token, userId, attempt) ? result : undefined;
  return { data: current?.account, isLoading: isSessionLoading || (enabled && !current), isError: !!current?.error, isSuccess: !!current?.account, refetch: () => setAttempt(n => n + 1) };
}
