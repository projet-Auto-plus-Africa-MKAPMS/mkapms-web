import { ESTIMATION_SERVICE_CATALOG, GARAGE_SERVICE_OPTIONS } from "./garage-services.js";

/** Only keys already accepted by the real Devis wizard and tariff register. */
export const HOME_MECHANIC_PRICE_EXAMPLES = [
  { key:"revision::Vidange + filtre à huile", title:"Vidange et filtre à huile", detail:"Vérifier la quantité et la spécification de l’huile, le filtre, la main-d’œuvre et le traitement de l’huile usagée." },
  { key:"revision::Révision complète", title:"Révision complète", detail:"Préciser le plan d’entretien constructeur, les filtres à remplacer et les contrôles réellement demandés." },
  { key:"freinage::Plaquettes avant", title:"Plaquettes de frein avant", detail:"Vérifier l’état des disques, la compatibilité des pièces et les contrôles de freinage prévus." },
  { key:"demarrage-charge::Remplacement batterie", title:"Remplacement de batterie", detail:"Vérifier les caractéristiques de la batterie, le diagnostic de charge et l’éventuel codage." },
  { key:"diagnostic-electronique::Diagnostic électronique complet", title:"Diagnostic électronique", detail:"Décrire les symptômes et les voyants ; demander le périmètre du diagnostic et le compte rendu." },
  { key:"pneumatiques::Réparation crevaison", title:"Réparation de crevaison", detail:"Faire contrôler l’emplacement du dommage et l’état du pneumatique ; remplacement éventuel sur devis distinct." },
] as const;
export const HOME_MECHANIC_PRICE_KEYS=HOME_MECHANIC_PRICE_EXAMPLES.map(e=>e.key);

export const HOME_MECHANIC_EDITORIAL_CATALOGUE=ESTIMATION_SERVICE_CATALOG
  .filter(service=>service.id!=="mecanicien-domicile")
  .map(service=>({...service,manual:"manual" in service&&service.manual===true,
    options:GARAGE_SERVICE_OPTIONS.filter(o=>o.key.startsWith(service.id+"::")).map(o=>({key:o.key,label:o.key.slice(service.id.length+2)}))}));

/** Every catalogue family is reachable, including future additions. */
const GROUPS=[
  {title:"Entretien courant et diagnostic",ids:["revision","diagnostics","diagnostic-electronique","pre-controle-technique","controle-ampoules","controle-etat-complet","controle-plaquettes","controle-pneus","recherche-pannes"]},
  {title:"Freinage, roues et sécurité",ids:["freinage","pneumatiques","suspension","geometrie","direction"]},
  {title:"Moteur, démarrage et transmission",ids:["distribution","pieces-moteur","embrayage","demarrage-charge","echappement-fap","transmission","climatisation"]},
  {title:"Carrosserie, vitrage et extérieur",ids:HOME_MECHANIC_EDITORIAL_CATALOGUE.filter(s=>s.segment==="carrosserie").map(s=>s.id)},
  {title:"Autre demande",ids:["nouveau","rdv-autre"]},
];
export const homeMechanicEditorialGroups=()=>{
  const included=new Set<string>();
  const groups=GROUPS.map(group=>({title:group.title,services:HOME_MECHANIC_EDITORIAL_CATALOGUE.filter(s=>{
    if(included.has(s.id)||!group.ids.includes(s.id))return false;
    included.add(s.id);return true;
  })})).filter(g=>g.services.length>0);
  const remaining=HOME_MECHANIC_EDITORIAL_CATALOGUE.filter(s=>!included.has(s.id));
  return remaining.length?[...groups,{title:"Autres prestations du catalogue",services:remaining}]:groups;
};
