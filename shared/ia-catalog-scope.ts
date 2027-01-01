/** Public presentation families of the existing IA registry. This is not an
 * entitlement rule: the paid professional and developer gates remain separate. */
export const IA_GENERAL_CATALOG = "/ia/abonnements";
export const IA_AUTOMOTIVE_CATALOG = "/ia/abonnements/automobile";
export const IA_GENERAL_AUDIENCES = ["particulier","professionnel","developpeur","marchand","equipe","specialise"] as const;
export type IaCatalogScope = "generaliste"|"automobile";
type Offer = { code:string; meta?:{kind?:string;audience?:string}|null };

export function isAutomotiveIaOffer(offer:Offer):boolean {
 return offer.meta?.audience==="automobile" || offer.code.startsWith("ia_auto_");
}

/** Fail closed on ambiguous metadata. Discovery/credit products remain in the
 * general catalogue; credits themselves continue to use the existing wallet. */
export function iaOfferInCatalog(offer:Offer,scope:IaCatalogScope):boolean {
 const m=offer.meta;
 if(!m)return false;
 if(scope==="automobile")return m.kind==="abonnement"&&m.audience==="automobile";
 if(isAutomotiveIaOffer(offer))return false;
 if(m.kind==="abonnement")return IA_GENERAL_AUDIENCES.some(a=>a===m.audience);
 return m.audience==="decouverte"&&["decouverte","essai_gratuit","credits"].includes(m.kind??"");
}

export function iaCatalogPath(scope:IaCatalogScope):string {
 return scope==="automobile"?IA_AUTOMOTIVE_CATALOG:IA_GENERAL_CATALOG;
}
/** Only explicit internal IA destinations can select the independent login
 * presentation; never a supplied external origin or arbitrary query string. */
export function isGeneralIaResume(next:string|null|undefined):boolean {
 return next==="/intelligence"||next==="/intelligence?assistant=1"||next==="/intelligence?outils=1"||next==="/utilisateurs/portefeuille-ia"||next==="/compte?tab=assistant-ia"||next===IA_GENERAL_CATALOG||IA_GENERAL_AUDIENCES.some(a=>next===IA_GENERAL_CATALOG+"?audience="+a);
}
