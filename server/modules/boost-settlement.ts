/** Business settlement isolated from unrelated Stripe payment types.
 * The storage adapter must lock the payment and commit both writes together.
 */
export interface BoostPayment {
  id:number; userId:number; type:string; status:string; amount:string;
  currency:string; stripeSessionId:string|null; metadata:unknown;
}
export interface BoostConfirmation {
  paymentId:number; userId:number; annonceId:number; planCode:string; durationDays:number;
  metadataDurationDays?:string; sessionId:string; paymentIntentId:string|null;
  amountTotal:number|null; currency:string|null; eventId:string; eventCreated:number;
}
export interface BoostTx {
  lockPayment(id:number):Promise<BoostPayment|undefined>;
  grantListing(annonceId:number,userId:number,until:Date):Promise<boolean>;
  markPaid(payment:BoostPayment, confirmation:BoostConfirmation, meta:Record<string,unknown>):Promise<void>;
}
export type BoostSettlement =
  | {status:"granted"; until:string}
  | {status:"requires_review"; reason:"listing_unavailable"|"expired_before_delivery"; until:string}
  | {status:"already_processed"}
  | {status:"invalid"};
export type RunBoostTransaction=(fn:(tx:BoostTx)=>Promise<BoostSettlement>)=>Promise<BoostSettlement>;

function metadataObject(v:unknown):Record<string,unknown> {
  return v && typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:{};
}
const positiveInt=(n:number)=>Number.isSafeInteger(n)&&n>0;

/** On replay only the transaction that locked a pending/failed payment grants
 * visibility. If a DB statement fails, both writes roll back, allowing retry.
 */
export async function settleBoostPayment(transaction:RunBoostTransaction,c:BoostConfirmation,now=Date.now()):Promise<BoostSettlement> {
  if(!positiveInt(c.paymentId)||!positiveInt(c.userId)||!positiveInt(c.annonceId)||!positiveInt(c.eventCreated)||
     !positiveInt(c.durationDays)||!c.sessionId||!c.eventId||!c.currency||c.amountTotal===null) return {status:"invalid"};
  return transaction(async tx=>{
    const row=await tx.lockPayment(c.paymentId);
    const meta=metadataObject(row?.metadata);
    if(!row||row.userId!==c.userId||row.type!=="vehicle_boost"||row.stripeSessionId!==c.sessionId||
       meta.planCode!==c.planCode||Number(meta.annonceId)!==c.annonceId||
       Math.round(Number(row.amount)*100)!==c.amountTotal||row.currency.toLowerCase()!==c.currency!.toLowerCase()) return {status:"invalid"};
    // New sessions record the purchased duration on both sides; old sessions
    // created before this change retain the same existing registry duration.
    const days=meta.durationDays===undefined?c.durationDays:Number(meta.durationDays);
    if(!positiveInt(days)|| (meta.durationDays!==undefined&&c.metadataDurationDays!==String(days))) return {status:"invalid"};
    if(row.status==="paid"||row.status==="refunded"||row.status==="cancelled") return {status:"already_processed"};
    if(row.status!=="pending"&&row.status!=="failed") return {status:"invalid"};
    const expiry=new Date(c.eventCreated*1000+days*86400000);
    if(!Number.isFinite(expiry.getTime())) return {status:"invalid"};
    const until=expiry.toISOString();
    let result:BoostSettlement;
    if(expiry.getTime()<=now) result={status:"requires_review",reason:"expired_before_delivery",until};
    else if(await tx.grantListing(c.annonceId,c.userId,expiry)) result={status:"granted",until};
    else result={status:"requires_review",reason:"listing_unavailable",until};
    // Payment really happened even if listing is no longer available. Store
    // explicit review state rather than inventing a delivered service.
    await tx.markPaid(row,c,{...meta,boostSettlement:{...result,eventId:c.eventId,at:new Date(now).toISOString()}});
    return result;
  });
}
