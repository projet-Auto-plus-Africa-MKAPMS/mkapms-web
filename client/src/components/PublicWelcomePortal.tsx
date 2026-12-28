import {useEffect,useRef,useState} from "react";
import {Link,useLocation} from "react-router-dom";
import {ArrowRight,CarFront,Compass,Handshake,X} from "lucide-react";
import {getToken,useAuth} from "../lib/auth";
import {dedicatedAuthVariant} from "../lib/appVariant";
import {useDomain} from "../lib/domain";
import {useInterfaceLanguage} from "../lib/interfaceLanguage";
import {PARTNER_APPLICATION} from "./PublicPartnerInvitation";
import {useCurrency} from "../lib/currency";
import {trpc} from "../lib/trpc";
import {achatGroupCategories} from "@shared/achat-catalogue";
import {WORLD_COUNTRIES} from "@shared/countries";
import "./PublicWelcomePortal.css";

/** Once per tab visit, surviving reload and route changes. Never sent to an endpoint.
 * The old durable localStorage v1 preference is intentionally ignored and preserved. */
export const PUBLIC_WELCOME_STORAGE="mkapms_public_welcome_seen_session_v2";
let seenThisDocument=false;
function alreadySeen(){try{return seenThisDocument||sessionStorage.getItem(PUBLIC_WELCOME_STORAGE)==="1";}catch{return seenThisDocument;}}
function remember(){seenThisDocument=true;try{sessionStorage.setItem(PUBLIC_WELCOME_STORAGE,"1");}catch{/* no storage required to dismiss */}}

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
 const {selectedCountry}=useCurrency();
 const {pathname,search,hash}=useLocation();
 const route=pathname+search+hash;
 const shownAt=useRef<string|null>(null);
 const [open,setOpen]=useState(()=>!alreadySeen());
 const dialog=useRef<HTMLDialogElement>(null),discover=useRef<HTMLButtonElement>(null);
 const eligible=open&&domain!=="pro"&&!hash&&publicWelcomeEntry(pathname,search)&&(!shownAt.current||shownAt.current===route)&&!isSessionLoading&&!token&&!user&&!getToken()&&!dedicatedAuthVariant();
 // Same published sale/used-car categories and country as /voiture-occasion.
 // Never delay the welcome for inventory, and never advertise unknown availability.
 const requestedCountry=new URLSearchParams(search).get("pays");
 const validCountry=(value:string|null|undefined)=>WORLD_COUNTRIES.some(c=>c.code===value)?value!:undefined;
 const pays=requestedCountry==="monde"?undefined:validCountry(requestedCountry)||validCountry(selectedCountry);
 const usedCars=trpc.annonces.list.useQuery({type:"vente",etat:"occasion",categories:achatGroupCategories("voiture"),pays,limit:2,offset:0},{enabled:eligible,retry:false,staleTime:0,refetchOnWindowFocus:false});
 const showUsedCars=usedCars.isSuccess&&!usedCars.isFetching&&!usedCars.isError&&(usedCars.data?.items?.length??0)>0;
 const usedCarsHref=requestedCountry==="monde"?"/voiture-occasion?pays=monde":pays?"/voiture-occasion?pays="+encodeURIComponent(pays):"/voiture-occasion";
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
  onCancel={e=>{e.preventDefault();dismiss();}}>
  <div aria-hidden="true" className="mka-public-welcome-status-bar" />
  <button type="button" className="mka-public-welcome-close" onClick={dismiss} aria-label={en?"Close welcome":"Fermer l’accueil"}><X size={21} aria-hidden="true"/></button>
  <div className="mka-public-welcome-content">
  <div className="mka-public-welcome-kicker"><span aria-hidden="true"/>MKA.P-MS<span aria-hidden="true"/></div>
  <h2 id="public-welcome-heading">{en?"Welcome to MKA.P-MS":"Bienvenue sur MKA.P-MS"}</h2>
  <p id="public-welcome-description">{en?"MKA.P-MS is opening its services progressively worldwide. Some are still in preparation. Individuals and professionals alike, welcome: discover what's available today.":"MKA.P-MS ouvre progressivement ses services dans le monde entier. Certains sont encore en préparation. Particuliers et professionnels, soyez les bienvenus : découvrez les services déjà disponibles."}</p>
  <div className="mka-public-welcome-actions">
   <button ref={discover} type="button" onClick={dismiss} className="mka-public-welcome-primary"><Compass size={20} aria-hidden="true"/><span>{en?"Explore":"Découvrir"}</span><ArrowRight size={16} aria-hidden="true"/></button>
   {showUsedCars&&<Link to={usedCarsHref} onClick={dismiss}><CarFront size={20} aria-hidden="true"/><span>{en?"View used vehicles":"Voir les véhicules d’occasion"}</span><ArrowRight size={16} aria-hidden="true"/></Link>}
   <Link to={PARTNER_APPLICATION} onClick={dismiss}><Handshake size={20} aria-hidden="true"/><span>{en?"Become a partner":"Devenir partenaire"}</span><ArrowRight size={16} aria-hidden="true"/></Link>
  </div>
  <div className="mka-public-welcome-signup">
   <p>{en?"Individuals: ":"Particuliers : "}<Link to="/connexion?tab=register" onClick={dismiss}>{en?"create your account":"créez votre compte"}</Link>{en?" to publish your listings.":" pour publier vos annonces."}</p>
   <p>{en?"Professionals: ":"Professionnels : "}<Link to="/connexion?tab=register&next=%2Fpro%2Fdemarrer" onClick={dismiss}>{en?"create your professional account":"créez votre compte professionnel"}</Link>{en?" to select your activity and present your services as they become available.":" pour choisir votre métier et présenter vos services selon leur disponibilité."}</p>
  </div>
  </div>
 </dialog>;
}
