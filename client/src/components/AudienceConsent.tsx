import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { choixAudience, COOKIE_CONSENT_EVENT, ecrireConsentement } from "../lib/consentementCookies";

export function AudienceConsent({ inline = false }: { inline?: boolean }) {
  const [choice, setChoice] = useState(choixAudience);
  useEffect(() => {
    const refresh = () => setChoice(choixAudience());
    window.addEventListener(COOKIE_CONSENT_EVENT, refresh);
    window.addEventListener("focus", refresh);
    return () => { window.removeEventListener(COOKIE_CONSENT_EVENT, refresh); window.removeEventListener("focus", refresh); };
  }, []);
  if (!inline && choice !== null) return null;
  const choose = (analytics: boolean) => {
    ecrireConsentement({ analytics, marketing: false });
    // Si le navigateur interdit les cookies, la collecte reste refusée.
    setChoice(choixAudience() ?? false);
  };
  return <aside data-audience-entry={inline ? "inline" : "initial"} aria-label="Préférences de mesure d’audience" className={inline ? "my-4 rounded-2xl bg-slate-100 p-4" : "mx-3 my-3 max-w-2xl rounded-2xl bg-slate-100 p-3 text-slate-800 md:mx-auto"}>
    <p className="font-semibold text-sm">Mesure d’audience facultative</p>
    <p className="text-xs mt-1">Autoriser le comptage des pages et des visites sur nos serveurs ? Le refus n’empêche pas de naviguer. <Link className="underline" to="/confidentialite">Vos données et vos choix</Link>.</p>
    {inline && <p className="text-xs mt-1">État : {choice === true ? "autorisée" : "refusée"}</p>}
    <div className="flex gap-2 mt-2">
      <button type="button" className="flex-1 rounded-xl bg-slate-700 text-white text-xs font-semibold py-2" onClick={() => choose(false)}>Refuser</button>
      <button type="button" className="flex-1 rounded-xl bg-slate-700 text-white text-xs font-semibold py-2" onClick={() => choose(true)}>Accepter</button>
    </div>
  </aside>;
}
