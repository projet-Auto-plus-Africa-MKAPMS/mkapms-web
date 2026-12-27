/**
 * Page de départ de l'application Android en cours (mobile/variants.json).
 * Après connexion, une application dédiée (PRO, COMMAND, AI, Investisseur)
 * revient sur son propre écran au lieu de l'espace du compte.
 */
import variantes from "../../../mobile/variants.json";
import { isNativeApp } from "./native";

const DEPART_PAR_APP_ID: Record<string, string> = Object.fromEntries(
  Object.values(variantes as Record<string, { appId: string; startPath: string }>).map((v) => [v.appId, v.startPath]),
);

export async function departApplication(): Promise<string | null> {
  // Le pont natif est la source principale. En WebView distante, la signature
  // embarquée fournit un repli de navigation seulement, jamais une permission.
  if (isNativeApp()) {
    try {
      const { App } = await import("@capacitor/app");
      const depart = DEPART_PAR_APP_ID[(await App.getInfo()).id];
      if (depart) return depart === "/" ? null : depart;
    } catch { /* Repli si le pont n'est pas encore joignable. */ }
  }
  const variant = typeof navigator === "undefined" ? null : nativeVariantFromUserAgent(navigator.userAgent);
  const depart = variant ? variantes[variant]?.startPath : null;
  return depart && depart !== "/" ? depart : null;
}

/** Signature de présentation déjà embarquée dans les APK 10709. Jamais un
 * droit d'accès : le serveur vérifie toujours la session, le rôle et l'offre. */
type NativeVariant = keyof typeof variantes;
export function nativeVariantFromUserAgent(ua: string): NativeVariant | null {
  const match = /(?:^|\s)MKAPMSApp\/[0-9]+(?:\.[0-9]+){1,3} \((grandpublic|pro|command|intelligence|investor)\)(?:$|\s)/.exec(ua);
  return match ? match[1] as NativeVariant : null;
}
export function isDedicatedVariant(variant: NativeVariant): boolean {
  return typeof navigator !== "undefined" && nativeVariantFromUserAgent(navigator.userAgent) === variant;
}
