/** Pure eligibility gate shared by normal, imposed, and fallback model routes. */
const LEVELS=["publique","interne","personnelle","confidentielle"] as const;
export type ProviderEligibilityRow={code:string;capability:string;status:string;wireStatus?:string;confidentialityMax:string};
export type ProviderEligibilityRequest={capability:string;confidentiality:string;providerCode?:string;excludeProviderCodes?:readonly string[]};
export function eligibleProviders<T extends ProviderEligibilityRow>(rows:readonly T[],request:ProviderEligibilityRequest):T[]{
 const required=(LEVELS as readonly string[]).indexOf(request.confidentiality);
 if(required<0)return [];
 return rows.filter(r=>r.capability===request.capability&&
  (r.status==="actif"||r.status==="configure")&&r.wireStatus==="CONNECTED_AND_TESTED"&&
  (LEVELS as readonly string[]).indexOf(r.confidentialityMax)>=required&&
  (!request.providerCode||request.providerCode===r.code)&&!request.excludeProviderCodes?.includes(r.code));
}
