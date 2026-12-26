/**
 * PostgreSQL transactional fixture for paid internal boost.
 * Run ONLY after migrating a disposable local database named test_boost_settlement.
 * No Stripe client, API call, real account or financial transaction.
 *
 * BOOST_TEST_DB=disposable DATABASE_URL=postgresql://univers_test:disposable_ci_fixture@localhost:5432/test_boost_settlement \
 *   node --import tsx --test server/routers/__tests__/boost-settlement.integration.test.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { eq, inArray, sql } from "drizzle-orm";
import { boostCheckoutMetadata, boostCheckoutRecord } from "../../../shared/boost-checkout.js";
import type { BoostConfirmation } from "../../modules/boost-settlement.js";

// Refuse before importing DB (even if someone invokes the test unintentionally).
const raw=process.env.DATABASE_URL;
if (!raw || process.env.BOOST_TEST_DB!=="disposable") throw new Error("Ce test exige BOOST_TEST_DB=disposable et une DATABASE_URL explicite.");
const target=new URL(raw);
if (target.protocol!=="postgresql:"||!["localhost","127.0.0.1","[::1]"].includes(target.hostname)||target.pathname!=="/test_boost_settlement"||target.search||target.hash) {
  throw new Error("Interdit : seule la base PostgreSQL locale jetable test_boost_settlement est autorisée.");
}
const {db,pool}=await import("../../db.js");
const {annonces,payments,users}=await import("../../schema.js");
const {settleBoostInDatabase}=await import("../../modules/boost-settlement-db.js");
const {boostActiveSql}=await import("../../modules/boost-active.js");

const tag=randomBytes(6).toString("hex");
const triggerName=`qa_boost_trigger_${tag}`;
const functionName=`qa_boost_fail_${tag}`;
const createdUsers:number[]=[];
const createdListings:number[]=[];
const createdPayments:number[]=[];
let triggerCreated=false;
let functionCreated=false;

async function cleanup(){
  if(triggerCreated) await db.execute(sql.raw(`DROP TRIGGER IF EXISTS ${triggerName} ON public.payments`));
  if(functionCreated) await db.execute(sql.raw(`DROP FUNCTION IF EXISTS public.${functionName}()`));
  if(createdPayments.length)await db.delete(payments).where(inArray(payments.id,createdPayments));
  if(createdListings.length)await db.delete(annonces).where(inArray(annonces.id,createdListings));
  if(createdUsers.length)await db.delete(users).where(inArray(users.id,createdUsers));
}
async function createFixture(ownerId:number,label:string,status:"publiee"|"brouillon"="publiee"){
  const [listing]=await db.insert(annonces).values({ownerId,titre:`QA boost ${tag} ${label}`,marque:"QA",modele:label,type:"vente",status}).returning({id:annonces.id});
  createdListings.push(listing.id);
  const record=boostCheckoutRecord("boost_7j",listing.id,7);
  const sessionId=`cs_fixture_${tag}_${label}`;
  const [payment]=await db.insert(payments).values({userId:ownerId,type:"vehicle_boost",amount:"6.90",currency:"EUR",status:"pending",metadata:record,stripeSessionId:sessionId}).returning({id:payments.id});
  createdPayments.push(payment.id);
  const metadata=boostCheckoutMetadata(ownerId,payment.id,record);
  const confirmation:BoostConfirmation={paymentId:Number(metadata.payment_id),userId:Number(metadata.user_id),annonceId:Number(metadata.annonce_id),planCode:metadata.plan_code,durationDays:7,metadataDurationDays:metadata.boost_duration_days,sessionId,paymentIntentId:`pi_fixture_${tag}_${label}`,amountTotal:690,currency:"eur",eventId:`evt_fixture_${tag}_${label}`,eventCreated:Math.floor(Date.now()/1000)};
  return {listingId:listing.id,paymentId:payment.id,confirmation};
}
async function paymentRow(id:number){const [p]=await db.select().from(payments).where(eq(payments.id,id));assert(p);return p;}
async function listingRow(id:number){const [a]=await db.select().from(annonces).where(eq(annonces.id,id));assert(a);return a;}

test("real PostgreSQL row lock, rollback, replay, and visibility boundary",async()=>{
  try{
    const [u]=await db.insert(users).values({email:`qa-boost-${tag}@example.invalid`,name:"Fixture boost uniquement"}).returning({id:users.id});
    createdUsers.push(u.id);
    // Two actual connections racing on the same row must produce one effect.
    const race=await createFixture(u.id,"race");
    const results=await Promise.all([settleBoostInDatabase(race.confirmation),settleBoostInDatabase(race.confirmation)]);
    assert.deepEqual(results.map(r=>r.status).sort(),["already_processed","granted"]);
    assert.equal((await paymentRow(race.paymentId)).status,"paid");
    assert.equal((await listingRow(race.listingId)).boosted,true);
    const expiry=race.confirmation.eventCreated*1000+7*86400000;
    assert.equal((await listingRow(race.listingId)).boostedUntil?.getTime(),expiry);
    const meta=(await paymentRow(race.paymentId)).metadata as {boostSettlement?:{status?:string}};
    assert.equal(meta.boostSettlement?.status,"granted");
    assert.equal((await settleBoostInDatabase(race.confirmation)).status,"already_processed");
    assert.equal((await listingRow(race.listingId)).boostedUntil?.getTime(),expiry);
    const active=await db.select({id:annonces.id}).from(annonces).where(boostActiveSql);
    assert(active.some(a=>a.id===race.listingId));
    await db.update(annonces).set({boostedUntil:new Date(Date.now()-1000)}).where(eq(annonces.id,race.listingId));
    const expired=await db.select({id:annonces.id}).from(annonces).where(boostActiveSql);
    assert(!expired.some(a=>a.id===race.listingId),"expiry excluded before query pagination");

    // Force a real DB error on the payment UPDATE, *after* grantListing.
    // Trigger is scoped to a freshly created fixture ID, never other rows.
    const rollback=await createFixture(u.id,"rollback");
    assert(Number.isSafeInteger(rollback.paymentId)&&rollback.paymentId>0);
    await db.execute(sql.raw(`CREATE FUNCTION public.${functionName}() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'fixture rollback'; END; $$`));
    functionCreated=true;
    await db.execute(sql.raw(`CREATE TRIGGER ${triggerName} BEFORE UPDATE ON public.payments FOR EACH ROW WHEN (OLD.id = ${rollback.paymentId} AND NEW.status = 'paid') EXECUTE FUNCTION public.${functionName}()`));
    triggerCreated=true;
    await assert.rejects(settleBoostInDatabase(rollback.confirmation));
    assert.equal((await paymentRow(rollback.paymentId)).status,"pending");
    assert.equal((await listingRow(rollback.listingId)).boosted,false);
    assert.equal((await listingRow(rollback.listingId)).boostedUntil,null);
    await db.execute(sql.raw(`DROP TRIGGER ${triggerName} ON public.payments`));triggerCreated=false;
    await db.execute(sql.raw(`DROP FUNCTION public.${functionName}()`));functionCreated=false;
    assert.equal((await settleBoostInDatabase(rollback.confirmation)).status,"granted");
    assert.equal((await paymentRow(rollback.paymentId)).status,"paid");
    assert.equal((await listingRow(rollback.listingId)).boosted,true);

    // A real paid but unavailable listing records review, not invented visibility.
    const unavailable=await createFixture(u.id,"withdrawn","brouillon");
    assert.equal((await settleBoostInDatabase(unavailable.confirmation)).status,"requires_review");
    assert.equal((await paymentRow(unavailable.paymentId)).status,"paid");
    assert.equal((await listingRow(unavailable.listingId)).boosted,false);
    const pending=await createFixture(u.id,"invalid");
    assert.equal((await settleBoostInDatabase({...pending.confirmation,amountTotal:691})).status,"invalid");
    assert.equal((await paymentRow(pending.paymentId)).status,"pending");
    assert.equal((await listingRow(pending.listingId)).boosted,false);
  } finally {try{await cleanup();}finally{await pool.end();}}
});
