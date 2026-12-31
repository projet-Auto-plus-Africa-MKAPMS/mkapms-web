/** Prérequis métier des moteurs en préparation. Lecture uniquement.
 * Une preuve CI sur base jetable, ou une table de configuration, ne vaut pas
 * une première mise en service métier. Ce catalogue n'est pas un journal de
 * preuves et ne doit jamais alimenter activation_test_evidence.
 */
export interface CapabilityCard {
  engine: string;
  namespaces: readonly string[];
  scope: string;
  testFile: string;
  prerequisite: string;
  ci?: { run: number; job: number; commit: string; scope: string };
}
const ci806 = { run: 52071043970, job: 161005720023, commit: "dc79c9a1282b5bb120290f008114a6fdfc6c83df" };
export const BUSINESS_CAPABILITIES: readonly CapabilityCard[] = [
  { engine: "document_engine", namespaces:["documentEngine"], scope:"Écarts documentaires fournisseur/véhicule, possession, remise et exigences par étape.", testFile:"server/document-engine/__tests__/document-engine.test.ts", prerequisite:"Exigence documentaire réelle validée par la Direction, avec vérification des déclencheurs de versement." },
  { engine: "logistics_engine", namespaces:["logisticsEngine"], scope:"Devis véhicules, routage multi-trajets, suivi, clés transporteur et vérification de webhook.", testFile:"server/logistics-engine/__tests__/logistics-engine.test.ts", prerequisite:"Premier transporteur réel connecté et signature webhook validée avec ce transporteur." },
  { engine: "order_engine", namespaces:["orderEngine"], scope:"Commande véhicule, transitions employé/client, décision, documents et suivi.", testFile:"server/order-engine/__tests__/order-engine-integration.test.ts", prerequisite:"Première commande réelle complète et contrôlée en production.", ci:{...ci806,scope:"38/38 vérifications sur PostgreSQL jetable : vente sur commande. Aucun paiement réel."} },
  { engine: "parts_engine", namespaces:["partsEngine"], scope:"Ingestion fournisseur, OEM, compatibilité, stock, territoires et publication pièces.", testFile:"server/parts-engine/__tests__/parts-engine.test.ts", prerequisite:"Premier fournisseur actif et première pièce réelle publiée de bout en bout." },
  { engine: "payout_engine", namespaces:["payoutEngine"], scope:"Politiques et étapes de versement, ledger, journal et validations.", testFile:"server/payout-engine/__tests__/payout-engine.test.ts", prerequisite:"Premier versement validé par la Direction et transfert réel Stripe Connect ou équivalent vérifié." },
  { engine: "supplier_engine", namespaces:["supplierEngine","supplierPortal"], scope:"Onboarding, KYB, contrats, connexions, mapping et historique.", testFile:"server/supplier-engine/__tests__/supplier-engine.test.ts", prerequisite:"Premier fournisseur réel : KYB vérifié, contrat signé, connexion et activation Direction." },
  { engine: "vehicle_engine", namespaces:["vehicleEngine"], scope:"Ingestion fournisseur, qualité, doublons, territoires, stock et publication véhicule.", testFile:"server/vehicle-engine/__tests__/vehicle-engine.test.ts", prerequisite:"Premier fournisseur actif et premier véhicule réel publié de bout en bout." },
  { engine: "investment", namespaces:["investment"], scope:"Candidature, suivi et autorisations ; contrats, revenus et versements restent un périmètre distinct.", testFile:"server/investment/__tests__/candidatures-access.integration.test.ts", prerequisite:"Validation juridique/comptable et preuve d'un parcours contractuel et financier réel autorisé, sans promesse de rendement.", ci:{...ci806,scope:"1/1 test d'intégration PostgreSQL jetable : accès et projection candidature. Aucun investissement réel."} },
];

/**
 * Evidence contract for a future server-side verifier. It must read live,
 * owner-linked business records and exclude demo/sandbox/fixture data, not
 * accept arbitrary text or the generic test evidence endpoint.
 */
export const PRODUCTION_EVIDENCE_KINDS: Readonly<Record<string, readonly string[]>> = {
  document_engine: ["custody_requirement", "custody_receipt_verified", "document_trigger_verified"],
  logistics_engine: ["carrier_production_connection", "carrier_signed_webhook_verified", "owned_tracking_event"],
  order_engine: ["completed_order", "confirmed_matching_payment", "order_decision_history", "required_documents"],
  parts_engine: ["verified_active_supplier", "published_part", "stock_territory_verification", "publication_audit"],
  payout_engine: ["direction_payout_approval", "provider_live_transfer", "ledger_reconciliation"],
  supplier_engine: ["kyb_verified", "signed_owner_contract", "production_connection_payload_verified"],
  vehicle_engine: ["verified_active_supplier", "published_vehicle", "stock_territory_verification", "publication_audit"],
  investment: ["legal_approval", "accounting_approval", "signed_non_demo_contract", "authorized_financial_operation"],
};

export interface VerifiedProductionEvidence {
  engine: string;
  environment: "production";
  checkedAt: string;
  references: readonly { kind: string; ref: string }[];
}

/** Called only with output from the server verifier, not endpoint input. */
export function hasCompleteProductionEvidence(name: string, evidence: VerifiedProductionEvidence | null, now = Date.now()): boolean {
  const expected = PRODUCTION_EVIDENCE_KINDS[name];
  if (!expected || !evidence || evidence.engine !== name || evidence.environment !== "production") return false;
  const time = Date.parse(evidence.checkedAt);
  if (!Number.isFinite(time) || time > now || now - time > 24 * 60 * 60 * 1000) return false;
  return evidence.references.length === expected.length &&
    expected.every(kind => evidence.references.filter(ref => ref.kind === kind && ref.ref.trim().length > 0).length === 1);
}

/** Administrative commands, rollback and auto-reconcile use the same gate.
 * Current active engines are never reclassified. A transition into active
 * needs live evidence; no API input or freely recorded test can supply it. */
export function businessActivationBlockReason(name: string, from: string, to: string, evidence: VerifiedProductionEvidence | null = null): string | null {
  if (to !== "active" || from === "active") return null;
  const card = BUSINESS_CAPABILITIES.find(c => c.engine === name);
  if (!card || hasCompleteProductionEvidence(name, evidence)) return null;
  return "Validation métier spécifique requise avant activation : " + card.prerequisite +
    " Aucune preuve de production vérifiée n'est encore intégrée à la décision.";
}

/** Même avec preuve future, aucune promotion automatique pour ces domaines :
 * la décision de mise en service appartient à la Direction. */
export function autoActivationHoldReason(name: string, state: string): string | null {
  if (state !== "staging" && state !== "disabled") return null;
  return businessActivationBlockReason(name, state, "active");
}

export function capabilityProjection(
  mounted: ReadonlyArray<{ namespace: string; queries: number; mutations: number }>,
  verified: ReadonlyMap<string, VerifiedProductionEvidence | null> = new Map(),
) {
  return BUSINESS_CAPABILITIES.map(card => ({
    ...card,
    surfaces: card.namespaces.map(namespace => ({
      namespace,
      mounted: mounted.some(r => r.namespace === namespace && r.queries+r.mutations > 0),
    })),
    // Aucun dossier brut ou référence sensible exposé : uniquement le verdict.
    productionProof: hasCompleteProductionEvidence(card.engine, verified.get(card.engine) ?? null)
      ? "verifiee" as const : "non_verifiee" as const,
    automaticPromotion: "validation_metier_requise" as const,
  }));
}
