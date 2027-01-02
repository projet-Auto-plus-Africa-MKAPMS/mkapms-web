/** Pure regression tests: no connection to a database or production service. */
import assert from 'node:assert/strict';
import { resolveDependencies } from '../service.js';
import { evaluate } from '../readiness.js';
import { ENGINE_CATALOG } from '../catalog.js';
import { MOTEURS } from '../../data/moteurs.js';
import { BUSINESS_CAPABILITIES, autoActivationHoldReason, capabilityProjection } from '../business-capabilities.js';
import { buildItem } from '../../activation-audit/service.js';
import type { Inventory } from '../../activation-audit/inventory.js';
import { engineRegistry } from '../schema.js';

for (const motor of MOTEURS) {
  const resolved = resolveDependencies(motor.moteur);
  for (const dependency of motor.dependances) assert.ok(resolved.includes(dependency), `${motor.moteur} missing ${dependency}`);
  assert.equal(new Set(resolved).size, resolved.length);
  assert.ok(!resolved.includes(motor.moteur));
}
assert.ok(resolveDependencies('core', ['custom', 'core']).includes('custom'));
assert.ok(resolveDependencies('core', []).includes('identity'));
assert.equal(MOTEURS.length, ENGINE_CATALOG.length);

function row(name: string, changes: Partial<typeof engineRegistry.$inferSelect> = {}): typeof engineRegistry.$inferSelect {
  return {id: 1, name, label: name, category: 'service', version: '1', state: 'active', health: 'ok', description: null, dependencies: [], lastHeartbeat: new Date(), createdAt: new Date(), updatedAt: new Date(), ...changes};
}
const main = row('media_authenticity', { dependencies: ['provider'] });
const provider = row('provider');
const readiness = (changes: Partial<typeof engineRegistry.$inferSelect>) => evaluate(main, new Map([[main.name, main], ['provider', row('provider', changes)]]));
assert.equal(readiness({}).operational, 'ok');
for (const changes of [{health:'unknown'}, {health:'degraded'}, {state:'staging'}, {state:'maintenance'}, {state:'read_only'}, {state:'disabled'}, {lastHeartbeat:null}, {lastHeartbeat:new Date(0)}]) {
  assert.equal(readiness(changes).operational, 'partiel', JSON.stringify(changes));
  assert.deepEqual(readiness(changes).unhealthyDependencies, ['provider']);
}
assert.equal(evaluate(main, new Map()).operational, 'non_configure');
const engine = readiness({});
const inv: Inventory = { engines: [engine], routers: [{namespace:'mediaAuthenticity',queries:1,mutations:1}], routeFamilies: [], usage: new Map([['media_authenticity',{engine:'media_authenticity', rows:1,tablesPresentes:1,tablesAbsentes:[]}]]), tests: new Map([['mediaauthenticity',{domain:'media_authenticity',scenarios:1,passed:1,total:1,allSuccess:true,lastAt:new Date().toISOString()}]]) };
assert.equal(buildItem(engine, inv).etat, 'operationnelle');
assert.equal(buildItem({...engine,state:'staging'}, inv).etat, 'operationnelle', 'valid staging evidence remains eligible');
for (const changes of [{heartbeatStale:true}, {health:'unknown'}, {state:'maintenance'}, {state:'read_only'}, {unhealthyDependencies:['provider']}]) {
  assert.notEqual(buildItem({...engine,...changes}, inv).etat, 'operationnelle', JSON.stringify(changes));
}
const missingTable: Inventory = {...inv, usage:new Map([['media_authenticity',{engine:'media_authenticity',rows:1,tablesPresentes:1,tablesAbsentes:['missing']} ]])};
assert.notEqual(buildItem(engine, missingTable).etat, 'operationnelle');
const payment = {...engine,name:'payment'};
const partial: Inventory = {...inv, routers:[{namespace:'paymentEngine',queries:1,mutations:1}]};
const verdict = buildItem(payment, partial);
assert.equal(verdict.connecte, false, 'one router cannot prove the whole payment motor');
assert.ok(verdict.manquant.some(x=>x.includes('wallet')));
console.log(`PASS: dependencies of ${MOTEURS.length} motors, partial providers, staging evidence, incomplete router and table coverage.`);

const eight = ['document_engine','logistics_engine','order_engine','parts_engine','payout_engine','supplier_engine','vehicle_engine','investment'];
assert.deepEqual(BUSINESS_CAPABILITIES.map(c=>c.engine).sort(), eight.sort());
for (const card of BUSINESS_CAPABILITIES) {
  // Une fixture générique (procédures + ligne + test vert) est insuffisante,
  // même lorsque tous les autres critères historiques sont réunis.
  const motor = {...engine,name:card.engine,state:'staging'};
  const mock: Inventory = {...inv,engines:[motor],routers:card.namespaces.map(namespace=>({namespace,queries:1,mutations:1})),usage:new Map([[card.engine,{engine:card.engine,rows:100,tablesPresentes:1,tablesAbsentes:[]}]]),tests:new Map([[card.engine.replace(/_/g,''),{domain:card.engine,scenarios:1,passed:1,total:1,allSuccess:true,lastAt:new Date().toISOString()}]])};
  const opinion = buildItem(motor,mock);
  assert.notEqual(opinion.etat,'operationnelle',card.engine);
  assert.equal(opinion.active,false,card.engine);
  assert.ok(opinion.manquant.some(m=>m.includes('Validation métier spécifique requise')),card.engine);
  assert.ok(autoActivationHoldReason(card.engine,'staging'));
  assert.ok(autoActivationHoldReason(card.engine,'disabled'));
  assert.equal(autoActivationHoldReason(card.engine,'active'),null);
}
assert.equal(autoActivationHoldReason('media_authenticity','staging'),null);
const projection=capabilityProjection([{namespace:'documentEngine',queries:1,mutations:0}]);
assert.equal(projection.length,8);
assert.ok(projection.every(c=>c.productionProof==='non_verifiee'));
assert.equal(projection.find(c=>c.engine==='document_engine')?.surfaces[0].mounted,true);
assert.equal(projection.find(c=>c.engine==='supplier_engine')?.surfaces.every(s=>!s.mounted),true);
assert.equal(projection.filter(c=>c.ci).length,2);
const checkedAt=Date.now();
const observedDoc={name:"document_engine",state:"staging",health:"ok",version:"fixture-version",lastHeartbeat:new Date(checkedAt)};
const mountedDoc=[{namespace:"documentEngine",queries:1,mutations:1}];
const card=(rows:typeof observedDoc[])=>capabilityProjection(mountedDoc,new Map(),rows,checkedAt).find(c=>c.engine==="document_engine")!;
assert.equal(card([observedDoc]).technicalStatus,"interfaces_et_sonde_ok");assert.equal(card([observedDoc]).productionProof,"non_verifiee");assert.equal(card([{...observedDoc,health:"down"}]).technicalStatus,"incident_technique");assert.equal(card([{...observedDoc,lastHeartbeat:new Date(checkedAt-16*60*1000)}]).technicalStatus,"non_observe");assert.equal(card([{...observedDoc,state:"disabled"}]).technicalStatus,"non_observe");
console.log('PASS: eight business gates, unchanged other active engines, separate historical CI and production proof.');

// Exercise the real tRPC middleware and router surfaces (no HTTP or DB call).
const { engineRegistryRouter } = await import('../router.js');
const caller = (role: string | null) => engineRegistryRouter.createCaller({
  req: { ip: 'fixture-ip' } as never, res: {} as never,
  user: role ? { uid: 77, role, email: 'fixture@example.invalid' } : null,
});
for (const role of [null, 'user', 'pro', 'employee', 'admin']) {
  await assert.rejects(() => caller(role).businessCapabilities(), (error: unknown) =>
    (error as { code?: string }).code === 'FORBIDDEN');
}
const actualCards = await caller('super_admin').businessCapabilities();
assert.deepEqual(actualCards.map(card => card.engine).sort(), [...eight].sort());
assert.ok(actualCards.every(card => card.productionProof === 'non_verifiee' && card.automaticPromotion === 'validation_metier_requise'));
assert.ok(actualCards.every(card => card.surfaces.every(surface => surface.mounted)));
console.log('PASS: real tRPC PDG-only capabilities and mounted router surfaces (no production access).');

// Le tableau de bord métier est une lecture Direction, pas une activation.
const { CONTROL_ROUTE } = await import('../../smart-engine/services/connectors.js');
for (const key of eight) {
  assert.equal(CONTROL_ROUTE[key], key === 'investment' ? '/comptabilite/investissement' : `/superadmin/plan-maitre-fournisseurs#${key}`);
}
const { smartEngineRouter } = await import('../../smart-engine/router.js');
for (const role of [null, 'user', 'pro', 'employee', 'supplier', 'carrier']) {
  const denied = (error: unknown) => (error as {code?:string}).code === 'FORBIDDEN';
  await assert.rejects(() => caller(role).businessDashboard(), denied);
  const smart = smartEngineRouter.createCaller({req:{ip:'fixture-ip'} as never,res:{} as never,user:role ? {uid:77,role,email:'fixture@example.invalid'} : null});
  await assert.rejects(() => smart.enginesOverview(), denied);
}
console.log('PASS: eight exact dashboard routes and unauthorized role denial on both live tRPC projections.');
