/**
 * Moteur Démarches — catalogue des démarches administratives ouvertes au dépôt.
 *
 * Chaque écran de démarche affiche ce que le moteur déclare ici : le type de
 * dossier créé, les champs véhicule attendus et les pièces justificatives à
 * fournir. L'écran ne décide rien ; il envoie au moteur (`createDossier` +
 * `addDocument`) et renvoie vers le suivi du dossier réellement créé.
 */

export type TypeDossierDemarche =
  | "declaration_achat"
  | "declaration_cession"
  | "changement_titulaire"
  | "carte_grise"
  | "vehicule_etranger"
  | "ww_cpi"
  | "w_garage"
  | "duplicata"
  | "correction"
  | "autre";

export type ChampDemarche =
  | "immatriculation"
  | "vin"
  | "marque"
  | "modele"
  | "annee"
  | "vendeurNom"
  | "acheteurNom";

export interface PieceDemarche {
  readonly code: string;
  readonly libelle: string;
  readonly obligatoire: boolean;
}

export interface DemarcheCatalogue {
  /** Code stable, identique au suffixe de l'écran `/demarches/<code>` sauf `ecran` explicite. */
  readonly code: string;
  /** Écran de dépôt lorsque la route diffère du code. */
  readonly ecran?: string;
  readonly titre: string;
  readonly description: string;
  readonly type: TypeDossierDemarche;
  /** Champs véhicule / parties demandés à l'écran. */
  readonly champs: readonly ChampDemarche[];
  readonly pieces: readonly PieceDemarche[];
  /** Note libre proposée à l'écran (motif, précision sur la démarche). */
  readonly noteLibelle?: string;
  /** Choix fermés inscrits dans les notes du dossier (motif de duplicata, type de plaque…). */
  readonly options?: { readonly libelle: string; readonly valeurs: readonly string[] };
  /** Réservée aux professionnels habilités. */
  readonly proUniquement?: boolean;
}

const PIECE_IDENTITE: PieceDemarche = { code: "piece_identite", libelle: "Pièce d'identité", obligatoire: true };
const JUSTIFICATIF_DOMICILE: PieceDemarche = { code: "justificatif_domicile", libelle: "Justificatif de domicile", obligatoire: true };
const CARTE_GRISE: PieceDemarche = { code: "carte_grise", libelle: "Carte grise", obligatoire: true };

export const DEMARCHES_CATALOGUE: readonly DemarcheCatalogue[] = [
  {
    code: "carte-grise-demarche", titre:"Première immatriculation", description:"Préparer le certificat d’immatriculation d’un véhicule neuf ou jamais immatriculé dans le pays.", type:"carte_grise",
    champs:["vin","marque","modele","annee"], noteLibelle:"Situation du véhicule (neuf, jamais immatriculé, provenance, usage)",
    pieces:[PIECE_IDENTITE,JUSTIFICATIF_DOMICILE,{code:"facture_achat",libelle:"Facture ou justificatif d’achat",obligatoire:true},{code:"certificat_conformite",libelle:"Certificat de conformité ou justificatif équivalent (selon le véhicule)",obligatoire:false},{code:"assurance",libelle:"Attestation d’assurance",obligatoire:false}],
  },
  {
    code: "changement-adresse",
    titre: "Changement d'adresse",
    description: "Mise à jour de l'adresse du titulaire sur le certificat d'immatriculation.",
    type: "correction",
    champs: ["immatriculation"],
    noteLibelle: "Nouvelle adresse complète (rue, code postal, ville)",
    pieces: [JUSTIFICATIF_DOMICILE, PIECE_IDENTITE, CARTE_GRISE],
  },
  {
    code: "changement-titulaire",
    titre: "Changement de titulaire",
    description: "Carte grise au nom du nouveau propriétaire après achat.",
    type: "changement_titulaire",
    champs: ["immatriculation", "vin", "marque", "modele", "vendeurNom", "acheteurNom"],
    pieces: [
      CARTE_GRISE,
      PIECE_IDENTITE,
      JUSTIFICATIF_DOMICILE,
      { code: "certificat_cession", libelle: "Certificat de cession (Cerfa)", obligatoire: true },
      { code: "controle_technique", libelle: "Contrôle technique en cours de validité", obligatoire: false },
    ],
  },
  {
    code: "declaration-cession",
    titre: "Déclaration de cession",
    description: "Déclaration par le vendeur de la vente ou du don du véhicule.",
    type: "declaration_cession",
    champs: ["immatriculation", "marque", "modele", "vendeurNom", "acheteurNom"],
    pieces: [
      { code: "certificat_cession", libelle: "Certificat de cession (Cerfa)", obligatoire: true },
      { code: "carte_grise_barree", libelle: "Carte grise barrée, datée et signée", obligatoire: true },
      { code: "piece_identite_vendeur", libelle: "Pièce d'identité du vendeur", obligatoire: true },
    ],
  },
  {
    code: "duplicata-demarche",
    titre: "Duplicata de carte grise",
    description: "Nouvel exemplaire après perte, vol ou détérioration.",
    type: "duplicata",
    champs: ["immatriculation"],
    options: { libelle: "Motif", valeurs: ["Perte", "Vol", "Détérioration"] },
    pieces: [
      PIECE_IDENTITE,
      JUSTIFICATIF_DOMICILE,
      { code: "declaration_perte_vol", libelle: "Déclaration de perte ou de vol (selon le motif)", obligatoire: false },
      {code:"titre_deteriore",libelle:"Certificat détérioré (si disponible)",obligatoire:false},
    ],
  },
  {
    code: "immatriculation-provisoire",
    titre: "Immatriculation provisoire (WW)",
    description: "Certificat provisoire pour circuler en attendant l'immatriculation définitive.",
    type: "ww_cpi",
    champs: ["immatriculation", "vin", "marque", "modele"],
    pieces: [
      { code: "carte_grise_origine", libelle: "Carte grise étrangère ou ancienne", obligatoire: true },
      PIECE_IDENTITE,
      JUSTIFICATIF_DOMICILE,
      { code: "assurance", libelle: "Attestation d'assurance", obligatoire: true },
    ],
  },
  {
    code: "importation-vehicule",
    titre: "Importation de véhicule",
    description: "Immatriculation d'un véhicule acheté à l'étranger.",
    type: "vehicule_etranger",
    champs: ["vin", "marque", "modele", "annee"],
    pieces: [
      { code: "facture_achat", libelle: "Facture d'achat", obligatoire: true },
      { code: "quitus_fiscal", libelle: "Quitus fiscal (provenance UE, si requis)", obligatoire: false },
      { code: "douane_846a", libelle: "Certificat douanier 846 A ou dispense (hors UE)", obligatoire: false },
      { code: "carte_grise_origine", libelle: "Certificat d’immatriculation du pays d’origine, si déjà immatriculé", obligatoire: false },
      { code: "certificat_conformite", libelle: "Certificat de conformité ou justificatif équivalent", obligatoire: false },
      { code: "controle_technique", libelle: "Contrôle technique", obligatoire: false },
      PIECE_IDENTITE,
      JUSTIFICATIF_DOMICILE,
    ],
  },
  {
    code: "succession-vehicule",
    titre: "Succession de véhicule",
    description: "Transfert du véhicule à un héritier.",
    type: "changement_titulaire",
    champs: ["immatriculation", "marque", "modele", "acheteurNom"],
    noteLibelle: "Précisions sur la succession",
    pieces: [
      { code: "acte_deces", libelle: "Acte de décès", obligatoire: true },
      { code: "certificat_heredite", libelle: "Certificat d'hérédité ou acte notarié", obligatoire: true },
      CARTE_GRISE,
      { code: "piece_identite_heritier", libelle: "Pièce d'identité de l'héritier", obligatoire: true },
      JUSTIFICATIF_DOMICILE,
    ],
  },
  {
    code: "ww-garage",
    ecran: "/demarches/w-w-garage",
    titre: "Certificat W garage",
    description: "Demande ou renouvellement du certificat professionnel W garage, distinct du CPI WW.",
    type: "w_garage",
    champs: [],
    noteLibelle: "Raison sociale, activité, usage prévu et demande initiale ou renouvellement",
    proUniquement: true,
    pieces: [
      { code: "kbis", libelle: "Justificatif d’immatriculation de l’entreprise", obligatoire: false },
      {code:"preuve_activite",libelle:"Justificatif fiscal de l’activité automobile (selon situation)",obligatoire:true},
      { code: "piece_identite_dirigeant", libelle: "Pièce d'identité du dirigeant", obligatoire: true },
      { code: "assurance_pro", libelle: "Attestation d'assurance professionnelle", obligatoire: true },
    ],
  },
  {
    code: "plaques-immatriculation",
    titre: "Plaques d'immatriculation",
    description: "Demande de plaques au numéro du véhicule, sous réserve de conformité aux règles locales.",
    type: "autre",
    champs: ["immatriculation"],
    options: { libelle: "Type de plaque", valeurs: ["Standard", "Collection (si éligible)", "Moto", "Utilitaire"] },
    pieces: [CARTE_GRISE, PIECE_IDENTITE],
  },
];

const INTERNATIONAL: Record<string,{titre:string;description:string;noteLibelle:string}> = {
  "carte-grise-demarche":{titre:"Première immatriculation",description:"Préparer la première inscription du véhicule auprès de l’autorité du pays.",noteLibelle:"Lieu, catégorie, véhicule neuf ou d’occasion et situation de propriété"},
  "changement-titulaire":{titre:"Transfert de titulaire",description:"Étudier les formalités locales de transfert après achat ou donation.",noteLibelle:"Lieu, date de transfert, qualité du demandeur et documents déjà disponibles"},
  "declaration-cession":{titre:"Déclaration de vente ou cession",description:"Étudier la notification de vente ou de don selon l’administration compétente.",noteLibelle:"Lieu, date de cession et document de transfert disponible"},
  "duplicata-demarche":{titre:"Remplacement du certificat",description:"Étudier un remplacement en cas de perte, vol ou détérioration du titre local.",noteLibelle:"Lieu, motif et organisme qui avait émis le titre"},
  "immatriculation-provisoire":{titre:"Autorisation ou immatriculation temporaire",description:"Vérifier s’il existe un titre provisoire applicable au véhicule et au pays.",noteLibelle:"Lieu, usage envisagé, destination et dates souhaitées"},
  "ww-garage":{titre:"Autorisation professionnelle de circulation",description:"Étudier les régimes locaux de plaques ou permis professionnels, sans présumer un équivalent du W français.",noteLibelle:"Raison sociale, activité, implantation et usage prévu"},
  "changement-adresse":{titre:"Changement d’adresse",description:"Identifier la formalité de mise à jour des coordonnées dans le pays.",noteLibelle:"Ville de départ, nouvelle ville et organisme émetteur (pas d’adresse personnelle complète à ce stade)"},
  "importation-vehicule":{titre:"Véhicule importé",description:"Étudier les procédures du pays de destination, douanes et conformité.",noteLibelle:"Destination précise, état du véhicule, provenance et documents de transport ou d’achat disponibles"},
  "succession-vehicule":{titre:"Transmission après succession",description:"Identifier les justificatifs successoraux et l’autorité locale compétente.",noteLibelle:"Lieu, qualité de l’héritier et avancement des formalités, sans joindre d’acte à ce stade"},
  "plaques-immatriculation":{titre:"Plaques d’immatriculation",description:"Étudier le format autorisé et les conditions de délivrance ou remplacement local.",noteLibelle:"Lieu, catégorie, type de plaque et situation du véhicule"},
};
export function cataloguePourPays(pays?:string, origine?:string):readonly DemarcheCatalogue[] {
  return DEMARCHES_CATALOGUE.map(d=>{
    if(pays && pays!=="FR") {
      const repere=INTERNATIONAL[d.code];
      return {...d,...repere,pieces:[],champs:d.code==="ww-garage"?[]:[...new Set<ChampDemarche>([...d.champs.filter(c=>c!=="vendeurNom"&&c!=="acheteurNom"),"immatriculation","vin","marque"])],options:d.code==="duplicata-demarche"?d.options:undefined};
    }
    // Le régime d'importation dépend de la provenance. Les pièces listées
    // sont indicatives ; l'autorité peut demander un équivalent ou une dispense.
    return d;
  });
}
const PAR_CODE = new Map(DEMARCHES_CATALOGUE.map((d) => [d.code, d]));

/** Route de l'écran de dépôt d'une démarche du catalogue. */
export function ecranDemarche(d: DemarcheCatalogue): string {
  return d.ecran ?? `/demarches/${d.code}`;
}

export function demarcheParCode(code: string): DemarcheCatalogue | undefined {
  return PAR_CODE.get(code);
}
