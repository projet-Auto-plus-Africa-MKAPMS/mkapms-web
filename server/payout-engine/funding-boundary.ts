/**
 * The payout engine is staged. Source events and local pricing are not money
 * received. A provider adapter needs to establish the exact, settled and
 * unreversed funding allocation (source, document/order, currency, amount,
 * beneficiary), then persist it atomically before a live ledger write.
 * Neither a paid boolean, a delivery trace nor a Direction declaration proves
 * that allocation. There is deliberately no environment or caller override.
 *
 * The internal ledger functions remain independently testable on disposable
 * databases; every production ingress goes through this boundary.
 */
export function requireVerifiedPayoutFunding(source: "vehicle_sale" | "logistics_leg" | "payout_schedule", sourceId: number): void {
  if (!Number.isSafeInteger(sourceId) || sourceId <= 0) throw new Error("Source de versement invalide");
  throw new Error(`Financement non rapproché : ${source} #${sourceId}. Aucun versement ni déblocage sans affectation des fonds encaissés vérifiée.`);
}
