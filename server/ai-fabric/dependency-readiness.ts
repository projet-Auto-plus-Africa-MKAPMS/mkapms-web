/** Dependency reporting: configured credentials are not proof of an interchangeable service.
 * This module is deliberately pure: no provider calls, environment reads or mutations.
 */
export interface DependencyCandidate {
  code: string;
  label: string;
  capability: string;
  status: string;
  missingEnv: string[];
  wireStatus?: string;
  confidentialityMax: string;
  switchingNote: string | null;
}

export type DependencyVerdict = "remplacable" | "fournisseur_unique" | "couverture_partielle" | "aucun_fournisseur";

/** Explicit native adapters outside the model router. These are known contracts,
 * not evidence of present-day provider health. Scope-specific voice (PDG),
 * browser speech, unimplemented alternatives and external keys are deliberately
 * not interchangeable with a generic server capability.
 */
const NATIVE_ADAPTERS: Readonly<Record<string, string>> = {
  postgres: "base_donnees", // server/db.ts
  railway: "hebergement", // current environment; no automatic infrastructure failover
  stripe: "paiement", // signed webhook + checkout preflight
  smtp_prive: "email", // server/services/email.ts (when selected)
  resend: "email", // server/services/transactional-mail.ts (when selected)
  analytique_interne: "analytique", // built-in audience engine
};

const LEVELS = ["publique", "interne", "personnelle", "confidentielle"] as const;
const isConfigured = (s: DependencyCandidate) =>
  (s.status === "actif" || s.status === "configure") && s.missingEnv.length === 0;
const isModelAdapter = (s: DependencyCandidate) =>
  s.wireStatus === "CONNECTED_AND_TESTED" && ["ia_texte", "ia_vision"].includes(s.capability);
const isNativeAdapter = (s: DependencyCandidate) =>
  s.wireStatus === undefined && NATIVE_ADAPTERS[s.code] === s.capability;

/** Coverage is structural, not a live health check. Only real, configured
 * adapters enter the count; a partial privacy overlap does not remove a risk.
 */
export function assessDependency(capability: string, states: readonly DependencyCandidate[]): {
  verdict: DependencyVerdict;
  disponibles: string[];
  configurables: string[];
  detail: string;
} {
  const pour = states.filter(s => s.capability === capability);
  const known = pour.filter(s => (isModelAdapter(s) || isNativeAdapter(s)) && isConfigured(s));
  const distinct = [...new Map(known.map(s => [s.code, s])).values()];
  const disponibles = distinct.map(s => s.label);
  const configurables = pour.filter(s => !distinct.some(d => d.code === s.code)).map(s => s.label);
  const caveat = "Configuration et adaptateurs recensés ; ni disponibilité instantanée, ni coût, ni accès au modèle garantis.";
  if (!distinct.length) {
    return {
      disponibles, configurables, verdict: "aucun_fournisseur",
      detail: pour.length
        ? "Aucune alternative générale attestée par le registre : accès, câblage, périmètre ou autorisation à vérifier. Les fonctions natives à portée spécifique ne sont pas déclarées indisponibles pour autant."
        : "Aucun fournisseur recensé pour cette capacité.",
    };
  }
  if (distinct.length === 1) {
    return { disponibles, configurables, verdict: "fournisseur_unique",
      detail: `Un raccordement recensé (${distinct[0].label}). ${distinct[0].switchingNote ?? ""} ${caveat}`.trim() };
  }
  // Multiple native integrations do not imply an automatic migration/failover.
  const indexes = distinct.map(s => LEVELS.findIndex(level => level === s.confidentialityMax));
  // Preserve the scope of all known model adapters, including a temporarily
  // unconfigured confidential adapter: two lower-scope providers cannot replace it.
  const maximum = Math.max(...pour.filter(isModelAdapter).map(s => LEVELS.findIndex(level => level === s.confidentialityMax)), ...indexes);
  const overlap = [...indexes].sort((a,b) => b-a)[1] ?? -1;
  if (!distinct.every(isModelAdapter) || overlap < 0 || overlap < maximum) {
    const scope = overlap >= 0 ? ` Plafond commun à au moins deux adaptateurs : ${LEVELS[overlap]}.` : "";
    return { disponibles, configurables, verdict: "couverture_partielle",
      detail: `${distinct.length} raccordements recensés, mais pas de remplacement intégral prouvé pour tous les périmètres.${scope} ${caveat}` };
  }
  return { disponibles, configurables, verdict: "remplacable",
    detail: `${distinct.length} adaptateurs routables et configurés ; au moins deux couvrent la confidentialité ${LEVELS[overlap]}. Les fonctions et modèles particuliers restent soumis à leurs contrôles et essais. ${caveat}` };
}
