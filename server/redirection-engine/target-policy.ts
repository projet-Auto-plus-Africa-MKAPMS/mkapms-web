import { isRoutablePath } from "../data/client-routes.js";

const LOCAL_ORIGIN = "https://mkapms.invalid";

/**
 * Validate a configured navigation target before storing OR resolving it.
 * A public 404 alias is always internal. For an explicit external button/service,
 * only absolute HTTPS URLs without user credentials are accepted. Route access
 * and entity existence are still checked by the destination itself.
 */
export function redirectTargetIssue(target: string, external: boolean, key = ""): string | null {
  const value = target.trim();
  if (!value || value.length > 512 || /[\s\u0000-\u001f\u007f\\]/.test(value)) {
    return "Destination vide, trop longue ou contenant des caractères non autorisés.";
  }
  const pathAlias = key.startsWith("path:");
  if (external) {
    if (pathAlias) return "Un alias de page introuvable doit rester dans la plateforme.";
    if (!/^https:\/\//i.test(value)) return "Une destination externe doit être une URL HTTPS absolue.";
    try {
      const url = new URL(value);
      if (url.protocol !== "https:" || !url.hostname || url.username || url.password) return "URL externe non autorisée.";
      return null;
    } catch { return "URL externe invalide."; }
  }
  if (!value.startsWith("/") || value.startsWith("//")) return "Une destination interne doit commencer par un seul /.";
  const rawPath = value.split(/[?#]/, 1)[0]!;
  // Encoded separators or path traversal must not bypass route matching.
  if (/%(?:2f|5c|00)/i.test(rawPath)) return "Séparateur de chemin encodé non autorisé.";
  try {
    const url = new URL(value, LOCAL_ORIGIN);
    if (url.origin !== LOCAL_ORIGIN || url.pathname !== rawPath || !isRoutablePath(url.pathname)) {
      return "La destination ne correspond à aucune route interne déclarée.";
    }
    const normalized = url.pathname.replace(/\/+$/, "") || "/";
    if (pathAlias && (key.slice(5).replace(/\/+$/, "") || "/") === normalized) return "Un alias ne peut pas renvoyer vers lui-même.";
    return null;
  } catch { return "Destination interne invalide."; }
}
