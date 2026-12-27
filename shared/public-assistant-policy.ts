/** Politique du mini-portail et de la vitrine publique uniquement. */
export type PorteeAssistantPublic="plateforme"|"standalone";
export type DomainePublicAutorise="automobile"|"professionnel"|"generaliste";
export function domainePublicAutorise(code:string,portee:PorteeAssistantPublic="plateforme"):code is DomainePublicAutorise{return portee==="standalone"?code==="generaliste":code==="automobile"||code==="professionnel";}
export function domainePublicPayant(code:string){return code==="professionnel";}
export const CODES_IA_PRO=["ia_pro_essentiel","ia_pro_avance","ia_pro_illimite_plafonne"].flatMap(c=>["hebdo","mensuel","annuel"].map(d=>c+"_"+d));
export function offreIaProValide(p:{code:string;univers:string;paymentCase:string;active:boolean;price:number;metadata?:Record<string,unknown>|null}):boolean{
 return CODES_IA_PRO.includes(p.code)&&p.univers==="ia"&&p.paymentCase==="ia_abonnement"&&p.active&&p.price>0&&p.metadata?.audience==="professionnel"&&p.metadata?.kind==="abonnement";
}
export interface AccesPublicPro { disponible:boolean; raison:"accorde"|"connexion"|"abonnement"|"credits"|"indisponible" }
