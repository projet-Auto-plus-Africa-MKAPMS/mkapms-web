/**
 * MKA.P-MS Investissement — accès Investisseur à MKA.P-MS AI.
 *
 * Passe uniquement par server/intelligences/routeur.ts (jamais provider.ts
 * directement, comme tout le reste de la plateforme). Le système ne reçoit
 * en contexte QUE les données déjà agrégées de CET investisseur — jamais une
 * requête libre sur la base, jamais les données d'un autre investisseur, un
 * secret MKA.P-MS ou une donnée Direction : le cloisonnement vient du
 * périmètre du prompt, pas d'une consigne qu'on demande au modèle de
 * respecter de bonne volonté.
 *
 * Ces données sont financières et personnelles : elles sont routées au niveau
 * « personnelle », jamais « publique ». Le contexte est minimisé (aucun
 * identifiant interne, dates au jour près). Quand aucun fournisseur n'est
 * habilité à ce niveau, l'investisseur reçoit ses propres données lues en
 * base, sans modèle externe.
 */
import { eq } from "drizzle-orm";
import { db } from "../db.js";
import { router } from "../intelligences/routeur.js";
import { investments, investorLedger, investorPayouts, investors } from "./schema.js";

export const CONFIDENTIALITE_INVESTISSEUR = "personnelle" as const;

export interface ResultatAssistantInvestisseur {
  ok: boolean;
  reponse: string;
  motif: string;
}

type Investissement = Pick<typeof investments.$inferSelect, "universeId" | "countryCode" | "status" | "startAt" | "endAt" | "pricingModel">;
type LigneLedger = Pick<typeof investorLedger.$inferSelect, "montantNet" | "statut">;
type Versement = Pick<typeof investorPayouts.$inferSelect, "montantNet" | "statut" | "datePrevue">;

const jour = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : null);

export function contexteMinimal(
  mesInvestissements: Investissement[],
  ledger: LigneLedger[],
  payouts: Versement[],
): string {
  const lignesInvestissements = mesInvestissements.map(
    (i) => `- Univers ${i.universeId}, pays ${i.countryCode}, statut ${i.status}, début ${jour(i.startAt) ?? "non défini"}, fin ${jour(i.endAt) ?? "non définie"}, modèle ${i.pricingModel}.`,
  );
  const totalNet = ledger.reduce((s, l) => s + Number(l.montantNet), 0);
  const enAttente = ledger.filter((l) => l.statut === "en_attente" || l.statut === "disponible").reduce((s, l) => s + Number(l.montantNet), 0);
  const prochainVersement = payouts.filter((p) => p.statut === "en_attente").sort((a, b) => a.datePrevue.getTime() - b.datePrevue.getTime())[0];

  return [
    "Investissements :",
    ...(lignesInvestissements.length ? lignesInvestissements : ["- Aucun investissement."]),
    `Total net cumulé : ${totalNet.toFixed(2)}.`,
    `Montant net en attente (non encore versé) : ${enAttente.toFixed(2)}.`,
    prochainVersement
      ? `Prochain versement prévu le ${jour(prochainVersement.datePrevue)} : ${prochainVersement.montantNet}.`
      : "Aucun versement en attente programmé.",
  ].join("\n");
}

export function reponseSansModele(contexte: string): string {
  return `L'assistant IA n'est pas habilité à traiter vos données financières personnelles. Voici vos données exactes :\n${contexte}`;
}

/**
 * Répond à une question en langage naturel d'un investisseur, à partir
 * exclusivement de ses propres données déjà agrégées. Ne révèle jamais rien
 * hors de ce périmètre : le contexte envoyé au modèle ne contient jamais
 * autre chose que les lignes de `contexteMinimal`.
 */
export async function poserQuestion(investorId: number, question: string): Promise<ResultatAssistantInvestisseur> {
  const [inv] = await db.select().from(investors).where(eq(investors.id, investorId)).limit(1);
  if (!inv) return { ok: false, reponse: "", motif: `Investisseur #${investorId} introuvable.` };

  const [mesInvestissements, ledger, payouts] = await Promise.all([
    db.select().from(investments).where(eq(investments.investorId, investorId)),
    db.select().from(investorLedger).where(eq(investorLedger.investorId, investorId)),
    db.select().from(investorPayouts).where(eq(investorPayouts.investorId, investorId)),
  ]);

  const contexte = contexteMinimal(mesInvestissements, ledger, payouts);

  const resultat = await router({
    capacite: "raisonnement",
    moteur: "investment",
    role: "user",
    confidentialite: CONFIDENTIALITE_INVESTISSEUR,
    systeme:
      "Tu es l'assistant MKA.P-MS AI de l'espace Investisseur. Réponds UNIQUEMENT à partir des données fournies ci-dessous, qui appartiennent exclusivement à cet investisseur. Ne révèle jamais de données d'un autre investisseur, aucun secret MKA.P-MS, aucune donnée Direction : tu ne les connais pas. Si l'information demandée n'apparaît pas dans le contexte, dis-le clairement plutôt que de deviner. Ne promets jamais un rendement futur.",
    message: `Contexte (données de cet investisseur uniquement) :\n${contexte}\n\nQuestion de l'investisseur : ${question}`,
  });

  if (!resultat.ok) {
    return { ok: true, reponse: reponseSansModele(contexte), motif: resultat.motif };
  }
  return { ok: true, reponse: resultat.texte, motif: "" };
}
