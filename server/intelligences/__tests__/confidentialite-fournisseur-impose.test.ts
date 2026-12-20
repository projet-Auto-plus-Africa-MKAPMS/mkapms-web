/**
 * Un fournisseur imposé (choix PDG, candidat shadow, repli) ne reçoit jamais
 * une donnée au-dessus de son plafond de confidentialité, et le contexte de
 * l'assistant Investisseur reste minimal.
 *
 * Lancement : `npx tsx server/intelligences/__tests__/confidentialite-fournisseur-impose.test.ts`
 */
import assert from "node:assert/strict";
import { appeler } from "../provider.js";
import { contexteMinimal, reponseSansModele } from "../../investment/assistant.js";

async function main() {
  let appelsReseau = 0;
  const fetchEspion = (async () => {
    appelsReseau++;
    return new Response("{}", { status: 500 });
  }) as typeof fetch;

  const base = { capacite: "ia_texte" as const, tache: "test", moteur: "investment", systeme: "test", message: "Bonjour" };

  for (const fournisseur of ["openai", "anthropic"]) {
    const r = await appeler({ ...base, confidentialite: "personnelle", fournisseurImpose: fournisseur }, fetchEspion);
    assert.equal(r.ok, false, `${fournisseur} refuse une donnée personnelle`);
    assert.match(r.motif, /refusée/, `${fournisseur} : motif de refus de confidentialité`);
  }
  for (const rang of ["repli", "candidat"] as const) {
    const r = await appeler({ ...base, confidentialite: "confidentielle", fournisseurImpose: "mistral", rang }, fetchEspion);
    assert.equal(r.ok, false, `mistral (${rang}) refuse une donnée confidentielle`);
  }
  assert.equal(appelsReseau, 0, "aucun appel réseau vers un fournisseur non habilité");

  const contexte = contexteMinimal(
    [{ universeId: "location_pro", countryCode: "FR", status: "ACTIVE", startAt: new Date("2026-01-02T10:11:12Z"), endAt: null, pricingModel: "fixed_price" }],
    [{ montantNet: "100.50", statut: "disponible" }, { montantNet: "50", statut: "verse" }],
    [{ montantNet: "100.50", statut: "en_attente", datePrevue: new Date("2026-02-01T08:00:00Z") }],
  );
  assert.ok(!/#\d/.test(contexte), "aucun identifiant interne dans le contexte");
  assert.ok(!/T\d{2}:\d{2}/.test(contexte), "dates au jour près, sans heure");
  assert.match(contexte, /Total net cumulé : 150\.50\./);
  assert.match(contexte, /Prochain versement prévu le 2026-02-01 : 100\.50\./);
  assert.ok(reponseSansModele(contexte).endsWith(contexte), "repli sans modèle : données de l'investisseur uniquement");

  console.log("confidentialite-fournisseur-impose : OK");
}

main().catch((e) => {
  console.error("ÉCHEC :", e);
  process.exitCode = 1;
});
