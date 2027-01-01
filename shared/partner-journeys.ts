/** Parcours de candidature (pas un catalogue d'offres actives).
 * Les codes métier opérationnels restent ceux du Pro Portal et du Partner Engine.
 * Les autres métiers sont des dossiers à examiner, sans activation automatique.
 */
export interface PartnerJourney {
  code: string;
  profile: string;
  label: string;
  photo: string;
  desc: string;
  intro: string;
  activities: string[];
  questions: [string, string, string][];
  documents: string[];
  process: string[];
  local: boolean;
  manual?: boolean;
  credit?: { author: string; source: string; license: string; licenseUrl: string };
}
export const PARTNER_JOURNEYS: PartnerJourney[] = [
  {
    code:"garage", profile:"service-automobile", label:"Garages et ateliers", photo:"/b2b-pro/garage.webp",
    desc:"Entretien, diagnostic, mécanique et réparation.",
    intro:"Présentez les prestations que votre atelier sait réaliser, les véhicules pris en charge et vos disponibilités. Le dossier permet d'étudier l'orientation de demandes de devis et de rendez-vous vers votre établissement.",
    activities:["Entretien et révision","Diagnostic électronique","Réparation mécanique","Pneumatiques","Carrosserie","Intervention mobile"],
    questions:[["vehicules","Véhicules pris en charge","Ex. voitures, utilitaires, hybrides"],["equipements","Équipements et capacité de l’atelier","Ex. ponts, valise, nombre de postes"],["disponibilites","Horaires et délais habituels","Ex. sur rendez-vous, interventions urgentes"]],
    documents:["Immatriculation de l’entreprise","Assurances et qualifications selon les travaux réalisés"],
    process:["Indiquez les spécialités, les équipements et la zone couverte.","L’équipe vérifie le dossier et les conditions du pays.","Après accord et configuration, les demandes compatibles peuvent être orientées vers votre atelier."],local:true,
  },
  {
    code:"vendeur",profile:"vendeur-vehicules",label:"Vendeurs VN et VO",photo:"/b2b-pro/vente.webp",desc:"Vente de véhicules neufs et d’occasion.",
    intro:"Présentez votre activité de négoce : véhicules en stock, arrivages ou commandes sur recherche. Le dossier distingue les véhicules réellement disponibles des véhicules à commander.",
    activities:["Véhicules neufs","Véhicules d’occasion","Reprise","Véhicules sur commande","Vente aux professionnels"],
    questions:[["stock","Stock et types de véhicules","Ex. 15 occasions, utilitaires"],["approvisionnement","Origine et fonctionnement des commandes","Ex. stock propre, réseau de négociants"],["livraison","Remise, livraison et suivi après-vente","Ex. sur site, livraison nationale"]],
    documents:["Immatriculation professionnelle","Justificatifs d’origine, de propriété et conditions de vente"],
    process:["Décrivez le stock et les conditions commerciales.","L’équipe examine l’activité et les justificatifs.","Si autorisé, publiez des annonces vérifiées avec disponibilité, prix et conditions réels."],local:false,
  },
  {
    code:"loueur",profile:"location-mobilite",label:"Loueurs · location classique",photo:"/b2b-pro/auto.webp",desc:"Location de véhicules aux particuliers et professionnels, courte et longue durée.",
    intro:"Présentez votre parc de location, les agences, les durées, les conditions de mise à disposition et de retour. L’offre doit distinguer les véhicules disponibles de ceux déjà réservés.",
    activities:["Courte durée","Longue durée","Location utilitaire","Location professionnelle","Livraison et reprise"],
    questions:[["parc","Composition et taille du parc","Ex. 20 citadines, 5 utilitaires"],["agences","Agences et lieux de remise","Villes, aéroports, livraison"],["conditions","Conditions de location","Caution, kilométrage, assurance, retour"]],
    documents:["Immatriculation de l’entreprise","Assurance adaptée au parc locatif"],
    process:["Précisez les véhicules, durées et lieux de remise.","Les conditions de location et la disponibilité sont examinées.","Après validation, configurez le parc et les conditions avant toute réservation."],local:false,
  },
  {
    code:"depannage",profile:"depannage",label:"Dépanneurs",photo:"/b2b-pro/depannage.webp",desc:"Assistance, remorquage et dépannage.",
    intro:"Déclarez les moyens d’assistance routière, les véhicules remorquables et votre disponibilité réelle. Les interventions sont étudiées selon la distance, le matériel et les autorisations applicables.",
    activities:["Dépannage sur place","Remorquage","Assistance batterie","Transport après panne","Intervention hors horaires"],
    questions:[["materiel","Matériel et capacité","Ex. plateau, charge maximale"],["horaires","Disponibilité et délais de prise en charge","Ex. 8 h–20 h, astreinte"],["contraintes","Types de véhicules et limites","Ex. voitures, utilitaires, accès difficiles"]],
    documents:["Immatriculation et assurances","Autorisations requises selon les lieux d’intervention"],
    process:["Indiquez le rayon et les moyens de dépannage.","L’équipe examine la capacité et les contraintes locales.","Une intervention ne peut être confiée qu’après validation de la demande et disponibilité."],local:true,
  },
  {
    code:"controle_technique",profile:"controle",label:"Centres de contrôle technique",photo:"/b2b-pro/controle.webp",desc:"Contrôles réglementaires et rendez-vous.",
    intro:"Présentez un centre de contrôle technique distinct d’un atelier de réparation. Précisez les catégories de véhicules, les créneaux et les contrôles que vous êtes autorisé à réaliser.",
    activities:["Contrôle périodique","Contre-visite","Véhicules légers","Deux-roues","Véhicules professionnels"],
    questions:[["centre","Adresse et installations du centre","Ex. deux lignes de contrôle"],["agrements","Périmètre d’agrément déclaré","Catégories et pays d’exercice"],["creneaux","Horaires et durée des contrôles","Ex. lundi–samedi, créneaux sur réservation"]],
    documents:["Justificatif d’immatriculation","Agrément ou autorisation du centre applicable"],
    process:["Décrivez les contrôles et les installations.","Le périmètre réglementaire et les documents sont examinés.","Les créneaux ne sont proposés qu’après validation et configuration du centre."],local:true,
  },
  {
    code:"transport_livraison",profile:"transporteur",label:"Transporteurs",photo:"/b2b-pro/transport.webp",desc:"Transport et livraison de véhicules.",
    intro:"Présentez vos itinéraires et votre capacité de transport. Les demandes doivent distinguer convoyage, transport groupé, livraison de pièces et acheminement international.",
    activities:["Convoyage","Transport sur plateau","Porte-voitures","Livraison de pièces","Transport international"],
    questions:[["trajets","Couloirs et destinations desservis","Ex. villes de départ et d’arrivée"],["capacite","Matériel et capacité de chargement","Ex. plateau 1 véhicule, porte-voitures"],["suivi","Délais, suivi et preuve de livraison","Ex. créneaux d’enlèvement, suivi"]],
    documents:["Assurance marchandises ou véhicules transportés","Autorisations selon les trajets et le matériel"],
    process:["Précisez les itinéraires, véhicules et capacités.","L’équipe examine les conditions et les documents.","Une mission nécessite ensuite un trajet, un tarif et une prise en charge confirmés."],local:false,
  },
  {
    code:"pieces",profile:"pieces-automobiles",label:"Vendeurs de pièces",photo:"/b2b-pro/pieces.webp",desc:"Pièces détachées, accessoires et fournitures.",
    intro:"Présentez votre magasin ou catalogue de pièces. Indiquez l’origine, la compatibilité véhicule, les références et la disponibilité ; une pièce ne doit pas être proposée sans information fiable.",
    activities:["Pièces neuves","Pièces d’occasion","Reconditionné","Accessoires","Outillage et consommables"],
    questions:[["catalogue","Familles de pièces et références","Ex. freinage, filtres, références constructeur"],["stock","Gestion des stocks et compatibilités","Ex. inventaire, CSV, références OEM"],["expedition","Expédition, retrait et retours","Zones, délais, conditions"]],
    documents:["Immatriculation professionnelle","Justificatifs d’origine et informations de conformité applicables"],
    process:["Décrivez le catalogue, les stocks et les compatibilités.","Les conditions de vente et de livraison sont examinées.","Les références vérifiées pourront être configurées dans le catalogue professionnel."],local:false,
  },
  {
    code:"preparateur",profile:"preparateur",label:"Préparateurs automobiles",photo:"/b2b-pro/preparation.webp",desc:"Préparation avant vente, detailing, personnalisation esthétique.",
    intro:"Un préparateur remet le véhicule en présentation avant une vente, une livraison ou une restitution : correction esthétique, lustrage, protection et préparation intérieure. Les travaux mécaniques ou modifications techniques nécessitent un périmètre distinct.",
    activities:["Préparation avant vente","Préparation avant livraison","Polissage et lustrage","Protection carrosserie","Personnalisation esthétique"],
    questions:[["specialites","Spécialités de préparation","Ex. detailing, traitement carrosserie"],["installations","Installations, produits et matériel","Ex. atelier fixe, intervention mobile"],["controleQualite","Contrôle qualité et délais","Ex. état initial, photos avant/après"]],
    documents:["Justificatifs professionnels","Assurance et qualifications adaptées aux travaux proposés"],
    process:["Décrivez précisément les opérations réalisées.","Les capacités et conditions de prise en charge sont examinées.","Après validation, les prestations esthétiques compatibles pourront être proposées."],local:true,
  },
  {
    code:"concessionnaire",profile:"concessionnaire",label:"Concessionnaires",photo:"/b2b-pro/partenaires.webp",desc:"Distribution et commercialisation automobile.",
    intro:"Présentez votre réseau de distribution, les marques représentées, les points de vente et l’organisation du service après-vente. Les annonces et commandes doivent correspondre à un stock ou une commande documentée.",
    activities:["Véhicules neufs","Véhicules d’occasion","Commandes constructeur","Après-vente","Vente aux entreprises"],
    questions:[["marques","Marques et réseau représentés","Ex. marques, concession ou agence"],["pointsVente","Points de vente et stock","Villes, nombre de véhicules"],["sav","Organisation de la livraison et du SAV","Ex. ateliers, garanties commerciales"]],
    documents:["Immatriculation","Justificatif de représentation de marque si applicable"],
    process:["Présentez vos établissements et marques.","L’équipe examine la distribution et les conditions.","Après accord, configurez annonces et services selon les droits validés."],local:false,
  },
  {
    code:"bornes_recharge",profile:"bornes-recharge",label:"Bornes électriques",photo:"/b2b-pro/recharge.webp",desc:"Recharge et infrastructures électriques.",
    intro:"Pour les exploitants, installateurs et gestionnaires de stations de recharge. Précisez les sites existants ou projets, leur état et les caractéristiques techniques. Une borne projetée n’est pas présentée comme disponible.",
    activities:["Exploitation de bornes","Installation","Maintenance","Recharge de flotte","Projet d’infrastructure"],
    questions:[["sites","Sites et état d’exploitation","Adresses, en service ou projet"],["connecteurs","Puissance et connecteurs","Ex. AC/DC, kW, Type 2/CCS"],["acces","Accès, horaires et tarification","Public/privé, conditions"]],
    documents:["Immatriculation","Autorisations, assurances et qualifications techniques selon le pays"],
    process:["Décrivez les installations et leur état réel.","L’équipe étudie le périmètre technique et territorial.","Le dossier ne publie ni borne ni disponibilité automatiquement."],local:false,manual:true,
    credit:{author:"Ivan Radic",source:"https://commons.wikimedia.org/wiki/File:Close-up_of_an_electric_car_charging_station_with_a_car_plugged_in.jpg",license:"CC BY 2.0",licenseUrl:"https://creativecommons.org/licenses/by/2.0/"},
  },
  {
    code:"import_export",profile:"import-export",label:"Import-export",photo:"/b2b-pro/import.webp",desc:"Commerce international de véhicules et pièces.",
    intro:"Pour les importateurs, exportateurs et sociétés de négoce transfrontalier. Précisez les pays d’origine et de destination, les marchandises et les responsabilités de transport, dédouanement et livraison.",
    activities:["Import véhicules","Export véhicules","Import pièces","Export pièces","Coordination logistique"],
    questions:[["corridors","Pays d’origine et de destination","Ex. Europe–Afrique, ports"],["marchandises","Marchandises et volumes","Types de véhicules ou pièces"],["responsabilites","Conditions de transport et douane","Ex. Incoterms, documents, interlocuteurs"]],
    documents:["Immatriculation","Autorisations et justificatifs de commerce international applicables"],
    process:["Identifiez les corridors et les responsabilités.","Les conditions documentaires et de livraison sont examinées.","Une opération nécessite un devis et des modalités confirmés, sans réservations automatiques."],local:false,manual:true,
  },
  {
    code:"fournisseur",profile:"fournisseur",label:"Fournisseurs et grossistes",photo:"/b2b-pro/port.webp",desc:"Approvisionnement et distribution professionnelle.",
    intro:"Présentez un catalogue professionnel, les produits disponibles, les quantités minimales, les modalités d'approvisionnement et les pays de livraison. Les tarifs et disponibilités devront être vérifiables.",
    activities:["Grossiste pièces","Équipementier","Fournisseur véhicules","Accessoires et consommables","Dropshipping professionnel"],
    questions:[["gammes","Gammes et formats de catalogue","Ex. pièces, CSV, API"],["conditions","Quantités minimales et conditions B2B","Ex. par unité, lot, palette"],["logistique","Délais, entrepôts, expédition et retours","Pays couverts, règles de livraison"]],
    documents:["Immatriculation","Conditions commerciales et traçabilité des références"],
    process:["Présentez le catalogue et les conditions d’approvisionnement.","L’équipe vérifie les modalités commerciales et logistiques.","Les intégrations et références réellement approuvées sont configurées séparément."],local:false,
  },
  {
    code:"vtc_taxi",profile:"vtc-taxi",label:"Location VTC et taxis",photo:"/categories/vtc_taxi_electrique.jpg",desc:"Location de voitures destinées aux professionnels VTC et taxis.",
    intro:"Pour les loueurs de voitures destinées aux professionnels VTC et taxis. Présentez les véhicules, la durée de location, les lieux de remise et les conditions du parc locatif. Ce service porte sur la location de véhicules, pas sur la réservation de courses.",
    activities:["Location de véhicules VTC","Location de voitures taxi","Location courte durée","Location longue durée","Mise à disposition de flotte locative"],
    questions:[["chauffeurs","Parc de véhicules à louer","Ex. 4 berlines adaptées aux VTC"],["zones","Agences et lieux de remise","Ex. villes et agences de location"],["disponibilites","Durées, disponibilité et conditions de location","Ex. durée, caution, assurance, kilométrage"]],
    documents:["Immatriculation de l’entreprise et justificatifs professionnels","Assurance adaptée à la location de véhicules VTC ou taxi"],
    process:["Déclarez précisément le parc et les conditions de location.","Les documents, assurances et dispositions locales sont examinés.","Après validation, les demandes de location compatibles pourront être étudiées selon les dispositifs disponibles."],local:true,
  },
  {
    code:"expert_auto",profile:"expert-auto",label:"Experts automobiles",photo:"/images/services/diagnostic.jpg",desc:"Expertise, évaluation et accompagnement.",
    intro:"Pour les spécialistes de l’évaluation de véhicules, des constats d’état et des expertises techniques. Déclarez le périmètre exact des missions, votre indépendance et les méthodes utilisées.",
    activities:["Évaluation de véhicule","Inspection avant achat","Constat d’état","Expertise technique","Rapport pour professionnels"],
    questions:[["specialites","Spécialités et types de véhicules","Ex. VO, utilitaires, sinistres"],["qualifications","Qualifications et périmètre d’intervention","Ex. expertise agréée si applicable"],["rapports","Modalités de visite et de rapport","Ex. sur place, rapport écrit, délai"]],
    documents:["Immatriculation","Qualifications et habilitations applicables à l’expertise déclarée"],
    process:["Décrivez les missions et les qualifications.","L’équipe examine les méthodes et limites de l’intervention.","Le dossier est étudié avant toute mise en relation ou attribution."],local:true,manual:true,
  },
  {
    code:"lavage",profile:"lavage",label:"Lavage automobile",photo:"/b2b-pro/lavage.webp",desc:"Nettoyage intérieur, extérieur et entretien esthétique.",
    intro:"Pour les centres de lavage fixes, services mobiles et professionnels du nettoyage automobile. Présentez les formules, les types de véhicules acceptés et les conditions de réalisation, sans les confondre avec la réparation mécanique.",
    activities:["Lavage extérieur","Nettoyage intérieur","Lavage complet","Lavage mobile","Nettoyage de flotte"],
    questions:[["modeLavage","Installations et mode d’intervention","Centre fixe, mobile, manuel ou automatique"],["formules","Formules et véhicules acceptés","Ex. intérieur, extérieur, SUV, utilitaires"],["capacite","Capacité, horaires et conditions","Ex. sur rendez-vous, durée par véhicule"]],
    documents:["Immatriculation professionnelle","Assurances et conditions locales d’exploitation applicables"],
    process:["Décrivez les formules, la capacité et les zones.","L’équipe examine les conditions d’exploitation.","Après accord, les demandes compatibles de lavage pourront être orientées selon la disponibilité."],local:true,
    credit:{author:"Juanacosta84",source:"https://commons.wikimedia.org/wiki/File:Mobile_Wash_partner_washing_a_car.jpg",license:"CC BY-SA 4.0",licenseUrl:"https://creativecommons.org/licenses/by-sa/4.0/"},
  },
  {
    code:"flotte",profile:"flotte",label:"Gestionnaires de flottes",photo:"/b2b-pro/offres.webp",desc:"Gestion et suivi de parcs automobiles.",
    intro:"Pour les entreprises et prestataires responsables d’un parc automobile. Présentez le nombre de véhicules, les besoins d'entretien, de renouvellement, de suivi et de coordination multi-sites.",
    activities:["Gestion de parc","Maintenance planifiée","Renouvellement","Suivi des coûts","Gestion de plusieurs sites"],
    questions:[["parc","Nombre et types de véhicules","Ex. 35 utilitaires, 10 voitures"],["sites","Sites et zones d’exploitation","Ex. agences, dépôts, pays"],["besoins","Besoins de gestion et reporting","Ex. entretiens, disponibilités, suivi des coûts"]],
    documents:["Immatriculation","Délégation de gestion ou justificatif du parc selon situation"],
    process:["Décrivez le parc et les objectifs de gestion.","L’équipe analyse les besoins et le périmètre.","Une configuration adaptée est étudiée avant activation ; aucun véhicule n’est ajouté automatiquement."],local:false,manual:true,
  },
];
/** Autres métiers déjà exposés par le Pro Portal, sans modifier la grille des 16. */
export const ADDITIONAL_PARTNER_JOURNEYS: PartnerJourney[] = [
  {
    code:"carrosserie",profile:"carrosserie",label:"Carrosserie et peinture",photo:"/b2b-pro/preparation.webp",desc:"Tôlerie, débosselage et remise en état.",
    intro:"Présentez les opérations de carrosserie et de peinture réellement prises en charge, les installations, les véhicules acceptés et les contraintes de remise en état.",
    activities:["Tôlerie","Débosselage","Peinture","Réparation carrosserie","Vitrage"],
    questions:[["travaux","Travaux pratiqués","Ex. éléments démontables, peinture"],["installations","Installations et capacité","Ex. cabine, postes de travail"],["delais","Délais et modalités de devis","Ex. inspection du véhicule avant devis"]],
    documents:["Immatriculation","Assurances et qualifications selon les travaux"],
    process:["Décrivez les travaux et l'atelier.","L'équipe examine les capacités et les conditions.","Les demandes compatibles pourront être étudiées après validation."],local:true,
  },
  {
    code:"comptabilite",profile:"comptabilite",label:"Comptabilité",photo:"/b2b-pro/partenaires.webp",desc:"Accompagnement comptable professionnel.",
    intro:"Présentez les catégories d'entreprises que vous accompagnez, vos spécialités, votre territoire d'exercice et les modalités d'intervention. Ne transmettez aucun dossier client ici.",
    activities:["Tenue comptable","Facturation","Bilan","Accompagnement administratif","Suivi professionnel"],
    questions:[["clientele","Entreprises accompagnées","Ex. TPE, garages, distributeurs"],["perimetre","Périmètre et qualifications","Ex. pays, spécialités"],["modalites","Modalités et délais de prise en charge","Ex. à distance, en cabinet"]],
    documents:["Immatriculation","Habilitation ou inscription professionnelle si applicable"],
    process:["Décrivez le périmètre des missions.","Les qualifications et conditions sont examinées.","Une mise en relation éventuelle dépend d'un accord distinct."],local:false,
  },
  {
    code:"assurance_finance",profile:"assurance_finance",label:"Assurance et financement",photo:"/b2b-pro/vente.webp",desc:"Accompagnement assurance et financement automobile.",
    intro:"Présentez votre statut et les activités d'assurance ou de financement pour lesquelles vous êtes habilité. Une candidature ne constitue ni une offre de crédit, ni un contrat d'assurance, ni une activation de paiements.",
    activities:["Assurance automobile","Assurance professionnelle","Courtier","Financement automobile","Accompagnement des entreprises"],
    questions:[["statut","Statut et activité déclarés","Ex. assureur, intermédiaire"],["territoires","Territoires et clientèle","Ex. entreprises, particuliers"],["habilitations","Périmètre des habilitations","Ex. activités autorisées et contraintes"]],
    documents:["Immatriculation","Habilitations et justificatifs réglementaires applicables"],
    process:["Décrivez les activités autorisées.","L'équipe examine le cadre territorial et professionnel.","Aucune offre n'est publiée automatiquement après candidature."],local:false,manual:true,
  },
  {
    code:"mecanicien_domicile",profile:"mecanicien-domicile",label:"Mécanicien à domicile",photo:"/images/services/garage.jpg",desc:"Interventions mécaniques mobiles chez le client.",
    intro:"Présentez votre activité de mécanicien mobile, les interventions que vous réalisez sur place, vos équipements transportables, vos horaires et votre zone de déplacement. Votre fiche prestataire est examinée avant d'être visible dans le parcours Mécanicien à domicile.",
    activities:["Diagnostic automobile","Vidange et filtres","Freinage","Batterie et démarrage","Entretien courant","Petite mécanique","Contrôles préventifs"],
    questions:[["vehicules","Véhicules pris en charge","Types de véhicules et motorisations"],["equipements","Équipements mobiles et limites d'intervention","Matériel transportable, travaux nécessitant un atelier"],["disponibilites","Créneaux et déplacements","Horaires, frais de déplacement et secteurs desservis"]],
    documents:["Justificatifs d’activité indépendante ou d’entreprise","Assurance professionnelle et qualifications adaptées aux interventions"],
    process:["Présentez vos prestations et votre zone de déplacement.","L’équipe vérifie votre dossier et votre fiche professionnelle.","Après validation, votre fiche pourra être visible dans le portail Mécanicien à domicile, et les devis resteront gérés sur MKA.P-MS."],local:true,
  },
  {
    code:"pneumatiques",profile:"pneumatiques",label:"Centres et spécialistes pneumatiques",photo:"/b2b-pro/frein.webp",desc:"Montage, équilibrage, géométrie et réparation de pneus.",
    intro:"Présentez votre centre ou service mobile spécialisé en pneumatiques, les dimensions traitées, le matériel et les interventions réellement proposées. Précisez les limites de prise en charge selon le véhicule.",
    activities:["Montage de pneus","Équilibrage","Réparation de crevaison","Géométrie","Pneumatiques professionnels"],
    questions:[["dimensions","Dimensions et véhicules acceptés","Tourisme, utilitaires, poids lourds"],["materiel","Matériel et installations","Démonte-pneu, équilibreuse, géométrie"],["creneaux","Disponibilité et délais","Sur rendez-vous ou visite au centre"]],
    documents:["Justificatifs d’activité professionnelle","Assurances et qualifications selon les travaux"],process:["Décrivez les opérations et les véhicules pris en charge.","Le dossier et les moyens techniques sont examinés.","Les demandes compatibles sont étudiées après validation."],local:true,
  },
  {
    code:"diagnostic_auto",profile:"diagnostic-auto",label:"Spécialistes du diagnostic automobile",photo:"/images/services/diagnostic.jpg",desc:"Recherche de pannes et contrôles techniques non réglementaires.",
    intro:"Présentez vos méthodes d’identification de pannes, les systèmes et véhicules compatibles et votre matériel de diagnostic. Distinguez les contrôles réellement mesurés des simples conseils ; ce métier ne remplace pas un centre de contrôle technique réglementaire.",
    activities:["Diagnostic électronique","Recherche de pannes","Contrôles électriques","Analyse de symptômes","Rapport de diagnostic"],
    questions:[["systemes","Systèmes et véhicules compatibles","Électronique, électrique, motorisations"],["materiel","Outils et méthodes","Valises et tests réellement disponibles"],["rapports","Modalités et délais du diagnostic","Sur site ou en atelier, rapport écrit"]],
    documents:["Justificatifs d’activité professionnelle","Assurances et qualifications adaptées"],process:["Déclarez les compétences et l’équipement.","L’équipe examine les conditions d’intervention.","Les demandes sont orientées après validation et selon les moyens disponibles."],local:true,
  },
  {
    code:"fabricant",profile:"fabricant",label:"Fabricants automobiles et équipementiers",photo:"/b2b-pro/pieces.webp",desc:"Production de véhicules, pièces et équipements.",
    intro:"Présentez votre capacité de fabrication, les produits et références fabriqués, les marchés desservis et les possibilités de collaboration avec les professionnels. Le dossier distingue la fabrication, la distribution et l'approvisionnement.",
    activities:["Fabrication véhicules","Fabrication pièces","Équipements automobiles","Production sur cahier des charges","Approvisionnement en lots"],
    questions:[["production","Capacités et spécialités de fabrication","Produits, références, quantités"],["qualite","Qualité et conformité documentées","Certifications applicables, traçabilité"],["logistique","Marchés et modalités de livraison","Pays desservis, délais, conditions"]],
    documents:["Immatriculation professionnelle","Justificatifs de production et conformité applicables"],process:["Déclarez les produits et capacités de fabrication.","L’équipe vérifie les références et conditions.","Toute collaboration commerciale nécessite un accord distinct."],local:false,
  },
  {
    code:"comptable_independant",profile:"comptable-independant",label:"Comptables indépendants",photo:"/b2b-pro/offres.webp",desc:"Accompagnement comptable indépendant des professionnels.",
    intro:"Présentez votre activité indépendante, vos missions, vos qualifications et les territoires où vous pouvez exercer. Précisez le type d'entreprises accompagnées sans communiquer d'informations confidentielles de clients.",
    activities:["Suivi comptable","Facturation","Préparation administrative","Accompagnement des entreprises","Reporting"],
    questions:[["clientele","Entreprises accompagnées","Indépendants, garages, entreprises"],["perimetre","Qualifications et périmètre","Pays, habilitations, spécialités"],["modalites","Délais et mode d’intervention","À distance, sur place, forfait"]],
    documents:["Justificatifs d’activité professionnelle","Habilitation ou inscription professionnelle si applicable"],process:["Décrivez votre périmètre d’exercice.","Les qualifications et conditions sont examinées.","La mise en relation reste soumise à un accord distinct."],local:false,
  },
];
export const ALL_PARTNER_JOURNEYS = [...PARTNER_JOURNEYS,...ADDITIONAL_PARTNER_JOURNEYS];
export const partnerJourney = (value: string) => ALL_PARTNER_JOURNEYS.find(j => j.profile === value || j.code === value);

/** URLs métiers dédiées ; l'entrée sans profil reste le formulaire général. */
export const PARTNER_APPLICATION_PATH="/partenaires/inscription-partenaire";
export const HOME_MECHANIC_PROFESSION="mecanicien_domicile";
export const partnerApplicationPath=(profile?:string)=>{const j=profile?partnerJourney(profile):undefined;return j?PARTNER_APPLICATION_PATH+"?profil="+encodeURIComponent(j.profile):PARTNER_APPLICATION_PATH;};
export const HOME_MECHANIC_PROVIDER_PATH=PARTNER_APPLICATION_PATH+"?profil=mecanicien-domicile";
