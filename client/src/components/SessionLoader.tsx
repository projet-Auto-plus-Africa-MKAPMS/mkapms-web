import { useEffect, useRef } from "react";
import { getToken, useAuth, type SessionUser } from "../lib/auth";
import { trpc } from "../lib/trpc";

/** A stored credential is validated once on boot; a freshly logged-in account is already authenticated. */
export default function SessionLoader() {
  const { token, isSessionLoading, resolveSession } = useAuth();
  const utils = trpc.useUtils();
  const client = useRef(utils.client);
  client.current = utils.client;
  useEffect(() => {
    if (!token) {
      resolveSession(null, null);
      return;
    }
    if (!isSessionLoading || getToken() !== token) return;
    const controller = new AbortController();
    const current = () => !controller.signal.aborted && getToken() === token;
    // Never use the shared auth.me(undefined) React Query cache: it can retain another identity.
    void client.current.auth.me.query(undefined, { signal: controller.signal }).then(user => {
      if (!current()) return;
      resolveSession(token, user as SessionUser | null, !user);
    }).catch((error: unknown) => {
      if (!current()) return;
      const invalid = (error as { data?: { code?: string } } | undefined)?.data?.code === "UNAUTHORIZED";
      // A server-confirmed invalid credential is removed; transient failures leave no authenticated user, retain the token for a later reload.
      resolveSession(token, null, invalid);
    });
    return () => controller.abort();
  }, [token, isSessionLoading, resolveSession]);
  return null;
}
