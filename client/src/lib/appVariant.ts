/**
 * Page de départ de l'application Android en cours (mobile/variants.json).
 * Après connexion, une application dédiée (PRO, COMMAND, AI, Investisseur)
 * revient sur son propre écran au lieu de l'espace du compte.
 */
import variantes from "../../../mobile/variants.json";
import { isNativeApp } from "./native";

const DEPART_PAR_APP_ID: Record<string, string> = Object.fromEntries(
  Object.values(variantes as Record<string, { appId: string; startPath: string }>).map((v) => [v.appId, v.startPath]),
);

export async function departApplication(): Promise<string | null> {
  // Le pont natif est la source principale. En WebView distante, la signature
  // embarquée fournit un repli de navigation seulement, jamais une permission.
  if (isNativeApp()) {
    try {
      const { App } = await import("@capacitor/app");
      const depart = DEPART_PAR_APP_ID[(await App.getInfo()).id];
      if (depart) return depart === "/" ? null : depart;
    } catch { /* Repli si le pont n'est pas encore joignable. */ }
  }
  if (isCommandPwaPresentation()) return COMMAND_PWA_START;
  const variant = typeof navigator === "undefined" ? null : nativeVariantFromUserAgent(navigator.userAgent);
  const depart = variant ? variantes[variant]?.startPath : null;
  return depart && depart !== "/" ? depart : null;
}

/** Signature de présentation déjà embarquée dans les APK 10709. Jamais un
 * droit d'accès : le serveur vérifie toujours la session, le rôle et l'offre. */
type NativeVariant = keyof typeof variantes;
export function nativeVariantFromUserAgent(ua: string): NativeVariant | null {
  const match = /(?:^|\s)MKAPMSApp\/[0-9]+(?:\.[0-9]+){1,3} \((grandpublic|pro|command|intelligence|investor)\)(?:$|\s)/.exec(ua);
  return match ? match[1] as NativeVariant : null;
}
export function isDedicatedVariant(variant: NativeVariant): boolean {
  return typeof navigator !== "undefined" && nativeVariantFromUserAgent(navigator.userAgent) === variant;
}

/** Private COMMAND install entry. The marker is presentation only, never a
 * credential or an authorization. Other standalone apps have distinct entry URLs. */
export const COMMAND_PWA_START="/admin?app=command";
export const COMMAND_PWA_AUTH_PATH="/admin/connexion";
export const COMMAND_PWA_BASENAME="/admin/app";
export function isCommandPwaScopedPath(path:string):boolean {
  return path===COMMAND_PWA_BASENAME||path.startsWith(COMMAND_PWA_BASENAME+"/");
}
export function commandPwaRouterBasename():string|undefined {
  if(typeof window==="undefined"||typeof navigator==="undefined"||isNativeApp()||nativeVariantFromUserAgent(navigator.userAgent))return undefined;
  const {pathname,search,hash}=window.location;
  if(isCommandPwaScopedPath(pathname))return COMMAND_PWA_BASENAME;
  const path=pathname.replace(/\/+$/,"")||"/";
  if(!((path==="/admin"&&new URLSearchParams(search).get("app")==="command")||path===COMMAND_PWA_AUTH_PATH))return undefined;
  // Preserve the installed manifest id/start URL. Move only the explicit
  // COMMAND entry into a scoped router namespace, never ordinary /admin.
  window.history.replaceState(window.history.state,"",COMMAND_PWA_BASENAME+path+search+hash);
  return COMMAND_PWA_BASENAME;
}
const COMMAND_PWA_MARKER="mkapms_command_pwa_presentation_v1";
function standaloneDisplay():boolean {
  return (navigator as Navigator & {standalone?:boolean}).standalone===true
    || window.matchMedia("(display-mode: standalone)").matches
    || window.matchMedia("(display-mode: minimal-ui)").matches;
}
export function isCommandPwaPresentation():boolean {
  if(typeof window==="undefined"||typeof navigator==="undefined"||nativeVariantFromUserAgent(navigator.userAgent))return false;
  const path=window.location.pathname.replace(/\/+$/,"")||"/";
  if(isCommandPwaScopedPath(path))return true;
  const entry=(path==="/admin"&&new URLSearchParams(window.location.search).get("app")==="command")||path===COMMAND_PWA_AUTH_PATH;
  if(entry){if(standaloneDisplay())try{sessionStorage.setItem(COMMAND_PWA_MARKER,"1");}catch{}return true;}
  // Retain identity within this installed window only, not in other tabs or
  // ordinary Safari. The marker carries no private data and never grants roles.
  if(!standaloneDisplay())return false;
  // Public marketplace routes stay independent even when visited deliberately.
  if(!/^\/(?:admin(?:\/|$)|superadmin(?:\/|$)|comptabilite(?:\/|$)|connexion$|compte$|parametres$|notifications(?:\/|$)|utilisateurs(?:\/|$)|aide(?:\/|$)|confidentialite$|documents$|vo$|dossier-client$|journal-activite$|compta-dirigeant$|atelier-pro$|catalogue-technique$|suivi-vehicule$|mk-global-engine$|vehicule-sur-commande\/(?:depot|mes-vehicules(?:\/[1-9][0-9]*)?)$)/.test(path))return false;
  try{return sessionStorage.getItem(COMMAND_PWA_MARKER)==="1";}catch{return false;}
}
export function isCommandPresentation():boolean{return isDedicatedVariant("command")||isCommandPwaPresentation();}
export function commandAuthLink():string{return isCommandPwaPresentation()?COMMAND_PWA_AUTH_PATH:"/connexion";}

/** MAIN installed shell only, not a responsive version of the website.
 * An explicit dedicated-app UA takes precedence over installed display mode. */
export function isMainInstalledPresentation(): boolean {
  if(typeof window==="undefined"||typeof navigator==="undefined")return false;
  const variant=nativeVariantFromUserAgent(navigator.userAgent);
  if(variant)return variant==="grandpublic";
  if(isCommandPwaPresentation()||isIntelligenceInstalledPresentation())return false;
  if(/^(www\.)?mkapms\.pro$/i.test(window.location.hostname))return false;
  return (navigator as Navigator & {standalone?:boolean}).standalone===true
    || window.matchMedia("(display-mode: standalone)").matches
    || window.matchMedia("(display-mode: minimal-ui)").matches;
}

/** Dedicated IA installed presentation only; never grants account rights. */
export function isIntelligenceInstalledPresentation():boolean {
  if(typeof window==="undefined"||typeof navigator==="undefined")return false;
  const variant=nativeVariantFromUserAgent(navigator.userAgent);
  if(variant)return variant==="intelligence";
  if(isIntelligencePwaScopedPath(window.location.pathname))return true;
  if(!["/intelligence","/intelligence/connexion"].includes(window.location.pathname.replace(/\/+$/,"")))return false;
  return (navigator as Navigator & {standalone?:boolean}).standalone===true
    || window.matchMedia("(display-mode: standalone)").matches
    || window.matchMedia("(display-mode: minimal-ui)").matches;
}

/** An installed IA web app has a deliberately narrow manifest scope.
 * Keep its credential entry inside that scope; ordinary web and Android
 * WebViews keep their established authentication routes. */
export const IA_PWA_AUTH_PATH="/intelligence/connexion";
export const IA_PWA_BASENAME="/intelligence/app";
export function isIntelligencePwaScopedPath(path:string):boolean {
  return path===IA_PWA_BASENAME||path.startsWith(IA_PWA_BASENAME+"/");
}
export function intelligencePwaRouterBasename():string|undefined {
  if(typeof window==="undefined"||typeof navigator==="undefined"||isNativeApp()||nativeVariantFromUserAgent(navigator.userAgent))return undefined;
  const {pathname,search,hash}=window.location;
  if(isIntelligencePwaScopedPath(pathname))return IA_PWA_BASENAME;
  const path=pathname.replace(/\/+$/,"");
  if(!["/intelligence",IA_PWA_AUTH_PATH].includes(path)||!standaloneDisplay())return undefined;
  window.history.replaceState(window.history.state,"",IA_PWA_BASENAME+path+search+hash);
  return IA_PWA_BASENAME;
}
export function iaScopedAuthLink(path:string):string {
  if(isDedicatedVariant("intelligence")||!isIntelligenceInstalledPresentation())return path;
  return path.startsWith("/connexion?")?IA_PWA_AUTH_PATH+path.slice("/connexion".length):path;
}

/** UI/navigation only. Native identity never authorizes API calls or modifies roles. */
export function nativeVariantCurrent(): NativeVariant|null {
  return typeof navigator === "undefined" ? null : nativeVariantFromUserAgent(navigator.userAgent);
}
export function dedicatedAuthVariant(): Exclude<NativeVariant,"grandpublic">|null {
  const variant=nativeVariantCurrent();
  return variant&&variant!=="grandpublic"?variant:isCommandPwaPresentation()?"command":null;
}
export const DEDICATED_AUTH_PRESENTATION={
  pro:{name:"MKA.P-MS PRO",service:"Espace professionnel",back:"Retour à l’espace professionnel",start:variantes.pro.startPath,signup:true,defaultProfile:"pro_vente",hint:"Votre compte MKA.P-MS, vos outils professionnels."},
  intelligence:{name:"AL-HUDHUD·M",service:"MKA.P-MS AI",back:"Retour à AL-HUDHUD·M",start:variantes.intelligence.startPath,signup:true,defaultProfile:"particulier",hint:"Connectez votre compte MKA.P-MS pour retrouver vos conversations et vos outils IA."},
  investor:{name:"MKA.P-MS Investisseur",service:"Espace investisseurs",back:"Retour à l’espace investisseurs",start:variantes.investor.startPath,signup:true,defaultProfile:"particulier",hint:"Votre compte MKA.P-MS donne accès à vos dossiers investisseurs. L’inscription ne vaut pas candidature acceptée ni contrat."},
  command:{name:"MKA.P-MS COMMAND",service:"Espace interne sécurisé",back:"Retour à COMMAND",start:variantes.command.startPath,signup:false,defaultProfile:"particulier",hint:"Espace réservé aux comptes employés et Direction autorisés. Aucun accès n’est accordé par l’application seule."},
} as const;
export const dedicatedAuthPresentation=()=>{const v=dedicatedAuthVariant();return v?DEDICATED_AUTH_PRESENTATION[v]:null;};
/** Only four dedicated WebView auth screens; MAIN web/native remains unchanged. */
export function isDedicatedAuthPath(pathname:string):boolean {
  const v=dedicatedAuthVariant();const path=pathname.replace(/\/$/, "")||"/";
  return !!v&&(["/connexion","/inscription","/reset-password",...(v==="command"?[COMMAND_PWA_AUTH_PATH]:[])].includes(path)||(v!=="command"&&path==="/compte/validation"));
}
export function dedicatedAppReturnPath():string|null {return isCommandPwaPresentation()?COMMAND_PWA_START:isDedicatedVariant("investor")?"/investissement?onglet=dashboard":dedicatedAuthPresentation()?.start??null;}
export function modeForAuth(tab:string|null,signup:boolean):"login"|"register"|"forgot" {
  return tab==="forgot"?"forgot":tab==="register"&&signup?"register":"login";
}

/** Existing public MAIN/web sign-out destination retained. */
export function accountLogoutDestination():string {return isCommandPwaPresentation()?COMMAND_PWA_AUTH_PATH:dedicatedAuthVariant()?"/connexion":"/";}

/** Verified external account roles have isolated native PRO destinations. */
export function nativeProAccountPath(role?:string|null):string{return role==="supplier"?"/espace-fournisseur":role==="carrier"?"/espace-transporteur":"/espace-pro";}
