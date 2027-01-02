/** Requires an empty disposable local PostgreSQL database with migration 0031.
 * Never run against production: these fixtures deliberately use canonical names. */
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { eq, inArray, sql } from "drizzle-orm";
import { db, pool } from "../../db.js";
import { BUSINESS_CAPABILITIES, PRODUCTION_EVIDENCE_KINDS, hasCompleteProductionEvidence, businessActivationBlockReason } from "../business-capabilities.js";
import { engineRegistry, engineAdminLog } from "../schema.js";
import { registerEngine, setState, getEngine } from "../service.js";
import { validateStateChange, revertLastStateChange } from "../dependencies.js";

after(async()=>pool.end());

test("eight protected business engines cannot be activated by generic PDG controls", async () => {
  assert.equal(process.env.ENGINE_REGISTRY_TEST_DB, "disposable");
  assert.ok(["localhost", "127.0.0.1"].includes(new URL(process.env.DATABASE_URL!).hostname));
  assert.equal(new URL(process.env.DATABASE_URL!).pathname, "/test_business_activation_guard");
  const names = BUSINESS_CAPABILITIES.map(c => c.engine);
  const control = "fixture_unprotected_engine";
  assert.equal((await db.select().from(engineRegistry).where(inArray(engineRegistry.name, [...names, control]))).length, 0,
    "database is not empty for these canonical fixture IDs");
  try {
    for (const card of BUSINESS_CAPABILITIES) {
      const row = await registerEngine({ name: card.engine, label: card.engine, state: "active" });
      assert.equal(row.state, "staging", card.engine + " cannot be born active");
      for (const state of ["staging", "read_only", "maintenance", "disabled"] as const) {
        await setState(card.engine, state, 123);
        const validation = await validateStateChange(card.engine, "active");
        assert.equal(validation.possible, false, card.engine + ":" + state);
        assert.match(validation.blocages.join(" "), /preuve de production vérifiée/);
        await assert.rejects(() => setState(card.engine, "active", 123), /Validation métier spécifique requise/);
        assert.equal((await getEngine(card.engine))?.state, state);
      }
      // A historically journaled "from active" does not make a new activation valid.
      await db.insert(engineAdminLog).values({
        engineName: card.engine, action: "set_state", fromState: "active", toState: "disabled", userId: 123,
        // DB-clock expression: timestamp without timezone otherwise varies when
        // the local server timezone differs from the JavaScript UTC date.
        createdAt: sql`now() + interval '1 minute'`,
      });
      const reverted = await revertLastStateChange(card.engine, 123);
      assert.equal(reverted.applied, false);
      assert.equal((await getEngine(card.engine))?.state, "disabled");
      assert.ok(businessActivationBlockReason(card.engine, "staging", "active"));
      assert.equal(businessActivationBlockReason(card.engine, "active", "active"), null);
      // Future proof contract only — synthetic references are never connected
      // to the server verifier map and cannot activate this fixture row.
      const evidence = { engine: card.engine, environment: "production" as const, checkedAt: new Date().toISOString(),
        references: PRODUCTION_EVIDENCE_KINDS[card.engine].map(kind=>({kind,ref:"fixture:"+kind})) };
      assert.equal(hasCompleteProductionEvidence(card.engine,evidence),true);
      assert.equal(businessActivationBlockReason(card.engine,"staging","active",evidence),null);
      assert.equal(hasCompleteProductionEvidence(card.engine,{...evidence, references:evidence.references.slice(1)}),false);
      assert.equal(hasCompleteProductionEvidence(card.engine,{...evidence, checkedAt:"2001-01-01"}),false);
      assert.equal(hasCompleteProductionEvidence(card.engine,{...evidence, engine:"other_engine"}),false);
      await assert.rejects(() => setState(card.engine, "active", 123), /Validation métier spécifique requise/);
    }
    await registerEngine({name:control,label:control,state:"staging"});
    assert.equal((await validateStateChange(control,"active")).possible,true);
    assert.equal((await setState(control,"active",123)).state,"active");
    assert.equal((await setState(control,"maintenance",123)).state,"maintenance");
    assert.equal((await setState(control,"active",123)).state,"active");
  } finally {
    await db.delete(engineAdminLog).where(inArray(engineAdminLog.engineName,[...names,control]));
    await db.delete(engineRegistry).where(inArray(engineRegistry.name,[...names,control]));
  }
});
