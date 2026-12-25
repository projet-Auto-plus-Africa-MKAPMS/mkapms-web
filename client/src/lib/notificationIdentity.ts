import { getToken, useAuth } from "./auth";

/**
 * Session vérifiée par le composant d'authentification. Seul l'identifiant
 * public du compte distingue les caches de notifications ; jamais le jeton.
 */
export function useNotificationIdentity() {
  const { user, token, isSessionLoading } = useAuth();
  const tokenActuel = !!token && token === getToken();
  const sessionUserId = tokenActuel && !isSessionLoading && user && Number.isSafeInteger(user.id) && user.id > 0
    ? user.id : null;
  return { sessionUserId, isSessionLoading: !!token && (isSessionLoading || !tokenActuel) };
}
