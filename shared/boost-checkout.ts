/** Metadata contract shared by the existing catalogue checkout and settlement. */
export function boostCheckoutRecord(planCode: string, annonceId: number, durationDays: number) {
  return { planCode, annonceId, durationDays };
}
export function boostCheckoutMetadata(userId:number,paymentId:number,record:ReturnType<typeof boostCheckoutRecord>) {
  return {
    user_id:String(userId), payment_id:String(paymentId), plan_code:record.planCode,
    annonce_id:String(record.annonceId), boost_duration_days:String(record.durationDays), payment_kind:"annonce_boost",
  };
}
