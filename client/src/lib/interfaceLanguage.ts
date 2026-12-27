import { useSyncExternalStore } from "react";
import { INTERFACE_LANGUAGES, isInterfaceLanguage, type InterfaceLanguage } from "@shared/interface-language";
export { INTERFACE_LANGUAGES };
const KEY="mkapms_interface_language";
const EVENT="mkapms:interface-language";
export function selectedInterfaceLanguage(): InterfaceLanguage | undefined {
  try { const value=localStorage.getItem(KEY); return isInterfaceLanguage(value)?value:undefined; } catch {return undefined;}
}
export function readInterfaceLanguage(): InterfaceLanguage {return selectedInterfaceLanguage()??"fr";}
export function preferredRecognitionLocale(): string {
 const chosen=selectedInterfaceLanguage();
 return chosen?({fr:"fr-FR",en:"en-US",es:"es-ES",de:"de-DE",it:"it-IT",pt:"pt-PT",nl:"nl-NL",ar:"ar-SA",zh:"zh-CN"} as const)[chosen]:(typeof navigator!=="undefined"&&navigator.language||"fr-FR");
}
export function setInterfaceLanguage(value: unknown): boolean {
  if(!isInterfaceLanguage(value)) return false;
  try { localStorage.setItem(KEY,value); } catch { return false; }
  // Existing Language OS cookie, now only updated on explicit language choice.
  document.cookie=`mkapms_lang=${value};path=/;max-age=31536000;samesite=lax`;
  window.dispatchEvent(new Event(EVENT)); return true;
}
function subscribe(callback:()=>void) {
  window.addEventListener(EVENT,callback); window.addEventListener("storage",callback);
  return ()=>{window.removeEventListener(EVENT,callback);window.removeEventListener("storage",callback);};
}
export function useInterfaceLanguage(){return useSyncExternalStore(subscribe,readInterfaceLanguage,()=>"fr");}
const EN:Record<string,string>={
 "Accueil":"Home","Rechercher":"Search","Favoris":"Favorites","Publier":"Post","Messages":"Messages","Compte":"Account",
 "Acheter":"Buy","Vendre":"Sell","Réparer":"Repair","Services":"Services","Portefeuille":"Wallet","Louer":"Rent","Sur commande":"To order","Pièces":"Parts","Devis & Garage":"Quotes & Garage","Univers":"Services","Abonnements":"Subscriptions",
 "Déposer une annonce":"Post a listing","Connexion":"Sign in","Quitter":"Sign out","Retour":"Back","Mon compte":"My account",
 "Tous les métiers":"All professions","Investisseurs":"Investors","Partenaires":"Partners","Transport & Livraison":"Transport & Delivery","Aide":"Help","Plateforme principale":"Main platform",
 "Navigation principale":"Main navigation","Navigation B2B":"B2B navigation","Pays et langue":"Country & language","Pays de consultation":"Browsing country","Langue préférée":"Preferred language","Fermer":"Close","Choisir un pays":"Choose a country","Enregistrer":"Save",
 "International":"International","France":"France","Professionnels":"Professionals","Nos portails":"Our portals","Choisir un portail":"Choose a portal",
};
export function useNavigationTranslation(){
 const language=useInterfaceLanguage();
 return (fr:string)=>language==="en"?(EN[fr]??fr):fr;
}
