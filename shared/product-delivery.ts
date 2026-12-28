/** Public product delivery projection. Sale permissions are never carrier proof. */
export type DeliveryTerritory = {allowedSaleCountries?:readonly string[]|null;excludedSaleCountries?:readonly string[]|null;territoriesAllowed?:readonly string[]|null;territoriesExcluded?:readonly string[]|null};
export type ProductDeliveryStatus = "quote_required"|"not_available"|"local_rental";
export type ProductDelivery = {status:ProductDeliveryStatus;destination:string;originCountry:string|null;originCity:string|null};
export function territoryExplicitlyExcludes(country:string, rule:DeliveryTerritory):boolean {
 const contains=(values:readonly string[]|null|undefined)=>Array.isArray(values)&&values.includes(country);
 return contains(rule.excludedSaleCountries)||contains(rule.territoriesExcluded)||
   (Array.isArray(rule.allowedSaleCountries)&&rule.allowedSaleCountries.length>0&&!contains(rule.allowedSaleCountries))||
   (Array.isArray(rule.territoriesAllowed)&&rule.territoriesAllowed.length>0&&!contains(rule.territoriesAllowed));
}
/** Multiple exact product bindings may exist. Report exclusion only if every
 * candidate explicitly excludes this destination. An allowed sale is still
 * not a confirmed shipment: no actual carrier quote on these public records. */
export function deliveryStatus(country:string,kind:"vente"|"location"|"piece",rules:readonly DeliveryTerritory[]):ProductDeliveryStatus {
 if(kind==="location")return "local_rental";
 return rules.length>0&&rules.every(r=>territoryExplicitlyExcludes(country,r))?"not_available":"quote_required";
}
