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

/** Garde conservatrice : la preuve générique de l'audit n'est pas une décision
 * métier. Les huit moteurs restent éligibles à une décision PDG explicite,
 * jamais à une promotion automatique via compteurs/fixtures. Aucun état
 * déjà actif ne change, aucun autre moteur n'est concerné.
 */
export function autoActivationHoldReason(name: string, state: string): string | null {
  if (state !== "staging" && state !== "disabled") return null;
  const card = BUSINESS_CAPABILITIES.find(c => c.engine === name);
  return card ? "Validation métier spécifique requise avant activation : " + card.prerequisite : null;
}

export function capabilityProjection(mounted: ReadonlyArray<{ namespace: string; queries: number; mutations: number }>) {
  return BUSINESS_CAPABILITIES.map(card => ({
    ...card,
    surfaces: card.namespaces.map(namespace => ({
      namespace,
      mounted: mounted.some(r => r.namespace === namespace && r.queries+r.mutations > 0),
    })),
    // Cette fiche n'inspecte aucun dossier réel et ne certifie pas la production.
    productionProof: "non_verifiee" as const,
    automaticPromotion: "validation_metier_requise" as const,
  }));
}
