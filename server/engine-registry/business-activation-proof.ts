/**
 * Server-only production proof verification boundary.
 * A verifier must check actual domain records against the explicit evidence
 * kinds in business-capabilities.ts, excluding demos, fixtures and sandbox,
 * and link the references to the SAME actual business workflow. It must not
 * read unrestricted user-supplied activation_test_evidence as an authority.
 *
 * Only the order verifier can currently link live signed receipts, a completed
 * decision/history and Document OS official serials to the same sale.
 * Existing generic health probes, successful CI, manually configured carrier
 * methods, incomplete supplier contract refs and local ledger entries cannot
 * establish them. This is intentionally fail-closed, not a feature flag or
 * manual bypass. Add each real verifier here after its scoped integration test;
 * the activation transaction will use it without removing the guard.
 */
import type { db } from "../db.js";
import {
  businessActivationBlockReason, hasCompleteProductionEvidence,
  type VerifiedProductionEvidence,
} from "./business-capabilities.js";

type ReadOnlyRegistryDb = Pick<typeof db, "select">;
type DomainVerifier = (read: ReadOnlyRegistryDb) => Promise<VerifiedProductionEvidence | null>;
const productionVerifiers: Readonly<Record<string, DomainVerifier>> = Object.freeze({
  order_engine:async read=>(await import("../order-engine/activation-proof.js")).readVerifiedOrderActivation(read),
});

export async function readBusinessActivationProof(name: string, read: ReadOnlyRegistryDb): Promise<VerifiedProductionEvidence | null> {
  const verifier = productionVerifiers[name];
  if (!verifier || process.env.NODE_ENV!=="production") return null;
  // A failed/unavailable read must never become permission to activate.
  try {
    const evidence = await verifier(read);
    return hasCompleteProductionEvidence(name, evidence) ? evidence : null;
  } catch {
    return null;
  }
}

export async function inspectBusinessActivation(name: string, from: string, to: string, read: ReadOnlyRegistryDb) {
  const reason = businessActivationBlockReason(name, from, to);
  if (!reason) return { blocker: null, evidence: null };
  const evidence = await readBusinessActivationProof(name, read);
  return { blocker: businessActivationBlockReason(name, from, to, evidence), evidence };
}

export async function checkBusinessActivation(name: string, from: string, to: string, read: ReadOnlyRegistryDb) {
  return (await inspectBusinessActivation(name, from, to, read)).blocker;
}
