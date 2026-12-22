/** Appelle le routeur de suppression comme le ferait un compte connecté. */
import type { AuthUser } from "../../trpc.js";
import { accountDeletionRouter } from "../index.js";

export const suppressionCompteCaller = (user: AuthUser) =>
  accountDeletionRouter.createCaller({ req: {} as never, res: {} as never, user });
export type Appelant = ReturnType<typeof suppressionCompteCaller>;
