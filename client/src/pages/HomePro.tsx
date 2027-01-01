import {PublicPartnerInvitation} from "../components/PublicPartnerInvitation";
import { ALL_PARTNER_JOURNEYS } from "@shared/partner-journeys";
import { PLAN_CATEGORY_LABELS, type PlanCategory } from "@shared/plans";
import { B2B_METIER_SEO, getB2BMetier } from "@shared/seo-canonical";
import { useState, useEffect, type ReactNode } from "react";
import { useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { ArrowRight, Briefcase, Globe, Plus, ChevronRight, Calendar, FileText, Camera, Tag, MessagesSquare, Package, Wrench, Warehouse, Calculator, Wallet, Ship, Headphones, MapPin, ArrowUpDown, ClipboardList, Handshake, Truck, UserRound } from "lucide-react";
import { useServiceNavigation } from "../lib/serviceNavigation";
import { getAnnonceUrl } from "../lib/annonceUrl";
import { getToken, useAuth } from "../lib/auth";
import { isDedicatedVariant, nativeProAccountPath } from "../lib/appVariant";
import { nativeProPrivatePath } from "../lib/proNativeNavigation";
import { trpc } from "../lib/trpc";
import { useCurrency } from "../lib/currency";
import { useDomain } from "../lib/domain";
import HeaderPro from "../components/HeaderPro";
import FooterPro from "../components/FooterPro";
import MetaSEO from "../components/MetaSEO";
import Offer from "./pro/ProOffer";
import "./HomePro.css";

const photos = (id:string) => "/b2b-pro/"+id+".webp";
const partner = "/partenaires/inscription-partenaire";
const paths = {
  atelier:"/b2b?metier=atelier", vente:"/b2b?metier=vente", transport:"/b2b?metier=transport",
  partenaires:"/b2b?metier=partenaires", prestations:"/missions-professionnelles", pieces:partner+"?profil=pieces-automobiles", import:"/import-africa"
};
const entries = [
 ["vente","Publier mes véhicules","Préparer une annonce et gérer mon stock."],
 ["atelier","Organiser mon atelier","Du premier rendez-vous à la facture."],
 ["transport","Proposer mes services de transport","Définir mes trajets et mes capacités."],
 ["pieces","Ouvrir ma boutique de pièces","Présenter mon activité de vendeur de pièces."],
 ["import","Importer des véhicules","Choisir le transport et préparer le dossier."],
 ["partenaires","Rejoindre le réseau de partenaires","Découvrir les conditions et les justificatifs."],
 ["prestations","Prestations Pro","Renfort, contrats par lot, devis et recrutement."]
] as const;
function Jump({to,children,kind=""}:{to:string;children:ReactNode;kind?:string}){
 const {follow}=useServiceNavigation("/b2b");
 return <a className={kind} href={to} onClick={e=>follow(e,to)}>{children}</a>
}
function Hero({id,label,title,desc,children,centered=false}:{id:string;label:string;title:string;desc:string;children?:ReactNode;centered?:boolean}){
 return <section className={centered?"bpHero bpHeroCentered":"bpHero"} style={{backgroundImage:"linear-gradient(90deg, #04172beb, #051a2ca1 48%, #00122318),url("+photos(id)+")"}}><div className="bpWrap"><small>{label}</small><h1>{title}</h1><p>{desc}</p>{children}</div></section>
}
function FAQ({rows}:{rows:string[][]}){
 return <>{rows.map(([q,a])=><details key={q}><summary>{q}<Plus size={19}/></summary><p>{a}</p></details>)}</>
}
function Account({to,label,login}:{to:string;label:string;login:string}){
 const {user}=useAuth();
 return <div className="bpEnd"><Jump to={to} kind="bpGold">{label}<ArrowRight/></Jump>{!user&&<Jump kind="bpLine" to={"/connexion?next="+encodeURIComponent(login)}>Se connecter</Jump>}</div>
}
function Listings(){
 const {country,format}=useCurrency();
 const {data}=trpc.annonces.list.useQuery({categorieAnnonce:"professionnelle",pays:country??undefined,limit:8});
 if(!data?.items.length)return null;
 return <section className="bpWrap"><h2>Annonces pro</h2><div className="bpStrip">{data.items.map((a:any)=><Jump key={a.id} to={getAnnonceUrl(a.id,a.categorieAnnonce,a.vendeurType)}>{a.photoPrincipale&&<img loading="lazy" src={a.photoPrincipale} alt=""/>}<b>{a.titre}</b>{a.prix?format(Number(a.prix)):"Prix sur demande"}</Jump>)}</div><Jump kind="bpLine" to="/acheter?categorie=professionnelle">Voir toutes les annonces pro →</Jump></section>
}

type ProAction={icon:typeof Briefcase; label:string; desc:string; to:string; private?:boolean};
function useNativeProSession(){
 const {user,token,isSessionLoading}=useAuth();
 const signed=!!user&&!!token&&!isSessionLoading&&token===getToken();
 return {signed,user,account:signed?nativeProAccountPath(user?.role):"/connexion?next=%2Fespace-pro"};
}
function NativeAction({action,signed}:{action:ProAction;signed:boolean}){
 const Icon=action.icon;
 return <Jump to={action.private?nativeProPrivatePath(action.to,signed):action.to} kind="bpNativeAction"><span className="bpNativeIcon"><Icon size={22}/></span><span><b>{action.label}</b>{action.desc}</span><ChevronRight size={18}/></Jump>
}
function WorkGroup({title,actions,signed}:{title:string;actions:ProAction[];signed:boolean}){
 return <section className="bpNativeGroup"><h2>{title}</h2><div className="bpNativeQuick">{actions.map(action=><NativeAction key={action.to+action.label} action={action} signed={signed}/>)}</div></section>
}
function NativeIntro({label,title,description,children}:{label:string;title:string;description:string;children?:ReactNode}){
 return <header className="bpNativeIntro"><small>{label}</small><h1>{title}</h1><p>{description}</p>{children}</header>
}
/** Native PRO is an everyday work launcher. The account itself still
 * selects/authorizes the métier; the welcome never fabricates indicators. */
function NativeProHome(){
 const {signed,account}=useNativeProSession();
 return <div className="bpNativeWorkspace" data-testid="native-pro-workspace-home">
  <NativeIntro label="MKA.P-MS PRO" title="Votre espace de travail" description={signed?"Vos outils professionnels, vos dossiers et votre réseau.":"Découvrez les métiers. Connectez-vous pour travailler sur vos dossiers."}><Jump to={account} kind="bpGold">{signed?"Ouvrir mon espace":"Accéder à mon espace"}<ArrowRight size={19}/></Jump></NativeIntro>
  <WorkGroup title="Mon activité" signed={signed} actions={[
   {icon:Briefcase,label:"Mon métier",desc:"Choisir une activité",to:"/b2b?vue=metiers"},
   {icon:Wrench,label:"Mes outils",desc:"Vente, location, atelier et gestion",to:"/b2b?vue=services"},
   {icon:ClipboardList,label:"Prestations Pro",desc:"Renfort, lots, devis et missions",to:paths.prestations},
   {icon:Handshake,label:"Mon réseau",desc:"Candidatures et partenariats",to:paths.partenaires},
  ]}/>
  <WorkGroup title="Mon suivi" signed={signed} actions={[
   {icon:MessagesSquare,label:"Mes messages",desc:"Échanges dans ma messagerie",to:"/messagerie",private:true},
   {icon:FileText,label:"Mes documents",desc:"Consulter mes dossiers",to:"/documents",private:true},
   {icon:ClipboardList,label:"Mes candidatures",desc:"Suivre les dossiers transmis",to:"/partenaires/mes-candidatures",private:true},
   {icon:Headphones,label:"Assistance professionnelle",desc:"Une question ou un dossier à suivre",to:"/b2b?vue=assistance"},
  ]}/>
 </div>;
}
function NativeProServices(){
 const {signed,account}=useNativeProSession();
 return <div className="bpNativeWorkspace" data-testid="native-pro-services">
  <NativeIntro label="Votre activité" title="Outils professionnels" description="Choisissez votre outil. Les droits de votre compte restent vérifiés avant tout accès."/>
  <WorkGroup title="Travailler" signed={signed} actions={[
   {icon:FileText,label:"Vente professionnelle",desc:"Annonces, stock, rendez-vous",to:paths.vente},
   {icon:Calendar,label:"Location professionnelle",desc:"Catalogue et candidature",to:"/louer/pro"},
   {icon:Warehouse,label:"Garage+",desc:"Planning, clients et stocks",to:"/garage-plus"},
   {icon:Wrench,label:"Atelier Pro",desc:"Devis et ordres de réparation",to:paths.atelier},
   {icon:Briefcase,label:"Prestations Pro",desc:"Renfort, lots, devis et missions",to:paths.prestations},
   {icon:Truck,label:"Transport et livraison",desc:"Préparer mes trajets",to:paths.transport},
   {icon:Package,label:"Pièces et fournisseurs",desc:"Catalogue automobile",to:"/pieces"},
  ]}/>
  <WorkGroup title="Gérer mon activité" signed={signed} actions={[
   {icon:Calculator,label:"Comptabilité",desc:"Factures et TVA",to:signed?"/comptabilite":"/pro/demarrer"},
   {icon:Wallet,label:"Finance+",desc:"Solutions de financement",to:"/finance"},
   {icon:Ship,label:"Import Afrique",desc:"Véhicules et pièces",to:paths.import},
   {icon:Package,label:"Annonces professionnelles",desc:"Consulter les annonces publiées",to:"/b2b?vue=annonces"},
   {icon:Tag,label:"Abonnements professionnels",desc:"Offres et conditions",to:"/abonnements?categorie=pro_vente"},
  ]}/>
  <details className="bpNativeDisclosure"><summary>Autres services et offres professionnelles <Plus size={19}/></summary><div className="bpNativeQuick">{(Object.keys(PLAN_CATEGORY_LABELS) as PlanCategory[]).filter(category=>!["particulier","pro_vente","location","garage","atelier_pro","comptabilite"].includes(category)).map(category=><NativeAction key={category} action={{icon:Tag,label:category==="vtc_taxi"?"Location VTC et taxis":PLAN_CATEGORY_LABELS[category],desc:"Consulter les offres et conditions",to:"/abonnements?categorie="+category}} signed={signed}/>)}</div><Jump kind="bpLine" to="/b2b?vue=offres">Comparer les services selon mon pays et mon métier →</Jump></details>
  <details className="bpNativeDisclosure"><summary>En préparation <Plus size={19}/></summary><FAQ rows={[["Gestion de flotte","Suivi prévu des véhicules, des conducteurs et des échéances du parc."],["Marketplace B2B","Un espace consacré aux achats et aux ventes en gros entre professionnels."],["API MKA.P-MS","Une interface pour relier votre logiciel au portail, par exemple pour synchroniser un stock. L’accès public est en préparation."]]}/></details>
  <Jump kind="bpLine" to="/partenaires">Tous les métiers du réseau professionnel →</Jump>
  <Jump kind="bpGold" to={account}>{signed?"Ouvrir mon tableau de bord":"Accéder à mon tableau de bord"}<ArrowRight size={19}/></Jump>
 </div>;
}
function NativeAtelier(){
 const {signed}=useNativeProSession();
 return <div className="bpNativeWorkspace" data-testid="native-pro-atelier">
  <NativeIntro label="Atelier Pro" title="Une journée à l’atelier" description="Préparez, suivez et clôturez vos interventions dans les outils déjà disponibles."/>
  <WorkGroup title="Préparer" signed={signed} actions={[
   {icon:Calendar,label:"Planning",desc:"Rendez-vous et organisation",to:"/atelier-pro?onglet=planning",private:true},
   {icon:FileText,label:"Devis",desc:"Préparer les travaux et les conditions",to:"/atelier-pro?onglet=devis",private:true},
   {icon:UserRound,label:"Clients",desc:"Dossiers clients enregistrés",to:"/atelier-pro?onglet=clients",private:true},
  ]}/>
  <WorkGroup title="Exécuter et suivre" signed={signed} actions={[
   {icon:ClipboardList,label:"Ordres de réparation",desc:"Travaux autorisés",to:"/atelier-pro?onglet=ordres",private:true},
   {icon:Wrench,label:"Suivi des interventions",desc:"Avancement et restitution",to:"/atelier-pro?onglet=suivi",private:true},
   {icon:Package,label:"Stock de pièces",desc:"Inventaire de l’atelier",to:"/atelier-pro?onglet=stock",private:true},
  ]}/>
  <WorkGroup title="Clôturer" signed={signed} actions={[
   {icon:FileText,label:"Factures",desc:"Vérifier et retrouver mes factures",to:"/atelier-pro?onglet=factures",private:true},
   {icon:Headphones,label:"Assistance atelier",desc:"Besoin d’aide sur un dossier",to:"/aide?topic=garage#contact"},
  ]}/>
  <Jump kind="bpGold" to={signed?"/atelier-pro":"/pro/demarrer"}>{signed?"Ouvrir mon atelier":"Créer mon espace atelier"}<ArrowRight size={19}/></Jump>
 </div>;
}
function NativeVente(){
 const {signed}=useNativeProSession();
 return <div className="bpNativeWorkspace" data-testid="native-pro-vente">
  <NativeIntro label="Vente automobile" title="Mon activité de vente" description="De l’annonce à la remise : travaillez dans vos outils professionnels."/>
  <WorkGroup title="Publier et organiser" signed={signed} actions={[
   {icon:Plus,label:"Déposer une annonce",desc:"Créer une annonce de véhicule",to:"/vendre?depot=1",private:true},
   {icon:FileText,label:"Mes annonces",desc:"Consulter mes annonces publiées",to:"/compte?tab=annonces",private:true},
   {icon:Package,label:"Gestion du stock",desc:"Véhicules et inventaire",to:"/vente/stock",private:true},
   {icon:Calculator,label:"Estimer un véhicule",desc:"Étudier un prix",to:"/acheter/estimation"},
  ]}/>
  <WorkGroup title="Suivre les ventes" signed={signed} actions={[
   {icon:Calendar,label:"Rendez-vous et réservations",desc:"Suivre les demandes",to:"/vente/reservations",private:true},
   {icon:MessagesSquare,label:"Messages",desc:"Échanger avec mes interlocuteurs",to:"/messagerie",private:true},
   {icon:Briefcase,label:"Tableau de bord vendeur",desc:"Dossiers et suivi professionnel",to:"/vente/resume-vendeur",private:true},
   {icon:Headphones,label:"Assistance vente",desc:"Besoin d’aide sur un dossier",to:"/aide?topic=vente#contact"},
  ]}/>
  <Jump kind="bpLine" to="/b2b?vue=annonces">Consulter les annonces professionnelles →</Jump>
 </div>;
}
function NativeProOffers(){return <section className="bpWrap bpNativeSection" data-testid="native-pro-offers"><small>Offres par métier</small><h1>Comparer les services</h1><p>Choisissez votre activité et votre pays pour consulter les tarifs disponibles. Aucun abonnement n’est activé ici.</p><Offer/><Jump kind="bpLine" to="/abonnements?categorie=pro_vente">Catalogue des abonnements professionnels →</Jump></section>}
function NativeProListings(){return <section className="bpNativeSection" data-testid="native-pro-listings"><div className="bpWrap"><small>Marché automobile</small><h1>Annonces professionnelles</h1><p>Découvrez les véhicules effectivement publiés par les professionnels.</p><Jump kind="bpGold" to="/acheter?categorie=professionnelle">Consulter les annonces<ArrowRight size={19}/></Jump></div><Listings/></section>}
function NativeProInformation({assistance=false}:{assistance?:boolean}={}){
 const {signed}=useNativeProSession();
 return <div data-testid={assistance?"native-pro-assistance":"native-pro-information"}><div className="bpNativeWorkspace"><NativeIntro label="Votre accompagnement" title={assistance?"Assistance professionnelle":"Informations professionnelles"} description="Retrouvez les réponses, démarches et outils de contact MKA.P-MS."/>
 <WorkGroup title="Obtenir de l’aide" signed={signed} actions={[
 {icon:Headphones,label:"Contacter un conseiller",desc:"Décrire une demande ou une difficulté",to:"/aide#contact"},
 {icon:ClipboardList,label:"Suivre une demande",desc:"Retrouver un dossier d’assistance",to:"/aide#mes-demandes"},
 {icon:FileText,label:"Centre d’aide",desc:"Guides par activité et par pays",to:"/aide"},
 {icon:UserRound,label:"Confidentialité",desc:"Informations et protection des données",to:"/confidentialite"},
 ]}/>
 <section className="bpNativeDisclosure"><h2>Questions fréquentes</h2><FAQ rows={[["Que puis-je voir sans compte ?","Explorez les métiers et comparez les offres. Connectez-vous pour publier une annonce ou consulter vos dossiers."],["Quels justificatifs préparer ?","Sélectionnez votre pays et votre métier. La liste dépend de votre activité et des conditions locales."],["Comment changer de formule ?","Consultez les abonnements et vérifiez les conditions de votre offre actuelle avant tout changement."],["Puis-je exercer plusieurs métiers ?","Comparez les services pour chaque activité. Vérifiez avec un conseiller les autorisations nécessaires pour les réunir sur votre compte."]]}/></section>
 <Jump kind="bpLine" to="/aide#mentions">Informations légales et conditions →</Jump>
 </div>{!assistance&&<FooterPro/>}</div>
}
function Directory({metiersOnly=false}:{metiersOnly?:boolean}={}){
 const {user}=useAuth();
 const native=isDedicatedVariant("pro");
 const [metierSearch,setMetierSearch]=useState("");
 const [offersExpanded,setOffersExpanded]=useState(false);
 const normalize=(text:string)=>text.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
 const synonyms={vente:"vendeur concessionnaire voiture automobile",atelier:"garage mecanicien garagiste entretien",transport:"transporteur logistique livraison",pieces:"fournisseur grossiste accessoire",import:"import export douane",partenaires:"partenaire entreprise réseau",prestations:"renfort mecanicien garage fabricant industrie prestations recrutement devis lot"};
 const coreEntries=entries.map(([id,name,sub])=>({id:String(id),name:String(name),sub:String(sub),url:paths[id],image:photos(id==="atelier"||id==="prestations"?"garage":id),terms:String(synonyms[id])}));
 const professions=trpc.proPortal.professions.useQuery(undefined,{enabled:native});
 const existingCodes=new Set(["vendeur","garage","transport_livraison","pieces","import_export"]);
 const mappedJourneys=ALL_PARTNER_JOURNEYS.filter(j=>!existingCodes.has(j.code)).map(j=>{
  const direct=j.code==="loueur"?{name:"Location professionnelle",sub:"Location classique : courte et longue durée",url:"/louer/pro"}:j.code==="vtc_taxi"?{name:j.label,sub:j.desc,url:"/louer/programme-vtc"}:j.code==="comptabilite"?{name:"Cabinets comptables",sub:j.desc,url:"/comptables"}:{name:j.label,sub:j.desc,url:partner+"?profil="+j.profile};
  return {id:j.code,...direct,image:j.photo,terms:[j.code,j.profile,...j.activities,j.code==="vtc_taxi"?"chauffeur loueur vtc taxi":""] .join(" ")};
 });
 const nativeEntries=[...coreEntries,...mappedJourneys,...(professions.data??[]).filter(p=>!ALL_PARTNER_JOURNEYS.some(j=>j.code===p.code)).map(p=>({id:p.code,name:p.label,sub:p.description,url:partner+"?metier="+encodeURIComponent(p.code),image:photos("partenaires"),terms:p.code}))];
 const visibleEntries=(native?nativeEntries:coreEntries).filter(({id,name,sub,terms})=>!native||normalize([id,name,sub,terms].join(" ")).includes(normalize(metierSearch)));
 return <>
 {!metiersOnly&&<Hero centered id="atelier" label="Portail professionnel" title="Quel est votre métier ?" desc="Trouvez les outils adaptés à votre activité automobile."><a className="bpGold" href="#metiers">Choisir mon métier ↓</a></Hero>}
 <section className="bpWrap" id="metiers"><small>Accès métiers</small>{metiersOnly?<h1>Les métiers professionnels</h1>:<h2>Que souhaitez-vous faire ?</h2>}<p>Explorez chaque service avant de vous inscrire.</p>
 {native&&<label className="mka-native-metier-search">Rechercher un métier<input type="search" value={metierSearch} onChange={event=>setMetierSearch(event.target.value)} placeholder="Garage, vente, transport…"/></label>}
 <div className="bpGrid">{visibleEntries.map(({id,name,sub,url,image})=><Jump key={id} to={url} kind="bpRow"><img loading="lazy" alt="" src={image}/><span><b>{name}</b>{sub}</span><ArrowRight/></Jump>)}</div>
 {native&&!visibleEntries.length&&<p role="status">Aucun métier correspondant. Modifiez la recherche.</p>}
 <Jump kind="bpLine" to="/pro/demarrer"><Briefcase/> M’orienter selon mon métier →</Jump>{!native&&<Jump kind="bpLine" to="/partenaires">Tous les métiers et candidatures →</Jump>}
 </section>
 {!metiersOnly&&<><div className="bpTint"><section className="bpWrap"><small>Outils professionnels</small><h2>Les services B2B</h2><div className="bpGrid">
 {([[Warehouse,"Garage+","Planning, clients et stocks","/garage-plus"],[Wrench,"Atelier Pro","Devis et ordres de réparation",paths.atelier],[Briefcase,"Prestations Pro","Renfort, lots, devis et missions",paths.prestations],[Calculator,"Comptabilité","Factures et TVA",user?"/comptabilite":"/pro/demarrer"],[Wallet,"Finance+","Solutions de financement","/finance"],[Ship,"Import Afrique","Véhicules et pièces",paths.import]] as const).map(([Icon,name,sub,url])=><Jump key={name} to={url} kind="bpTool"><Icon/><span><b>{name}</b>{sub}</span><ChevronRight/></Jump>)}
 </div><h3>En préparation</h3><FAQ rows={[["Gestion de flotte","Suivi prévu des véhicules, des conducteurs et des échéances du parc."],["Marketplace B2B","Un espace consacré aux achats et aux ventes en gros entre professionnels."],["API MKA.P-MS","Une interface pour relier votre logiciel au portail, par exemple pour synchroniser un stock. L’accès public est en préparation."]]}/></section></div>
 <section className="bpWrap bpSplit"><img loading="lazy" src={photos("port")} alt="Terminal de transport automobile"/><div><small>Réseau international</small><h2>Investisseurs et partenaires</h2><p>Découvrez les conditions de candidature selon votre activité et votre pays.</p><Jump kind="bpLine" to="/investisseurs/espace-investisseurs">Découvrir l’espace investisseurs →</Jump><Jump kind="bpLine" to="/investissement/devenir-investisseur">Devenir investisseur →</Jump><Jump kind="bpLine" to={paths.partenaires}>Découvrir les partenariats →</Jump></div></section>
 <Listings/>
 <div id="offres"><Hero id="offres" label="Abonnements pro" title="Une offre à votre mesure" desc="Comparez les services et les tarifs avant de créer un compte."/></div>
 <section className="bpWrap bpWebOfferEntry"><details onToggle={e=>setOffersExpanded(e.currentTarget.open)}><summary>Comparer les offres par activité et par pays <Plus size={19}/></summary>{offersExpanded&&<Offer/>}</details><Jump kind="bpLine" to="/abonnements?categorie=pro_vente">Voir les abonnements professionnels →</Jump></section>
 <section className="bpWrap"><small>Aide au choix</small><h2>Questions fréquentes</h2>
 <FAQ rows={[["Que puis-je voir sans compte ?","Explorez les métiers et comparez les offres. Connectez-vous pour publier une annonce ou consulter vos dossiers."],["Quels justificatifs préparer ?","Sélectionnez votre pays et votre métier. La liste dépend de votre activité et des conditions locales."],["Comment changer de formule ?","Consultez les abonnements et vérifiez les conditions de votre offre actuelle avant tout changement."],["Puis-je exercer plusieurs métiers ?","Comparez les services pour chaque activité. Vérifiez avec un conseiller les autorisations nécessaires pour les réunir sur votre compte."]]}/>
 <Jump kind="bpLine" to="/aide"><Headphones/>Contacter un conseiller →</Jump></section>
 <div className="bpPort"><h2>Votre espace professionnel</h2><Account to={user?"/espace-pro":"/connexion?tab=register&next=%2Fpro%2Fdemarrer"} label={user?"Ouvrir mon espace":"Créer mon compte pro"} login="/espace-pro"/></div></>}</>
}

function Atelier(){
 const {user}=useAuth();
 const [tab,set]=useState(0);
 return <><Hero id="atelier" label="Atelier Pro" title="Une journée à l’atelier" desc="Du rendez-vous à la remise des clés."/>
 <section className="bpWrap"><div className="bpTabs">{["Planning","Ordres de réparation","Factures"].map((t,i)=><button key={t} aria-pressed={tab===i} onClick={()=>set(i)}>{t}</button>)}</div>
 <small>Exemple</small><h2>{["Le planning en pratique","L’ordre de réparation","La facture détaillée"][tab]}</h2>
 {tab===0?<div className="bpTimes">{[["08:30","Réception","Terminée"],["10:00","Diagnostic","En cours"],["15:30","Restitution","Prévue"]].map(([time,job,status])=><div key={job}><b>{time}</b>{job}<strong>{status}</strong></div>)}</div>:<p>{tab===1?"Notez le kilométrage, les symptômes et les travaux autorisés. Ajoutez les observations du client et la date de restitution prévue.":"Listez les pièces effectivement montées, les heures de main-d’œuvre et les taxes applicables. Vérifiez le montant avec le devis accepté."}</p>}
 <div className="bpSplit"><img src={photos("frein")} alt="Frein en cours de révision"/><div><h2>Du devis à la facture</h2><p>Détaillez les pièces et la main-d’œuvre. Conservez l’accord du client avec le dossier.</p></div></div>
 <FAQ rows={[["Que contient un ordre de réparation ?","Le véhicule, la demande du client, les opérations autorisées, les délais et l’accord du client."],["Comment préparer la restitution ?","Vérifiez les travaux, expliquez les contrôles effectués et remettez la facture avec les prochaines échéances."]]}/></section>
 <Account to={user?"/atelier-pro":"/pro/demarrer"} label={user?"Ouvrir mon atelier":"Créer mon espace atelier"} login="/atelier-pro"/></>
}
function Vente(){
 const [pic,set]=useState(0);
 const images=["auto","interieur","tableau","coffre"];
 return <><section className="bpWrap"><small>Vente automobile</small><h1>Votre vitrine de véhicules</h1><p>Préparez vos annonces et suivez les demandes.</p>
 <div className="bpGallery"><img src={photos(images[pic])} alt={["Extérieur","Sièges","Tableau de bord","Coffre"][pic]}/><span><Camera size={16}/> {pic+1} / 4</span></div>
 <div className="bpThumb">{images.map((img,i)=><button key={img} aria-label={"Photo "+(i+1)} aria-pressed={i===pic} onClick={()=>set(i)}><img alt="" src={photos(img)}/></button>)}</div>
 <small>Exemple</small><h2>Préparer une annonce</h2>
 {([[FileText,"Fiche du véhicule","Année, kilométrage et équipements","Vérifiez la version et la motorisation sur les documents du véhicule."],[Camera,"Photos et état","Montrez aussi les défauts visibles.","Photographiez les quatre côtés, l’intérieur, le compteur et le coffre à la lumière du jour."],[Tag,"Prix et disponibilité","Indiquez le tarif et le lieu de retrait.","Précisez la devise, les frais éventuels et la date de disponibilité."]] as const).map(([Icon,q,s,a])=><details key={q}><summary><Icon/><span><b>{q}</b>{s}</span><Plus/></summary><p>{a}</p></details>)}
 <Jump kind="bpLine" to="/acheter/estimation">Estimer un véhicule →</Jump>
 <h2>Après la publication</h2><div className="bpChoices">{([[MessagesSquare,"Messages","/messagerie"],[Calendar,"Rendez-vous","/vente/reservations"],[Package,"Stock","/vente/stock"]] as const).map(([Icon,t,url])=><Jump to={url} key={url}><Icon/>{t}</Jump>)}</div></section>
 <Listings/><Account to="/depot-annonce" label="Publier mes véhicules" login="/vente/resume-vendeur"/></>
}
function Transport(){
 const {user}=useAuth();
 const native=isDedicatedVariant("pro");
 const [from,start]=useState(""),[to,end]=useState(""),[truck,select]=useState(""),[error,alert]=useState("");
 const {go}=useServiceNavigation("/b2b");
 const navigate=useNavigate();
 return <>{native?<div className="bpNativeWorkspace"><NativeIntro label="Transport & livraison" title="Proposez vos trajets" description="Préparez les destinations, le moyen de transport et la date. La demande sera reprise dans votre candidature."/><Jump kind="bpLine" to={user?"/espace-transporteur":"/connexion?next=%2Fespace-transporteur"}>Mon espace transporteur →</Jump></div>:<Hero id="transport" label="Transport & livraison" title="Proposez vos trajets" desc="Indiquez vos destinations et la place disponible."/>}
 <form onSubmit={e=>{
 e.preventDefault();
 if(!from.trim()||!to.trim()||from.trim().toLowerCase()===to.trim().toLowerCase()){alert("Précisez deux lieux différents.");return}
 const fields=new FormData(e.currentTarget);
 const path=partner+"?profil=transporteur";
 const trajet=[from.trim()+" → "+to.trim(),truck,"Capacité : "+fields.get("capacity"),"Départ : "+fields.get("date")].join(" · ");
 void go(path,()=>navigate(path,{state:{trajet}}));
 }}>
 <section className="bpWrap"><div className="bpTrip">
 <label><MapPin/> Départ<input required maxLength={70} value={from} placeholder="Pays, ville" onChange={e=>start(e.target.value)}/></label>
 <button type="button" aria-label="Inverser le trajet" onClick={()=>{start(to);end(from)}}><ArrowUpDown/></button>
 <label><MapPin/> Arrivée<input required maxLength={70} value={to} placeholder="Pays, ville" onChange={e=>end(e.target.value)}/></label></div>
 <h2>Votre moyen de transport</h2><div className="bpChoices">{[["fourgon","Fourgon"],["plateau","Plateau"],["camion","Porte-voitures"]].map(([img,t])=><label key={img}><img src={photos(img)} alt=""/><input required name="truck" type="radio" checked={truck===t} onChange={()=>select(t)}/> {t}</label>)}</div>
 <div className="bpFields"><label>Capacité<input name="capacity" required maxLength={40} pattern=".*\S.*" placeholder="Poids ou places"/></label><label>Date de départ<input name="date" required type="date" min={new Date().toLocaleDateString("sv-SE")}/></label></div>
 <h2>Comment se déroule une mission ?</h2><ol><li>Étudiez la demande et le trajet.</li><li>Confirmez le tarif et la prise en charge.</li><li>Remettez le véhicule et la preuve de livraison.</li></ol>
 <p>Votre trajet sera repris dans votre candidature. Vous pourrez le modifier avant l’envoi. Aucune mission n’est attribuée à cette étape.</p>{error&&<p role="alert">{error}</p>}</section>
 <div className="bpEnd"><button className="bpGold" type="submit">Proposer mes services <ArrowRight/></button><Jump kind="bpLine" to={user?"/espace-transporteur":"/connexion?next=%2Fespace-transporteur"}>{user?"Mon espace transporteur":"Se connecter"}</Jump></div></form></>
}
function Partners(){
 const native=isDedicatedVariant("pro");
 const {signed}=useNativeProSession();
 const [partnerSearch,setPartnerSearch]=useState("");
 const normalize=(text:string)=>text.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
 const journeys=ALL_PARTNER_JOURNEYS.filter(j=>normalize([j.label,j.desc,...j.activities].join(" ")).includes(normalize(partnerSearch)));
 return <>{native?<div className="bpNativeWorkspace"><NativeIntro label="Réseau professionnel" title="Rejoindre le réseau" description="Choisissez votre métier ou suivez vos candidatures. Une candidature ne constitue pas un contrat."/><WorkGroup title="Mes démarches partenaires" signed={signed} actions={[{icon:ClipboardList,label:"Suivre mes candidatures",desc:"Dossiers et messages associés",to:"/partenaires/mes-candidatures",private:true},{icon:Briefcase,label:"Prestations Pro",desc:"Entreprises et professionnels",to:"/missions-professionnelles?vue=company"}]}/></div>:<Hero centered id="partenaires" label="Partenaires" title="Rejoindre le réseau" desc="Présentez votre entreprise et les services que vous proposez."/>}
 <section className="bpWrap"><h2>Votre activité</h2>{native&&<label className="mka-native-metier-search">Rechercher un partenaire<input type="search" value={partnerSearch} onChange={e=>setPartnerSearch(e.target.value)} placeholder="Métier ou activité"/></label>}<div className="bpPartners">{(native?journeys.map(j=>[j.photo,j.label,j.profile]):[["garage","Garage","service-automobile"],["pieces","Pièces et fournitures","pieces-automobiles"],["controle","Contrôle technique","controle"],["depannage","Dépannage","depannage"]].map(([img,t,p])=>[photos(img),t,p])).map(([img,t,p])=><Jump key={p} to={partner+"?profil="+p}><img src={img} alt=""/><b>{t} ›</b></Jump>)}</div>
 {native&&!journeys.length&&<p role="status">Aucun métier correspondant. Modifiez la recherche.</p>}<Jump kind="bpLine" to="/partenaires">Voir tous les métiers →</Jump><Jump kind="bpLine" to="/missions-professionnelles?vue=company"><Briefcase/>Prestations Pro · garages et fabricants →</Jump></section>
 <section className="bpTint"><div className="bpWrap"><h2>Préparer votre dossier</h2><p>Les justificatifs dépendent du métier et du pays. Voici des exemples à préparer selon votre situation.</p>
 <ol><li>Identité du représentant</li><li>Immatriculation de l’entreprise</li><li>Assurances et autorisations selon l’activité</li></ol>
 <FAQ rows={[["Que se passe-t-il après l’envoi ?","La candidature est soumise à examen. L’inscription ne vaut pas validation du partenariat."],["Comment décrire ma zone d’intervention ?","Précisez votre pays, votre ville et le rayon que vous pouvez couvrir. Ajoutez vos contraintes dans le message."]]}/></div></section>
 <Account to={partner} label="Commencer ma candidature" login="/espace-pro"/></>
}
export default function HomePro(){
 const domain=useDomain();
 const [params]=useSearchParams();
 const {hash,key,pathname}=useLocation();
 const id=getB2BMetier(params.get("metier"));
 const native=isDedicatedVariant("pro");const vue=params.get("vue");
 const metiersOnly=native&&!id&&vue==="metiers";
 const [Page,title]:[typeof Directory,string]=id==="atelier"?[native?NativeAtelier:Atelier,"Atelier Pro"]:id==="vente"?[native?NativeVente:Vente,"Vente automobile"]:id==="transport"?[Transport,"Transport et livraison"]:id==="partenaires"?[Partners,"Partenaires"]:[Directory,""];
 useEffect(()=>{const frame=requestAnimationFrame(()=>{const anchor=document.getElementById(hash.slice(1));if(anchor)anchor.scrollIntoView();else window.scrollTo(0,0)});return ()=>cancelAnimationFrame(frame)},[key,hash]);
 return <div className="bpSite"><MetaSEO title={id?B2B_METIER_SEO[id].title:pathname==="/b2b"?"Portail B2B et services pour professionnels de l’automobile":domain.seoTitle} description={id?B2B_METIER_SEO[id].description:pathname==="/b2b"?"Explorez les services destinés aux garages, vendeurs, loueurs, fournisseurs et entreprises, ainsi que les parcours professionnels disponibles.":domain.seoDescription} url={id?"/b2b?metier="+id:pathname==="/b2b"?"/b2b":"/"}/>{!native&&<HeaderPro/>}
 <main className={"bp"+(native?" bpNativePro":" bpWebPro")}>{title&&<Jump kind="bpBack" to={native?"/b2b?vue=metiers":"/b2b"}>← Tous les métiers</Jump>}{metiersOnly?<Directory metiersOnly/>:native&&!id?vue==="services"?<NativeProServices/>:vue==="offres"?<NativeProOffers/>:vue==="annonces"?<NativeProListings/>:vue==="informations"?<NativeProInformation/>:vue==="assistance"?<NativeProInformation assistance/>:<NativeProHome/>:<Page/>}{id==="atelier"||id==="vente"?(native?<details className="bpWrap bpNativeDisclosure"><summary>Devenir partenaire MKA.P-MS <Plus size={19}/></summary><PublicPartnerInvitation profile={id==="atelier"?"service-automobile":"vendeur-vehicules"}/></details>:<PublicPartnerInvitation profile={id==="atelier"?"service-automobile":"vendeur-vehicules"}/>):null}</main>{!native&&<FooterPro/>}</div>
}
