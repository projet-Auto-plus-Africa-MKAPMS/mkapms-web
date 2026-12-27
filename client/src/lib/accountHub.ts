import { canAccessModule, canAccessServicePath, type PermissionModule } from "@shared/permissions";
import { isAdmin, isPro, isSupplierOrCarrier } from "@shared/roles";
import { resolveAccountRoute, type AccountIdentity } from "@shared/account-routing";

export type AccountTab="annonces"|"toutes-annonces"|"publicites"|"favoris"|"recherches"|"reservations"|"devis"|"abonnements"|"litiges"|"fidelite"|"coffre"|"vehicules"|"rapports"|"services"|"profil"|"notifications"|"wallet"|"notes"|"version"|"assistant-ia";
const TAB_MODULE:Partial<Record<AccountTab,PermissionModule>>={annonces:"annonces","toutes-annonces":"toutes_annonces",publicites:"publicites",favoris:"favoris",recherches:"recherches",reservations:"reservations",devis:"devis",abonnements:"abonnements",litiges:"litiges",fidelite:"rewards",coffre:"coffre",vehicules:"dossiers",rapports:"rapports",profil:"profil",notifications:"notifications",wallet:"profil","assistant-ia":"profil",notes:"profil",version:"profil",services:"support"};
export function canSeeAccountTab(role:string|null|undefined,tab:AccountTab):boolean{
  if(isSupplierOrCarrier(role)&&!["profil","notifications","services","notes","version","wallet"].includes(tab))return false;
  const module=TAB_MODULE[tab];
  return !!module&&canAccessModule(role,module);
}
export function normalizeHubSearch(value:string){return value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();}
export function matchesHubSearch(query:string,...labels:string[]){const terms=normalizeHubSearch(query).split(/\s+/).filter(Boolean);const all=normalizeHubSearch(labels.join(" "));return terms.every(t=>all.includes(t));}
export interface HubLink {label:string;to:string;description:string;section:"pilotage"|"metier"|"services";module?:PermissionModule}
const LIENS:HubLink[]=[
 {label:"Comptabilité et pilotage",to:"/compta-dirigeant",description:"Tableau de bord financier",section:"pilotage",module:"comptabilite"},
 {label:"Rapprochements",to:"/comptabilite?tab=rapprochements",description:"Contrôle des paiements",section:"pilotage",module:"comptabilite"},
 {label:"Comptabilité détaillée",to:"/comptabilite",description:"Factures et documents financiers",section:"pilotage",module:"comptabilite"},
 {label:"Journal d’activité",to:"/journal-activite",description:"Historique des actions",section:"pilotage",module:"journal_activite"},
 {label:"AL-HUDHUD·M",to:"/admin/intelligences",description:"Centre Intelligence Direction",section:"pilotage",module:"super_admin"},
 {label:"Atelier Pro",to:"/atelier-pro",description:"Organisation des interventions",section:"metier",module:"atelier"},
 {label:"Catalogue technique",to:"/catalogue-technique",description:"Données techniques automobiles",section:"metier",module:"catalogue_technique"},
 {label:"Suivi véhicule",to:"/suivi-vehicule",description:"Suivi de l’intervention",section:"metier",module:"suivi_vehicule"},
 {label:"Dossier client",to:"/dossier-client",description:"Dossiers associés à votre activité",section:"metier",module:"dossier_client"},
 {label:"Enchères",to:"/acheter/encheres",description:"Ventes aux enchères",section:"services"},
 {label:"Centre de notifications",to:"/notifications",description:"Alertes et activités du compte",section:"services",module:"notifications"},
 {label:"Dossier véhicule",to:"/dossier-vehicule-numerique",description:"Carnet et documents du véhicule",section:"services",module:"dossiers"},
 {label:"Mes favoris",to:"/favoris",description:"Annonces sauvegardées",section:"services",module:"favoris"},
 {label:"Comparateur",to:"/comparateur",description:"Comparer les véhicules",section:"services"},
 {label:"Offres et abonnements",to:"/abonnements",description:"Consulter les offres",section:"services"},
];
export function canSeeHubService(role:string|null|undefined,path:string){
  const base=path.split(/[?#]/)[0];
  if(base==="/investissement"||base==="/partenaires/mes-candidatures")return !!role; // page privée du titulaire du compte (les données sont filtrées côté serveur).
  if(base==="/comptabilite"||base==="/compta-dirigeant")return canAccessModule(role,"comptabilite");
  if(base==="/admin/intelligences"||base==="/superadmin")return canAccessModule(role,"super_admin");
  if(base==="/vehicule-sur-commande")return true;
  if(base==="/vehicule-sur-commande/mes-commandes")return canAccessModule(role,"reservations");
  if(base==="/admin")return canAccessModule(role,"back_office");
  return canAccessServicePath(role,base);
}
export function accountHubLinks(identity:AccountIdentity):HubLink[]{
  const role=identity.role;
  if(!role)return [];
  const liens:HubLink[]=[];
  const route=resolveAccountRoute(identity);
  // Canonical entry in the private account hub. The generic administration
  // landing path must not silently win de-duplication over "Back-office".
  if(canAccessModule(role,"back_office"))liens.push({label:"Back-office",to:"/admin",description:"Gestion de vos modules autorisés",section:"pilotage",module:"back_office"});
  // L'intitulé de poste ne peut jamais accorder un accès à une destination interne.
  if((isPro(role)||isSupplierOrCarrier(role)||isAdmin(role))&&route.homePath!=="/compte"&&canSeeHubService(role,route.homePath)){
    liens.push({label:route.label,to:route.homePath,description:route.fallback?"Espace métier associé":"Votre espace métier",section:isAdmin(role)?"pilotage":"metier"});
  }
  if(role==="super_admin")liens.push({label:"Super Admin",to:"/superadmin",description:"Direction de la plateforme",section:"pilotage",module:"super_admin"});
  liens.push({label:"Mes candidatures partenaires",to:"/partenaires/mes-candidatures",description:"Suivre les dossiers déposés depuis votre compte",section:"metier"});
  liens.push({label:"Mon espace investisseur",to:"/investissement",description:"Mes candidatures, contrats et mouvements personnels",section:"metier"});
  if(identity.staffPosition==="investisseur"&&role==="user")liens.push({label:"Espace investisseur",to:"/investisseurs/espace-investisseurs",description:"Suivi de vos droits et démarches",section:"metier"});
  // Services publics auparavant présentés sur la carte PDG restent accessibles.
  for(const l of LIENS){if(l.module&&!canAccessModule(role,l.module))continue;if(l.section==="services"&&role!=="super_admin")continue;liens.push(l);}
  return liens.filter((l,i)=>canSeeHubService(role,l.to)&&liens.findIndex(v=>v.to===l.to)===i);
}
