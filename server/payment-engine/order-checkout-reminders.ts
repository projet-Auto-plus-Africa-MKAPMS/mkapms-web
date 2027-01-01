import {and,desc,eq,gte,inArray,sql} from 'drizzle-orm';
import {db} from '../db.js';
import {payments,partsOrders,partsOrderItems,partsCatalog,annonces,bookings,users} from '../schema.js';
import {notifications} from '../modules/core.js';
import {orderItems} from '../order-engine/schema.js';
import {TERMINAL_INTERNAL_STATUSES,type InternalOrderStatus} from '../order-engine/contract.js';
import {ORDER_CHECKOUT_KINDS,orderCheckoutIdentity} from './order-checkout-resume.js';
type Kind=keyof typeof ORDER_CHECKOUT_KINDS;
const inWindow=(p:typeof payments.$inferSelect,now:Date)=>now.getTime()-p.createdAt.getTime()<=72*3600000;
function route(kind:Kind,id:number){return kind==='reservation_acompte'?`/compte?tab=reservations&reservation=${id}`:kind==='pieces_order'?`/pieces/commande/${id}?vue=paiement`:`/vehicule-sur-commande/mes-commandes/${id}?vue=paiement`;}
/** Do not notify for a paid, refunded, cancelled, guest or no-longer-payable dossier. A reminder never advances status. */
async function payable(kind:Kind,id:number,owner:number){
 if(kind==='reservation_acompte'){
  const [o]=await db.select().from(bookings).where(and(eq(bookings.id,id),eq(bookings.userId,owner))).limit(1);if(!o||o.cautionStatus!=='pending'||!['pending','accepted'].includes(o.status))return null;
  const [a]=await db.select({title:annonces.titre}).from(annonces).where(eq(annonces.id,o.vehicleId)).limit(1);return {reference:`Réservation #${id}`,name:a?.title?.slice(0,160)||'Véhicule'};
 }
 if(kind==='pieces_order'){
  const [o]=await db.select().from(partsOrders).where(and(eq(partsOrders.id,id),eq(partsOrders.buyerId,owner))).limit(1);if(!o||o.status!=='panier')return null;
  const rows=await db.select({name:partsCatalog.nom}).from(partsOrderItems).leftJoin(partsCatalog,eq(partsCatalog.id,partsOrderItems.catalogId)).where(eq(partsOrderItems.orderId,id));
  return {reference:o.reference||`CMD-${id}`,name:rows.map(r=>r.name).filter(Boolean).join(', ').slice(0,160)};
 }
 const [o]=await db.select().from(orderItems).where(and(eq(orderItems.id,id),eq(orderItems.customerId,owner))).limit(1);if(!o||TERMINAL_INTERNAL_STATUSES.includes(o.status as InternalOrderStatus)||o.status==='litige')return null;
 if(kind==='vehicule_sur_commande_acompte'&&(o.depositPaymentRef!=null||!(Number(o.depositAmount)>0)))return null;
 if(kind==='vehicule_sur_commande_solde'&&(o.balancePaymentRef!=null||!(Number(o.balanceAmount)>0)||(o.depositPaymentRef==null&&Number(o.depositAmount)!==0)))return null;
 const [a]=await db.select({title:annonces.titre}).from(annonces).where(eq(annonces.id,o.annonceId)).limit(1);return {reference:o.reference,name:a?.title?.slice(0,160)||'Véhicule sur commande'};
}
export async function notifyOrderPaymentPending(kind:Kind,id:number,owner:number,stage:string,now=new Date()){
 const key=ORDER_CHECKOUT_KINDS[kind],q=and(eq(payments.userId,owner),...(kind==='reservation_acompte'?[eq(payments.bookingId,id),eq(payments.type,'society_acompte')]:[sql`${payments.metadata}->>'payment_kind' = ${kind}`,sql`${payments.metadata}->>${key} = ${String(id)}`]));
 const attempts=await db.select().from(payments).where(q).orderBy(desc(payments.id));
 if(attempts.some(x=>x.status==='paid'||x.status==='refunded')||!attempts.some(x=>['pending','failed'].includes(x.status)&&(x.metadata as Record<string,unknown>|null)?.order_checkout_reusable_v1===true&&inWindow(x,now)))return false;
 const target=await payable(kind,id,owner);if(!target)return false;
 return db.transaction(async tx=>{
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`mkapms-reminder:${owner}:${kind}:${id}`}))`);
  // Account deletion takes this same user row lock before erasing notices and
  // reminder claims. Never recreate either for a closed or suspended account.
  const [account]=await tx.select({status:users.status}).from(users).where(eq(users.id,owner)).for('update');
  if(account?.status!=='active')return false;
  // Recheck local provider confirmation inside the transaction before creating a notice.
  const settled=await tx.select({id:payments.id}).from(payments).where(and(q,inArray(payments.status,['paid','refunded']))).limit(1);if(settled.length)return false;
  const prior=await tx.execute(sql`select 1 from order_checkout_reminders where buyer_id=${owner} and payment_kind=${kind} and target_id=${id} and created_at>${new Date(now.getTime()-20*3600000)} limit 1`);if(prior.rows.length)return false;
  const claimed=await tx.execute(sql`insert into order_checkout_reminders(buyer_id,payment_kind,target_id,stage,created_at) values(${owner},${kind},${id},${stage},${now}) on conflict do nothing returning target_id`);if(!claimed.rows.length)return false;
  await tx.insert(notifications).values({userId:owner,type:'paiement',title:'Paiement de commande en attente',body:`${target.reference}${target.name?' · '+target.name:''}. Le paiement n’est pas confirmé. Consultez la commande pour reprendre le règlement existant.`,url:route(kind,id)});return true;
 });
}
export async function scanOrderCheckoutReminders(now=new Date()){
 const candidates=await db.select().from(payments).where(and(gte(payments.createdAt,new Date(now.getTime()-72*3600000)),inArray(payments.status,['pending','failed']),sql`${payments.metadata}->>'order_checkout_reusable_v1' = 'true'`)).orderBy(payments.createdAt).limit(500);
 let sent=0;const observed=new Set<string>();for(const p of candidates){const m=p.metadata as Record<string,string|number>;let identity;try{identity=orderCheckoutIdentity(String(m.payment_kind),m);}catch{continue;}if(!identity)continue;const key=`${p.userId}:${identity.kind}:${identity.id}`;if(observed.has(key))continue;observed.add(key);const age=(now.getTime()-p.createdAt.getTime())/3600000;if(age<24)continue;const stage=age>=48?'48h':'24h';if(await notifyOrderPaymentPending(identity.kind as Kind,identity.id,p.userId,stage,now))sent++;}return sent;
}
