import { getPlan } from './plans.js';
import { planHref } from './plan-navigation.js';
import { iaPeriodEndMs } from './ia-subscription-period.js';
import {iaCatalogPath,isAutomotiveIaOffer} from './ia-catalog-scope.js';

export const SUBSCRIPTION_ACCOUNT_PATH = '/compte?tab=abonnements';
export const SUBSCRIPTION_CHECKOUT_RETURN = '/compte?tab=abonnements&success=1';
const ALLOWED_PORTAL_PATHS = new Set([SUBSCRIPTION_ACCOUNT_PATH, '/utilisateurs/abonnements-utilisateur', '/finance/paiements-professionnels']);
export function subscriptionPortalReturn(publicUrl:string, requested?:string|null):string|null {
  try {
    const base=new URL(publicUrl);
    if(!['https:','http:'].includes(base.protocol)||base.username||base.password)return null;
    if(!requested)return new URL(SUBSCRIPTION_ACCOUNT_PATH,base.origin).href;
    if(requested.startsWith('//')||requested.includes('\\'))return null;
    const target=new URL(requested,base.origin);
    if(target.origin!==base.origin||target.username||target.password||target.hash)return null;
    const path=target.pathname+target.search;
    if(path==='/compte/abonnements')return new URL(SUBSCRIPTION_ACCOUNT_PATH,base.origin).href;
    if(!ALLOWED_PORTAL_PATHS.has(path))return null;
    return target.href;
  }catch{return null;}
}
export function isProfessionalSubscription(s:{category:string}):boolean {
  return s.category==='pro_subscription'||s.category==='franchise_subscription';
}
export function subscriptionAccountDetails(s:{category:string;planCode:string;status:string;currentPeriodEnd?:Date|string|null},now=Date.now()){
  const plan=getPlan(s.planCode);
  const ia=s.category==='ia_abonnement'||s.category==='ia_decouverte';
  const end=iaPeriodEndMs(s.currentPeriodEnd);
  const expiredRecordedActive=s.status==='active'&&end!==null&&end<=now;
  const statuses:Record<string,string>={pending:'En attente',active:'Actif',cancelled:'Annulé',past_due:'Paiement en retard',expired:'Expiré'};
  return {label:plan?.label??s.planCode,href:ia?iaCatalogPath(isAutomotiveIaOffer({code:s.planCode})?'automobile':'generaliste'):plan?planHref(plan.category,s.planCode):null,
    status:expiredRecordedActive?'Fin de période dépassée (statut enregistré actif)':statuses[s.status]??s.status,
    endLabel:ia||plan?.recurring===false?'Fin de période':'Fin de période enregistrée',end,
    portalEligible:s.status==='active'&&(isProfessionalSubscription(s)||plan?.recurring===true)&&!ia};
}
