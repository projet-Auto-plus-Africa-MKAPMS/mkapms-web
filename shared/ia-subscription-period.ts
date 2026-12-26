/** A persisted active flag is not an entitlement beyond the finite purchased period. */
export function iaPeriodEndMs(value:Date|string|null|undefined):number|null{
  const time=value instanceof Date?value.getTime():typeof value==="string"&&value.trim()!==""?Date.parse(value):NaN;
  return Number.isFinite(time)?time:null;
}
export function iaSubscriptionPeriodActive(sub:{status:string;currentPeriodEnd:Date|string|null|undefined},now=Date.now()):boolean{
  const end=iaPeriodEndMs(sub.currentPeriodEnd);
  return sub.status==="active"&&end!==null&&Number.isFinite(now)&&end>now;
}
