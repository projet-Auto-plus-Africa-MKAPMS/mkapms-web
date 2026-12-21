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
  if (!isNativeApp()) return null;
  try {
    const { App } = await import("@capacitor/app");
    const depart = DEPART_PAR_APP_ID[(await App.getInfo()).id];
    return depart && depart !== "/" ? depart : null;
  } catch {
    return null;
  }
}
