/** Presentation only: COMMAND never grants an access right. Keep decisions
 * delegated to existing role and module policies and the route/server guards. */
import { isAdmin, isDirection } from "../../../shared/roles.js";
import { canAccessModule } from "../../../shared/permissions.js";

export type CommandDestinationId = "home" | "directory" | "files" | "direction" | "smart" | "settings";
export type CommandDestination = { id: CommandDestinationId; label: string; to: string };

export function commandDestinations(role?: string|null, validSession=false, reviewDemo=false): CommandDestination[] {
  // A review identity receives only the pre-existing demo, not internal links.
  if (!validSession || reviewDemo || !isAdmin(role) || !canAccessModule(role,"back_office")) return [];
  const links:CommandDestination[]=[
    {id:"home",label:"Accueil",to:"/admin"},
    {id:"directory",label:"Rubriques",to:"/superadmin"},
    {id:"files",label:"Dossiers",to:"/admin#admin-documents-a-verifier-siret-kbis-rib-identite"},
  ];
  if(isDirection(role))links.push({id:"direction",label:"Pilotage",to:"/admin#admin-centre-de-commandement-pdg"});
  if(canAccessModule(role,"centre_pdg"))links.push({id:"smart",label:"Système",to:"/superadmin/smart-engine"});
  links.push({id:"settings",label:"Réglages",to:"/parametres"});
  return links;
}

export function commandActiveDestination(pathname:string,hash:string):CommandDestinationId|null {
  const path=pathname.replace(/\/+$/,"")||"/";
  if(path==="/admin"){
    if(hash==="#admin-centre-de-commandement-pdg")return "direction";
    if(hash==="#admin-documents-a-verifier-siret-kbis-rib-identite")return "files";
    return hash===""?"home":null;
  }
  if(path==="/superadmin/smart-engine")return "smart";
  if(path==="/superadmin"||path.startsWith("/superadmin/"))return "directory";
  if(path==="/parametres")return "settings";
  return null;
}

/** Additional private continuation paths previously fell back to the public
 * marketplace chrome. These are exact registered routes, never a generic
 * prefix for public vehicle ordering or direction login. */
export function isCommandInternalContinuation(pathname:string):boolean {
  const path=pathname.replace(/\/+$/,"")||"/";
  // Exact routes already linked in the Admin dashboard: direction delivery
  // and deliberate public previews. No permission is inferred from this UI.
  return ["/livraison","/demande-publicite","/intelligences"].includes(path)||
    path==="/mk-global-engine"||path==="/vehicule-sur-commande/depot"||
    path==="/vehicule-sur-commande/mes-vehicules"||
    /^\/vehicule-sur-commande\/mes-vehicules\/[1-9][0-9]*$/.test(path)||
    /^\/aide\/dossier\/[A-Za-z0-9_-]+$/.test(path);
}
