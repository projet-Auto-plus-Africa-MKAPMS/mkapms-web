import {TRPCError} from "@trpc/server";
import {isAndroidAppSignature,NATIVE_DIGITAL_PURCHASE_UNAVAILABLE} from "@shared/native-digital-commerce.js";
/** Restriction for normal signed Android requests, not a permission grant. */
export function assertDigitalWebPurchase(userAgent:unknown):void {
  if(isAndroidAppSignature(userAgent))throw new TRPCError({code:"PRECONDITION_FAILED",message:NATIVE_DIGITAL_PURCHASE_UNAVAILABLE});
}
