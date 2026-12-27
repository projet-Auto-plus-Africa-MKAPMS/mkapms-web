import { and,eq,gt,inArray,sql } from "drizzle-orm";
import { db } from "../db.js";
import { subscriptions,payments,users } from "../schema.js";
import { iaCreditLedger,iaCreditWallets } from "../ia-commerce/schema.js";
import { resolveProduct } from "../payment-engine/products.js";
const CODES_DEV=["ia_dev_solo","ia_dev_pro","ia_dev_studio"].flatMap(c=>["hebdo","mensuel","annuel"].map(d=>c+"_"+d));
type AccesDev={disponible:boolean;raison:"accorde"|"connexion"|"abonnement"|"credits"|"indisponible"};


/** Preuve du compte, période, offre commerciale IA réellement active, paiement
 * encaissé et crédits. Ni la catégorie marketplace ni l'essai gratuit ne suffisent. */
export async function accesDeveloppeur(userId:number|null|undefined,planCode?:string):Promise<AccesDev>{
 if(!userId)return {disponible:false,raison:"connexion"};
 try{
  const [compte]=await db.select({role:users.role,status:users.status}).from(users).where(eq(users.id,userId)).limit(1);
  if(!compte||compte.status!=="active")return {disponible:false,raison:"connexion"};
  if(compte.role==="super_admin")return {disponible:true,raison:"accorde"};
  const codes=planCode===undefined?CODES_DEV:CODES_DEV.filter(c=>c===planCode);
  if(!codes.length)return {disponible:false,raison:"abonnement"};
  const periodes=await db.select().from(subscriptions).where(and(eq(subscriptions.userId,userId),eq(subscriptions.category,"ia_abonnement"),eq(subscriptions.status,"active"),gt(subscriptions.currentPeriodEnd,new Date()),inArray(subscriptions.planCode,codes)));
  for(const periode of periodes){
   const produit=await resolveProduct(periode.planCode).catch(()=>null);
   if(!produit||!(CODES_DEV.includes(produit.code)&&produit.univers==="ia"&&produit.paymentCase==="ia_abonnement"&&produit.active&&produit.price>0&&produit.metadata?.audience==="developpeur"&&produit.metadata?.kind==="abonnement"))continue;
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
