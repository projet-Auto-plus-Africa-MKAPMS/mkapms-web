/** Native PRO chrome classification only. No access is granted by route/UI.
 * Keep the selected section through real child workflows while leaving
 * authentication, separate applications and administrative routes isolated. */
export type NativeProSection="home"|"metiers"|"partenaires"|"assistance"|"compte";
const accountRoots=["/espace-pro","/espace-fournisseur","/espace-transporteur","/compte","/parametres","/documents","/messagerie","/notifications","/utilisateurs/securite-utilisateur","/utilisateurs/suppression-compte","/utilisateurs/abonnements-utilisateur","/utilisateurs/documents-personnels","/suppression-compte","/pro/avis","/wallet"];
const partnerRoots=["/partenaires","/investissement","/investisseurs/espace-investisseurs","/investisseurs/objectif-global","/pro/dossier","/pro/demarrer","/location/mes-candidatures"];
const helpRoots=["/aide","/confidentialite","/confiance"];
const workRoots=["/vendre","/vente","/acheter","/louer","/garage","/garages","/garage-plus","/garage-auto","/atelier-pro","/devis","/pieces","/missions-professionnelles","/comptabilite","/comptables","/finance","/import-africa","/livraison","/livraison-vehicule","/depannage","/demarches","/depot-annonce","/abonnements","/demande-publicite","/vtc-taxi","/mecanicien-domicile"];
const within=(path:string,roots:string[])=>roots.some(root=>path===root||path.startsWith(root+"/"));
export const NATIVE_PRO_ASSISTANCE="/b2b?vue=assistance";
export function nativeProSection(pathname:string,search=""):NativeProSection|null{
 const path=pathname.replace(/\/+$/,"")||"/";
 if(path==="/compte/validation")return null;
 if(path==="/"||path==="/b2b"){
  const p=new URLSearchParams(search),metier=p.get("metier"),vue=p.get("vue");
  if(metier==="partenaires")return "partenaires";
  if(metier)return "metiers";
  if(vue==="assistance"||vue==="informations")return "assistance";
  if(vue&&["metiers","services","offres","annonces"].includes(vue))return "metiers";
  return "home";
 }
 if(within(path,helpRoots))return "assistance";
 if(within(path,partnerRoots))return "partenaires";
 if(path==="/utilisateurs"||within(path,accountRoots))return "compte";
 if(within(path,workRoots))return "metiers";
 return null;
}
export function isNativeProRoute(pathname:string):boolean{
 return pathname!=="/"&&nativeProSection(pathname)!==null;
}
export function nativeProPrivatePath(target:string,signed:boolean):string{
 return signed?target:"/connexion?next="+encodeURIComponent(target);
}
