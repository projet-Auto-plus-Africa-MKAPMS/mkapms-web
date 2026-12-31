// Exclusivement pour les suites DB isolées : ces données synthétiques
// ne sont jamais des preuves commerciales ni des activations de production.
import { and, eq } from "drizzle-orm";
import { db } from "../../db.js";
import { contractTerms } from "../../contract-os/index.js";
import { documentSignatures, generatedDocuments } from "../../modules/contracts.js";
import { supplierCarrierAccounts, supplierProfiles } from "../schema.js";

export async function signedContractFixture(profile: typeof supplierProfiles.$inferSelect, actorId: number) {
  const signerId = 1000000000 + profile.id;
  await db.insert(supplierCarrierAccounts).values({ userId: signerId, accountType: profile.supplierType === "transport" ? "carrier" : "supplier", supplierProfileId: profile.supplierType === "transport" ? null : profile.id, partnerId: profile.supplierType === "transport" ? profile.partnerId : null, status: "ready_for_onboarding", grantedBy: actorId });
  const [document] = await db.insert(generatedDocuments).values({ type: "partenariat_fournisseur", status: "signe", refType: "supplier_profile", refId: profile.id, userId: signerId, contenu: "Fixture de test, aucune valeur contractuelle." }).returning();
  await db.insert(documentSignatures).values({ documentId: document.id, signerId, signed: true, signedAt: new Date() });
  const [terms] = await db.insert(contractTerms).values({ documentId: document.id, party: profile.supplierType === "transport" ? "transporteur" : "fournisseur", counterpartyName: profile.companyLegalName, createdBy: actorId }).returning();
  return terms.id;
}

export async function cleanupSignedContractFixture(profileId: number) {
  const documents = await db.select({ id: generatedDocuments.id }).from(generatedDocuments).where(and(eq(generatedDocuments.refType, "supplier_profile"), eq(generatedDocuments.refId, profileId), eq(generatedDocuments.contenu, "Fixture de test, aucune valeur contractuelle.")));
  for (const document of documents) {
    await db.delete(contractTerms).where(eq(contractTerms.documentId, document.id));
    await db.delete(documentSignatures).where(eq(documentSignatures.documentId, document.id));
    await db.delete(generatedDocuments).where(eq(generatedDocuments.id, document.id));
  }
  await db.delete(supplierCarrierAccounts).where(eq(supplierCarrierAccounts.userId, 1000000000 + profileId));
}
