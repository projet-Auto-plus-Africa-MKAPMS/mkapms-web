/** Outils préparatoires locaux, sans tarif, décision ou expertise inventés. */
export function montantSaisi(texte:string):number|null{
  const t=texte.trim().replace(",",".");
  if(!/^\d{1,10}(?:\.\d{1,2})?$/.test(t))return null;
  const n=Number(t);return Number.isFinite(n)&&n>=0?Math.round(n*100):null;
}
export function sousTotalPiecesMainOeuvre(pieces:string,main:string):number|null{
  const a=montantSaisi(pieces),b=montantSaisi(main);return a===null||b===null?null:a+b;
}
export function afficherMontantSaisi(centimes:number,devise:string):string{return (centimes/100).toLocaleString("fr-FR",{minimumFractionDigits:2,maximumFractionDigits:2})+" "+devise;}
export function devisPreparatoire({vehicule,intervention,pieces,main,devise}:{vehicule:string;intervention:string;pieces:string;main:string;devise:string}):string{
  const lignes=["Préparation de devis — non contractuelle",`Véhicule : ${vehicule.trim()||"À préciser"}`,`Intervention : ${intervention.trim()||"À préciser"}`];
  const a=montantSaisi(pieces),b=montantSaisi(main),total=sousTotalPiecesMainOeuvre(pieces,main);
  lignes.push("Pièces : "+(a===null?"À chiffrer":afficherMontantSaisi(a,devise)),"Main-d’œuvre : "+(b===null?"À chiffrer":afficherMontantSaisi(b,devise)));
  if(total!==null)lignes.push("Sous-total des postes saisis : "+afficherMontantSaisi(total,devise));
  lignes.push("À confirmer : diagnostic, références des pièces, autres frais, fiscalité, durée, validité et accord du client.");
  return lignes.join("\n");
}
export const THEMES_CLIENT=[{id:"suivi",label:"Suivi de dossier"},{id:"retard",label:"Retard ou indisponibilité"},{id:"reclamation",label:"Réclamation"},{id:"relance",label:"Relance de devis ou facture"}] as const;
export type ThemeClient=typeof THEMES_CLIENT[number]["id"];
export function brouillonClient(theme:ThemeClient,faits:string,suite:string):string{
  const bases:Record<ThemeClient,string>={suivi:"Nous vous remercions pour votre message concernant le suivi de votre dossier.",retard:"Nous comprenons l'importance de votre demande et regrettons les désagréments rencontrés.",reclamation:"Nous avons bien pris connaissance de votre réclamation. Merci de nous avoir signalé cette situation.",relance:"Nous revenons vers vous au sujet de votre dossier."};
  return ["Bonjour,",bases[theme],faits.trim()||"Nous devons encore vérifier les informations du dossier.",suite.trim()||"Les prochaines étapes seront précisées après vérification.","Cordialement,"].join("\n\n");
}
export const VIGILANCES=[
 {id:"paiement",label:"Paiement demandé hors du parcours officiel",action:"Suspendez le paiement et vérifiez le canal officiel. Si un paiement est déjà parti, contactez votre prestataire de paiement."},
 {id:"pression",label:"Pression pour agir ou payer immédiatement",action:"Prenez le temps de vérifier les informations et ne communiquez aucun code."},
 {id:"identite",label:"Identité, documents ou caractéristiques incohérents",action:"Demandez les justificatifs par les voies appropriées et vérifiez le véhicule auprès d'une source indépendante."},
 {id:"lien",label:"Lien inhabituel, changement de coordonnées ou demande de mot de passe",action:"N'ouvrez pas ce lien, ne transmettez aucun identifiant et utilisez les adresses officielles."},
 {id:"prix",label:"Prix exceptionnellement bas ou conditions difficiles à vérifier",action:"Comparez des annonces réellement similaires et demandez les conditions écrites avant tout engagement."},
] as const;
const normalise=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().toLowerCase().replace(/\s+/g," ");
export type MarcheCritere={marque:string;modele:string;pays:string;devise:string;ville?:string};
export type MarcheAnnonce={id:number;marque?:string|null;modele?:string|null;pays?:string|null;devise?:string|null;ville?:string|null;prix?:string|number|null};
export function comparablesExacts<T extends MarcheAnnonce>(rows:T[],c:MarcheCritere):T[]{
  return rows.filter(r=>normalise(r.marque??"")===normalise(c.marque)&&normalise(r.modele??"")===normalise(c.modele)&&r.pays===c.pays&&r.devise===c.devise&&(!c.ville||normalise(r.ville??"")===normalise(c.ville)));
}
