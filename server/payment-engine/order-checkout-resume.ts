/** Scoped identity for the order flows which explicitly know their business id.
 * No subscription, rental, garage, guest checkout or other payment is changed. */
export const ORDER_CHECKOUT_KINDS={reservation_acompte:"booking_id",pieces_order:"order_id",vehicule_sur_commande_acompte:"orderItemId",vehicule_sur_commande_solde:"orderItemId"} as const;
export function orderCheckoutIdentity(kind:string,metadata?:Record<string,string|number>){
 const key=ORDER_CHECKOUT_KINDS[kind as keyof typeof ORDER_CHECKOUT_KINDS];if(!key)return null;
 const id=Number(metadata?.[key]);if(!Number.isSafeInteger(id)||id<1||id>2147483647)throw Error("Référence de commande invalide.");return {kind,key,id};
}
export function hostedOrderSessionState(session:{status?:string|null;payment_status?:string|null;url?:string|null;metadata?:Record<string,string>|null;amount_total?:number|null;currency?:string|null},expected:{paymentId:number;userId:number;amount:number;currency:string;kind:string;key:string;id:number}):"reuse"|"expired"|"review"{
 const m=session.metadata;
 if(!m||m.payment_id!==String(expected.paymentId)||m.user_id!==String(expected.userId)||m.payment_kind!==expected.kind||m[expected.key]!==String(expected.id)||session.amount_total!==Math.round(expected.amount*100)||session.currency?.toUpperCase()!==expected.currency.toUpperCase())return "review";
 if(session.status==="expired"&&session.payment_status==="unpaid")return "expired";
 if(session.status==="open"&&session.payment_status==="unpaid"&&session.url){try{const u=new URL(session.url);if(u.protocol==="https:"&&!u.username&&!u.password)return "reuse";}catch{}}
 return "review";
}
