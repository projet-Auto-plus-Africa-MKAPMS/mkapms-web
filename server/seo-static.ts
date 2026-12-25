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
  "/univers": { title: "Univers automobiles et services internationaux", description: "Explorez les services MKA.P-MS : transactions automobiles, location, entretien, pièces, transport, accompagnement professionnel et assistance." },
  "/investisseurs/espace-investisseurs": { title: "Espace investisseurs international MKA.P-MS", description: "Découvrez le modèle de collaboration économique temporaire, les univers automobiles, les profils et le parcours de candidature avant étude." },
  "/investisseurs/objectif-global": { title: "Vision et développement international MKA.P-MS", description: "Explorez les périmètres d’activité, les marchés et les projets de développement de l’écosystème. Les conditions sont étudiées par dossier." },
  "/garage-plus": { title: "Garage+ Pro : gestion d’atelier automobile", description: "Découvrez les outils professionnels de suivi des interventions, agenda et stock, ainsi que le parcours de candidature du garage. Accès selon validation et services connectés." },
  "/livraison-vehicule": { title: "Transport de véhicules et convoyage international", description: "Préparez un devis de transport automobile selon les pays, le gabarit et les modes disponibles. Suivi après confirmation du dossier." },
  "/historique": { title: "Historique du véhicule : dossier et rapport", description: "Identifiez le véhicule par pays, immatriculation ou VIN et préparez une demande de vérification des informations disponibles." },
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
    title: "Acheter une voiture d'occasion ou neuve",
    description:
      "Achat de véhicules d'occasion ou neufs en toute confiance : particuliers, professionnels et véhicules officiels MKA.P-MS. Filtrez par ville pour voir les véhicules autour de vous.",
    keywords:
      "acheter voiture, voiture occasion, voiture neuve, annonces auto, achat véhicule, achat de véhicules, achat de véhicules autour de moi, véhicule à vendre autour de moi",
  },
  "/acheter/particulier": {
    title: "Acheter une voiture entre particuliers",
    description:
      "Achat de voitures d'occasion entre particuliers : annonces vérifiées, contact direct vendeur, paiement sécurisé. Trouvez votre véhicule au meilleur prix sur MKA.P-MS.",
    keywords: "achat voiture particulier, voiture occasion particulier, annonce auto particulier",
  },
  "/acheter/professionnel": {
    title: "Acheter une voiture chez un professionnel",
    description:
      "Voitures d'occasion et neuves proposées par des professionnels et concessionnaires vérifiés. Garantie, reprise et financement possibles sur MKA.P-MS.",
    keywords: "voiture professionnel, concessionnaire, garage vendeur, voiture garantie",
  },
  "/acheter/mkapms-officiel": {
    title: "Véhicules officiels MKA.P-MS",
    description:
      "Sélection de véhicules officiels MKA.P-MS : contrôlés, garantis et livrés. Achetez un véhicule certifié par la plateforme en toute sérénité.",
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
      "Motos et scooters d'occasion et neufs : toutes cylindrées, toutes marques. Trouvez votre deux-roues au meilleur prix sur MKA.P-MS.",
    keywords: "acheter moto, scooter occasion, deux-roues, moto neuve",
  },
  "/acheter/estimation": {
    title: "Estimer la valeur de votre véhicule gratuitement",
    description:
      "Estimation gratuite et instantanée de la valeur de votre voiture. Cote fiable basée sur le marché pour vendre ou reprendre votre véhicule au juste prix.",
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
    title: "Louer une voiture : courte et longue durée",
    description:
      "Véhicule en location courte ou longue durée : citadines, SUV, utilitaires, véhicules de luxe et professionnels. Trouvez un véhicule en location autour de vous et réservez en ligne.",
    keywords: "louer voiture, location auto, location longue durée, LLD, location utilitaire, véhicule en location, véhicule en location autour de moi, location de véhicule autour de moi",
  },
  "/vendre": {
    title: "Vendre sa voiture : dépôt d'annonce gratuit",
    description:
      "Vendez votre voiture rapidement : déposez une annonce gratuite, estimez votre véhicule et touchez des milliers d'acheteurs sur MKA.P-MS.",
    keywords: "vendre sa voiture, déposer une annonce, vente voiture occasion, annonce gratuite",
  },
  "/garages": {
    title: "Garages automobiles près de chez vous",
    description:
      "Trouvez un garage automobile de confiance : réparation, entretien, révision, carrosserie. Avis clients, horaires, prestations et devis sur MKA.P-MS.",
    keywords: "garage automobile, réparation auto, entretien voiture, garage près de chez moi",
  },
  "/garage": {
    title: "Garage auto en ligne : devis, rendez-vous, réparation",
    description:
      "Entretien automobile de bout en bout : devis gratuit en 24h, prise de rendez-vous, réparation, contrôle technique, pneus et diagnostic. Garages vérifiés sur MKA.P-MS.",
    keywords: "garage en ligne, devis garage, rendez-vous garage, réparation auto, entretien automobile",
  },
  "/garage/demande-devis": {
    title: "Demande de devis garage en ligne",
    description:
      "Demandez un devis de réparation ou d'entretien automobile gratuit et comparez les estimations des garages vérifiés près de chez vous.",
    keywords: "devis garage, devis réparation auto, demande de devis automobile",
  },
  "/garage/ordre-reparation": {
    title: "Réparation automobile : pièces et main-d'œuvre",
    description:
      "Faites réparer votre véhicule par des garages vérifiés : pièces adaptées, main-d'œuvre qualifiée, suivi de l'intervention sur MKA.P-MS.",
    keywords: "réparation auto, réparation voiture, garage réparation, main-d'œuvre auto",
  },
  "/garage/controle-technique": {
    title: "Contrôle technique automobile : prise en charge",
    description:
      "Préparez et faites vérifier votre véhicule avant le contrôle technique. Prise en charge et suivi par des garages vérifiés sur MKA.P-MS.",
    keywords: "contrôle technique, contrôle technique voiture, préparation contrôle technique",
  },
  "/garage/carrosserie-garage": {
    title: "Carrosserie automobile : débosselage et peinture",
    description:
      "Réparez la carrosserie de votre véhicule : débosselage, peinture, vitrage. Garages carrossiers vérifiés et devis en ligne sur MKA.P-MS.",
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
    title: "Dépannage automobile via un garage vérifié",
    description:
      "Besoin d'assistance pour votre véhicule ? Trouvez un garage vérifié pour un dépannage rapide sur MKA.P-MS.",
    keywords: "dépannage garage, assistance auto garage, panne voiture garage",
  },
  "/pieces": {
    title: "Pièces automobiles neuves et d'occasion",
    description:
      "Achetez vos pièces automobiles : freinage, filtration, moteur, embrayage, turbo, alternateur… Pièces neuves et d'occasion pour toutes marques sur MKA.P-MS.",
    keywords: "pièces auto, pièces détachées voiture, pièces automobiles occasion, pièces neuves",
  },
  "/depannage": {
    title: "Dépannage et remorquage automobile",
    description:
      "Décrivez votre panne, envoyez une demande et consultez les devis et statuts disponibles. Assistance selon les professionnels référencés.",
    keywords: "dépannage auto, remorquage voiture, assistance panne, dépanneur",
  },
  "/livraison": {
    title: "Livraison et transport de véhicules",
    description:
      "Livraison et transport de véhicules partout : porte-à-porte, sécurisé et assuré. Faites transporter votre voiture en toute confiance avec MKA.P-MS.",
    keywords: "livraison véhicule, transport voiture, transport auto, convoyage",
  },
  "/finance": {
    title: "Financement automobile : crédit et leasing",
    description:
      "Financez votre véhicule : crédit auto, leasing (LOA/LLD) et solutions adaptées. Simulez votre financement en ligne sur MKA.P-MS.",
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
      "Découvrez AL-HOUDOUD·M gratuitement, puis choisissez l'abonnement adapté à votre profil : particulier, professionnel, développeur, automobile, marchand, équipe ou spécialisé.",
    keywords: "AL-HOUDOUD·M, AL-HUDHUD·M, abonnement IA MKAPMS, crédits IA, tarifs assistant IA automobile",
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
