import { and,eq,sql } from "drizzle-orm";
import { db } from "../db.js";
import { annonces,payments } from "../schema.js";
import { settleBoostPayment,type BoostConfirmation } from "./boost-settlement.js";

export function settleBoostInDatabase(c:BoostConfirmation) {
  return settleBoostPayment(fn=>db.transaction(async tx=>fn({
    async lockPayment(id){
      const [row]=await tx.select().from(payments).where(eq(payments.id,id)).for("update");
      return row;
    },
    async grantListing(annonceId,userId,until){
      const rows=await tx.update(annonces).set({
        boosted:true,
        boostedUntil:sql`greatest(${annonces.boostedUntil}, ${until.toISOString()}::timestamp)`,
        updatedAt:new Date(),
      }).where(and(eq(annonces.id,annonceId),eq(annonces.ownerId,userId),eq(annonces.status,"publiee"))).returning({id:annonces.id});
      return rows.length===1;
    },
    async markPaid(payment,confirmation,metadata){
      await tx.update(payments).set({
        status:"paid",stripePaymentIntentId:confirmation.paymentIntentId,metadata,updatedAt:new Date(),
      }).where(eq(payments.id,payment.id));
    },
  })),c);
}
