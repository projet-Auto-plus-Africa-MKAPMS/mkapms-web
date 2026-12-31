/** Disposable native PostgreSQL-only integration test, with actual source
 * publication transactions and NO external products, customers or payments.
 */
import assert from "node:assert/strict";
import {eq,sql} from "drizzle-orm";
const target=new URL(process.env.DATABASE_URL || "postgresql://invalid.invalid/no_database");
assert(process.env.PUBLICATION_TEST_DB==="disposable" && ["postgresql:","postgres:"].includes(target.protocol)&&["localhost","127.0.0.1","[::1]"].includes(target.hostname)&&target.pathname==="/test_supplier_publication_atomic","Only a dedicated disposable loopback test_supplier_publication_atomic database is allowed.");
process.env.STRIPE_SECRET_KEY="";
process.env.STRIPE_PUBLISHABLE_KEY="";
process.env.STRIPE_WEBHOOK_SECRET="";
const {db,pool}=await import("../../db.js");
const {annonces,users,partsCatalog,partsCompatibility,partsStock,partsShops}=await import("../../schema.js");
const {supplierProfiles}=await import("../../supplier-engine/schema.js");
const {vehicleItems,vehicleAvailability,vehiclePricing,vehicleTerritories,vehiclePublicationLog,vehicleAuditLog}=await import("../schema.js");
const {partsCanonical,partsSupplierItems,partsPricing,partsStockLedger,partsTerritories,partsCompatibilityChecks,partsPublicationLog,partsAuditLog}=await import("../../parts-engine/schema.js");
const vehicle=await import("../service.js");
const parts=await import("../../parts-engine/service.js");
try {
  assert.equal((await db.select({n:sql<number>`count(*)::int`}).from(vehicleItems))[0].n,0);
  assert.equal((await db.select({n:sql<number>`count(*)::int`}).from(partsSupplierItems))[0].n,0);
  const [actor]=await db.insert(users).values({email:"publication-test-pdg@example.invalid",name:"PDG fixture",role:"super_admin",accountType:"professionnel",staffPosition:"pdg",status:"active"}).returning({id:users.id});
  const [supplier]=await db.insert(supplierProfiles).values({reference:"FIX-PUB-001",partnerId:9999,supplierType:"multi",companyLegalName:"Fixture only",countryCode:"FR",kybStatus:"verifie",status:"actif",territoriesAllowed:["FR"]}).returning();
  const [v]=await db.insert(vehicleItems).values({reference:"FIXTURE-VEH-PUB",supplierProfileId:supplier.id,supplierVehicleId:"V001",ingestMethod:"manuel",status:"READY_TO_PUBLISH",normalizedData:{marque:"Fixture",modele:"Test"}}).returning();
  await db.insert(vehiclePricing).values({vehicleItemId:v.id,supplierCurrency:"EUR",supplierPrice:"1000",publicPrice:"1100",publicCurrency:"EUR"});
  await db.insert(vehicleTerritories).values({vehicleItemId:v.id,allowedSaleCountries:["FR"],pickupCountryCode:"FR",pickupCity:"Paris"});
  await db.insert(vehicleAvailability).values({vehicleItemId:v.id,status:"unavailable"});
  const publishV=()=>vehicle.validerEtPublier({vehicleItemId:v.id,actorId:actor.id});
  await assert.rejects(publishV,/Disponibilité/);
  assert.equal((await db.select().from(annonces).where(eq(annonces.reference,`MKA-VEH-${v.id}`))).length,0);
  await db.update(vehicleAvailability).set({status:"available"}).where(eq(vehicleAvailability.vehicleItemId,v.id));
  await assert.rejects(publishV,/Disponibilité/); // ancienne ligne automatique sans preuve
  await vehicle.assurerDisponibilite(v.id,{actorId:actor.id,sourceReference:"TEST SUPPLIER FIXTURE CONFIRMATION"});
  await db.insert(vehicleAuditLog).values({vehicleItemId:v.id,action:"vehicle.resynchronized",actorId:actor.id});
  await assert.rejects(publishV,/Disponibilité/); // preuve antérieure à une resynchronisation
  await vehicle.assurerDisponibilite(v.id,{actorId:actor.id,sourceReference:"TEST SUPPLIER FIXTURE UPDATED CONFIRMATION"});
  await db.update(supplierProfiles).set({status:"suspendu"}).where(eq(supplierProfiles.id,supplier.id));
  await assert.rejects(publishV,/Fournisseur/);
  await db.update(supplierProfiles).set({status:"actif"}).where(eq(supplierProfiles.id,supplier.id));
  await db.update(vehicleTerritories).set({allowedSaleCountries:["US"]}).where(eq(vehicleTerritories.vehicleItemId,v.id));
  await assert.rejects(publishV,/Territoire/);
  await db.update(vehicleTerritories).set({allowedSaleCountries:["FR"]}).where(eq(vehicleTerritories.vehicleItemId,v.id));
  const resultsV=await Promise.allSettled(Array.from({length:5},publishV));
  assert.equal(resultsV.filter(r=>r.status==="fulfilled").length,1);
  assert.equal((await db.select().from(annonces).where(eq(annonces.reference,`MKA-VEH-${v.id}`))).length,1);
  assert.equal((await db.select().from(vehiclePublicationLog).where(eq(vehiclePublicationLog.vehicleItemId,v.id))).length,1);
  assert.equal((await db.select().from(vehicleAuditLog).where(eq(vehicleAuditLog.vehicleItemId,v.id))).filter(r=>r.action==="vehicle.published").length,1);

  const [canonical]=await db.insert(partsCanonical).values({reference:"FIXTURE-CANONICAL"}).returning();
  const [p]=await db.insert(partsSupplierItems).values({reference:"FIXTURE-PART-PUB",supplierProfileId:supplier.id,supplierPartId:"P001",ingestMethod:"manuel",status:"READY_TO_PUBLISH",canonicalPartId:canonical.id,canonicalMatchStatus:"confirme",normalizedData:{nomPiece:"Fixture only"}}).returning();
  await db.insert(partsPricing).values({supplierItemId:p.id,supplierPrice:"10",supplierCurrency:"EUR",retailPriceHt:"11",retailPriceTtc:"13.20",retailCurrency:"EUR"});
  await db.insert(partsTerritories).values({supplierItemId:p.id,allowedSaleCountries:["FR"]});
  await db.insert(partsStockLedger).values({supplierItemId:p.id,physicalQuantity:1,reservedQuantity:1,stockStatus:"IN_STOCK"});
  await db.insert(partsCompatibilityChecks).values([
    {supplierItemId:p.id,marque:"Verified_Fixture",matchLevel:"VERIFIED_COMPATIBLE",source:"Fixture verified"},
    {supplierItemId:p.id,marque:"Likely_Fixture",matchLevel:"LIKELY_COMPATIBLE",source:"Fixture likely"},
  ]);
  const publishP=()=>parts.validerEtPublier({supplierItemId:p.id,actorId:actor.id});
  await assert.rejects(publishP,/Stock disponible/);
  assert.equal((await db.select().from(partsCatalog).where(eq(partsCatalog.referenceInterne,p.reference))).length,0);
  await db.update(partsStockLedger).set({physicalQuantity:4,reservedQuantity:0,stockStatus:"IN_STOCK"}).where(eq(partsStockLedger.supplierItemId,p.id));
  await db.update(supplierProfiles).set({status:"suspendu"}).where(eq(supplierProfiles.id,supplier.id));
  await assert.rejects(publishP,/Fournisseur/);
  await db.update(supplierProfiles).set({status:"actif"}).where(eq(supplierProfiles.id,supplier.id));
  const resultsP=await Promise.allSettled(Array.from({length:5},publishP));
  assert.equal(resultsP.filter(r=>r.status==="fulfilled").length,1);
  const catalog=await db.select().from(partsCatalog).where(eq(partsCatalog.referenceInterne,p.reference));
  assert.equal(catalog.length,1);
  assert.equal((await db.select().from(partsStock).where(eq(partsStock.catalogId,catalog[0].id))).length,1);
  assert.equal((await db.select().from(partsPublicationLog).where(eq(partsPublicationLog.supplierItemId,p.id))).length,1);
  assert.equal((await db.select().from(partsAuditLog).where(eq(partsAuditLog.supplierItemId,p.id))).filter(r=>r.action==="part.published").length,1);
  const compat=await db.select().from(partsCompatibility).where(eq(partsCompatibility.catalogId,catalog[0].id));
  assert.deepEqual(compat.map(r=>r.marque),["Verified_Fixture"]);
  assert.equal((await db.select().from(partsShops).where(eq(partsShops.ownerId,actor.id))).length,1);
  console.log("PASS supplier publication native PostgreSQL: current supplier, territory & stock gates; 1 publication, 1 audit; no uncertain compatibility");
} finally { await pool.end(); }
