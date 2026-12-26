/** Read-only provider projection and allowlisted business context.
 * No confirmation, capture, refund, retry or financial status mutation. */
export const PAYMENT_REVIEW_OUTCOMES=["verification_en_cours","justificatif_attendu","ecart_a_examiner","assistance_requise"] as const;
export type PaymentReviewOutcome=typeof PAYMENT_REVIEW_OUTCOMES[number];
type Obj=Record<string,unknown>;
const obj=(x:unknown):Obj=>x&&typeof x==="object"?x as Obj:{};
const string=(x:unknown)=>typeof x==="string"?x:null;
export function positiveId(value:unknown):number|null{
 const n=typeof value==="string"&&/^\d{1,15}$/.test(value)?Number(value):value;
 return typeof n==="number"&&Number.isSafeInteger(n)&&n>0?n:null;
}
export function paymentBusinessMetadata(kind:string,metadata?:Record<string,string|number>){
 const keys:Record<string,string[]>={garage_prestation:["devisId"],carte_grise_service:["dossierId"],rental_deposit:["applicationId"],vehicule_sur_commande_acompte:["orderItemId"],vehicule_sur_commande_solde:["orderItemId"],pieces_order:["order_id"],livraison_mission:["missionId"],reservation_acompte:["booking_id"]};
 const result:Record<string,string|number>={payment_kind:kind};
 for(const key of keys[kind]??[]){const id=positiveId(metadata?.[key]);if(id&&id<=2147483647)result[key]=id;}
 if(["ia_decouverte","ia_abonnement","ia_credits"].includes(kind)&&typeof metadata?.plan_code==="string"&&/^[a-zA-Z0-9_-]{1,64}$/.test(metadata.plan_code))result.plan_code=metadata.plan_code;
 return result;
}
type LocalPayment={id:number;userId:number;amount:string;currency:string;stripeSessionId:string|null;stripePaymentIntentId:string|null};
export type ProviderReader={retrieveSession:(id:string)=>Promise<unknown>;retrieveIntent:(id:string)=>Promise<unknown>};
const validRef=(v:string|null,prefix:string)=>!!v&&v.startsWith(prefix)&&/^[A-Za-z0-9_]{5,256}$/.test(v);
export type ProviderObservation={
 state:"missing_reference"|"not_configured"|"unavailable"|"unverified"|"partial"|"matched"|"discrepancy";
 source?:"session"|"intent";
 status?:string|null;
 paymentStatus?:string|null;
 amountMinor?:number|null;
 receivedMinor?:number|null;
 currency?:string|null;
 amountComparison?:"match"|"mismatch"|"not_verified";
 checkedAt?:string;
};
const statuses=new Set(["open","complete","expired","succeeded","processing","requires_action","requires_payment_method","requires_confirmation","requires_capture","canceled"]);
const paymentStatuses=new Set(["paid","unpaid","no_payment_required"]);
const minorAmount=(v:unknown)=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0?v:null;

/** Only an explicit, persisted, locally owned provider reference is queried.
 * The current provider state is an observation, never a signed webhook. */
export async function inspectStoredPayment(p:LocalPayment,reader:ProviderReader|null):Promise<ProviderObservation>{
 const source=validRef(p.stripeSessionId,"cs_")?"session":validRef(p.stripePaymentIntentId,"pi_")?"intent":null;
 if(!source)return {state:"missing_reference"};
 if(!reader)return {state:"not_configured",source};
 const reference=source==="session"?p.stripeSessionId!:p.stripePaymentIntentId!;
 try{
  const remote=obj(source==="session"?await reader.retrieveSession(reference):await reader.retrieveIntent(reference));
  const checkedAt=new Date().toISOString();
  const meta=obj(remote.metadata);
  const remoteIntent=typeof remote.payment_intent==="string"?remote.payment_intent:string(obj(remote.payment_intent).id);
  if(remote.id!==reference||positiveId(meta.payment_id)!==p.id||positiveId(meta.user_id)!==p.userId||
     (source==="session"&&p.stripePaymentIntentId&&remoteIntent&&p.stripePaymentIntentId!==remoteIntent))return {state:"unverified",source,checkedAt};
  const currency=string(remote.currency)?.toUpperCase()??null;
  const amount=minorAmount(source==="session"?remote.amount_total:remote.amount);
  const received=source==="intent"?minorAmount(remote.amount_received):null;
  const currencyMatches=currency!==null&&currency===p.currency.toUpperCase();
  // EUR has a known two-decimal minor unit. For other currencies do not
  // guess the gateway's units (legacy checkout code may have used cents).
  const expected=Number(p.amount);
  const comparable=currencyMatches&&currency==="EUR"&&amount!==null&&Number.isFinite(expected)&&Number.isSafeInteger(Math.round(expected*100));
  const amountComparison=comparable?(amount===Math.round(expected*100)?"match":"mismatch"):"not_verified";
  return {state:!currencyMatches||amountComparison==="mismatch"?"discrepancy":amountComparison==="match"?"matched":"partial",source,checkedAt,
    status:typeof remote.status==="string"&&statuses.has(remote.status)?remote.status:null,
    paymentStatus:typeof remote.payment_status==="string"&&paymentStatuses.has(remote.payment_status)?remote.payment_status:null,
    amountMinor:amount,receivedMinor:received,currency,amountComparison};
 }catch{return {state:"unavailable",source,checkedAt:new Date().toISOString()};}
}
