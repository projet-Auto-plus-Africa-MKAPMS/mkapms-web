import { and,eq,gt,inArray,sql } from "drizzle-orm";
import { db } from "../db.js";
import { subscriptions,payments } from "../schema.js";
import { iaCreditLedger,iaCreditWallets } from "../ia-commerce/schema.js";
import { resolveProduct } from "../payment-engine/products.js";
import { CODES_IA_PRO,offreIaProValide,type AccesPublicPro } from "@shared/public-assistant-policy.js";

/** Preuve du compte, période, offre commerciale IA réellement active, paiement
 * encaissé et crédits. Ni la catégorie marketplace ni l'essai gratuit ne suffisent. */
export async function accesPublicProfessionnel(userId:number|null|undefined):Promise<AccesPublicPro>{
 if(!userId)return {disponible:false,raison:"connexion"};
 try{
  const periodes=await db.select().from(subscriptions).where(and(eq(subscriptions.userId,userId),eq(subscriptions.category,"ia_abonnement"),eq(subscriptions.status,"active"),gt(subscriptions.currentPeriodEnd,new Date()),inArray(subscriptions.planCode,CODES_IA_PRO)));
  for(const periode of periodes){
   const produit=await resolveProduct(periode.planCode).catch(()=>null);
   if(!produit||!offreIaProValide(produit))continue;
   const [preuve]=await db.select({id:payments.id}).from(iaCreditLedger).innerJoin(payments,eq(iaCreditLedger.paymentId,payments.id)).where(and(
    eq(iaCreditLedger.userId,userId),eq(payments.userId,userId),eq(payments.status,"paid"),eq(iaCreditLedger.type,"abonnement"),
    eq(iaCreditLedger.note,`Période ${periode.planCode}`),gt(payments.amount,"0"),
    sql`${payments.stripeSessionId} IS NOT NULL AND ${payments.stripePaymentIntentId} IS NOT NULL`,
    sql`${iaCreditLedger.createdAt} >= ${periode.createdAt}::timestamptz - interval '1 minute'`
   )).limit(1);
   if(!preuve)continue;
   const [wallet]=await db.select({solde:iaCreditWallets.balanceUnites}).from(iaCreditWallets).where(eq(iaCreditWallets.userId,userId));
   if(!wallet||!(Number(wallet.solde)>0))return {disponible:false,raison:"credits"};
   return {disponible:true,raison:"accorde"};
  }
  return {disponible:false,raison:"abonnement"};
 }catch{return {disponible:false,raison:"indisponible"};}
}
