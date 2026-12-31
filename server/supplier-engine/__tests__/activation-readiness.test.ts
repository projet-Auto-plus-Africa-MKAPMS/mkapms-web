import assert from "node:assert/strict";
import { supplierContractIsBound, supplierConnectionReady, supplierSignerAccountMatches } from "../contract.js";
const now = new Date("2026-12-01T00:00:00Z");
const profile = { id: 21, supplierType: "pieces", companyLegalName: "Example test SARL" };
const terms = { party: "fournisseur", counterpartyName: profile.companyLegalName, status: "actif", startAt: null, endAt: null, terminatedAt: null };
const doc = { type: "partenariat_fournisseur", status: "signe", refType: "supplier_profile", refId: 21, userId: 42, contenu: "Fixture", pdfUrl: null };
assert.ok(supplierContractIsBound(profile, terms, doc, now));
for (const override of [{ refId: 22 }, { refType: "order" }, { status: "genere" }, { type: "vente_vehicule" }, { contenu: null, pdfUrl: "http://fake.example/test.pdf" }, { userId: null }]) {
  assert.equal(supplierContractIsBound(profile, terms, { ...doc, ...override }, now), false);
}
for (const override of [{ status: "expire" }, { party: "transporteur" }, { counterpartyName: "Other supplier" }, { endAt: now }, { terminatedAt: now }, { startAt: new Date("2027-01-01") }]) {
  assert.equal(supplierContractIsBound(profile, { ...terms, ...override }, doc, now), false);
}
const connection = { active: true, environment: "production", status: "configured", method: "manuel", lastHealthStatus: "ok", lastHealthCheckAt: now };
assert.ok(supplierConnectionReady(connection));
for (const override of [{ active: false }, { environment: "sandbox" }, { status: "not_connected" }, { status: "disabled" }, { lastHealthStatus: "not_connected" }, { method: "csv" }, { method: "api_rest" }, { lastHealthCheckAt: null }]) {
  assert.equal(supplierConnectionReady({ ...connection, ...override }), false);
}
const supplierProfile = { ...profile, partnerId: 99 };
const supplier = { accountType: "supplier", supplierProfileId: 21, partnerId: null, status: "ready_for_onboarding", revokedAt: null };
const carrier = { accountType: "carrier", supplierProfileId: null, partnerId: 99, status: "active", revokedAt: null };
assert.ok(supplierSignerAccountMatches(supplierProfile, supplier));
assert.ok(supplierSignerAccountMatches({ ...supplierProfile, supplierType: "transport" }, carrier));
assert.equal(supplierSignerAccountMatches(supplierProfile, carrier), false);
assert.equal(supplierSignerAccountMatches(supplierProfile, { ...supplier, status: "revoked" }), false);
assert.equal(supplierSignerAccountMatches(supplierProfile, { ...supplier, supplierProfileId: 22 }), false);
assert.equal(supplierSignerAccountMatches(supplierProfile, { ...supplier, partnerId: 98 }), false);
assert.equal(supplierSignerAccountMatches({ ...supplierProfile, supplierType: "transport" }, { ...carrier, partnerId: 98 }), false);
console.log("Supplier readiness: 29 assertions passed (synthetic only).");
