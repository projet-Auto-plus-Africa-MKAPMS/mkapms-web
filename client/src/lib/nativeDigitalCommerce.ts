import {isNativeApp,nativePlatform} from "./native";
import {nativeDigitalReadOnly} from "@shared/native-digital-commerce";
/** Presentation only; server-owned authorisation and provider evidence remain independent. */
export function digitalCommerceReadOnly():boolean {
  return typeof navigator!=="undefined"&&nativeDigitalReadOnly(nativePlatform(),isNativeApp(),navigator.userAgent);
}
