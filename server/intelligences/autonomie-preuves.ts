/** Diagnostic pur : ne déclenche jamais une sonde, un appel fournisseur ou une bascule. */
export function modeleLocalAtteste(status: string | undefined, succes24h: number): boolean {
  return status === "actif" && Number.isSafeInteger(succes24h) && succes24h > 0;
}

/** Le palier shadow est un réglage. Le journal historique "candidat" mêle
 *  observation et réponse client; il ne constitue pas un compteur de trafic servi.
 */
export function preuveTraficClient(configurations: readonly { candidat: string | null; part: number }[]) {
  const partLocaleConfiguree = Math.max(0, ...configurations.filter(c => c.candidat === "modele_local" && Number.isFinite(c.part) && c.part >= 0 && c.part <= 100).map(c => c.part));
  return {
    partLocaleConfiguree,
    partClientMesuree: null,
    detachementAtteste: false,
    motif: "Le journal actuel ne distingue pas la réponse client de l’observation shadow. Le palier configuré ne prouve pas le trafic servi ni l’absence de repli externe.",
  } as const;
}

/** Les comparaisons favorables doivent porter le candidat local et une
 *  paire de réponses réussies; une absence de réponse n'est jamais un accord.
 */
export function comparaisonLocaleAttestee(total: number, favorables: number): boolean {
  return Number.isSafeInteger(total) && total >= 30 && favorables === total;
}
