/** Public presentation contract for the MAIN automotive parts registry, not SHOP. */
export const PARTS_SHOP_TYPES = {
  magasin_pieces: "Magasin de pièces",
  casse_auto: "Casse automobile",
  grossiste: "Grossiste",
  distributeur: "Distributeur",
  centre_auto: "Centre automobile",
  garage_vendeur: "Garage vendeur",
} as const;
export type PartsShopKind = keyof typeof PARTS_SHOP_TYPES;
export function partsShopId(value:string|null):number|null{
  if(!value||!/^[1-9][0-9]{0,9}$/.test(value))return null;
  const id=Number(value);
  return Number.isSafeInteger(id)&&id<=2147483647?id:null;
}
export function partsShopHref(id:number):string {
  return "/pieces?onglet=boutique&magasin="+id;
}
export function partsShopContactHref(id:number,name:string):string{
  return "/aide?"+new URLSearchParams({topic:"pieces-shop",reference:"Magasin "+id,sujet:("Demande concernant "+name).slice(0,160)}).toString()+"#contact";
}
export function safePublicPartImage(value:string|null|undefined):string|null{
  const path=value?.trim();
  if(!path)return null;
  return (/^\/(?![\/\\])/.test(path)||/^https:\/\//i.test(path))?path:null;
}
export function partsShopTypeLabel(type:string):string{
  return PARTS_SHOP_TYPES[type as PartsShopKind]??"Professionnel des pièces";
}
