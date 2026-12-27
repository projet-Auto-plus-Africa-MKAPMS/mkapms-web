import type { ReviewScope } from "./review-scope.js";

// Synthetic fixed examples. No DB query, provider, payment, document, user or external request.
export type Example={id:string;title:string;description:string;facts:readonly string[];action:string;result:string};
export const EXAMPLES:Record<ReviewScope,readonly Example[]>={
 pro:[
  {id:"profil",title:"Profil professionnel",description:"Choix d'activité et fiche d'entreprise, comme dans Espace Pro.",facts:["Atelier exemple · FICTIF","Activité : Garage+","Aucun SIRET ni adresse réelle"],action:"Prévisualiser la fiche",result:"Exemple de fiche professionnelle validé pour cet aperçu. Aucun profil commercial n’a été créé."},
  {id:"documents",title:"Documents et vérification",description:"Présentation des pièces et des états de vérification.",facts:["Justificatif professionnel · exemple","Contrôle : non transmis","Aucune pièce d’identité"],action:"Prévisualiser le suivi",result:"Exemple de suivi : document à vérifier. Aucun fichier n’a été reçu ou validé."},
  {id:"devis",title:"Devis et activité",description:"Aperçu du parcours de demande et de traitement de service.",facts:["Demande fictive EX-PRO-01","État : brouillon","Aucun client réel"],action:"Prévisualiser le devis",result:"Brouillon d’exemple consulté. Aucune demande, facture, notification ou offre n’a été envoyée."},
  {id:"catalogue",title:"Annonces et catalogue",description:"Aperçu de la gestion d’une annonce professionnelle.",facts:["Véhicule fictif · non publié","État : brouillon","Aucune annonce réelle"],action:"Prévisualiser la publication",result:"Le parcours est présenté uniquement. Aucune annonce n'a été créée ou publiée."},
  {id:"abonnements",title:"Abonnements professionnels",description:"Présentation du rôle des offres et du contrôle avant abonnement.",facts:["Parcours de sélection","Pas de tarif réel dans la démo","Aucune souscription"],action:"Prévisualiser le récapitulatif",result:"Exemple de récapitulatif consulté. Aucun abonnement ni paiement n’a été déclenché."},
 ],
 intelligence:[
  {id:"conversation",title:"Conversation",description:"Aperçu de la discussion et de la composition d’un message AL-HUDHUD·M.",facts:["Question d’exemple : comment comparer des véhicules ?","Rien n’est envoyé à un fournisseur"],action:"Afficher une réponse d’exemple",result:"Exemple : comparez le modèle, le kilométrage, l’entretien, l’état et le prix affiché. Cette réponse est prédéfinie, pas produite par une IA en direct."},
  {id:"documents",title:"Bibliothèque et documents",description:"Aperçu du classement des documents privés de l’utilisateur.",facts:["DOCUMENT-EXEMPLE.txt · fictif","Aucun fichier réel ou téléversé"],action:"Afficher le document d’exemple",result:"Document d’exemple : liste de critères de comparaison. Aucun fichier personnel n’est lu, traité ni enregistré."},
  {id:"explorer",title:"Recherche et outils",description:"Présentation du choix d’outils, sans interrogation d’un service externe.",facts:["Recherche d’exemple","Aucun résultat de marché réel"],action:"Prévisualiser une recherche",result:"Exemple de recherche : filtre modèle, budget, pays. Aucun fournisseur, navigateur externe ou moteur IA n’a été appelé."},
  {id:"abonnements",title:"Offres et abonnements IA",description:"Aperçu de la découverte des offres et du contrôle d’accès.",facts:["Aucun crédit consommé","Aucun achat ni renouvellement"],action:"Prévisualiser une offre",result:"Parcours d’accès illustré. Les fonctions abonnées en production ne sont pas exécutées ni déverrouillées par ce compte."},
 ],
 investor:[
  {id:"dashboard",title:"Tableau de bord et candidatures",description:"Aperçu du suivi privé des candidatures, sans dossier réel.",facts:["Candidature EX-INV-01 · exemple","Montants réels : aucun"],action:"Consulter le dossier d’exemple",result:"État d’exemple : en étude. Aucun contrat, droit économique, dossier administratif ou transfert ne découle de cet aperçu."},
  {id:"investissements",title:"Mes investissements",description:"Aperçu d’un dossier par univers, pays et durée.",facts:["Contrat EX-INV-02 · fictif","Univers : Garage · exemple","Droit économique réel : aucun"],action:"Afficher le détail fictif",result:"Contrat de démonstration non exclusif, sans valeur juridique. Aucun contrat n’a été créé en base."},
  {id:"ledger",title:"Revenus",description:"Aperçu de la présentation des mouvements du grand livre.",facts:["Aucun mouvement réel","Aucun rendement garanti"],action:"Prévisualiser le registre",result:"Exemple de registre vide : aucun revenu réel, aucune attribution financière."},
  {id:"versements",title:"Versements",description:"Aperçu des informations de suivi, sans virement.",facts:["Aucun bénéficiaire réel","Aucun versement"],action:"Prévisualiser le suivi",result:"Aucun versement n’a été exécuté, enregistré ou programmé."},
  {id:"assistant",title:"Assistant",description:"Exemple de réponse sur le suivi investisseur, sans IA en direct.",facts:["Question : où consulter mon dossier ?"],action:"Afficher la réponse d’exemple",result:"Exemple : consultez Mes investissements et Tableau de bord. Aucun prestataire IA n’a été appelé."},
  {id:"kyc",title:"Vérification",description:"Aperçu des étapes de vérification, sans identité réelle.",facts:["État : non transmis (exemple)","Aucun document ou compte bancaire"],action:"Prévisualiser la vérification",result:"Exemple de liste de pièces à préparer. Aucun document n’a été envoyé, aucune vérification réelle n’a été effectuée."},
 ],
 command:[
  {id:"moteurs",title:"Moteurs",description:"Présentation du pilotage via les exemples de COMMAND.",facts:["Moteur Annonces · exemple","Moteur Paiements · exemple"],action:"Consulter les états d’exemple",result:"Données d’exemple exclusivement. Aucun moteur de production n’est lu, contrôlé ou activé."},
  {id:"alertes",title:"Alertes",description:"Exemple de navigation des alertes de pilotage.",facts:["Alerte fictive EX-CMD-01","Aucune notification réelle"],action:"Prévisualiser le détail",result:"Exemple consulté, aucune alerte ni action réelle."},
  {id:"paiements",title:"Paiements",description:"Exemple de présentation du suivi financier.",facts:["Aucun paiement ni client réel"],action:"Prévisualiser le contrôle",result:"Aucun paiement, retrait, compte bancaire, dossier client ou transaction n’a été lu ou modifié."},
 ],
};
