import { ANALYTICS_COOKIE, SEARCH_ANALYTICS_COOKIE, CHOICE_MAX_AGE, audienceChoice, searchAudienceChoice } from "@shared/analytics-consent";
/**
 * Consentement cookies du visiteur.
 *
 * Le choix doit tenir même sans compte : il est écrit dans le navigateur
 * (source appliquée par les scripts et API de mesure). Une préférence du
 * compte ne réactive pas automatiquement l’accord de cet appareil.
 */
export type ConsentementCookies = { analytics: boolean; marketing: boolean };

const CLE = "mkapms_consentement_cookies";

export const CONSENTEMENT_PAR_DEFAUT: ConsentementCookies = { analytics: false, marketing: false };

export const COOKIE_CONSENT_EVENT = "mkapms:cookies-choice";
export function choixAudience(): boolean | null {
  try { return typeof document === "undefined" ? null : audienceChoice(document.cookie); } catch { return null; }
}
export function lireConsentement(): ConsentementCookies {
  try {
    const brut = window.localStorage.getItem(CLE);
    if (!brut) return { ...CONSENTEMENT_PAR_DEFAUT, analytics: choixAudience() === true };
    const objet: unknown = JSON.parse(brut);
    if (typeof objet !== "object" || objet === null) return { ...CONSENTEMENT_PAR_DEFAUT };
    const lu = objet as Partial<ConsentementCookies>;
    return {
      analytics: choixAudience() === true,
      marketing: lu.marketing === true,
    };
  } catch {
    return { ...CONSENTEMENT_PAR_DEFAUT };
  }
}

export function ecrireConsentement(valeurs: ConsentementCookies): void {
  try { if (typeof document !== "undefined") {
    document.cookie = ANALYTICS_COOKIE + "=" + (valeurs.analytics ? "yes" : "no") + "; Max-Age=" + CHOICE_MAX_AGE + "; Path=/; SameSite=Lax" + (window.location.protocol === "https:" ? "; Secure" : "");
  } } catch { /* Stockage interdit : aucun nouvel accord ne peut être considéré comme enregistré. */ }
  try {
    window.localStorage.setItem(CLE, JSON.stringify(valeurs));
  } catch {
    // Navigation privée ou stockage refusé : le choix ne peut pas être mémorisé.
  }
  if (typeof window !== "undefined") window.dispatchEvent(new Event(COOKIE_CONSENT_EVENT));
}

/** Indépendant de la mesure pages/visites et des préférences distantes du compte. */
export function choixMesureRecherche(): boolean | null {
  try { return typeof document === "undefined" ? null : searchAudienceChoice(document.cookie); } catch { return null; }
}
export function ecrireConsentementRecherche(accord: boolean): void {
  try { if (typeof document !== "undefined") {
    document.cookie = SEARCH_ANALYTICS_COOKIE + "=" + (accord ? "yes" : "no") + "; Max-Age=" + CHOICE_MAX_AGE + "; Path=/; SameSite=Lax" + (window.location.protocol === "https:" ? "; Secure" : "");
  } } catch { /* Stockage interdit : aucun nouvel accord ne peut être considéré comme enregistré. */ }
  if (typeof window !== "undefined") window.dispatchEvent(new Event(COOKIE_CONSENT_EVENT));
}
