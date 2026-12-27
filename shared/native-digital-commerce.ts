/** Existing five Android WebView signatures are a restriction on commerce only,
 * never an entitlement or authentication signal. Web checkout stays available. */
export const NATIVE_DIGITAL_PURCHASE_UNAVAILABLE = "Achat numérique non disponible dans cette application.";
export const NATIVE_DIGITAL_CONSUMPTION_ONLY = "Vos accès déjà actifs et unités existantes restent utilisables. Les achats numériques ne sont pas disponibles dans cette application.";
export function isAndroidAppSignature(ua:unknown):boolean {
  return typeof ua==="string" && /(?:^|\s)MKAPMSApp\/[0-9]+(?:\.[0-9]+){1,3} \((?:grandpublic|pro|command|intelligence|investor)\)(?:$|\s)/.test(ua);
}
export function nativeDigitalReadOnly(platform:string|undefined,native:boolean,ua:unknown):boolean {
  return (native&&platform==="android")||isAndroidAppSignature(ua);
}
/** Catalogue mapping is server-resolved; block only app-digital cases, not the physical depot-vente service. */
export function digitalRegistryCheckout(code:string,paymentCase:string):boolean {
  if(code==="depotvente_frais"||code==="carte_grise_service")return false;
  return code==="kyc_verification" || ["boost_annonce","photos_supplementaires","depot_annonce"].includes(paymentCase);
}
