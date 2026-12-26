/**
 * Connexion client au Moteur de Redirection MKA.P-MS.
 *
 * <SmartLink redirKey="bouton_x" fallback="/chemin-par-defaut"> résout la
 * destination via le moteur de redirection (règle configurée par le PDG). Si
 * aucune règle active n'existe, on utilise `fallback` : le bouton fonctionne
 * donc TOUJOURS, même sans règle. Cela permet de ne plus câbler les
 * redirections en dur tout en évitant tout risque de lien mort.
 */
import { forwardRef } from "react";
import { Link } from "react-router-dom";
import { trpc } from "./trpc";

export function useResolvedTarget(redirKey: string, fallback: string) {
  const { data } = trpc.redirectionEngine.peek.useQuery(
    { key: redirKey },
    { staleTime: 60_000, retry: false },
  );
  const target = data?.matched && data.target ? data.target : fallback;
  const external = data?.matched ? !!data.external : /^https?:\/\//.test(fallback);
  return { target, external };
}

interface SmartLinkProps {
  redirKey: string;
  fallback: string;
  className?: string;
  children: React.ReactNode;
  onClick?: () => void;
  /** Optional presentation guard for explicitly public navigation. */
  allowTarget?: (target: string, external: boolean) => boolean;
  "aria-label"?: string;
  title?: string;
}

export const SmartLink = forwardRef<HTMLAnchorElement, SmartLinkProps>(
  ({ redirKey, fallback, className, children, onClick, allowTarget, "aria-label": ariaLabel, title }, ref) => {
    const resolved = useResolvedTarget(redirKey, fallback);
    // Keep the existing motor/reporting; an unsafe override of this specific
    // link falls back to its approved and operational destination.
    const { target, external } = allowTarget && !allowTarget(resolved.target,resolved.external)
      ? {target:fallback,external:/^https?:\/\//.test(fallback)} : resolved;
    const report = trpc.redirectionEngine.reportOutcome.useMutation();
    // Journalise la source du clic → destination réelle (§5). Best-effort :
    // n'empêche jamais la navigation.
    function handleClick() {
      try {
        report.mutate({
          key: redirKey,
          source: typeof window !== "undefined" ? window.location.pathname : undefined,
          outcome: "navigated",
          resolvedTo: target,
        });
      } catch { /* supervision best-effort */ }
      onClick?.();
    }
    if (external) {
      return (
        <a ref={ref} href={target} target="_blank" rel="noreferrer" className={className} aria-label={ariaLabel} title={title} onClick={handleClick}>
          {children}
        </a>
      );
    }
    return (
      <Link ref={ref} to={target} className={className} aria-label={ariaLabel} title={title} onClick={handleClick}>
        {children}
      </Link>
    );
  },
);
SmartLink.displayName = "SmartLink";

/**
 * Destinations dynamiques (fiche véhicule, ville, pièce…) : leur URL dépend de
 * l'objet, aucune règle fixe ne peut donc la remplacer sans casser le lien. Le
 * moteur ne résout pas la cible mais observe le parcours : c'est ce qui lui
 * permet de repérer les pages produit et géographiques cassées.
 */
export function useReportNavigation() {
  const report = trpc.redirectionEngine.reportOutcome.useMutation();
  return (key: string, resolvedTo: string) => {
    try {
      report.mutate({
        key,
        source: typeof window !== "undefined" ? window.location.pathname : undefined,
        outcome: "navigated",
        resolvedTo,
      });
    } catch { /* supervision best-effort */ }
  };
}
