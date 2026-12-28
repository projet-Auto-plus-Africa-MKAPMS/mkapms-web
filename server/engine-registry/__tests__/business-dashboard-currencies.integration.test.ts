/** Run only with a fresh disposable PostgreSQL fixture. No live transfer. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { eq } from "drizzle-orm";
if (process.env.BUSINESS_DASHBOARD_TEST_DB !== "disposable" || !/^postgresql?:\/\/[^/]+@(localhost|127\.0\.0\.1):[0-9]+\/[^/]+$/.test(process.env.DATABASE_URL ?? "")) throw new Error("Disposable local PostgreSQL required");
const { db, pool } = await import('../../db.js');
const { payoutSchedules } = await import('../../payout-engine/schema.js');
const { engineRegistry } = await import('../schema.js');
const { engineRegistryRouter } = await import('../router.js');
const { smartEngineRouter } = await import('../../smart-engine/router.js');
const context = { req: {ip:'fixture'} as never, res: {} as never, user: {uid: 77, role:'super_admin', email:'fixture@example.invalid'} };
test("tableau de bord réel, huit liens, deux devises séparées, aucune activation", async () => {
  const fixture = [ {currency:'EUR', netAmount:'12.50', commissionAmount:'1.00'}, {currency:'EUR',netAmount:'3.50',commissionAmount:'0.50'}, {currency:'GNF',netAmount:'20000.00',commissionAmount:'500.00'}, {currency:'ZZZZ',netAmount:'900.00',commissionAmount:'10.00'} ];
  try {
    const smart = smartEngineRouter.createCaller(context);
    const before = await smart.enginesOverview();
    const staged = ['document_engine','logistics_engine','order_engine','parts_engine','payout_engine','supplier_engine','vehicle_engine','investment'];
    for (const key of staged) assert.equal(before.find(x=>x.key===key)?.state,'staging',key);
    for (const [index,row] of fixture.entries()) await db.insert(payoutSchedules).values({...row,sourceType:'logistics_leg',sourceId:920197+index,targetType:'carrier',targetWalletId:0,grossAmount:'0.00',stages:[],status:'pending'});
    const report = await engineRegistryRouter.createCaller(context).businessDashboard();
    assert.equal(report.sections.length,10);
    for (const key of staged.filter(k=>k!=='investment')) { const section = report.sections.find(x=>x.engine===key); assert.ok(section?.ok,key+': '+section?.error); assert.equal(section.registryState,'staging'); assert.ok(section.prerequisite); }
    const m = (report.sections.find(x=>x.engine==='payout_engine')!.data as {businessMetrics:Record<string,string|number>}).businessMetrics;
    assert.equal(Number(m.montant_net_echeanciers_eur),16);
    assert.equal(Number(m.montant_commission_echeanciers_eur),1.5);
    assert.equal(Number(m.montant_net_echeanciers_gnf),20000);
    assert.equal(Number(m.montant_commission_echeanciers_gnf),500);
    assert.equal(m.versements_devise_non_reconnue,1);
    assert.equal('montant_net_total' in m,false);
    assert.equal('montant_net_echeanciers_zzzz' in m,false);
    const after = await db.select({name:engineRegistry.name,state:engineRegistry.state}).from(engineRegistry);
    for (const key of staged) assert.equal(after.find(x=>x.name===key)?.state,'staging',key);
  } finally {
    for (const index of fixture.keys()) await db.delete(payoutSchedules).where(eq(payoutSchedules.sourceId,920197+index));
    await pool.end();
  }
});
