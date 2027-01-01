/**
 * Partner Engine — catalogue des services partenaires (point 36).
 *
 * Un partenaire couvre un ou plusieurs services dans une zone. Les mots-clés
 * servent au point 37 : reconnaître, dans les recherches réellement faites par
 * les visiteurs, qu'un besoin concerne ce service. Ils vivent ici plutôt que
 * dans une requête SQL pour qu'ajouter un service ne demande pas de toucher au
 * moteur de détection.
 */
export interface PartnerServiceDef {
  code: string;
  label: string;
  /** Métiers du portail Pro capables de couvrir ce service. */
  professions: string[];
  /** Mots-clés observés dans les recherches (minuscules, sans accent obligatoire). */
  keywords: string[];
}

export const PARTNER_SERVICES: PartnerServiceDef[] = [
  {
    code: "vente_vehicule",
    label: "Vente de véhicules / annonces",
    professions: ["vendeur", "concessionnaire"],
    keywords: ["vente voiture", "annonce voiture", "vehicule occasion", "véhicule occasion", "voiture neuve"],
  },
  {
    code: "vehicule_sur_commande",
    label: "Véhicules sur commande",
    professions: ["vendeur", "concessionnaire"],
    keywords: ["vehicule sur commande", "véhicule sur commande", "import voiture", "recherche vehicule"],
  },
  {
    code: "catalogue_fournisseur",
    label: "Catalogue fournisseur / stock professionnel",
    professions: ["vendeur", "concessionnaire", "pieces", "fournisseur"],
    keywords: ["fournisseur automobile", "catalogue auto", "stock professionnel", "grossiste automobile"],
  },
  {
    code: "controle_technique",
    label: "Contrôle technique",
    professions: ["controle_technique"],
    keywords: ["controle technique", "contrôle technique", "ct auto", "controle tech"],
  },
  {
    code: "garage",
    label: "Garage / entretien",
    professions: ["garage"],
    keywords: ["garage", "entretien", "revision", "révision", "reparation", "réparation", "vidange", "embrayage"],
  },
  {
    code: "mecanicien_domicile", label: "Mécanicien à domicile", professions: ["mecanicien_domicile"],
    keywords: ["mecanicien a domicile", "mécanicien à domicile", "mecanicien mobile", "mécanicien mobile"],
  },
  {
    code: "pneumatiques", label: "Pneumatiques et montage", professions: ["pneumatiques"],
    keywords: ["montage pneus", "equilibrage pneus", "équilibrage pneus", "crevaison", "géométrie pneus"],
  },
  {
    code: "diagnostic_auto", label: "Diagnostic automobile", professions: ["diagnostic_auto"],
    keywords: ["diagnostic automobile", "diagnostic electronique", "diagnostic électronique", "recherche de panne"],
  },
  {
    code: "fabrication_auto", label: "Fabrication automobile et équipementiers", professions: ["fabricant"],
    keywords: ["fabricant automobile", "fabricant pieces", "fabricant pièces", "fabrication automobile"],
  },
  {
    code: "comptable_independant", label: "Comptabilité indépendante", professions: ["comptable_independant"],
    keywords: ["comptable independant", "comptable indépendant"],
  },
  {
    code: "carrosserie",
    label: "Carrosserie",
    professions: ["carrosserie"],
    keywords: ["carrosserie", "carrossier", "peinture auto", "debosselage", "débosselage", "pare-brise"],
  },
  {
    code: "depannage",
    label: "Dépannage / remorquage",
    professions: ["depannage"],
    keywords: ["depannage", "dépannage", "remorquage", "remorqueur", "panne"],
  },
  {
    code: "pieces",
    label: "Pièces automobiles",
    professions: ["pieces"],
    keywords: ["piece", "pièce", "pieces auto", "plaquette", "pneu", "batterie", "amortisseur"],
  },
  {
    code: "location",
    label: "Location de véhicule",
    professions: ["loueur"],
    keywords: ["location", "louer", "louer voiture", "location utilitaire"],
  },
  {
    code: "vtc_taxi",
    label: "Location de véhicules VTC / Taxi",
    professions: ["vtc_taxi"],
    keywords: ["location vtc", "location taxi", "louer voiture vtc", "louer voiture taxi", "location voiture taxi", "location voiture chauffeur"],
  },
  {
    code: "transport",
    label: "Transport / livraison de véhicule",
    professions: ["transport_livraison"],
    keywords: ["transport vehicule", "transport véhicule", "livraison vehicule", "convoyage"],
  },
  {
    code: "comptabilite",
    label: "Comptabilité",
    professions: ["comptabilite"],
    keywords: ["comptable", "comptabilite", "comptabilité", "expert comptable", "bilan"],
  },
  {
    code: "lavage",
    label: "Lavage / préparation",
    professions: ["garage", "lavage", "preparateur"],
    keywords: ["lavage", "nettoyage auto", "preparation esthetique", "préparation esthétique", "detailing"],
  },
];

export function findPartnerService(code: string): PartnerServiceDef | undefined {
  return PARTNER_SERVICES.find((s) => s.code === code);
}
