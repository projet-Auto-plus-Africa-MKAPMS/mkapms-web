/** Native multi-connection PostgreSQL fixture only; migrate a NEW database
 * test_payout_atomic. No Stripe/bank call, no customer/business action.
 */
import assert from "node:assert/strict";
import {eq, and, sql} from "drizzle-orm";
const target = new URL(process.env.DATABASE_URL || "postgresql://invalid.invalid/no_database");
assert(process.env.PAYOUT_TEST_DB === "disposable" && ["postgresql:","postgres:"].includes(target.protocol) && ["localhost","127.0.0.1","[::1]"].includes(target.hostname) && target.pathname === "/test_payout_atomic", "Only the dedicated disposable loopback test_payout_atomic database is allowed.");
process.env.STRIPE_SECRET_KEY = "";
process.env.STRIPE_PUBLISHABLE_KEY = "";
process.env.STRIPE_WEBHOOK_SECRET = "";
const {db,pool} = await import("../../db.js");
const {wallets,walletTransactions,payouts} = await import("../../modules/wallet.js");
const {payoutSchedules,payoutAuditLog} = await import("../schema.js");
const payout = await import("../service.js");
const {getHandler} = await import("../../event-bus/handlers.js");
try {
  assert.equal((await db.select({n:sql<number>`count(*)::int`}).from(payoutSchedules))[0].n,0,"Fresh migrated fixture required");
  assert.equal((await db.select({n:sql<number>`count(*)::int`}).from(wallets))[0].n,0,"Fresh migrated fixture required");
  const owner = {sourceType:"vehicle_sale",targetType:"supplier",supplierProfileId:555,sourceId:991,grossAmount:11.01,commissionRatePct:10,currency:"USD"} as const;
  await payout.createPolicy({targetType:"supplier",supplierProfileId:555,splitCode:"50_50_enlevement_livraison",requiresHumanValidation:false});
  const rows = await Promise.all(Array.from({length:5},()=>payout.openPayoutSchedule(owner)));
  assert.equal(new Set(rows.map(r=>r.id)).size,1);
  const row=rows[0];
  assert.equal((await db.select().from(payoutSchedules)).length,1);
  assert.equal(Math.round(row.stages.reduce((a,s)=>a+s.amount,0)*100),Math.round(Number(row.netAmount)*100));
  assert.equal((await db.select().from(walletTransactions)).length,3);
  assert.ok((await db.select().from(walletTransactions)).every((r)=>r.currency==="USD"));
  await assert.rejects(()=>payout.openPayoutSchedule({...owner,grossAmount:12}),/incompatible/);
  await assert.rejects(()=>payout.openPayoutSchedule({...owner,sourceId:992,currency:"EUR"}),/incompatible/);
  // New owner but incompatible platform wallet: all NEW writes roll back.
  await assert.rejects(()=>payout.openPayoutSchedule({...owner,supplierProfileId:557,sourceId:994,currency:"EUR"}),/incompatible/);
  assert.equal((await db.select().from(payoutSchedules)).length,1);
  assert.equal((await db.select().from(wallets).where(eq(wallets.supplierProfileId,557))).length,0);
  await Promise.all(Array.from({length:5},()=>payout.triggerStage(row.id,"enlevement")));
  assert.equal((await db.select().from(walletTransactions)).filter(r=>r.type==="deblocage").length,1);
  await db.update(wallets).set({soldeBloque:"0"}).where(eq(wallets.id,row.targetWalletId));
  await assert.rejects(()=>payout.triggerStage(row.id,"livraison"),/Solde bloqué/);
  assert.equal((await payout.getSchedule(row.id))!.stages[1].status,"pending");
  assert.equal((await db.select().from(walletTransactions)).filter(r=>r.type==="deblocage").length,1);
  // Legacy duplicates must fail closed even if they precede the current guards.
  const [duplicate]=await db.insert(payoutSchedules).values({policyId:row.policyId,sourceType:row.sourceType,sourceId:row.sourceId,targetType:row.targetType,supplierProfileId:row.supplierProfileId,carrierCode:row.carrierCode,targetWalletId:row.targetWalletId,grossAmount:row.grossAmount,commissionRatePct:row.commissionRatePct,commissionAmount:row.commissionAmount,netAmount:row.netAmount,currency:row.currency,stages:row.stages}).returning();
  await assert.rejects(()=>payout.findScheduleBySource(row.sourceType as "vehicle_sale",row.sourceId),/dupliqués/);
  await assert.rejects(()=>payout.triggerStage(row.id,"livraison"),/dupliqués/);
  await db.delete(payoutSchedules).where(eq(payoutSchedules.id,duplicate.id));
  const manual=await payout.openPayoutSchedule({...owner,sourceId:996,grossAmount:20,commissionRatePct:0});
  await assert.rejects(()=>payout.triggerStage(manual.id,"enlevement",{actorId:7}),/preuve manuelle/);
  await payout.triggerStage(manual.id,"enlevement",{actorId:7,evidenceReference:"fixture-document-123"});
  assert.equal((await payout.getSchedule(manual.id))!.stages[0].status,"eligible");
  assert.equal((await db.select().from(walletTransactions).where(eq(walletTransactions.reference,`MKA-PAYOUT-${manual.id}-enlevement`))).length,0,"manual declaration never directly releases funds");
  // The actual Direction mutation must not treat a typed declaration as
  // a captured payment allocation. The raw ledger fixture below is internal.
  const {payoutEngineRouter} = await import("../index.js");
  const caller = payoutEngineRouter.createCaller({user:{uid:1, role:"super_admin"}} as Parameters<typeof payoutEngineRouter.createCaller>[0]);
  await assert.rejects(()=>caller.validateStage({scheduleId:manual.id,trigger:"enlevement"}),/Financement non rapproché/);
  assert.equal((await payout.getSchedule(manual.id))!.stages[0].status,"eligible");
  assert.equal((await db.select().from(walletTransactions).where(eq(walletTransactions.reference,`MKA-PAYOUT-${manual.id}-enlevement`))).length,0);

  const human=await payout.openPayoutSchedule({...owner,sourceId:993,supplierProfileId:556,grossAmount:20,commissionRatePct:0});
  await payout.triggerStage(human.id,"livraison");
  assert.equal((await payout.getSchedule(human.id))!.stages[0].status,"eligible");
  const validations=await Promise.allSettled(Array.from({length:3},()=>payout.validateStage(human.id,"livraison",1)));
  assert.equal(validations.filter(r=>r.status==="fulfilled").length,1);
  const [wallet]=await db.select().from(wallets).where(eq(wallets.id,human.targetWalletId));
  assert.equal(Number(wallet.soldeDisponible),20); assert.equal(Number(wallet.soldeBloque),0);
  assert.equal((await db.select().from(payoutAuditLog).where(and(eq(payoutAuditLog.scheduleId,human.id),eq(payoutAuditLog.action,"stage_released")))).length,1);
  await payout.createPolicy({targetType:"supplier",supplierProfileId:558,splitCode:"100_documents",requiresHumanValidation:false});
  const document=await payout.openPayoutSchedule({...owner,sourceId:995,supplierProfileId:558,grossAmount:5,commissionRatePct:0});
  const handler=getHandler("payout_document_trigger")!;
  await handler({entityType:"payout_schedule",entityId:document.id,docType:"facture_fournisseur"},{type:"document.custody.received",source:"document_engine"});
  assert.equal((await payout.getSchedule(document.id))!.stages[0].status,"pending","Missing mandatory document requirement is not evidence");
  assert.equal((await db.select().from(payouts)).length,0,"No external transfer request");
  console.log("PASS native PostgreSQL payout concurrency, currency, rounding, rollback, human validation, empty document guard; zero transfer requests");
} finally {
  // The CI DB is disposable. No broad delete in any environment.
  await pool.end();
}
