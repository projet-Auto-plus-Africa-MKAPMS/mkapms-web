/**
 * Contexte de l'assistant Investisseur : minimal, classé « personnelle »,
 * jamais « publique ». La capacité `raisonnement` plafonne à « interne » :
 * le routeur refuse donc cet appel avant tout fournisseur (principal, repli
 * ou candidat), et l'investisseur reçoit ses propres données sans modèle.
 *
 * Lancement : `npx tsx server/investment/__tests__/assistant-contexte.test.ts`
 */
import assert from "node:assert/strict";
import { CONFIDENTIALITE_INVESTISSEUR, contexteMinimal, reponseSansModele } from "../assistant.js";
import { CAPACITES } from "../../intelligences/capacites.js";

const NIVEAUX = ["publique", "interne", "personnelle", "confidentielle"];

const raisonnement = CAPACITES.find((c) => c.code === "raisonnement");
assert.ok(raisonnement, "capacité raisonnement présente");
assert.notEqual(CONFIDENTIALITE_INVESTISSEUR, "publique");
assert.ok(
  NIVEAUX.indexOf(CONFIDENTIALITE_INVESTISSEUR) > NIVEAUX.indexOf(raisonnement.confidentialiteMax),
  "tant que raisonnement plafonne sous « personnelle », aucun fournisseur ne reçoit ces données",
);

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

console.log("assistant-contexte : OK");
