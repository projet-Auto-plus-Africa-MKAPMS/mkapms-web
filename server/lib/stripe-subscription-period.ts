/** Pure projection of Stripe's signed-event/current-retrieval data. No SDK, network or calendar estimation. */
export type LocalSubscriptionStatus="pending"|"active"|"past_due"|"cancelled"|"expired";
type Obj=Record<string,unknown>;
const obj=(x:unknown):Obj=>x&&typeof x==="object"?x as Obj:{};
export function stripeObjectId(x:unknown):string|null {
 const id=typeof x==="string"?x:obj(x).id;
 return typeof id==="string"&&id.length>0?id:null;
}
export function invoiceSubscriptionId(invoice:unknown):string|null {
 const i=obj(invoice);
 return stripeObjectId(i.subscription)??stripeObjectId(obj(obj(i.parent).subscription_details).subscription);
}
function epoch(value:unknown):number|null{
 return typeof value==="number"&&Number.isSafeInteger(value)&&value>0&&value<253402300800?value:null;
}
export function derivePaidSubscriptionState(subscription:unknown):{status:LocalSubscriptionStatus;currentPeriodEnd?:Date}{
 const s=obj(subscription);
 if(s.status==="canceled")return {status:"cancelled"};
 if(s.status==="past_due"||s.status==="unpaid"||s.status==="paused")return {status:"past_due"};
 if(s.status==="incomplete_expired")return {status:"expired"};
 // No paid access from trialing or incomplete subscriptions.
 if(s.status!=="active")return {status:"pending"};
 const subId=stripeObjectId(s);
 const invoice=obj(s.latest_invoice);
 if(!subId||invoice.status!=="paid"||invoiceSubscriptionId(invoice)!==subId)return {status:"pending"};
 const legacyEnd=epoch(s.current_period_end);
 const items=obj(s.items).data;
 // Both Acacia's subscription-level period and later API versions' item-level
 // fields are supported. Mixed item periods are never guessed (single-plan catalog).
 const itemEnds=Array.isArray(items)?items.map(i=>epoch(obj(i).current_period_end)):[];
 const itemEnd=itemEnds.length&&itemEnds.every(x=>x!==null&&x===itemEnds[0])?itemEnds[0]:null;
 const end=legacyEnd??itemEnd;
 if(!end)return {status:"pending"};
 const lines=obj(invoice.lines).data;
 const matching=Array.isArray(lines)&&lines.some(raw=>{
   const line=obj(raw), parent=obj(line.parent), details=obj(parent.subscription_item_details);
   const itemSubscription=stripeObjectId(line.subscription)??stripeObjectId(details.subscription);
   const recurring=line.type==="subscription"||parent.type==="subscription_item_details";
   return recurring&&(!itemSubscription||itemSubscription===subId)&&epoch(obj(line.period).end)===end;
 });
 if(!matching)return {status:"pending"};
 return {status:"active",currentPeriodEnd:new Date(end*1000)};
}
