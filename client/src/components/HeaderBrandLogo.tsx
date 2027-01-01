/**
 * Présentation réservée aux en-têtes publics. Les trois PNG officiels
 * restent bit à bit inchangés (wordmark maître 2560×607).
 * Aucun emblème de visiteur n'est affiché pendant une session en cours
 * de vérification ; le nom de marque et sa place restent stables.
 */
import { useAuth } from "../lib/auth";
import { isMainInstalledPresentation } from "../lib/appVariant";
import "./HeaderBrandLogo.css";

export default function HeaderBrandLogo({testPrefix="header-logo"}:{testPrefix?:string}) {
  const {user,isSessionLoading}=useAuth();
  const variant=user?"closed":"open";
  const état=isSessionLoading?"loading":variant;
  const installed=isMainInstalledPresentation()&&new URLSearchParams(window.location.search).get("brand")!=="classic";
  const wordmark=<img src="/brand/wordmark.png" alt="MKA.P-MS" width={2560} height={607}
      className="mka-header-brand-wordmark select-none" decoding="async" draggable={false}
      data-testid={testPrefix+"-wordmark"}/>;
  return <span className="mka-header-brand" data-testid={testPrefix+"-brand"} data-brand-state={état} data-main-brand={installed?"clear":undefined} aria-busy={isSessionLoading}>
    <span className="mka-header-brand-emblem-slot">
      {!isSessionLoading && <img
        src={variant==="open"?"/logo-open.png":"/logo-closed.png"}
        alt={variant==="open"?"MKA.P-MS — logo officiel ouvert, visiteur":"MKA.P-MS — logo officiel fermé, membre"}
        width={variant==="open"?891:905} height={variant==="open"?260:268}
        data-testid={testPrefix+"-"+variant} draggable={false}
      />}
    </span>
    {installed?<span className="mka-header-app-wordmark-slot">{wordmark}</span>:wordmark}
  </span>;
}
