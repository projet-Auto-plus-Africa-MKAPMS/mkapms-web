import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { BarChart3, CheckCircle2, LockKeyhole, Search, ShieldCheck, ChevronUp } from "lucide-react";
import { choixAudience, choixMesureRecherche, COOKIE_CONSENT_EVENT, ecrireConsentement, ecrireConsentementRecherche } from "../lib/consentementCookies";
import { useInterfaceLanguage } from "../lib/interfaceLanguage";
import "./AudienceConsent.css";

type Choix = { analytics: boolean; search: boolean };
const lecture = () => ({ analytics: choixAudience(), search: choixMesureRecherche() });
const toutRefuser = { analytics: false, search: false };
const toutAccepter = { analytics: true, search: true };

/** Les deux finalités facultatives correspondent exactement aux deux contrôles serveur.
 * Ni une préférence distante du compte ni la fermeture du panneau ne valent consentement. */
export function AudienceConsent({ inline = false, onSaved }: { inline?: boolean; onSaved?: (choix: Choix) => void }) {
  const id = useId();
  const en = useInterfaceLanguage() === "en";
  const [stored, setStored] = useState(lecture);
  const [draft, setDraft] = useState<Choix>(() => ({ analytics: stored.analytics === true, search: stored.search === true }));
  const [reduced, setReduced] = useState(false);
  const [details, setDetails] = useState(inline);
  const dialog = useRef<HTMLDialogElement>(null);
  const initialOpen = !inline && !reduced && (stored.analytics === null || stored.search === null);
  useLayoutEffect(() => {
    if (!initialOpen) return;
    const el = dialog.current;
    if (!el) return;
    if (!el.open) el.showModal();
    return () => { if (el.open) el.close(); };
  }, [initialOpen]);
  const [status, setStatus] = useState<"saved" | "unavailable" | null>(null);
  useEffect(() => {
    const refresh = () => {
      const current = lecture();
      setStored(current);
      setDraft({ analytics: current.analytics === true, search: current.search === true });
    };
    window.addEventListener(COOKIE_CONSENT_EVENT, refresh);
    window.addEventListener("focus", refresh);
    return () => { window.removeEventListener(COOKIE_CONSENT_EVENT, refresh); window.removeEventListener("focus", refresh); };
  }, []);
  const save = (next: Choix) => {
    ecrireConsentement({ analytics: next.analytics, marketing: false });
    ecrireConsentementRecherche(next.search);
    const current = lecture();
    setStored(current);
    const applied = { analytics: current.analytics === true, search: current.search === true };
    setDraft(applied);
    const saved = current.analytics === next.analytics && current.search === next.search;
    setStatus(saved ? "saved" : "unavailable");
    if (saved) onSaved?.(applied);
    // Si le navigateur refuse l'écriture, ne pas bloquer la navigation ni annoncer un succès.
    if (!saved) setReduced(true);
  };
  if (!inline && stored.analytics !== null && stored.search !== null) return null;
  if (!inline && reduced) return <button type="button" className="mka-consent-reopen" onClick={() => setReduced(false)} aria-expanded={false}>
    <ShieldCheck size={18} aria-hidden="true"/>{status === "unavailable" ? (en ? "Choices not saved — review" : "Choix non enregistrés — vérifier") : (en ? "Privacy choices" : "Mes choix de confidentialité")}<ChevronUp size={18} aria-hidden="true"/>
  </button>;

  const categories = [
    { key: "essential", icon: LockKeyhole, title: en ? "Essential cookies and storage" : "Cookies et stockage indispensables", description: en ? "Sign-in, security, language, country, currency and settings needed for the requested service." : "Connexion, sécurité, langue, pays, devise et réglages nécessaires au service demandé." },
    { key: "analytics", icon: BarChart3, title: en ? "Audience measurement" : "Mesure d’audience", description: en ? "Public page visits, duration, device type and referral category. Linked to your account when signed in." : "Visites de pages publiques, durée, type d’appareil et catégorie de provenance. Rattachées à votre compte si connecté." },
    { key: "search", icon: Search, title: en ? "Search statistics" : "Statistiques de recherche", description: en ? "Count catalogue categories, markets and results. No free text, city or account ID retained." : "Comptage des catégories du catalogue, marchés et résultats, sans texte libre, ville ni identifiant de compte." },
  ] as const;

  const expanded = inline || details;
  const content = <>
    <div className="mka-consent-scroll">
      <header className="mka-consent-header">
        <div className="mka-consent-icon"><ShieldCheck size={27} aria-hidden="true"/></div>
        <div className="mka-consent-heading">
          <p className="mka-consent-kicker">MKA.P-MS · {en ? "Privacy centre" : "Centre de confidentialité"}</p>
          <h2 id={id+"-title"}>{en ? "Your privacy, your choice" : "Votre vie privée, votre choix"}</h2>
        </div>

      </header>
      <p className="mka-consent-intro">{expanded ? (en ? "Essential storage keeps our services working. With your permission, we measure visits and improve search. Each optional purpose is independent. Refusing does not limit access." : "Le stockage indispensable permet nos services. Avec votre accord, nous mesurons les visites et améliorons la recherche. Chaque option est indépendante. Refuser ne limite pas votre accès.") : (en ? "Essential cookies keep our services working. Visits and search statistics require your permission. Refusing does not limit access." : "Les cookies indispensables permettent nos services. Mesure des visites et statistiques de recherche avec votre accord. Refuser ne limite pas l’accès.")}{" "}
        <Link to={inline ? "/confidentialite" : "/confidentialite#choix-confidentialite"}>{en ? "Privacy policy" : "Politique de confidentialité"}</Link>.
      </p>
      {expanded && <><fieldset className="mka-consent-categories">
        <legend className="mka-consent-legend">{en ? "Your 2 optional choices" : "Vos 2 choix facultatifs"}</legend>
        {categories.map(({ key, icon: Icon, title, description }) => {
          const essential = key === "essential";
          return <label key={key} className="mka-consent-category" htmlFor={id + key}>
            <Icon size={20} aria-hidden="true"/>
            <span className="mka-consent-category-text">
              <strong>{title}</strong>
              <span id={id + key + "-detail"}>{description}</span>
            </span>
            <span className="mka-consent-choice">
              <input id={id + key} type="checkbox" checked={essential || draft[key]} disabled={essential} aria-label={title} aria-describedby={id + key + "-detail"} onChange={event => {
                if (essential) return;
                setStatus(null);
                setDraft(previous => ({ ...previous, [key]: event.target.checked }));
              }}/>
              <span>{essential ? (en ? "Always active" : "Toujours actifs") : (en ? "Optional" : "Facultatif")}</span>
            </span>
          </label>;
        })}
      </fieldset>
      <p className="mka-consent-note"><CheckCircle2 size={16} aria-hidden="true"/>{en ? "No advertising tracking cookies are in use. Your choices are retained on this browser for 180 days and can be changed at any time in the privacy policy." : "Aucun cookie publicitaire n’est utilisé. Vos choix sont conservés dans ce navigateur pendant 180 jours, modifiables à tout moment depuis la politique de confidentialité."}</p>
      </>}
    </div>
    <div className="mka-consent-actions">
      {expanded ? <button type="button" className="mka-consent-action mka-consent-save" onClick={() => save(draft)}>{en ? "Save preferences" : "Enregistrer mes préférences"}</button> : <button type="button" className="mka-consent-action mka-consent-save" aria-expanded={false} onClick={() => setDetails(true)}>{en ? "Manage preferences" : "Gérer mes préférences"}</button>}
      <button type="button" className="mka-consent-action" onClick={() => save(toutRefuser)}>{en ? "Reject all optional cookies" : "Tout refuser"}</button>
      <button type="button" className="mka-consent-action" onClick={() => save(toutAccepter)}>{en ? "Accept all" : "Tout accepter"}</button>
      {inline && status && <p role="status" className="mka-consent-status">{status === "saved" ? (en ? "Your choices have been saved on this browser." : "Vos choix ont été enregistrés sur ce navigateur.") : (en ? "This browser did not save all your choices. Check your browser settings." : "Ce navigateur n’a pas enregistré tous vos choix. Vérifiez ses paramètres.")}</p>}
    </div>
  </>;
  if (inline) return <aside id="choix-confidentialite" data-audience-entry="inline" aria-labelledby={id+"-title"} className="mka-consent mka-consent-inline">{content}</aside>;
  return <dialog ref={dialog} onCancel={e=>e.preventDefault()} data-audience-entry="initial" data-consent-details={expanded ? "true" : "false"} aria-labelledby={id+"-title"} className="mka-consent mka-consent-panel">{content}</dialog>;
}
