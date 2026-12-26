/** Choix fermés : le signalement ne transmet aucun texte libre ou fichier. */
export const AI_REPORT_REASONS=["offensant","dangereux","trompeur","confidentialite","autre"] as const;
export type AiReportReason=typeof AI_REPORT_REASONS[number];
export const AI_REPORT_LABELS:Record<AiReportReason,string>={offensant:"Contenu offensant ou discriminatoire",dangereux:"Contenu dangereux ou inapproprié",trompeur:"Information trompeuse",confidentialite:"Atteinte à la confidentialité",autre:"Autre problème de contenu"};
