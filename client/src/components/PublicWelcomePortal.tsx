import {useEffect,useRef,useState} from "react";
import {Link,useLocation} from "react-router-dom";
import {ArrowRight,CarFront,Compass,Handshake,X} from "lucide-react";
import {getToken,useAuth} from "../lib/auth";
import {dedicatedAuthVariant} from "../lib/appVariant";
import {useDomain} from "../lib/domain";
import {useInterfaceLanguage} from "../lib/interfaceLanguage";
import {PARTNER_APPLICATION} from "./PublicPartnerInvitation";
import "./PublicWelcomePortal.css";

/** Device-local UI preference only, never sent to any endpoint. */
export const PUBLIC_WELCOME_STORAGE="mkapms_public_welcome_seen_v1";
let seenThisDocument=false;
function alreadySeen(){try{return seenThisDocument||localStorage.getItem(PUBLIC_WELCOME_STORAGE)==="1";}catch{return seenThisDocument;}}
function remember(){seenThisDocument=true;try{localStorage.setItem(PUBLIC_WELCOME_STORAGE,"1");}catch{/* no storage required to dismiss */}}

const PUBLIC_WELCOME_PATHS=new Set([
 "/","/vendre","/devis","/acheter","/acheter/particulier","/acheter/professionnel","/acheter/moto","/acheter/utilitaires","/acheter/camions","/acheter/minibus","/acheter/camions-engins","/acheter/vtc-taxi",
 "/louer","/louer/particulier","/louer/pro","/louer/utilitaires","/louer/camions","/louer/minibus","/louer/vtc-taxi","/location-voiture",
 "/garages","/garage","/garage-auto","/garage/controle-technique","/garage/carrosserie-garage","/garage/centre-lavage",
 "/pieces","/livraison","/livraison-vehicule","/depannage","/services","/univers","/finance","/demarches","/import-africa","/comptables",
]);
export function publicWelcomeEntry(pathname:string,search:string){
 if(!PUBLIC_WELCOME_PATHS.has(pathname.replace(/\/+$/,"")||"/"))return false;
 // No welcome over a form, search, product, booking, payment or account continuation.
 return [...new URLSearchParams(search).keys()].every(key=>["v","pays","lang","langue","header"].includes(key)||key.startsWith("utm_"));
}
export default function PublicWelcomePortal({onVisibilityChange}:{onVisibilityChange:(visible:boolean)=>void}){
 const {user,isSessionLoading,token}=useAuth();
 const en=useInterfaceLanguage()==="en";
 const {key:domain}=useDomain();
 const {pathname,search,hash}=useLocation();
 const route=pathname+search+hash;
 const shownAt=useRef<string|null>(null);
 const [open,setOpen]=useState(()=>!alreadySeen());
 const dialog=useRef<HTMLDialogElement>(null),discover=useRef<HTMLButtonElement>(null);
 const eligible=open&&domain!=="pro"&&!hash&&publicWelcomeEntry(pathname,search)&&(!shownAt.current||shownAt.current===route)&&!isSessionLoading&&!token&&!user&&!getToken()&&!dedicatedAuthVariant();
 function dismiss(){remember();if(dialog.current?.open)dialog.current.close();onVisibilityChange(false);setOpen(false);}
 useEffect(()=>{if(shownAt.current&&shownAt.current!==route)setOpen(false);},[route]);
 useEffect(()=>{
  if(!eligible)return;
  const el=dialog.current;if(!el)return;
  if(typeof el.showModal!=="function"){setOpen(false);return;}
  if(!shownAt.current&&alreadySeen()){setOpen(false);return;}
  try{el.showModal();shownAt.current=route;remember();onVisibilityChange(true);discover.current?.focus({preventScroll:true});}catch{setOpen(false);}
  return()=>{if(el.open)el.close();onVisibilityChange(false);};
 },[eligible,route,onVisibilityChange]);
 if(!eligible)return null;
 return <dialog ref={dialog} data-testid="public-welcome-portal" className="mka-public-welcome" aria-labelledby="public-welcome-heading" aria-describedby="public-welcome-description"
  onCancel={e=>{e.preventDefault();dismiss();}} onClick={e=>{if(e.target===e.currentTarget){const r=e.currentTarget.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss();}}}>
  <button type="button" className="mka-public-welcome-close" onClick={dismiss} aria-label={en?"Close welcome":"Fermer l’accueil"}><X size={21} aria-hidden="true"/></button>
  <div className="mka-public-welcome-kicker"><span aria-hidden="true"/>MKA.P-MS<span aria-hidden="true"/></div>
  <h2 id="public-welcome-heading">{en?"Welcome to MKA.P-MS":"Bienvenue sur MKA.P-MS"}</h2>
  <p id="public-welcome-description">{en?"Explore vehicles, rental, repair services and professional opportunities in our automotive marketplace. Availability depends on your destination.":"Découvrez un espace qui réunit véhicules, location, réparation et activités professionnelles. Explorez les annonces et les services selon votre destination."}</p>
  <div className="mka-public-welcome-actions">
   <Link to="/voiture-occasion" onClick={dismiss} className="mka-public-welcome-primary"><CarFront size={20} aria-hidden="true"/><span>{en?"View used vehicles":"Voir les véhicules d’occasion"}</span><ArrowRight size={16} aria-hidden="true"/></Link>
   <button ref={discover} type="button" onClick={dismiss}><Compass size={20} aria-hidden="true"/><span>{en?"Explore":"Découvrir"}</span><ArrowRight size={16} aria-hidden="true"/></button>
   <Link to={PARTNER_APPLICATION} onClick={dismiss}><Handshake size={20} aria-hidden="true"/><span>{en?"Become a partner":"Devenir partenaire"}</span><ArrowRight size={16} aria-hidden="true"/></Link>
  </div>
  <small>{en?"No account is required to explore.":"Explorez librement, sans créer de compte."}</small>
 </dialog>;
}
