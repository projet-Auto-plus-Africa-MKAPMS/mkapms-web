/**
 * Connexion client au Moteur de boutons MKA.P-MS.
 *
 * <BoutonMoteur code="garage_reception_devis"> ne décide pas de ce qu'il fait :
 * il demande son action au moteur. Selon la réponse :
 *
 *  - `navigation` : lien vers la destination donnée par le moteur (elle-même
 *    résolue par le Moteur de Redirection, donc modifiable par le PDG) ;
 *  - `appel` / `email` : lien `tel:` / `mailto:` construit sur le contact
 *    fourni par l'écran ;
 *  - `non_branchee` : le bouton reste inactif et AFFICHE ce qui manque. Pas de
 *    faux succès, pas de bouton muet.
 *
 * Chaque clic est signalé au moteur : un bouton qui mène au vide devient
 * visible côté direction sans qu'on ait besoin de le tester à la main.
 */
import { useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { trpc } from "./trpc";

interface BoutonMoteurProps {
  code: string;
  className?: string;
  children: ReactNode;
  /** Numéro à composer pour une action `appel`. */
  telephone?: string;
  /** Adresse à ouvrir pour une action `email`. */
  email?: string;
  /** Paramètres ajoutés à la destination d'une action `navigation`. */
  query?: Record<string, string>;
  /** Exécution locale d'une action `document` ou `formulaire`. */
  onExecuter?: () => void | false | Promise<unknown>;
  /** Motif d'indisponibilité : le bouton reste déclaré au moteur mais n'exécute rien. */
  desactive?: string;
  /** Affichage compact : les erreurs restent visibles sans élargir une barre de recherche. */
  compact?: boolean;
}

function avecQuery(cible: string, query?: Record<string, string>): string {
  if (!query || Object.keys(query).length === 0) return cible;
  const params = new URLSearchParams(query).toString();
  return cible.includes("?") ? `${cible}&${params}` : `${cible}?${params}`;
}

export function BoutonMoteur({
  code,
  className,
  children,
  telephone,
  email,
  query,
  onExecuter,
  desactive,
  compact = false,
}: BoutonMoteurProps) {
  const { data: action, error: resolutionError, refetch } = trpc.buttonEngine.resoudre.useQuery(
    { code },
    { staleTime: 60_000, retry: false },
  );
  const signaler = trpc.buttonEngine.signaler.useMutation();
  const [manque, setManque] = useState("");
  const [pending, setPending] = useState(false);
  const executing = useRef(false);

  function tracer(resolvedTo: string, outcome: "navigated" | "not_found" | "error" = "navigated", error?: string) {
    try {
      signaler.mutate({
        code,
        source: typeof window !== "undefined" ? window.location.pathname : undefined,
        outcome,
        resolvedTo,
        error,
      });
    } catch {
      /* supervision best-effort : ne bloque jamais l'action */
    }
  }

  if (resolutionError) {
    return <><button type="button" className={className} onClick={() => void refetch()} aria-label={compact ? "Réessayer l’assistant" : undefined} title={compact ? "Action indisponible, réessayer" : undefined}>{children}{!compact && " — Réessayer"}</button>
      <p role="alert" className={compact ? "mka-compact-motor-message text-red-700" : "text-sm text-red-600"}>Action indisponible. Réessayez dans quelques instants.</p></>;
  }
  if (desactive) {
    return <button type="button" className={className} disabled title={desactive}>{children}</button>;
  }

  // Tant que le moteur n'a pas répondu, le bouton reste présent mais inactif :
  // il ne peut pas inventer une action à sa place.
  if (!action) {
    return (
      <button type="button" className={className} disabled>
        {children}
      </button>
    );
  }

  if (action.genre === "navigation" && action.cible && !action.cibleCassee) {
    const cible = avecQuery(action.cible, query);
    return (
      <Link to={cible} className={className} onClick={() => tracer(cible)}>
        {children}
      </Link>
    );
  }

  if (action.genre === "appel" && telephone) {
    const cible = `tel:${telephone.replace(/\s/g, "")}`;
    return (
      <a href={cible} className={className} onClick={() => tracer(cible)}>
        {children}
      </a>
    );
  }

  if (action.genre === "email" && email) {
    const cible = `mailto:${email}`;
    return (
      <a href={cible} className={className} onClick={() => tracer(cible)}>
        {children}
      </a>
    );
  }

  if ((action.genre === "document" || action.genre === "formulaire") && onExecuter) {
    const trace = action.cible ?? action.genre;
    return <>
      <button type="button" className={className} disabled={pending} aria-busy={pending}
        onClick={async () => {
          if (executing.current) return;
          executing.current = true;
          setPending(true);
          setManque("");
          try {
            const result = await onExecuter();
            if (result !== false) tracer(trace);
          } catch (err) {
            const message = err instanceof Error ? err.message : "L'action a échoué. Réessayez.";
            tracer(trace, "error", message);
            setManque(message);
          } finally {
            executing.current = false;
            setPending(false);
          }
        }}>{children}</button>
      {manque && <p role="alert" className={compact ? "mka-compact-motor-message text-red-700" : "mt-2 text-sm text-red-600"}>{manque}</p>}
    </>;
  }

  // Action déclarée que rien n'exécute encore, ou destination cassée : on le
  // dit, et le moteur en garde la trace.
  const raison =
    action.cibleCassee && action.cible
      ? `Destination « ${action.cible} » introuvable : le Moteur de boutons l'a signalée à la direction.`
      : action.manque ??
        "Cette action n'est pas encore exécutable : le moteur ne connaît pas de traitement pour ce bouton.";

  return (
    <>
      <button
        type="button"
        className={className}
        onClick={() => {
          tracer(action.cible ?? code, "not_found");
          setManque(raison);
        }}
      >
        {children}
      </button>
      {manque && (
        <p role="alert" className={compact ? "mka-compact-motor-message text-amber-800" : "mt-2 rounded-lg bg-amber-50 border border-amber-200 p-2 text-[10px] text-amber-800"}>
          {manque}
        </p>
      )}
    </>
  );
}
