/**
 * MKA.P-MS — Métadonnées SEO curées pour les pages publiques principales.
 *
 * Chaque page importante a un titre + description riches en mots-clés (FR),
 * injectés côté serveur pour les robots (Google, Bing, assistants conversationnels).
 * Les pages non listées ici retombent sur les meta par défaut du domaine
 * ou sur une entrée `seo_pages` en base (pages programmatiques).
 */

export interface StaticSeo {
  title: string;
  description: string;
  keywords?: string;
  /** JSON-LD additionnel pour cette page (ajouté en plus du BreadcrumbList). */
  schema?: object;
}

/** Clé = chemin exact (sans query). */
export const STATIC_SEO: Record<string, StaticSeo> = {
  "/confidentialite": { title: "Politique de confidentialité et données personnelles", description: "Consultez les informations relatives au traitement, à la conservation des données et aux modalités d’exercice de vos droits." },
  "/suppression-compte": { title: "Supprimer son compte et demander l’effacement des données", description: "Découvrez les données concernées et la procédure de demande de suppression de compte pour les applications et services MKA.P-MS." },
  "/confiance": { title: "Sécurité et bonnes pratiques des transactions automobiles", description: "Consultez les informations de sécurité et les précautions utiles lors de vos recherches, échanges et transactions." },
  "/mission": { title: "Notre mission pour les services automobiles", description: "Découvrez la mission de MKA.P-MS, une plateforme de mise en relation proposant plusieurs parcours automobiles selon les marchés." },
  "/b2b": { title: "Portail B2B et services pour professionnels de l’automobile", description: "Explorez les services destinés aux garages, vendeurs, loueurs, fournisseurs et entreprises, ainsi que les parcours professionnels disponibles." },
  "/partenaires": { title: "Devenir partenaire automobile ou présenter son activité", description: "Découvrez les métiers de l’écosystème et les parcours de candidature adaptés à votre activité et à votre pays." },
  "/partenaires/inscription-partenaire": { title: "Inscription et candidature des professionnels partenaires", description: "Préparez une candidature professionnelle avec les informations et justificatifs demandés. L’accès dépend de l’examen du dossier." },
  "/missions-professionnelles": { title: "Missions, prestations et renfort professionnel pour entreprises", description: "Découvrez les possibilités de mise en relation pour des missions professionnelles, des prestations et des besoins en compétences." },
  "/pro/demarrer": { title: "Démarrer une activité professionnelle sur la plateforme", description: "Explorez le parcours de démarrage destiné aux professionnels et les étapes nécessaires selon votre activité." },
  "/import-africa": { title: "Importation et exportation de véhicules vers l’Afrique", description: "Découvrez les parcours automobiles liés à l’importation et au transport de véhicules et vérifiez les conditions du pays concerné." },
  "/comptables": { title: "Trouver un cabinet comptable ou présenter ses services", description: "Recherchez un cabinet référencé selon sa localisation et son activité ou préparez une candidature professionnelle pour présenter vos services." },
  "/marketing/publicites-pro": { title: "Publicité pour votre activité automobile", description: "Découvrez les possibilités de visibilité professionnelle et préparez une demande publicitaire. Les conditions dépendent de l’examen du dossier." },
  "/marketing/espaces-publicitaires": { title: "Espaces publicitaires et visibilité sur la plateforme", description: "Explorez les parcours de présentation des offres publicitaires et demandez les modalités adaptées à votre activité." },
  "/demande-publicite": { title: "Présenter une demande de publicité professionnelle", description: "Décrivez votre activité et vos besoins de visibilité pour préparer une demande publicitaire adaptée." },
  "/operations/controle-qualite-global": { title: "Centre qualité des services automobiles et signalement", description: "Accédez aux parcours de vérification, à l’assistance et au signalement d’un problème concernant un service. Suivez votre demande selon votre compte." },

  "/depot-annonce": { title: "Déposer une annonce de vente ou de location automobile", description: "Choisissez le type de véhicule et préparez les informations nécessaires pour vendre ou louer un véhicule. Particuliers et professionnels disposent d’un parcours de dépôt." },
  "/louer/particulier": { title: "Location de voiture pour particuliers", description: "Recherchez un véhicule de location selon le lieu de départ et les dates souhaitées. Vérifiez le tarif et les conditions de chaque offre." },
  "/louer/pro": { title: "Location de véhicules pour entreprises et professionnels", description: "Recherchez un véhicule adapté à votre activité, selon le lieu, les dates et les offres disponibles. Consultez les conditions du loueur." },
  "/louer/utilitaires": { title: "Location d’utilitaires et de fourgons", description: "Choisissez un utilitaire selon vos besoins de transport, la période et le lieu de départ. Consultez les offres de location disponibles." },
  "/louer/camions": { title: "Location de camions et véhicules de transport", description: "Parcourez les offres de location de camions et vérifiez les caractéristiques et conditions proposées." },
  "/louer/minibus": { title: "Location de minibus", description: "Recherchez un minibus selon la capacité, les dates et les conditions de location indiquées." },
  "/louer/mkapms": { title: "Offres de location officielles MKA.P-MS", description: "Consultez les véhicules de location officiels publiés et les conditions propres à chaque offre." },
  "/louer/vtc-taxi": { title: "Location de véhicules pour VTC et taxis", description: "Recherchez les véhicules proposés à la location pour un usage professionnel de transport de personnes et vérifiez les conditions de chaque offre." },
  "/voiture-occasion": { title: "Annonces de voitures d’occasion", description: "Recherchez une voiture d’occasion et consultez les annonces disponibles selon les caractéristiques du véhicule." },
  "/demarches/carte-grise-demarche": { title: "Demander un certificat d’immatriculation", description: "Préparez votre dossier d’immatriculation en sélectionnant le pays et les informations du véhicule." },
  "/demarches/changement-adresse": { title: "Changer l’adresse d’un certificat d’immatriculation", description: "Préparez une demande de changement d’adresse et consultez les justificatifs à vérifier selon le pays." },
  "/demarches/changement-titulaire": { title: "Changer le titulaire d’un véhicule", description: "Préparez une demande de changement de titulaire d’un véhicule et identifiez les justificatifs applicables." },
  "/demarches/declaration-cession": { title: "Déclarer la cession d’un véhicule", description: "Préparez les informations et documents nécessaires à la déclaration de cession selon votre pays." },
  "/demarches/immatriculation-provisoire": { title: "Demande d’immatriculation provisoire", description: "Préparez une demande de titre provisoire et vérifiez les formalités applicables dans votre pays." },
  "/demarches/plaques-immatriculation": { title: "Demander des plaques d’immatriculation", description: "Préparez votre demande de plaques selon le véhicule, le pays et les caractéristiques applicables." },
  "/demarches/succession-vehicule": { title: "Démarches pour un véhicule reçu en succession", description: "Préparez une demande liée à une succession et vérifiez les justificatifs auprès de l’autorité compétente." },
  "/univers": { title: "Univers automobiles et services internationaux", description: "Explorez les services MKA.P-MS : transactions automobiles, location, entretien, pièces, transport, accompagnement professionnel et assistance." },
  "/investisseurs/espace-investisseurs": { title: "Espace investisseurs international MKA.P-MS", description: "Découvrez le modèle de collaboration économique temporaire, les univers automobiles, les profils et le parcours de candidature avant étude." },
  "/investisseurs/objectif-global": { title: "Vision et développement international MKA.P-MS", description: "Explorez les périmètres d’activité, les marchés et les projets de développement de l’écosystème. Les conditions sont étudiées par dossier." },
  "/garage-plus": { title: "Garage+ Pro : gestion d’atelier automobile", description: "Découvrez les outils professionnels de suivi des interventions, agenda et stock, ainsi que le parcours de candidature du garage. Accès selon validation et services connectés." },
  "/livraison-vehicule": { title: "Transport de véhicules et convoyage international", description: "Préparez un devis de transport automobile selon les pays, le gabarit et les modes disponibles. Suivi après confirmation du dossier." },
  "/historique": { title: "Vérifier l’historique d’un véhicule", description: "Identifiez le véhicule par pays, immatriculation ou VIN pour préparer une demande de vérification des informations effectivement accessibles." },
  "/marketing": { title: "Marketing et développement professionnel", description: "Découvrez les outils de visibilité, les demandes publicitaires, la fidélité et les parcours professionnels proposés selon leur disponibilité." },

  "/aide": {
    title: "Centre d’aide automobile international : assistance, guides et réclamations",
    description: "Trouvez les réponses sur les annonces, locations, garages, pièces, démarches, dépannage, paiements et sécurité. Contactez l’assistance MKA.P-MS et suivez votre dossier.",
    keywords: "centre aide automobile, support client automobile, assistance, réclamation automobile, suivi demande, aide compte, paiement, pièces, démarches, garage",
  },
  "/demarches": {title:"Démarches automobiles : immatriculation, cession, importation",description:"Préparez vos démarches automobiles par pays, du changement de titulaire au duplicata ou à l’importation. Suivez vos demandes enregistrées sur MKA.P-MS.",keywords:"démarches automobile, certificat immatriculation, carte grise, cession, duplicata, véhicule importé"},
  "/demarches/duplicata-demarche": {title:"Duplicata du certificat d’immatriculation",description:"Perte, vol ou détérioration : choisissez la juridiction et préparez une demande de remplacement du titre."},
  "/demarches/w-w-garage": {title:"Certificat W garage et autorisation professionnelle",description:"Préparez une demande de certificat W garage en France ou d’orientation vers une autorisation professionnelle automobile dans le pays concerné."},
  "/demarches/importation-vehicule": {title:"Démarches pour un véhicule importé",description:"Sélectionnez le pays de provenance et de destination pour préparer votre demande d’immatriculation et vérifier les formalités locales."},
  "/acheter": {
    title: "Acheter un véhicule neuf ou d’occasion près de chez vous",
    description:
      "Recherchez des voitures et véhicules à vendre par pays, ville, budget et type de vendeur. Consultez les annonces de particuliers et de professionnels disponibles.",
    keywords:
      "acheter voiture, voiture occasion, voiture neuve, annonces auto, achat véhicule, achat de véhicules, achat de véhicules autour de moi, véhicule à vendre autour de moi",
  },
  "/acheter/particulier": {
    title: "Acheter une voiture d’occasion entre particuliers",
    description:
      "Parcourez les annonces de véhicules vendus par des particuliers. Filtrez votre recherche selon le pays, la ville, le budget et les caractéristiques recherchées.",
    keywords: "achat voiture particulier, voiture occasion particulier, annonce auto particulier",
  },
  "/acheter/professionnel": {
    title: "Acheter une voiture auprès d’un professionnel",
    description:
      "Recherchez les annonces de garages, vendeurs et concessionnaires. Consultez les caractéristiques du véhicule et les conditions propres à chaque vendeur.",
    keywords: "voiture professionnel, concessionnaire, garage vendeur, voiture garantie",
  },
  "/acheter/mkapms-officiel": {
    title: "Véhicules vendus par MKA.P-MS",
    description:
      "Consultez les annonces officielles de la plateforme, les caractéristiques des véhicules et les conditions de vente indiquées sur chaque fiche.",
    keywords: "véhicule officiel, voiture certifiée, voiture garantie mkapms",
  },
  "/acheter/utilitaires": {
    title: "Acheter un utilitaire d'occasion ou neuf",
    description:
      "Fourgons, camionnettes et utilitaires d'occasion ou neufs pour professionnels et particuliers. Comparez et achetez votre utilitaire sur MKA.P-MS.",
    keywords: "acheter utilitaire, fourgon occasion, camionnette, utilitaire pro",
  },
  "/acheter/moto": {
    title: "Acheter une moto ou un scooter",
    description:
      "Explorez les catégories de motos et scooters neufs ou d’occasion, recherchez selon vos critères et vérifiez les annonces effectivement disponibles.",
    keywords: "acheter moto, scooter occasion, deux-roues, moto neuve",
  },
  "/acheter/reprise": {
    title: "Estimer et demander la reprise de son véhicule",
    description: "Découvrez les étapes d’une reprise, obtenez une estimation indicative et préparez une demande. L’offre et la vente restent soumises à confirmation.",
    keywords: "reprise voiture, estimation reprise véhicule, offre de reprise automobile",
  },
  "/recherche-universelle": {
    title: "Rechercher un véhicule, un garage, des pièces ou un service",
    description: "Explorez les services automobiles MKA.P-MS pour particuliers et professionnels. Utilisez le guide et les accès directs adaptés à votre recherche.",
    keywords: "recherche automobile, véhicule, garage, pièces détachées, services automobiles",
  },
  "/acheter/estimation": {
    title: "Estimer le prix de vente de sa voiture",
    description:
      "Préparez une estimation indicative de votre véhicule selon ses caractéristiques. Comparez les informations disponibles avant de fixer un prix de vente.",
    keywords: "estimation voiture, cote auto, valeur véhicule, estimer sa voiture gratuitement",
  },
  "/acheter/minibus": {
    title: "Acheter un minibus d'occasion ou neuf",
    description:
      "Minibus d'occasion et neufs pour groupes, familles, associations et transport collectif. Toutes capacités, toutes marques. Comparez et achetez votre minibus sur MKA.P-MS.",
    keywords: "acheter minibus, minibus occasion, minibus transport collectif, minibus 9 places, minibus familial",
  },
  "/acheter/camions-engins": {
    title: "Engins & Machines d'occasion ou neufs | MKA.P-MS",
    description:
      "Pelleteuses, grues mobiles, tracteurs agricoles, chariots télescopiques, bulldozers, moissonneuses, tombereaux, nacelles, compacteurs. Achetez votre engin ou machine sur MKA.P-MS.",
    keywords: "engin chantier achat, pelleteuse occasion, grue mobile, tracteur agricole, chariot télescopique, bulldozer, moissonneuse, tombereau, nacelle, compacteur, foreuse, chariot élévateur",
  },
  "/acheter/encheres": {
    title: "Enchères automobiles internationales pour professionnels",
    description:
      "Portail international MKA.P-MS : enchères automobiles, reprises, flottes, lots professionnels et véhicules sur commande. Consultation ouverte, enchères réservées aux professionnels vérifiés.",
    keywords: "enchères automobiles internationales, enchère voiture professionnel, achat voiture export, véhicules sur commande, reprise flotte automobile",
  },
  "/louer": {
    title: "Louer un véhicule près de chez vous",
    description:
      "Recherchez des voitures et utilitaires à louer selon votre destination, vos dates et votre profil. Consultez les offres et leurs conditions lorsque disponibles.",
    keywords: "louer voiture, location auto, location longue durée, LLD, location utilitaire, véhicule en location, véhicule en location autour de moi, location de véhicule autour de moi",
  },
  "/vendre": {
    title: "Vendre sa voiture et publier une annonce automobile",
    description:
      "Particulier ou professionnel, préparez votre annonce avec les caractéristiques, les photos, le prix et la localisation du véhicule. Connectez-vous pour publier.",
    keywords: "vendre sa voiture, déposer une annonce, vente voiture occasion, annonce gratuite",
  },
  "/garages": {
    title: "Trouver un garage automobile près de chez vous",
    description:
      "Recherchez un établissement référencé selon sa ville, son pays et ses prestations. Consultez ses informations, les avis disponibles et les possibilités de devis.",
    keywords: "garage automobile, réparation auto, entretien voiture, garage près de chez moi",
  },
  "/garage": {
    title: "Entretien et réparation automobile : services et devis",
    description:
      "Explorez les prestations de mécanique, carrosserie, diagnostic et entretien. Recherchez un garage référencé et préparez une demande de devis selon votre besoin.",
    keywords: "garage en ligne, devis garage, rendez-vous garage, réparation auto, entretien automobile",
  },
  "/garage/demande-devis": {
    title: "Demander un devis de réparation automobile",
    description:
      "Décrivez le véhicule et les travaux nécessaires pour préparer une demande de devis. Comparez les propositions reçues avant de choisir une intervention.",
    keywords: "devis garage, devis réparation auto, demande de devis automobile",
  },
  "/garage/ordre-reparation": {
    title: "Réparation automobile : pièces et main-d'œuvre",
    description:
      "Faites réparer votre véhicule par des garages vérifiés : pièces adaptées, main-d'œuvre qualifiée, suivi de l'intervention sur MKA.P-MS.",
    keywords: "réparation auto, réparation voiture, garage réparation, main-d'œuvre auto",
  },
  "/garage/controle-technique": {
    title: "Trouver un centre de contrôle technique automobile",
    description:
      "Recherchez les centres référencés selon votre pays et votre ville. Consultez les informations disponibles et les conditions locales du contrôle technique.",
    keywords: "contrôle technique, contrôle technique voiture, préparation contrôle technique",
  },
  "/garage/carrosserie-garage": {
    title: "Demander un devis de carrosserie automobile",
    description:
      "Décrivez les travaux de carrosserie, peinture ou réparation dont vous avez besoin. Envoyez une demande selon les prestations et professionnels disponibles.",
    keywords: "carrosserie auto, débosselage, peinture carrosserie, réparation carrosserie, vitrage auto",
  },
  "/garage/pneumatiques": {
    title: "Pneus auto : montage, crevaison, géométrie",
    description:
      "Montage de pneus, réparation de crevaison et géométrie par des garages vérifiés. Trouvez le bon professionnel près de chez vous sur MKA.P-MS.",
    keywords: "pneus auto, montage pneu, crevaison, géométrie voiture, changement de pneus",
  },
  "/garage/diagnostic-garage": {
    title: "Diagnostic automobile : identifier une panne",
    description:
      "Faites diagnostiquer l'origine d'une panne par un garage vérifié : diagnostic électronique et mécanique, devis clair sur MKA.P-MS.",
    keywords: "diagnostic auto, diagnostic panne voiture, diagnostic électronique automobile",
  },
  "/garage/garage-particulier": {
    title: "Entretien automobile : révision et maintenance",
    description:
      "Entretien courant de votre véhicule : révision, vidange, maintenance régulière par des garages vérifiés près de chez vous sur MKA.P-MS.",
    keywords: "entretien auto, révision voiture, vidange, maintenance automobile",
  },
  "/garage/garage-professionnel": {
    title: "Entretien et réparation de flottes professionnelles",
    description:
      "Un suivi d'entretien et de réparation dédié pour les véhicules d'entreprise : flottes professionnelles, garages vérifiés, devis groupés sur MKA.P-MS.",
    keywords: "flotte professionnelle, entretien flotte auto, garage entreprise, gestion de flotte véhicules",
  },
  "/garage/depannage-garage": {
    title: "Dépannage automobile : demande d’assistance",
    description:
      "Décrivez la panne et votre localisation pour rechercher une assistance automobile. Les possibilités d’intervention dépendent des professionnels disponibles.",
    keywords: "dépannage garage, assistance auto garage, panne voiture garage",
  },
  "/pieces": {
    title: "Acheter des pièces détachées automobiles",
    description:
      "Recherchez des pièces automobiles par véhicule, référence ou famille : freinage, moteur, filtration, suspension et accessoires. Vérifiez la compatibilité des pièces disponibles.",
    keywords: "pièces auto, pièces détachées voiture, pièces automobiles occasion, pièces neuves",
  },
  "/depannage": {
    title: "Demander un dépannage ou remorquage automobile",
    description:
      "Décrivez votre panne et indiquez votre lieu d’intervention. Consultez les devis et les statuts disponibles selon les professionnels référencés.",
    keywords: "dépannage auto, remorquage voiture, assistance panne, dépanneur",
  },
  "/livraison": {
    title: "Livraison de pièces automobiles et marchandises",
    description:
      "Préparez un devis logistique selon le pays, le poids, les dimensions et le niveau de service. Consultez les tarifs et les options de suivi disponibles.",
    keywords: "livraison véhicule, transport voiture, transport auto, convoyage",
  },
  "/finance": {
    title: "Financement automobile et simulation de paiements",
    description:
      "Comparez les échéances indicatives et préparez un dossier de paiement automobile. Aucune acceptation de financement n’est garantie par une simulation.",
    keywords: "financement auto, crédit voiture, leasing, LOA, LLD, financer sa voiture",
  },
  "/carte-grise": {
    title: "Carte grise en ligne : démarches simplifiées",
    description:
      "Réalisez votre carte grise en ligne facilement : changement de titulaire, immatriculation, certificat. Démarches administratives auto simplifiées sur MKA.P-MS.",
    keywords: "carte grise, certificat immatriculation, démarche carte grise en ligne",
  },
  "/assurance": {
    title: "Assurance automobile : devis en ligne",
    description:
      "Comparez et souscrivez votre assurance automobile en ligne. Devis rapide, garanties adaptées et meilleurs tarifs sur MKA.P-MS.",
    keywords: "assurance auto, assurance voiture, devis assurance, comparateur assurance",
  },
  "/rejoindre": {
    title: "Rejoindre MKA.P-MS — partenaires, fournisseurs et marchands",
    description:
      "Rejoignez MKA.P-MS selon votre activité : fournisseurs, transporteurs, vendeurs de véhicules, équipementiers, garages, marchands et partenaires de la Boutique.",
    keywords:
      "devenir partenaire automobile, fournisseur automobile, transporteur véhicule, vendeur voiture, marchand boutique, fournisseur pièces auto, MKA.P-MS",
  },
  "/abonnements": {
    title: "Abonnements et offres MKA.P-MS",
    description:
      "Découvrez les abonnements MKA.P-MS pour particuliers et professionnels : visibilité, outils de gestion, avantages exclusifs.",
    keywords: "abonnement mkapms, offre professionnel auto, abonnement garage",
  },
  "/intelligences": {
    title: "AL-HUDHUD·M — l'assistant IA automobile de MKA.P-MS",
    description:
      "AL-HUDHUD·M, l'assistant IA automobile de MKA.P-MS : conseils d'achat, d'entretien, de financement et dépôt d'annonce assisté par intelligence artificielle. Démonstration gratuite sans connexion ; espace personnel complet après connexion.",
    keywords: "AL-HUDHUD·M, AL-HUDHUD M, IA MKAPMS, assistant IA automobile, intelligence artificielle voiture, chatbot auto MKA.P-MS",
    schema: {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "AL-HUDHUD·M",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      description:
        "Assistant IA automobile de MKA.P-MS : conseils d'achat, d'entretien et de financement de véhicule, et dépôt d'annonce assisté par intelligence artificielle.",
      offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
      provider: { "@type": "Organization", name: "MKA.P-MS" },
    },
  },
  "/ia/abonnements": {
    title: "AL-HOUDOUD·M — Abonnements & crédits IA",
    description:
      "Découvrez AL-HUDHUD·M, l’assistant IA généraliste indépendant : offres par profil, périodes et crédits, selon les conditions d’accès.",
    keywords: "AL-HOUDOUD·M, AL-HUDHUD·M, abonnement IA MKAPMS, crédits IA, tarifs assistant IA généraliste",
  },
  "/ia/abonnements/automobile": {
    title: "IA automobile MKA.P-MS — Abonnements et options",
    description: "Comparez les options IA automobiles intégrées à MKA.P-MS, distinctes des abonnements de l’assistant généraliste.",
    keywords: "IA automobile, options automobile, abonnement atelier, concession, MKA.P-MS",
  },
  "/investissement/devenir-investisseur": {
    title: "Devenir investisseur MKA.P-MS",
    description:
      "Investissez dans un univers d'activité MKA.P-MS : droit économique temporaire par univers, pays et durée, dossier vérifié avant toute signature. Candidature examinée par l'équipe MKA.P-MS.",
    keywords: "investir mkapms, devenir investisseur automobile, investissement plateforme auto",
  },
};

/** Fil d'Ariane simple → BreadcrumbList Schema.org. */
export function breadcrumbSchema(baseUrl: string, path: string, title: string) {
  const parts = path.split("/").filter(Boolean);
  const items = [{ name: "Accueil", url: baseUrl + "/" }];
  let acc = "";
  for (let i = 0; i < parts.length; i++) {
    acc += "/" + parts[i];
    const isLast = i === parts.length - 1;
    items.push({ name: isLast ? title : decodeURIComponent(parts[i]).replace(/-/g, " "), url: baseUrl + acc });
  }
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: it.name,
      item: it.url,
    })),
  };
}

/** JSON-LD Organization + WebSite (avec SearchAction) pour l'accueil. */
export function homeSchema(baseUrl: string, siteName: string) {
  return [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: siteName,
      url: baseUrl + "/",
      logo: baseUrl + "/icon-192.png",
      sameAs: [] as string[],
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: siteName,
      url: baseUrl + "/",
      potentialAction: {
        "@type": "SearchAction",
        target: {
          "@type": "EntryPoint",
          urlTemplate: `${baseUrl}/acheter?q={search_term_string}`,
        },
        "query-input": "required name=search_term_string",
      },
    },
  ];
}
