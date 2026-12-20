/**
 * Conversation ouverte : le côté public et les comptes clients de /intelligence
 * obtiennent le raisonnement sans permission de rôle, et seulement lui.
 *
 * Lancement : `npx tsx server/intelligences/__tests__/conversation-ouverte.test.ts`
 */
import assert from "node:assert/strict";
import { roleDispense, type DemandeCapacite } from "../routeur.js";
import { executerAvecOutils, type JournaliserFn, type RouterFn } from "../outils/boucle.js";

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
  console.log("conversation-ouverte : OK");
}

main().catch((e) => { console.error(e); process.exit(1); });
