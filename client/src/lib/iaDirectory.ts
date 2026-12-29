/** Descriptions of the six existing public /ia routes. These are navigation
 * cards, not additional IA engines, entitlements or claims of availability. */
export const IA_DIRECTORY_ITEMS=[
 {path:"/ia/abonnements/automobile",title:"Offres IA automobile",category:"Accès et offres",description:"Comparez les options IA intégrées à la plateforme automobile, distinctes des offres généralistes AL-HUDHUD·M.",detail:"Options existantes · selon votre accès",icon:"access"},
 {path:"/ia/abonnements",title:"Offres IA généraliste",category:"Accès et offres",description:"Accédez au catalogue indépendant AL-HUDHUD·M : vie quotidienne, travail, développement et autres profils réellement proposés.",detail:"Offres distinctes · selon votre accès",icon:"access"},
 {path:"/ia/i-a-aide-devis",title:"Préparation de devis",category:"Commerce et atelier",description:"Structurez une intervention et les postes chiffrés que vous connaissez, avant de solliciter un devis réel.",detail:"Brouillon local · pas de devis officiel",icon:"quote"},
 {path:"/ia/i-a-analyse-marche",title:"Observation du marché",category:"Commerce et atelier",description:"Consultez un échantillon d’annonces de vente publiées, selon un modèle, un pays et une devise choisis.",detail:"Prix affichés · pas de tendance déduite",icon:"market"},
 {path:"/ia/i-a-assistant-client",title:"Assistant relation client",category:"Commerce et atelier",description:"Préparez un message professionnel à partir de faits vérifiés, à relire avant tout contact.",detail:"Brouillon local · aucun envoi automatique",icon:"customer"},
 {path:"/ia/i-a-detection-fraude",title:"Prévention de la fraude",category:"Vérification et décision",description:"Examinez les signaux de vigilance et les mesures de prudence avant de poursuivre une démarche.",detail:"Conseils de prudence · pas de verdict",icon:"shield"},
 {path:"/ia/i-a-estimation",title:"Estimation automobile",category:"Vérification et décision",description:"Préparez les caractéristiques de votre véhicule et accédez au moteur d’estimation existant.",detail:"Estimation indicative · pas d’offre ferme",icon:"estimate"},
] as const;

export const IA_DIRECTORY_GROUPS=["Accès et offres","Commerce et atelier","Vérification et décision"] as const;
