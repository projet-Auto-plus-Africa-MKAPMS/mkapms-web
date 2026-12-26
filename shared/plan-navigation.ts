import { ALL_PLANS, PLAN_CATEGORY_LABELS, type Plan, type PlanCategory } from "./plans.js";
import { resolveUniverse, type AccountIdentity } from "./account-routing.js";

export const PLAN_GROUPS: { label: string; categories: PlanCategory[] }[] = [
  {label:"Particuliers",categories:["particulier"]},
  {label:"Commerce automobile",categories:["pro_vente","vo","location","vtc_taxi","encheres","pieces"]},
  {label:"Atelier et réseau",categories:["garage","carrosserie","atelier_pro","autodata","depannage","livraison","franchise"]},
  {label:"Gestion et visibilité",categories:["comptabilite","comptable_independant","publicite"]},
];
export function planCategory(value: string | null | undefined): PlanCategory | undefined {
  return value && Object.prototype.hasOwnProperty.call(PLAN_CATEGORY_LABELS,value) ? value as PlanCategory : undefined;
}
export function planHref(category:PlanCategory, code?:string) {
  return "/abonnements?categorie="+category+(code ? "&offre="+encodeURIComponent(code):"");
}
export function resolvePlanSelection(category:string|null, offer:string|null) {
  const cat=planCategory(category);
  const plan=offer ? ALL_PLANS.find(p=>p.code===offer && (!cat || cat===p.category)) : undefined;
  return {category:cat ?? plan?.category, plan};
}
export function defaultPlanCategory(account:AccountIdentity|null): PlanCategory {
  if (!account) return "particulier";
  if(account.proCategory==="depanneur") return "depannage";
  const universe=resolveUniverse(account);
  const map:Partial<Record<ReturnType<typeof resolveUniverse>,PlanCategory>>={vendeur:"pro_vente",garage:"garage",carrosserie:"carrosserie",location:"location",vtc_taxi:"vtc_taxi",pieces:"pieces",livraison:"livraison",transporteur:"livraison",fournisseur:"pieces",comptabilite:"comptabilite"};
  return map[universe] ?? "particulier";
}
export function planSection(plan:Plan) {
  if(plan.category==="vo") return plan.code.startsWith("vo_mod_")?"Modules complémentaires":"Abonnements VO";
  if(plan.category==="livraison") return plan.code.startsWith("livraison_moto_")?"Moto et scooter":"Utilitaires";
  if(plan.category==="atelier_pro") return plan.code==="pack_atelier_autodata"?"Offre combinée":"Abonnements Atelier";
  if(plan.category==="publicite") return "Packs publicitaires";
  return plan.recurring?"Abonnements mensuels":"Options ponctuelles";
}
export function normalizePlanSearch(value:string){return value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();}
export function planSearchMatches(plan:Plan,search:string){
  const needle=normalizePlanSearch(search);
  return !needle || normalizePlanSearch([PLAN_CATEGORY_LABELS[plan.category],plan.label,...plan.features].join(" ")).includes(needle);
}
