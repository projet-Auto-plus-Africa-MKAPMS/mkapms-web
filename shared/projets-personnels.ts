/** Modèles de préparation, jamais des travaux exécutés ni des certifications. */
/** Capacité technique, pas un tarif ni un quota commercial. */
export const CAPACITE_DOSSIERS_PERSONNELS = 100;
export const TYPES_PROJETS_PERSONNELS = [
  "site_web", "application", "api_backend", "donnees", "automatisation",
  "design", "construction", "industrie", "transport", "commerce", "documentation", "autre",
] as const;
export type TypeProjetPersonnel = typeof TYPES_PROJETS_PERSONNELS[number];
export const MODELES_PROJETS_PERSONNELS: Record<TypeProjetPersonnel,{nom:string; livrables:string[]}> = {
  site_web: {nom:"Site web",livrables:["Parcours, pages et contenu","Architecture, composants et accessibilité","Tests responsive, sécurité et critères de publication"]},
  application: {nom:"Application mobile ou bureau",livrables:["Fonctions, écrans et navigation","Permissions, données locales et synchronisation","Tests appareils, accessibilité et critères de diffusion"]},
  api_backend: {nom:"API et services",livrables:["Contrats, modèles et autorisations","Erreurs, journalisation et intégration","Plan de tests, documentation et exploitation"]},
  donnees: {nom:"Données et IA",livrables:["Sources, consentements et qualité","Transformation, modèle et indicateurs","Évaluation, limites et protection des données"]},
  automatisation: {nom:"Automatisation et intégration",livrables:["Déclencheurs, règles et entrées","Actions, autorisations et reprise sur erreur","Tests, surveillance et procédure d'arrêt"]},
  design: {nom:"Design et prototypage",livrables:["Besoins, publics et références","Maquettes, parcours et contraintes","Tests d'usage et critères d'acceptation"]},
  construction: {nom:"Bâtiment et construction",livrables:["Programme du projet, localisation et contraintes à confirmer","Planning indicatif, lots, documents et budget à valider","Questions et contrôles à soumettre aux professionnels qualifiés"]},
  industrie: {nom:"Industrie et organisation technique",livrables:["Processus, besoins et exigences","Documentation, maintenance et contrôles","Validation par spécialistes compétents"]},
  transport: {nom:"Transport et logistique",livrables:["Flux, périmètres et contraintes","Organisation, données et plan de suivi","Scénarios d'essai et validations métier"]},
  commerce: {nom:"Commerce et entreprise",livrables:["Besoins clients, catalogue et parcours","Organisation, règles métier et intégrations","Tests et critères de mise en service"]},
  documentation: {nom:"Documentation et formation",livrables:["Publics et besoins d'information","Structure, contenus et exemples","Relecture, preuves et mise à jour"]},
  autre: {nom:"Autre domaine",livrables:["Objectifs, périmètre et besoins","Options, livrables et étapes","Risques, preuves et validation"]},
};
export const LIMITE_CONSTRUCTION = "Préparation documentaire et organisation uniquement. Aucun calcul structurel validé, plan d'exécution certifié ni autorisation de construire. Faire vérifier la sécurité, les normes locales et les études techniques par des professionnels qualifiés.";
export function planInitialProjetPersonnel(type:TypeProjetPersonnel):string {
  const modele=MODELES_PROJETS_PERSONNELS[type];
  return [
    "1. Clarifier l'objectif, les contraintes et les données manquantes.",
    ...modele.livrables.map((item,i)=>`${i+2}. ${item}.`),
    "5. Définir les critères de réussite, les vérifications et les responsabilités avant toute réalisation.",
    ...(type==="construction"||type==="industrie"?[`\nLimites : ${LIMITE_CONSTRUCTION}`]:[]),
  ].join("\n");
}
export function questionProjetPersonnel(type:TypeProjetPersonnel,nom:string,description:string,plan:string):string {
  return `Préparer le dossier du projet « ${nom} », domaine : ${MODELES_PROJETS_PERSONNELS[type].nom}.\nObjectif du titulaire : ${description}\nPlan de travail :\n${plan}\nProposer des livrables concrets, les étapes, les informations manquantes, les risques et les critères de vérification. Distinguer proposition, test à réaliser et preuve effectivement obtenue. Ne pas prétendre avoir exécuté, publié ou validé un résultat. ${type==="construction"||type==="industrie"?LIMITE_CONSTRUCTION:""}`.slice(0,8000);
}
