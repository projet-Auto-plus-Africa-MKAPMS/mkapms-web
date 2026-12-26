/** Statuts métier de prospection. Contrat partagé pour événements et moteur. */
export const OUTREACH_STATUSES = [
  "identifie",
  "contacte",
  "reponse_recue",
  "a_verifier",
  "qualifie",
  "pilote",
  "actif",
  "suspendu",
  "refuse",
  "non_livre",
  "dossier_incomplet",
] as const;
export type OutreachStatus = (typeof OUTREACH_STATUSES)[number];
