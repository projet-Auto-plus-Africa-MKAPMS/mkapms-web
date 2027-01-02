import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { Settings, BriefcaseBusiness, Handshake, Truck, Banknote, ClipboardCheck, FileText, Home, LayoutDashboard, LifeBuoy, Menu, Search, ShieldCheck, Sparkles, Target, UserRound, Wallet, X } from "lucide-react";
import { getToken, useAuth } from "../lib/auth";
import { isDedicatedVariant, nativeProAccountPath } from "../lib/appVariant";
import { isNativeProRoute, nativeProSection, NATIVE_PRO_ASSISTANCE } from "../lib/proNativeNavigation";
import { isCommandInternalContinuation } from "../lib/commandNavigation";
import NativeAppLogout from "./NativeAppLogout";
import HeaderBrandLogo from "./HeaderBrandLogo";
import RegionalLocaleButton from "./RegionalLocaleButton";
import { NativeNotificationsLink } from "./NativeNotificationsLink";
import "./NativeAppPortals.css";
import "./NativeInvestorPortal.css";

const HOME="/investisseurs/espace-investisseurs";
const UNIVERS=HOME+"?vue=univers";
const INVESTOR_HELP=HOME+"?vue=assistance";
const APPLY="/investissement/devenir-investisseur";
const ACCOUNT="/investissement?onglet=dashboard";
const HELP="/aide";

// Shared owner/security/support views are reached from dedicated account
// menus. Their real contents remain shared, but never their marketplace chrome.
const ACCOUNT_SUPPORT_PATHS=new Set(["/compte","/parametres","/notifications","/utilisateurs","/utilisateurs/securite-utilisateur","/utilisateurs/suppression-compte","/suppression-compte","/aide","/confidentialite","/documents"]);
function accountSupportPath(path:string){return ACCOUNT_SUPPORT_PATHS.has(path)||path.startsWith("/notifications/");}
export const isInvestorPortalPath=(path:string)=>accountSupportPath(path)||path.startsWith("/aide/dossier/")||[HOME,"/investissement",APPLY,"/investisseurs/objectif-global","/aide","/comptables","/confidentialite"].includes(path.replace(/\/+$/,"")||"/");
const COMMAND_WORK_PATHS=new Set(["/vo","/dossier-client","/journal-activite","/compta-dirigeant","/atelier-pro","/catalogue-technique","/suivi-vehicule"]);
export const isCommandPortalPath=(path:string)=>accountSupportPath(path)||COMMAND_WORK_PATHS.has(path)||isCommandInternalContinuation(path)||path==="/comptabilite"||path==="/admin"||path.startsWith("/admin/")||path==="/superadmin"||path.startsWith("/superadmin/")||path.startsWith("/comptabilite/");
// Presentation only: keep native PRO chrome through its actual work paths.
export const isProPortalPath=isNativeProRoute;
export const isIAServicePortalPath=(path:string)=>accountSupportPath(path)||path.startsWith("/aide/dossier/")||["/ia/abonnements","/utilisateurs/portefeuille-ia","/utilisateurs/centre-support-utilisateur","/utilisateurs/abonnements-utilisateur","/utilisateurs/documents-personnels"].includes(path);

function PortalBrand({to,title,prefix}:{to:string;title:string;prefix:string}){
 return <Link to={to} className="mka-native-portal-brand" aria-label={title+" — Accueil"}><HeaderBrandLogo testPrefix={prefix}/><span>{title}</span></Link>;
}

/** Investor-only chrome. All links point to already implemented public or
 * owner-gated services, not the marketplace sales/offer inbox. */
export function NativeInvestorPortal({children}:{children:ReactNode}){
 const {user,token,isSessionLoading}=useAuth();
 const signed=!!user&&!!token&&!isSessionLoading&&token===getToken();
 const loc=useLocation();
 const [open,setOpen]=useState(false);
 const dialog=useRef<HTMLDialogElement>(null),toggle=useRef<HTMLButtonElement>(null);
 const privateLink=(target:string)=>signed?target:"/connexion?next="+encodeURIComponent(target);
 const links=[
  {label:"Accueil",to:HOME,icon:Home},
  {label:"Univers",to:UNIVERS,icon:Search},
  {label:"Candidature",to:APPLY,icon:ClipboardCheck},
  {label:"Assistance",to:INVESTOR_HELP,icon:LifeBuoy},
  {label:"Compte",to:privateLink(ACCOUNT),icon:UserRound},
 ];
 const personal=[
  {label:"Mes candidatures et tableau de bord",to:ACCOUNT,icon:LayoutDashboard},
  {label:"Mes investissements",to:"/investissement?onglet=investissements",icon:FileText},
  {label:"Revenus",to:"/investissement?onglet=ledger",icon:Wallet},
  {label:"Versements",to:"/investissement?onglet=versements",icon:Banknote},
  {label:"Vérification du profil",to:"/investissement?onglet=kyc",icon:ShieldCheck},
  {label:"Assistant investisseur",to:"/investissement?onglet=assistant",icon:Sparkles},
 ];
 const vue=new URLSearchParams(loc.search).get("vue");
 const active=(label:string)=>label==="Accueil"?loc.pathname===HOME&&vue!=="univers"&&vue!=="assistance":label==="Univers"?(loc.pathname===HOME&&vue==="univers")||loc.pathname==="/investisseurs/objectif-global":label==="Assistance"?(loc.pathname===HOME&&vue==="assistance")||loc.pathname==="/aide"||loc.pathname.startsWith("/aide/dossier/")||loc.pathname==="/confidentialite":label==="Candidature"?loc.pathname===APPLY||loc.pathname==="/comptables":loc.pathname==="/investissement"||(accountSupportPath(loc.pathname)&&loc.pathname!=="/aide"&&loc.pathname!=="/confidentialite");
 const go=(to:string)=>{
  setOpen(false);
  if(to===HOME&&loc.pathname===HOME)window.scrollTo(0,0);
  if((to===UNIVERS||to===INVESTOR_HELP)&&loc.pathname===HOME)window.scrollTo(0,0);
 };
 useEffect(()=>{setOpen(false);},[loc.pathname,loc.search,loc.hash]);
 useEffect(()=>{const d=dialog.current;if(open&&d&&!d.open)d.showModal();else if(!open&&d?.open)d.close();},[open]);
 const close=()=>{setOpen(false);dialog.current?.close();toggle.current?.focus({preventScroll:true});};
 return <div data-testid="native-investor-portal" className="mka-native-portal mka-native-investor">
  <header className="mka-native-portal-header">
   <div className="mka-native-portal-bar"><PortalBrand to={HOME} title="INVESTISSEUR" prefix="investor-header"/>
    <div className="mka-native-portal-actions"><RegionalLocaleButton className="text-[#123857]"/><NativeNotificationsLink className="mka-native-menu-toggle"/><button ref={toggle} type="button" className="mka-native-menu-toggle" aria-label="Ouvrir le menu investisseur" aria-haspopup="dialog" aria-expanded={open} onClick={()=>setOpen(true)}><Menu size={23}/></button></div>
   </div>
  </header>
  <dialog ref={dialog} className="mka-native-investor-menu" aria-label="Menu investisseur" onCancel={close} onClose={()=>setOpen(false)} onClick={e=>{if(e.target===e.currentTarget)close();}}>
   <div className="mka-native-investor-menu-content">
    <div className="mka-native-investor-menu-heading"><span><strong>Menu investisseur</strong><small>Explorez et gérez vos dossiers</small></span><button type="button" className="mka-native-menu-toggle" aria-label="Fermer le menu investisseur" onClick={close}><X size={23}/></button></div>
    <nav aria-label="Découvrir les investissements">{links.slice(0,4).map(({label,to,icon:Icon})=><Link key={to} to={to} onClick={()=>go(to)}><Icon size={20}/>{label}</Link>)}<Link to="/investisseurs/objectif-global" onClick={()=>go("/investisseurs/objectif-global")}><Target size={20}/>Notre vision</Link><Link to="/confidentialite" onClick={()=>go("/confidentialite")}><ShieldCheck size={20}/>Confidentialité</Link><Link to="/aide#mentions" onClick={()=>go("/aide#mentions")}><FileText size={20}/>Mentions et conditions</Link></nav>
    <h2>Mon espace personnel</h2>
    {!signed&&<p>Connexion requise pour consulter les dossiers et services privés.</p>}
    <nav aria-label="Services privés investisseur">{personal.map(({label,to,icon:Icon})=><Link key={to} to={privateLink(to)} onClick={()=>setOpen(false)}><Icon size={20}/>{label}</Link>)}</nav>{signed&&<><h2>Mon compte MKA.P-MS</h2><nav aria-label="Paramètres du compte investisseur"><Link to="/compte?tab=profil&section=infos" onClick={()=>setOpen(false)}><UserRound size={20}/>Profil du compte</Link><Link to="/parametres" onClick={()=>setOpen(false)}><Settings size={20}/>Paramètres</Link></nav></>}
   </div>
  </dialog>
  <div className="mka-native-portal-content">{children}</div>
  <footer className="mka-investor-footer" aria-label="Informations de l’application investisseur"><div><strong>MKA.P-MS · Investisseur</strong><small>Projet et suivi contractuel · Aucun rendement garanti</small></div><nav aria-label="Informations et assistance investisseur"><Link to="/aide#cgv">Conditions</Link><Link to="/confidentialite">Confidentialité</Link><Link to="/aide#mentions">Mentions légales</Link><Link to="/aide#contact">Contact</Link></nav></footer>
  <nav aria-label="Navigation de l’application investisseur" className="mka-native-investor-bottom">{links.map(({label,to,icon:Icon})=><Link key={label} to={to} onClick={()=>go(to)} aria-current={active(label)?"page":undefined}><Icon size={21}/><span>{label}</span></Link>)}</nav>
 </div>;
}

/** PRO native guest and accounts share a real professional directory,
 * related partner/investor services and the existing dashboard. */
export function NativeProPortal({children}:{children:ReactNode}){
 const {user,token,isSessionLoading}=useAuth();
 const signed=!!user&&!!token&&!isSessionLoading&&token===getToken();
 const loc=useLocation(),[open,setOpen]=useState(false);
 const dialog=useRef<HTMLDialogElement>(null),toggle=useRef<HTMLButtonElement>(null);
 const home="/b2b",metiers="/b2b?vue=metiers",account=signed?nativeProAccountPath(user?.role):"/connexion?next=%2Fespace-pro";
 const externalAccount=signed&&(user?.role==="supplier"||user?.role==="carrier");
 const links=[
  {label:"Accueil",to:home,icon:Home},
  {label:"Métiers",to:metiers,icon:Search},
  {label:"Partenaires",to:"/b2b?metier=partenaires",icon:Handshake},
  {label:"Assistance",to:NATIVE_PRO_ASSISTANCE,icon:LifeBuoy},
  {label:"Compte",to:account,icon:UserRound},
 ];
 const tools=[
  {label:"Outils professionnels",to:"/b2b?vue=services",icon:BriefcaseBusiness},
  {label:"Prestations Pro",to:"/missions-professionnelles",icon:BriefcaseBusiness},
  {label:"Atelier Pro",to:"/b2b?metier=atelier",icon:BriefcaseBusiness},
  {label:"Vente automobile",to:"/b2b?metier=vente",icon:FileText},
  {label:"Location professionnelle",to:"/louer/pro",icon:Truck},
  {label:"Comparer les services",to:"/b2b?vue=offres",icon:Wallet},
  {label:"Transport et livraison",to:"/b2b?metier=transport",icon:Truck},
  {label:"Espace investisseurs",to:HOME,icon:Target},
  {label:"Présenter mon entreprise",to:"/partenaires/inscription-partenaire",icon:ClipboardCheck},
  {label:"Abonnements professionnels",to:"/abonnements?categorie=pro_vente",icon:Wallet},
  {label:user?.role==="supplier"&&signed?"Mon espace fournisseur":user?.role==="carrier"&&signed?"Mon espace transporteur":"Mon espace professionnel",to:account,icon:LayoutDashboard},
  {label:"Confidentialité",to:"/confidentialite",icon:ShieldCheck},
  {label:"Informations professionnelles",to:"/b2b?vue=informations",icon:FileText},
  {label:"Mes candidatures partenaires",to:signed?"/partenaires/mes-candidatures":"/connexion?next=%2Fpartenaires%2Fmes-candidatures",icon:ClipboardCheck},
  {label:"Mes documents",to:signed?"/documents":"/connexion?next=%2Fdocuments",icon:FileText},
 ];
 const currentSection=nativeProSection(loc.pathname,loc.search);
 const active=(item:string)=>item===home?currentSection==="home":item===metiers?currentSection==="metiers":item===NATIVE_PRO_ASSISTANCE?currentSection==="assistance":item.includes("metier=partenaires")?currentSection==="partenaires":currentSection==="compte";
 const go=(to:string)=>{setOpen(false);if(loc.pathname===home&&[home,metiers,NATIVE_PRO_ASSISTANCE].includes(to))window.scrollTo(0,0);};
 useEffect(()=>{setOpen(false);},[loc.pathname,loc.search,loc.hash]);
 useEffect(()=>{const d=dialog.current;if(open&&d&&!d.open)d.showModal();else if(!open&&d?.open)d.close();},[open]);
 const close=()=>{setOpen(false);dialog.current?.close();toggle.current?.focus({preventScroll:true});};
 return <div data-testid="native-pro-portal" className="mka-native-portal mka-native-investor mka-native-pro">
  <header className="mka-native-portal-header"><div className="mka-native-portal-bar"><PortalBrand to={home} title="PROFESSIONNEL" prefix="pro-native-header"/><div className="mka-native-portal-actions"><RegionalLocaleButton className="text-[#123857]"/><NativeNotificationsLink className="mka-native-menu-toggle"/><button ref={toggle} type="button" className="mka-native-menu-toggle" aria-label="Ouvrir le menu professionnel" aria-haspopup="dialog" aria-expanded={open} onClick={()=>setOpen(true)}><Menu size={23}/></button></div></div></header>
  <dialog ref={dialog} className="mka-native-investor-menu" aria-label="Menu professionnel" onCancel={close} onClose={()=>setOpen(false)} onClick={e=>{if(e.target===e.currentTarget)close();}}>
   <div className="mka-native-investor-menu-content">
    <div className="mka-native-investor-menu-heading"><span><strong>Menu professionnel</strong><small>Votre activité et les services B2B</small></span><button type="button" className="mka-native-menu-toggle" aria-label="Fermer le menu professionnel" onClick={close}><X size={23}/></button></div>
    <nav aria-label="Navigation professionnelle">{links.slice(0,4).map(({label,to,icon:Icon})=><Link key={to} to={to} onClick={()=>go(to)}><Icon size={20}/>{label}</Link>)}</nav>
    <h2>Parcours et services</h2>
    <nav aria-label="Services professionnels">{tools.map(({label,to,icon:Icon})=><Link key={label} to={to} onClick={()=>go(to)}><Icon size={20}/>{label}</Link>)}</nav>{signed&&<><h2>Mon compte MKA.P-MS</h2><nav aria-label="Paramètres du compte professionnel"><Link to="/compte?tab=profil&section=infos" onClick={()=>setOpen(false)}><UserRound size={20}/>Profil du compte</Link><Link to="/parametres" onClick={()=>setOpen(false)}><Settings size={20}/>Paramètres</Link><Link to="/utilisateurs/abonnements-utilisateur" onClick={()=>setOpen(false)}><Wallet size={20}/>Mes abonnements</Link></nav>{externalAccount&&<nav aria-label="Accès du compte partenaire"><Link to="/messagerie" onClick={()=>setOpen(false)}>Messages</Link><NativeAppLogout variant="pro" className="text-slate-800"/></nav>}</>}
   </div>
  </dialog>
  <div className="mka-native-portal-content">{children}</div>
  <footer className="mka-native-pro-footer" data-testid="native-pro-footer"><div><strong>MKA.P-MS PRO</strong><span>Votre activité, votre réseau professionnel.</span></div><nav aria-label="Informations et accès professionnels"><Link to="/abonnements?categorie=pro_vente">Offres pro</Link><Link to="/missions-professionnelles">Prestations Pro</Link><Link to={signed?"/utilisateurs/abonnements-utilisateur":account}>{signed?"Mes abonnements":"Accès professionnel"}</Link><Link to="/aide">Aide et contact</Link><Link to="/aide#cgv">Conditions</Link><Link to="/confidentialite">Confidentialité</Link><Link to="/b2b?vue=informations">Toutes les informations</Link></nav></footer>
  <nav aria-label="Navigation de l’application professionnelle" className="mka-native-investor-bottom">{links.map(({label,to,icon:Icon})=><Link key={label} to={to} onClick={()=>go(to)} aria-current={active(to)?"page":undefined}><Icon size={21}/><span>{label}</span></Link>)}</nav>
 </div>;
}

/** Keep these established services inside their native app; their own
 * controls, permissions and content remain untouched. No marketplace footer. */
export function NativeServicePortal({children,variant}:{children:ReactNode;variant:"command"|"intelligence"}){
 const config=variant==="command"?{home:"/admin",title:"COMMAND",label:"Accueil COMMAND"}:{home:"/intelligence",title:"AL-HUDHUD·M",label:"Accueil IA"};
 return <div data-testid={"native-service-portal-"+variant} className={"mka-native-portal"+(variant==="intelligence"?" mka-ia-service-portal":"")}>
  <header className="mka-native-portal-header"><div className="mka-native-portal-bar">{variant==="intelligence"?<Link to={config.home} className="mka-ia-service-brand" aria-label="AL-HUDHUD·M — Accueil">{isDedicatedVariant("intelligence")?<img src="/icon-intelligence-vitrine-v2-192.png" width={32} height={32} alt="" className="shrink-0 rounded-lg"/>:<Sparkles size={24} aria-hidden="true"/>}<strong>AL-HUDHUD·M</strong></Link>:<PortalBrand to={config.home} title={config.title} prefix={variant+"-header"}/>}<div className="mka-native-portal-actions"><RegionalLocaleButton className="text-[#123857]"/>{variant!=="intelligence"&&<NativeNotificationsLink className="mka-native-menu-toggle"/>}</div></div>
   <nav className="mka-native-service-nav" aria-label={"Navigation "+config.title}><Link to={config.home}><Home size={17}/>{config.label}</Link></nav>
  </header><div className="mka-native-portal-content">{children}</div>
 </div>;
}
