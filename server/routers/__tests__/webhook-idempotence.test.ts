/**
 * Idempotence de la confirmation de paiement (demande explicite : Stripe
 * redélivre parfois le même événement checkout.session.completed — retry
 * réseau, rejeu manuel depuis le dashboard). Sans garde, une redélivrance
 * ajouterait une étape en double dans l'historique du dossier carte grise,
 * ou renotifierait le client sur une caution déjà payée. Ce test appelle
 * directement les fonctions de confirmation exportées par
 * server/stripeWebhook.ts (signature de fixture locale pour le webhook, jamais d’appel Stripe) et prouve qu'un second
 * appel identique n'a plus aucun effet observable. Base de données réelle.
 *
 * Lancement : `npx tsx server/routers/__tests__/webhook-idempotence.test.ts`
 */
import assert from "node:assert/strict";
import Stripe from "stripe";
import {env} from "../../env.js";
import {getStripe} from "../../lib/stripe.js";
import { eq, inArray } from "drizzle-orm";
import { db } from "../../db.js";
import { users, rentalApplications, payments, subscriptions, loyaltyAccounts, loyaltyTransactions } from "../../schema.js";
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
  await db.delete(subscriptions).where(eq(subscriptions.userId, CLIENT));
  await db.delete(users).where(eq(users.id, CLIENT));
}

async function main() {
  const target=new URL(env.DATABASE_URL);
  assert(["postgres:","postgresql:"].includes(target.protocol)&&["localhost","127.0.0.1","[::1]"].includes(target.hostname)&&target.pathname==="/test_webhook_idempotence","Base jetable loopback test_webhook_idempotence obligatoire.");
  const secret="whsec_local_fixture_only";
  env.STRIPE_SECRET_KEY="sk_test_local_fixture_only";
  env.STRIPE_WEBHOOK_SECRET=secret;
  const stripe=new Stripe(env.STRIPE_SECRET_KEY);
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
  const payload=JSON.stringify(fauxEvenement);
  const signature=stripe.webhooks.generateTestHeaderString({payload,secret});
  const fauxReq = { headers: {"stripe-signature":signature}, body: Buffer.from(payload) } as any;
  function fauxRes() {
    const r: any = { statusCode: 200, body: null };
    r.status = (c: number) => { r.statusCode = c; return r; };
    r.json = (b: unknown) => { r.body = b; return r; };
    r.send = r.json;
    return r;
  }

  const unsigned=fauxRes();
  await handleStripeWebhook({headers:{},body:Buffer.from(payload)} as any,unsigned);
  verif("webhook non signé refusé",unsigned.statusCode===400);
  const [unpaid]=await db.select().from(payments).where(eq(payments.id,paiement.id)).limit(1);
  verif("aucune mutation sans signature",unpaid.status==="pending");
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

  // 7. Recurring signed events, with the Stripe subscription retrieval
  // replaced by a deterministic mock. No provider API call is possible.
  const gateway=getStripe(); assert(gateway);
  const remoteId="sub_local_fixture",customer="cus_local_fixture",planCode="loc_start";
  const firstEnd=Math.floor(Date.now()/1000)+3600,newEnd=firstEnd+86400;
  const invoice=(end:number,status:string,id:string)=>({id,status,subscription:remoteId,lines:{data:[{type:"subscription",subscription:remoteId,period:{end}}]}});
  let remote={id:remoteId,customer,status:"active",current_period_end:firstEnd,latest_invoice:invoice(firstEnd,"open","in_fixture_first")};
  let reads=0;
  gateway.subscriptions.retrieve=(async(id:string)=>{assert.equal(id,remoteId);reads++;return remote;}) as unknown as typeof gateway.subscriptions.retrieve;
  const [recurring]=await db.insert(payments).values({userId:CLIENT,type:"pro_subscription",amount:"29.99",currency:"EUR",status:"pending",metadata:{planCode},stripeSessionId:"cs_local_fixture"}).returning();
  const respond=async(type:string,object:unknown)=>{
    const payload=JSON.stringify({id:"evt_fixture_"+type,type,data:{object}});
    const signature=stripe.webhooks.generateTestHeaderString({payload,secret});
    const r=fauxRes();
    await handleStripeWebhook({headers:{"stripe-signature":signature},body:Buffer.from(payload)} as any,r);
    return r;
  };
  const checkout={id:"cs_local_fixture",mode:"subscription",payment_status:"paid",amount_total:2999,currency:"eur",customer,subscription:remoteId,metadata:{user_id:String(CLIENT),payment_id:String(recurring.id),plan_code:planCode}};
  const findSub=async()=>(await db.select().from(subscriptions).where(eq(subscriptions.stripeSubscriptionId,remoteId)))[0]!;
  const before=await respond("customer.subscription.created",{id:remoteId});
  verif("création reçue avant checkout ne crée aucun droit",before.statusCode===200&&reads===0);
  const pending=await respond("checkout.session.completed",checkout);
  verif("paiement enregistré, preuve de période absente: retry demandé",pending.statusCode===503&&(await findSub()).status==="pending"&&(await findSub()).currentPeriodEnd===null);
  const [record]=await db.select().from(payments).where(eq(payments.id,recurring.id)).limit(1);
  verif("paiement et abonnement liés dans la même transaction",record.status==="paid"&&record.subscriptionId===(await findSub()).id);
  remote={...remote,latest_invoice:invoice(firstEnd,"paid","in_fixture_first")};
  const retry=await respond("checkout.session.completed",checkout);
  verif("retry répare exactement la période attestée",retry.statusCode===200&&(await findSub()).status==="active"&&(await findSub()).currentPeriodEnd?.getTime()===firstEnd*1000);
  const rows=await db.select().from(subscriptions).where(eq(subscriptions.stripeSubscriptionId,remoteId));
  verif("rejeu: un abonnement seulement",rows.length===1);
  const [loyalty]=await db.select().from(loyaltyAccounts).where(eq(loyaltyAccounts.userId,CLIENT)).limit(1);
  verif("aucun double crédit fidélité sur retry",loyalty.points===72);
  remote={...remote,current_period_end:newEnd,latest_invoice:invoice(newEnd,"open","in_fixture_second")};
  await respond("customer.subscription.updated",{id:remoteId});
  verif("événement sans facture payée conserve date antérieure mais ne donne pas accès",(await findSub()).status==="pending"&&(await findSub()).currentPeriodEnd?.getTime()===firstEnd*1000);
  remote={...remote,latest_invoice:invoice(newEnd,"paid","in_fixture_second")};
  await respond("invoice.paid",{id:"in_fixture_second",subscription:remoteId});
  verif("renouvellement utilise fin Stripe exacte",(await findSub()).status==="active"&&(await findSub()).currentPeriodEnd?.getTime()===newEnd*1000);
  remote={...remote,status:"canceled"};
  await respond("customer.subscription.deleted",{id:remoteId});
  await respond("invoice.paid",{id:"in_fixture_first",subscription:remoteId});
  verif("ancien événement payé ne réactive pas abonnement annulé",(await findSub()).status==="cancelled");
  verif("seules lectures Stripe mockées",reads>0);

  await nettoyer();

  console.log(`\n${ok}/${total} assertions réussies.`);
}

main().then(() => process.exit(0)).catch((err) => {
  console.error(err);
  process.exit(1);
});
