/** Public navigation is a presentation boundary, never a permission grant.
 * A redirect configured by the motor may not send a public menu into a
 * private/back-office route. Role-specific entries belong to accountHub.
 */
const PUBLIC_PATHS=new Set([
  "/", "/acheter", "/acheter/particulier", "/acheter/professionnel",
  "/acheter/mkapms-officiel", "/acheter/moto", "/acheter/utilitaires",
  "/acheter/camions", "/acheter/minibus", "/acheter/camions-engins",
  "/acheter/vtc-taxi", "/acheter/promotions", "/acheter/encheres",
  "/louer", "/louer/particulier", "/louer/pro", "/louer/vtc-taxi",
  "/louer/utilitaires", "/louer/camions", "/louer/minibus", "/louer/mkapms",
  "/louer/certifies", "/location-voiture", "/vehicule-sur-commande",
  "/vendre", "/pieces", "/devis", "/garages", "/garage", "/garage-auto",
  "/garage/controle-technique", "/univers", "/abonnements",
  "/recherche-universelle", "/rechercher", "/recherche",
  "/livraison", "/livraison-vehicule", "/historique", "/demarches",
  "/carte-grise", "/finance", "/intelligence", "/intelligences", "/aide", "/depannage",
  "/comparateur", "/partenaires", "/pres-de-moi",
]);
const PUBLIC_ORIGINS=new Set(["https://mkapms.fr","https://www.mkapms.fr","https://mkapms.site","https://www.mkapms.site","https://mkapms.pro","https://www.mkapms.pro"]);
const DEFAULT_ORIGIN="https://www.mkapms.site";
const PRIVATE_QUERY=/^(?:token|password|session|reset|email|address|addressId|order|checkout|code|csrf|next|redirect|redirectUri|return|returnTo)$/i;

// Allow known public pages (including safe search parameters and anchors),
// with an explicit same-platform HTTPS origin when a public alias is configured.
// Relative paths that escape to another origin, private paths, and hash routers
// are deliberately not accepted as redirect targets.
export function isPublicMenuTarget(target:string):boolean{
  if(typeof target!=="string"||target!==target.trim()||/[\\\u0000-\u0020\u007f]/.test(target))return false;
  const relative=target.startsWith("/")&&!target.startsWith("//");
  if(!relative&&!target.startsWith("https://"))return false;
  try{
    const url=new URL(target,DEFAULT_ORIGIN);
    if(!PUBLIC_ORIGINS.has(url.origin)||url.username||url.password||/^#(?:\/|%2f)/i.test(url.hash))return false;
    if([...url.searchParams.keys()].some(k=>PRIVATE_QUERY.test(k)))return false;
    const path=url.pathname.replace(/\/$/,"")||"/";
    // Only the standalone welcome is a public navigation target; private
    // account module parameters are never accepted from a configured menu.
    if(path==="/intelligence"&&(url.search||url.hash))return false;
    return PUBLIC_PATHS.has(path);
  }catch{return false;}
}

// Entry to the account is fixed to its hub, not the role's landing page.
export function isExactAccountEntry(path:string,target:string,external:boolean):boolean{
  return !external&&target===path;
}
