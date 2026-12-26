/**
 * AdminPaiements.tsx affichait une liste de 6 paiements 100% fabriqués (avec
 * des références "PAY-20250609-001" inventées), des stats CA jour/mois
 * fictives, et un bouton "Relancer" sans aucune action. L'audit externe du
 * 24 septembre a signalé un risque précis : ne jamais réutiliser les
 * identifiants de paiement de démonstration affichés pour une vraie relance.
 * admin.paymentsList/paymentsStats lisent la vraie table payments (jointe à
 * users pour le nom réel du client) ; admin.relancerPaiement envoie une
 * vraie notification in-app au client — jamais une nouvelle session Stripe
 * recréée à partir d'un identifiant deviné. Base de données réelle.
 *
 * Lancement : `npx tsx server/routers/__tests__/admin-payments.test.ts`
 */
import assert from "node:assert/strict";
import { eq,inArray,and } from "drizzle-orm";
import { db } from "../../db.js";
import {env} from "../../env.js";
import {comptaRapprochements} from "../../accounting-internal/schema.js";
import { users, payments, notifications, auditLogs } from "../../schema.js";
import { adminRouter } from "../admin.js";

let ok = 0;
let total = 0;
function verif(nom: string, condition: boolean) {
  total++;
  if (condition) ok++;
  else console.error(`ÉCHEC : ${nom}`);
  assert.ok(condition, nom);
}

const CLIENT = 900990;
const PREFIX = "TEST-PAIEMENTS-";
const caller = adminRouter.createCaller({ req: {} as never, res: {} as never, user: { uid: 900991, role: "super_admin", email: "admin-paiements@mkapms.local" } });

async function nettoyer() {
  await db.delete(notifications).where(eq(notifications.userId, CLIENT));
  const ids=(await db.select({id:payments.id}).from(payments).where(eq(payments.userId,CLIENT))).map(p=>p.id);
  if(ids.length)await db.delete(auditLogs).where(and(eq(auditLogs.entityType,"payment"),inArray(auditLogs.entityId,ids)));
  if(ids.length)await db.delete(comptaRapprochements).where(inArray(comptaRapprochements.paymentId,ids));
  await db.delete(payments).where(eq(payments.userId, CLIENT));
  await db.delete(users).where(eq(users.id, CLIENT));
}

async function main() {
  const target=new URL(env.DATABASE_URL);assert(["postgres:","postgresql:"].includes(target.protocol)&&["localhost","127.0.0.1","[::1]"].includes(target.hostname)&&target.pathname==="/test_admin_payments","Base jetable loopback test_admin_payments obligatoire.");
  await nettoyer();
  await db.insert(users).values({ id: CLIENT, email: `${PREFIX.toLowerCase()}client@mkapms.local`, name: "Client Paiements Test" });
  const [paiementReussi] = await db.insert(payments).values({ userId: CLIENT, type: "vehicle_boost", amount: "42.50", currency: "EUR", status: "paid" }).returning();
  const [paiementEchoue] = await db.insert(payments).values({ userId: CLIENT, type: "vehicle_boost", amount: "6.90", currency: "EUR", status: "failed" }).returning();

  const liste = await caller.paymentsList({ limit: 50 });
  const ligneReussie = liste.find((p) => p.id === paiementReussi.id);
  verif("1. paymentsList joint le vrai nom du client", ligneReussie?.clientName === "Client Paiements Test");
  verif("2. paymentsList renvoie le vrai montant et statut", ligneReussie?.amount === "42.50" && ligneReussie?.status === "paid");

  const listeEchoues = await caller.paymentsList({ limit: 50, status: "failed" });
  verif("3. le filtre par statut n'inclut jamais un autre statut", listeEchoues.every((p) => p.status === "failed") && listeEchoues.some((p) => p.id === paiementEchoue.id));

  const stats = await caller.paymentsStats();
  verif("4. paymentsStats.caMoisEur reflète le paiement payé réel du mois", Number(stats.caMoisEur) >= 42.5);
  verif("5. paymentsStats.echoues compte le paiement échoué réel", stats.echoues >= 1);

  await caller.relancerPaiement({ paymentId: paiementEchoue.id });
  const notifs = await db.select().from(notifications).where(eq(notifications.userId, CLIENT));
  verif("6. relancerPaiement insère une vraie notification pour le client", notifs.some((n) => n.title === "Paiement à renouveler"));

  await assert.rejects(() => caller.relancerPaiement({ paymentId: paiementReussi.id }), /échoué/i);
  verif("7. relancerPaiement refuse de relancer un paiement déjà réussi", true);

  const [pending]=await db.insert(payments).values({userId:CLIENT,type:"vehicle_purchase",amount:"1234.00",currency:"GNF",status:"pending",stripeSessionId:"cs_fixture_pending"}).returning();
  const [cancelled]=await db.insert(payments).values({userId:CLIENT,type:"vehicle_purchase",amount:"500.00",currency:"GNF",status:"cancelled"}).returning();
  const page=await caller.paymentsList({limit:1,status:"pending",currency:"gnf",search:"cs_fixture_pending"});
  verif("8. filtre devise/statut/référence exact",page.length===1&&page[0].id===pending.id);
  verif("9. filtre annulé", (await caller.paymentsList({limit:50,status:"cancelled",currency:"GNF"})).some(p=>p.id===cancelled.id));
  const two=await caller.paymentsList({limit:2,currency:"GNF"});
  verif("10. pagination stable",two.length===2&&(await caller.paymentsList({limit:1,currency:"GNF",offset:1}))[0].id===two[1].id);
  const rec=await caller.paymentDetail({paymentId:pending.id});
  verif("11. détail exact, session réelle et rapprochement absent",rec.payment.stripeSessionId==="cs_fixture_pending"&&rec.reconciliationAvailable&&rec.reconciliation===null);
  const [match]=await db.insert(comptaRapprochements).values({paymentId:paiementReussi.id,amount:"42.50",currency:"EUR",status:"rapproche",detail:"Fixture uniquement"}).returning();
  const linked=await caller.paymentDetail({paymentId:paiementReussi.id});
  verif("12. rapprochement lié à la bonne opération",linked.reconciliation?.id===match.id);
  const multi=await caller.paymentsStats();
  verif("13. GNF séparé de l’EUR",Number(multi.byCurrency.find(x=>x.currency==="GNF")?.pendingAmount)===1234&&Number(multi.byCurrency.find(x=>x.currency==="EUR")?.paidAmount)===42.5);
  for(const role of ["user","garage","supplier","employee"] as const){
    const c=adminRouter.createCaller({req:{} as never,res:{} as never,user:{uid:CLIENT,role,email:"fixture@example.invalid"}});
    await assert.rejects(()=>c.paymentDetail({paymentId:pending.id}));await assert.rejects(()=>c.paymentsList({limit:1}));await assert.rejects(()=>c.paymentsStats());
  }
  verif("14. accès privés refusés aux rôles non Direction",true);

  const review={paymentId:pending.id,expectedStatus:"pending" as const,outcome:"verification_en_cours" as const,note:"Fixture vérification locale",requestId:"39f697c9-22da-4a2d-b1ab-abf8ecef969a"};
  const [a,b]=await Promise.all([caller.recordPaymentReview(review),caller.recordPaymentReview(review)]);
  verif("15. vérification concurrente idempotente",a.id===b.id);
  await assert.rejects(()=>caller.recordPaymentReview({...review,note:"Autre note"}));
  await assert.rejects(()=>caller.recordPaymentReview({...review,expectedStatus:"paid",requestId:"fae0b3e4-5c65-4daf-a39f-114c38db7238"}));
  const notices=await Promise.allSettled([caller.notifyPendingPayment({paymentId:pending.id}),caller.notifyPendingPayment({paymentId:pending.id})]);
  verif("16. notification de vérification unique",notices.filter(r=>r.status==="fulfilled").length===1);
  await assert.rejects(()=>caller.notifyPendingPayment({paymentId:paiementReussi.id}));
  const after=await caller.paymentDetail({paymentId:pending.id});
  verif("17. statut inchangé et historique réel",after.payment.status==="pending"&&after.workflow.reviews?.length===1&&!!after.workflow.pendingNoticeAt);
  const localNotices=await db.select().from(notifications).where(eq(notifications.userId,CLIENT));
  verif("18. notification neutre sans demande de repayer",localNotices.filter(n=>n.title==="Vérification d’un paiement en attente"&&n.body?.includes("ne le renouvelez pas")).length===1);
  for(const role of ["user","garage","supplier","employee"] as const){
    const c=adminRouter.createCaller({req:{} as never,res:{} as never,user:{uid:CLIENT,role,email:"fixture@example.invalid"}});
    await assert.rejects(()=>c.paymentProviderCheck({paymentId:pending.id}));await assert.rejects(()=>c.recordPaymentReview(review));await assert.rejects(()=>c.notifyPendingPayment({paymentId:pending.id}));
  }
  verif("19. nouveaux traitements réservés Direction",true);

  await nettoyer();
  console.log(`\n${ok}/${total} assertions réussies.`);
}

main().then(() => process.exit(0)).catch((err) => {
  console.error(err);
  process.exit(1);
});
