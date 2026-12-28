/** Real PostgreSQL fixture only; no payment provider or notification invoked. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { inArray } from "drizzle-orm";
if (process.env.FINANCE_DETECTOR_TEST_DB !== "disposable" || !/^postgresql?:\/\/[^/]+@(localhost|127\.0\.0\.1):[0-9]+\/[^/]+$/.test(process.env.DATABASE_URL ?? "")) throw new Error("Disposable local PostgreSQL required");
const { db, pool } = await import('../../db.js');
const { bookings, payments } = await import('../../schema.js');
const { DETECTORS } = await import('../detectors.js');
const { financialIntelligenceHealth } = await import('../service.js');

test('réservations réelles : acceptation vendeur, visites gratuites, cautions et rapprochement financier distincts',async()=>{
  const ids:number[]=[];
  const insertBooking=async(changes:Partial<typeof bookings.$inferInsert>={})=>{
    const [row]=await db.insert(bookings).values({vehicleId:990111,userId:990112,type:'purchase_visit',status:'accepted',cautionStatus:'paid',cautionAmount:'250',cautionCurrency:'EUR',startDate:new Date(),...changes}).returning();ids.push(row.id);return row;
  };
  const record=async(b:typeof bookings.$inferSelect,changes:Partial<typeof payments.$inferInsert>={})=>db.insert(payments).values({bookingId:b.id,userId:b.userId,vehicleId:b.vehicleId,type:'society_acompte',status:'paid',amount:'250',currency:'EUR',...changes});
  try {
    const free=await insertBooking({type:'test_drive',cautionStatus:'none',cautionAmount:null,cautionCurrency:null});
    const sellerAcceptedAwaiting=await insertBooking({cautionStatus:'pending'});await record(sellerAcceptedAwaiting,{status:'pending'});
    const sellerAcceptedNoAttempt=await insertBooking({cautionStatus:'none'});
    const paid=await insertBooking();await record(paid,{currency:'eur'});
    const rental=await insertBooking({type:'rental'});
    const cancelled=await insertBooking({status:'cancelled'});
    const refunded=await insertBooking();await record(refunded,{status:'refunded'});
    const missing=await insertBooking();
    const unrelatedPayment=await insertBooking();await record(unrelatedPayment,{type:'vehicle_purchase'});
    const wrongAmount=await insertBooking();await record(wrongAmount,{amount:'100'});
    const wrongCurrency=await insertBooking();await record(wrongCurrency,{currency:'USD'});
    const wrongOwner=await insertBooking();await record(wrongOwner,{userId:123456});
    const pending=await insertBooking({status:'pending',cautionStatus:'pending'});await record(pending,{status:'pending'});
    const completed=await insertBooking({status:'completed'});
    const missingCurrency=await insertBooking({cautionCurrency:null});await record(missingCurrency);
    const detector=DETECTORS.find(d=>d.code==='commande_sans_paiement')!;
    const anomalies=await detector.run();
    const found=anomalies.filter(a=>ids.includes(Number(a.entityId))).map(a=>Number(a.entityId)).sort((a,b)=>a-b);
    assert.deepEqual(found,[refunded.id,missing.id,unrelatedPayment.id,wrongAmount.id,wrongCurrency.id,wrongOwner.id,completed.id].sort((a,b)=>a-b));
    for (const id of [free.id,sellerAcceptedAwaiting.id,sellerAcceptedNoAttempt.id,paid.id,rental.id,cancelled.id,pending.id,missingCurrency.id]) assert.ok(!found.includes(id),String(id));
    assert.ok(anomalies.find(a=>Number(a.entityId)===missing.id)?.amount==='250.00');
    const health=await financialIntelligenceHealth();assert.ok(!health.detecteursEnErreur.some(d=>d.code===detector.code));
  } finally { if(ids.length){await db.delete(payments).where(inArray(payments.bookingId,ids));await db.delete(bookings).where(inArray(bookings.id,ids));}await pool.end(); }
});
