/**
 * Conversation ouverte : le côté public et les comptes clients de /intelligence
 * obtiennent le raisonnement sans permission de rôle, et seulement lui.
 *
 * Lancement : `npx tsx server/intelligences/__tests__/conversation-ouverte.test.ts`
 */
import assert from "node:assert/strict";
import { roleDispense, type DemandeCapacite } from "../routeur.js";
import { executerAvecOutils, type JournaliserFn, type RouterFn } from "../outils/boucle.js";
import { alimenteMemoireEntreprise, visibilitesConnaissancePour } from "../service.js";

const JOURNAL_MUET: JournaliserFn = async () => {};

async function main() {
  assert.equal(roleDispense({ capacite: "raisonnement", conversationOuverte: true }), true);
  assert.equal(roleDispense({ capacite: "raisonnement", conversationOuverte: false }), false);
  assert.equal(roleDispense({ capacite: "raisonnement" }), false);
  assert.equal(roleDispense({ capacite: "code", conversationOuverte: true }), false);
  assert.equal(roleDispense({ capacite: "image", conversationOuverte: true }), false);

  const recues: DemandeCapacite[] = [];
  const routeur: RouterFn = async (d) => {
    recues.push(d);
    return {
      capacite: d.capacite, ok: true, texte: "Bonjour.", fournisseur: "test", modele: "test", motif: "", motifPublic: "",
      repli: "", jetonsEntree: 1, jetonsSortie: 1, dureeMs: 1, tentatives: [], appelsOutils: [],
    };
  };
  for (const ouverte of [true, false, undefined]) {
    const res = await executerAvecOutils(
      { moteur: "intelligences", role: "user", systeme: "test", message: "bonjour", outilsProposes: [], conversationOuverte: ouverte },
      routeur, undefined, JOURNAL_MUET,
    );
    assert.equal(res.ok, true);
    assert.equal(recues.at(-1)?.capacite, "raisonnement");
    assert.equal(recues.at(-1)?.conversationOuverte, ouverte);
    assert.equal(recues.at(-1)?.role, "user");
  }
  // Séparation des mémoires : rien de la mémoire PDG pour un autre compte, et inversement.
  assert.deepEqual(visibilitesConnaissancePour("super_admin"), ["interne", "pdg_uniquement"]);
  for (const role of ["admin", "employee"]) assert.deepEqual(visibilitesConnaissancePour(role), ["interne"], role);
  for (const role of ["pro", "garage", "society", "user", "investisseur", null, undefined]) {
    assert.deepEqual(visibilitesConnaissancePour(role), [], String(role));
  }
  for (const role of ["admin", "employee", "pro", "garage", "user", null, undefined]) {
    assert.equal(alimenteMemoireEntreprise(role), false, String(role));
  }
  assert.equal(alimenteMemoireEntreprise("super_admin"), true);
  console.log("conversation-ouverte : OK");
}

main().catch((e) => { console.error(e); process.exit(1); });
