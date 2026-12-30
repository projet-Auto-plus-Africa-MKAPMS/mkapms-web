/** Métadonnées strictement bornées : aucune demande, aucun secret, aucun message brut. */
export type CauseEchecEchange =
  | "configuration" | "politique" | "route_indisponible"
  | "fournisseur_refuse" | "reponse_inutilisable" | "non_verifie";

export function causeDecision(verdict: string): CauseEchecEchange {
  if (verdict === "aucun_fournisseur") return "route_indisponible";
  if (["refus_confidentialite", "refus_capacite", "refus_pays"].includes(verdict)) return "politique";
  return "non_verifie";
}

const DETAILS: Record<CauseEchecEchange, string> = {
  configuration: "La configuration de la route sélectionnée empêche l’appel. Vérifier les accès sans exposer de secret.",
  politique: "Appel refusé par un contrôle d’autorisation ou de politique. Vérifier la règle applicable, sans l’assouplir automatiquement.",
  route_indisponible: "Aucune route n’a pu être utilisée. Examiner les décisions et l’état du registre de fournisseurs.",
  fournisseur_refuse: "Le fournisseur a renvoyé un refus HTTP. Examiner le code technique et les droits ou quotas du projet.",
  reponse_inutilisable: "Le fournisseur a répondu sans contenu utilisable. Examiner le diagnostic technique de cet échange.",
  non_verifie: "Cause non vérifiée. Consulter le diagnostic de l’échange concerné avant toute correction.",
};

export function descriptionEchecEchange(cause: unknown): string {
  const valid = typeof cause === "string" && Object.prototype.hasOwnProperty.call(DETAILS, cause);
  return "Un échange Intelligence n’a pas abouti. " + DETAILS[valid ? cause as CauseEchecEchange : "non_verifie"];
}

/** Les capacités vision et texte d’un même fournisseur ne sont pas deux routes texte.
 * Le registre atteste une configuration passée, pas un succès de modèle récent.
 * Dégradé signifie ici disponibilité non confirmée (aucune sonde payante).
 */
export function etatConfigurationPublique(etats: readonly {code:string;capability:string;status:string;wireStatus?:string}[]): "degraded" | "unavailable" {
  const routes = new Set(etats.filter(s => s.capability === "ia_texte" &&
    s.wireStatus === "CONNECTED_AND_TESTED" && (s.status === "actif" || s.status === "configure")).map(s => s.code));
  return routes.size > 0 ? "degraded" : "unavailable";
}
