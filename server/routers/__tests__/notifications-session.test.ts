import { test } from "node:test";
import assert from "node:assert/strict";
import { notificationsRouter } from "../notifications.js";
import type { Context } from "../../trpc.js";

const caller = (uid: number | null) => notificationsRouter.createCaller({
  req: {} as never, res: {} as never,
  user: uid === null ? null : { uid, role: "user", email: "fixture@example.test" },
} as Context);
const refus = (error: unknown) => typeof error === "object" && error !== null && "code" in error && error.code === "FORBIDDEN";

test("notification identity mismatch is rejected before any database read/write", async () => {
  const account2 = caller(2);
  await assert.rejects(account2.list({ limit: 100, sessionUserId: 1 }), refus);
  await assert.rejects(account2.unreadCount({ sessionUserId: 1 }), refus);
  await assert.rejects(account2.markRead({ id: 1, sessionUserId: 1 }), refus);
  await assert.rejects(account2.markAllRead({ sessionUserId: 1 }), refus);
  const scope={sessionUserId:1,scope:"intelligence" as const};
  await assert.rejects(account2.list(scope),refus);
  await assert.rejects(account2.unreadCount(scope),refus);
  await assert.rejects(account2.markRead({...scope,id:1}),refus);
  await assert.rejects(account2.markAllRead(scope),refus);
});
test("guest cannot obtain or change notifications by submitting a user id", async () => {
  const guest = caller(null);
  for (const pending of [
    guest.list({ limit: 100, sessionUserId: 1 }),
    guest.unreadCount({ sessionUserId: 1 }),
    guest.markRead({ id: 1, sessionUserId: 1 }),
    guest.markAllRead({ sessionUserId: 1 }),
  ]) await assert.rejects(pending, /Connexion requise/);
});
