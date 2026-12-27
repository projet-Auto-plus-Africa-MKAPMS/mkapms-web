import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { choixAudience, choixMesureRecherche, COOKIE_CONSENT_EVENT, ecrireConsentement, ecrireConsentementRecherche } from "../lib/consentementCookies";

export function AudienceConsent({ inline = false }: { inline?: boolean }) {
  const [choice, setChoice] = useState(choixAudience);
  const [searchChoice, setSearchChoice] = useState(choixMesureRecherche);
  useEffect(() => {
    const refresh = () => { setChoice(choixAudience()); setSearchChoice(choixMesureRecherche()); };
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
    {inline && <section className="mt-4 border-t border-slate-200 pt-3" aria-label="Statistiques des recherches">
      <p className="font-semibold text-sm">Statistiques de recherche facultatives</p>
      <p className="text-xs mt-1">Autoriser le comptage des résultats et catégories du catalogue recherchées, par marché choisi, pour améliorer le service ? Le texte libre, la ville et votre identifiant de compte ne sont pas conservés dans ces nouvelles statistiques ni appris par la mémoire commune. Ce choix est indépendant du comptage des pages. Le refus ne change ni les résultats, ni leur classement.</p>
      <p className="text-xs mt-1">État : {searchChoice === true ? "autorisées" : "refusées"}</p>
      <div className="flex flex-col sm:flex-row gap-2 mt-2">
        <button type="button" className="flex-1 rounded-xl bg-slate-700 text-white text-xs font-semibold py-2" onClick={() => { ecrireConsentementRecherche(false); setSearchChoice(choixMesureRecherche() ?? false); }}>Refuser les statistiques de recherche</button>
        <button type="button" className="flex-1 rounded-xl bg-slate-700 text-white text-xs font-semibold py-2" onClick={() => { ecrireConsentementRecherche(true); setSearchChoice(choixMesureRecherche() ?? false); }}>Accepter les statistiques de recherche</button>
      </div>
    </section>}
  </aside>;
}
