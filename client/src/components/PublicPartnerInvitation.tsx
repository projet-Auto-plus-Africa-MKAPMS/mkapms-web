import {Link,useLocation} from "react-router-dom";
import {ArrowRight,Handshake} from "lucide-react";
import {partnerJourney,partnerApplicationPath,PARTNER_APPLICATION_PATH} from "@shared/partner-journeys";
import {useInterfaceLanguage} from "../lib/interfaceLanguage";
import "./PublicPartnerInvitation.css";

export const PARTNER_APPLICATION=PARTNER_APPLICATION_PATH;
export const partnerApplication=partnerApplicationPath;

/** Public entry only. No account creation, claim, payment or provider activation. */
export function PublicPartnerInvitation({profile,compact=false}:{profile?:string;compact?:boolean}){
 const en=useInterfaceLanguage()==="en";
 const journey=profile?partnerJourney(profile):undefined;
 return <aside className={`mka-public-partner-invitation ${compact?"mka-public-partner-compact":""}`} aria-label={en?"Professional partnership":"Partenariat professionnel"} data-testid="public-partner-invitation">
  <span className="mka-public-partner-emblem"><Handshake aria-hidden="true" size={22}/></span>
  <div className="mka-public-partner-copy">
   <strong>{en?"Are you a professional?":"Vous êtes professionnel ?"}</strong>
   <span>{journey&&!en?journey.label+" : présentez votre activité.":en?"Introduce your business and the services you offer.":"Présentez votre activité et vos services."}</span>
   {!compact&&<small>{en?"Applications are reviewed before any partnership is approved.":"Candidature soumise à étude, sans activation automatique."}</small>}
  </div>
  <Link to={partnerApplication(profile)} className="mka-public-partner-link">{en?"Become a partner":"Devenir partenaire"}<ArrowRight size={16} aria-hidden="true"/></Link>
 </aside>;
}

/** Exact public service landings, not prefix matches. No product, account,
 * checkout, form-detail or internal management pages are included. */
export const SERVICE_PARTNER_PROFILES:Readonly<Record<string,string>>={
 "/acheter":"vendeur-vehicules",
 "/acheter/particulier":"vendeur-vehicules",
 "/acheter/professionnel":"vendeur-vehicules",
 "/acheter/moto":"vendeur-vehicules",
 "/acheter/utilitaires":"vendeur-vehicules",
 "/acheter/camions":"vendeur-vehicules",
 "/acheter/minibus":"vendeur-vehicules",
 "/acheter/camions-engins":"vendeur-vehicules",
 "/acheter/vtc-taxi":"vendeur-vehicules",
 "/acheter/reprise":"vendeur-vehicules",
 "/louer":"location-mobilite",
 "/louer/particulier":"location-mobilite",
 "/louer/pro":"location-mobilite",
 "/louer/utilitaires":"location-mobilite",
 "/louer/camions":"location-mobilite",
 "/louer/minibus":"location-mobilite",
 "/louer/vtc-taxi":"vtc-taxi",
 "/location-voiture":"location-mobilite",
 "/garages":"service-automobile",
 "/garage":"service-automobile",
 "/garage-auto":"service-automobile",
 "/garage/garage-particulier":"service-automobile",
 "/garage/garage-professionnel":"service-automobile",
 "/garage/carrosserie-garage":"carrosserie",
 "/garage/controle-technique":"controle",
 "/garage/centre-lavage":"lavage",
 "/garage/esthetique-auto":"preparateur",
 "/garage/pneumatiques":"pneumatiques",
 "/garage/pneumatiques-avance":"pneumatiques",
 "/garage/diagnostic-garage":"diagnostic-auto",
 "/garage/diagnostic-avance":"diagnostic-auto",
 "/garage/depannage-garage":"depannage",
 "/garage/lavage-preparation":"lavage",
 "/livraison":"transporteur",
 "/livraison-vehicule":"transporteur",
 "/louer/livraison":"transporteur",
 "/import-africa":"import-export",
 "/finance":"assurance_finance",
 "/services":"",
};
export function publicServicePartnerProfile(pathname:string,search:string):string|null{
 const path=pathname.replace(/\/+$/,"")||"/";
 if(!Object.prototype.hasOwnProperty.call(SERVICE_PARTNER_PROFILES,path))return null;
 // Only passive country/language/version/campaign navigation is allowed;
 // searches, cart state, account tabs and purchase actions are not injected.
 if([...new URLSearchParams(search).keys()].some(key=>!["v","pays","lang","langue"].includes(key)&&!key.startsWith("utm_")))return null;
 return SERVICE_PARTNER_PROFILES[path];
}
export function ServicePartnerInvitation(){
 const {pathname,search}=useLocation();
 const profile=publicServicePartnerProfile(pathname,search);
 return profile===null?null:<PublicPartnerInvitation profile={profile||undefined}/>;
}
