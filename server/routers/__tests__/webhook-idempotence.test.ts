/**
 * Idempotence de la confirmation de paiement (demande explicite : Stripe
 * redélivre parfois le même événement checkout.session.completed — retry
 * réseau, rejeu manuel depuis le dashboard). Sans garde, une redélivrance
 * ajouterait une étape en double dans l'historique du dossier carte grise,
 * ou renotifierait le client sur une caution déjà payée. Ce test appelle
 * directement les fonctions de confirmation exportées par
 * server/stripeWebhook.ts (jamais une signature Stripe simulée — aucun test
 * de ce dépôt ne le fait, convention déjà en place) et prouve qu'un second
 * appel identique n'a plus aucun effet observable. Base de données réelle.
 *
 * Lancement : `npx tsx server/routers/__tests__/webhook-idempotence.test.ts`
 */
import assert from "node:assert/strict";
import { eq, inArray } from "drizzle-orm";
import { db } from "../../db.js";
import { users, rentalApplications, payments, loyaltyAccounts, loyaltyTransactions } from "../../schema.js";
import { cgDossiers, cgEtapes } from "../../modules/cartegrise.js";
import { confirmerPaiementCarteGrise, confirmerCautionLocation, handleStripeWebhook } from "../../stripeWebhook.js";

let ok = 0;
let total = 0;
function verif(nom: string, condition: boolean) {
  total++;
  if (condition) ok++;
  else console.error(`ÉCHEC : ${nom}`);
  assert.ok(condition, nom);
}

const CLIENT = 900993;
const PREFIX = "TEST-WEBHOOKIDEMP-";

async function nettoyer() {
  const dossiers = await db.select({ id: cgDossiers.id }).from(cgDossiers).where(eq(cgDossiers.clientId, CLIENT));
  const ids = dossiers.map((d) => d.id);
  if (ids.length) {
    await db.delete(cgEtapes).where(inArray(cgEtapes.dossierId, ids));
    await db.delete(cgDossiers).where(inArray(cgDossiers.id, ids));
  }
  await db.delete(rentalApplications).where(eq(rentalApplications.userId, CLIENT));
  await db.delete(loyaltyTransactions).where(eq(loyaltyTransactions.userId, CLIENT));
  await db.delete(loyaltyAccounts).where(eq(loyaltyAccounts.userId, CLIENT));
  await db.delete(payments).where(eq(payments.userId, CLIENT));
  await db.delete(users).where(eq(users.id, CLIENT));
}

async function main() {
  await nettoyer();
  await db.insert(users).values({ id: CLIENT, email: "client-test-webhookidemp@mkapms.local", name: "Client WebhookIdemp Test" });

  // ── 1. Carte grise : premier appel confirme réellement, second appel (redélivrance) ne fait plus rien ──
  const [dossier] = await db.insert(cgDossiers).values({ clientId: CLIENT, reference: `${PREFIX}CG1`, type: "autre", status: "accepte", montantTaxe: "0.00", montantPrestation: "19.90" }).returning();
  const premierAppel = await confirmerPaiementCarteGrise(dossier.id, CLIENT);
  verif("1. le premier appel confirme réellement le paiement (retour true)", premierAppel === true);
  const [apresPremier] = await db.select().from(cgDossiers).where(eq(cgDossiers.id, dossier.id)).limit(1);
  verif("1. le dossier passe bien à en_traitement", apresPremier.status === "en_traitement");
  const etapesApresPremier = await db.select().from(cgEtapes).where(eq(cgEtapes.dossierId, dossier.id));
  verif("1. exactement une étape de paiement est créée", etapesApresPremier.length === 1);

  const secondAppel = await confirmerPaiementCarteGrise(dossier.id, CLIENT);
  verif("2. une redélivrance Stripe du même événement ne confirme plus rien (retour false)", secondAppel === false);
  const etapesApresSecond = await db.select().from(cgEtapes).where(eq(cgEtapes.dossierId, dossier.id));
  verif("2. aucune étape en double n'a été créée par la redélivrance", etapesApresSecond.length === 1);

  // ── 3. Caution location : même garantie ──
  const [candidature] = await db.insert(rentalApplications).values({ token: `${PREFIX}tok1`, userId: CLIENT, applicantType: "individual", status: "approved", depositAmount: "500", depositCurrency: "EUR" }).returning();
  const premierAppelCaution = await confirmerCautionLocation(candidature.id, CLIENT);
  verif("3. le premier appel confirme réellement la caution (retour true)", premierAppelCaution === true);
  const [apresPremierCaution] = await db.select().from(rentalApplications).where(eq(rentalApplications.id, candidature.id)).limit(1);
  verif("3. la candidature passe bien à paid avec depositPaid=true", apresPremierCaution.status === "paid" && apresPremierCaution.depositPaid === true);

  const secondAppelCaution = await confirmerCautionLocation(candidature.id, CLIENT);
  verif("4. une redélivrance Stripe du même événement ne confirme plus rien (retour false)", secondAppelCaution === false);

  // ── 5. checkout.session.completed : une redélivrance Stripe (retry réseau, rejeu manuel
  // depuis le dashboard) ne doit pas réattribuer les points fidélité une seconde fois. ──
  const [paiement] = await db
    .insert(payments)
    .values({ userId: CLIENT, type: "vehicle_boost", amount: "42.00", currency: "EUR", status: "pending" })
    .returning();
  const fauxEvenement = {
    id: `evt_${PREFIX}1`,
    type: "checkout.session.completed",
    data: {
      object: {
        id: `cs_${PREFIX}1`,
        mode: "payment",
        payment_intent: `pi_${PREFIX}1`,
        amount_total: 4200,
        currency: "eur",
        customer: null,
        metadata: { payment_id: String(paiement.id), user_id: String(CLIENT), payment_kind: "garage_prestation" },
      },
    },
  };
  const fauxReq = { headers: {}, body: Buffer.from(JSON.stringify(fauxEvenement)) } as any;
  function fauxRes() {
    const r: any = { statusCode: 200, body: null };
    r.status = (c: number) => { r.statusCode = c; return r; };
    r.json = (b: unknown) => { r.body = b; return r; };
    return r;
  }

  const premiereReponse = fauxRes();
  await handleStripeWebhook(fauxReq, premiereReponse);
  const [paiementApresPremier] = await db.select().from(payments).where(eq(payments.id, paiement.id)).limit(1);
  verif("5. le paiement passe bien à 'paid' après le premier appel", paiementApresPremier.status === "paid");
  const [compteApresPremier] = await db.select().from(loyaltyAccounts).where(eq(loyaltyAccounts.userId, CLIENT)).limit(1);
  verif("5. les points fidélité sont crédités une fois (42 points pour 42 €)", compteApresPremier?.points === 42);
  const transactionsApresPremier = await db.select().from(loyaltyTransactions).where(eq(loyaltyTransactions.userId, CLIENT));
  verif("5. exactement une transaction de fidélité est enregistrée", transactionsApresPremier.length === 1);

  const secondeReponse = fauxRes();
  await handleStripeWebhook(fauxReq, secondeReponse);
  const [compteApresSecond] = await db.select().from(loyaltyAccounts).where(eq(loyaltyAccounts.userId, CLIENT)).limit(1);
  verif("6. une redélivrance Stripe du même événement ne recrédite pas les points (toujours 42)", compteApresSecond?.points === 42);
  const transactionsApresSecond = await db.select().from(loyaltyTransactions).where(eq(loyaltyTransactions.userId, CLIENT));
  verif("6. aucune transaction de fidélité en double n'a été créée par la redélivrance", transactionsApresSecond.length === 1);

  await nettoyer();

  console.log(`\n${ok}/${total} assertions réussies.`);
}

main().then(() => process.exit(0)).catch((err) => {
  console.error(err);
  process.exit(1);
});
