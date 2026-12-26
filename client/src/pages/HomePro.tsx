import { B2B_METIER_SEO, getB2BMetier } from "@shared/seo-canonical";
import { useState, useEffect, type ReactNode } from "react";
import { useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { ArrowRight, Briefcase, Globe, Plus, ChevronRight, Calendar, FileText, Camera, Tag, MessagesSquare, Package, Wrench, Warehouse, Calculator, Wallet, Ship, Headphones, MapPin, ArrowUpDown } from "lucide-react";
import { useServiceNavigation } from "../lib/serviceNavigation";
import { getAnnonceUrl } from "../lib/annonceUrl";
import { useAuth } from "../lib/auth";
import { trpc } from "../lib/trpc";
import { useCurrency } from "../lib/currency";
import { useDomain } from "../lib/domain";
import HeaderPro from "../components/HeaderPro";
import FooterPro from "../components/FooterPro";
import MetaSEO from "../components/MetaSEO";
import PortailPro from "./pro/PortailPro";
import { groups } from "./pro/proDirectory";
import Offer from "./pro/ProOffer";
import "./HomePro.css";

const photos = (id:string) => "/b2b-pro/"+id+".webp";
const partner = "/partenaires/inscription-partenaire";
const paths = {
  atelier:"/b2b?metier=atelier", vente:"/b2b?metier=vente", transport:"/b2b?metier=transport",
  partenaires:"/b2b?metier=partenaires", pieces:partner+"?profil=pieces-automobiles", import:"/import-africa"
};
function Jump({to,children,kind=""}:{to:string;children:ReactNode;kind?:string}){
 const {follow}=useServiceNavigation("/b2b");
 return <a className={kind} href={to} onClick={e=>follow(e,to)}>{children}</a>
}
function Hero({id,label,title,desc,children}:{id:string;label:string;title:string;desc:string;children?:ReactNode}){
 return <section className="bpHero" style={{backgroundImage:"linear-gradient(90deg, #04172beb, #051a2ca1 48%, #00122318),url("+photos(id)+")"}}><div className="bpWrap"><small>{label}</small><h1>{title}</h1><p>{desc}</p>{children}</div></section>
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
function Rental(){
 const {user}=useAuth();
 const pro=user?.accountType==="professionnel"||["admin","super_admin","directeur"].includes(user?.role??"");
 return <><Hero id="interieur" label="Location professionnelle" title="Proposez vos véhicules à la location" desc="Préparez vos offres pour les particuliers et les entreprises."/>
 <section className="bpWrap"><h2>Publier une offre de location</h2>
 <p>Choisissez le véhicule, ajoutez des photos, précisez le lieu de retrait et vos tarifs à la journée, à la semaine ou au mois. Indiquez les conditions de mise à disposition dans l’annonce.</p>
 {(!user||pro)&&<Jump kind="bpGold" to={user?"/vendre?depot=1&famille=auto&type=location":"/connexion?next=%2Fvendre%3Fdepot%3D1%26famille%3Dauto%26type%3Dlocation"}>{user?"Publier en location":"Me connecter pour publier"} →</Jump>}
 {!pro&&<><p>La publication est réservée aux comptes professionnels.</p><Jump kind="bpLine" to="/pro/demarrer">Choisir mon offre pro →</Jump></>}
 <Jump kind="bpLine" to={partner+"?profil=location-mobilite"}>Inscrire mon agence de location →</Jump>
 <h2>Gérer mes locations</h2><Jump kind="bpLine" to="/louer/calendrier">Consulter le calendrier →</Jump><Jump kind="bpLine" to="/louer/tableau-bord-loueur">Accéder au tableau de bord loueur →</Jump>
 <h2>Besoin d’un véhicule ?</h2><Jump kind="bpGold" to="/louer">Rechercher une location →</Jump></section></>
}
function Explorer(){
 const [term,set]=useState("");
 const clean=(v:string)=>v.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
 const list=Object.entries(groups).map(([name,items])=>({name,items:items.filter(([t])=>clean(name+" "+t).includes(clean(term)))})).filter(x=>x.items.length);
 return <section id="services" className="bpWrap"><small>Outils professionnels</small><h2>Vos services B2B</h2>
 <p>Explorez les outils de votre métier avant de créer un compte.</p>
 <Jump kind="bpFeature" to={paths.atelier}><b>Atelier Pro</b><span>Du devis à la remise des clés</span><strong>Découvrir l’atelier →</strong></Jump>
 <div className="bpCards">{([
 ["vente","Vente automobile","Publier et gérer",paths.vente],["auto","Achat","Trouver un véhicule","/acheter"],
 ["interieur","Mettre en location","Proposer mes véhicules","/b2b?metier=location"],["fourgon","Louer un véhicule","Explorer les offres","/louer"],
 ["transport","Transport","Proposer mes trajets",paths.transport],["pieces","Pièces neuves","Ouvrir ma boutique",paths.pieces],
 ["controle","Contrôle technique","Inscrire mon centre",partner+"?profil=controle"],["import","Import Afrique","Transport et suivi",paths.import]
 ] as const).map(([photo,name,desc,url])=><Jump key={name} to={url} kind="bpCard"><img loading="lazy" alt="" src={photos(photo)}/><b>{name}</b><span>{desc} ›</span></Jump>)}</div>
 <h3>Tous les services pro</h3><p>Recherchez une tâche ou ouvrez une rubrique. Les démarches et les documents demandés varient selon le pays.</p>
 <input type="search" aria-label="Rechercher un service" placeholder="Garage, cession, comptabilité…" value={term} onChange={e=>set(e.target.value)}/>
 {list.map(({name,items})=><details key={name+!!term} open={!!term||undefined}><summary>{name}<Plus size={19}/></summary><div className="bpGrid">{items.map(([t,url])=><Jump kind="bpTool" key={url} to={url}><span>{t}</span><ChevronRight size={17}/></Jump>)}</div></details>)}
 {!list.length&&<p role="status">Aucun résultat. Essayez un autre mot ou <Jump to="/aide">consultez l’aide →</Jump></p>}
 <Jump kind="bpGold" to="/pro/demarrer">Choisir mes services et souscrire →</Jump>
 <Jump kind="bpLine" to={paths.partenaires}>Rejoindre le réseau de partenaires →</Jump></section>
}
function Assistant(){
 return <><div className="bpAi"><section className="bpWrap"><small>Assistant IA</small><h2>Al-Houdoud M</h2><p>Décrivez votre tâche avec vos mots. Votre assistant vous aide à rédiger, comparer et organiser votre travail.</p>
 <img loading="lazy" alt="" src={photos("assistant")}/>
 {[[FileText,"Rédiger une annonce","annonce"],[Calculator,"Expliquer un devis à un client","devis"],[MapPin,"Préparer un trajet","trajet"]].map(([Icon,t,k]:any)=><Jump key={k} kind="bpPrompt" to={"/intelligences?tache="+k}><Icon size={20}/><b>{t}</b><ArrowRight size={18}/></Jump>)}
 <Jump kind="bpGold" to="/intelligences">Parler à Al-Houdoud M →</Jump></section></div>
 <section className="bpWrap bpDemo"><small>Exemple en atelier</small><p>Préviens le client que sa voiture est prête.</p><p>Bonjour, votre véhicule est prêt. À quelle heure souhaitez-vous passer le récupérer ?</p><em>Relisez le message avant de l’envoyer.</em></section></>
}

function Directory(){
 const {user}=useAuth();
 return <>
 <div className="bpCover"><img src={photos("accueil")} alt=""/><section className="bpWrap"><small>Portail professionnel</small><h1>Quel est<br/> votre métier ?</h1>
 <p>Choisissez votre activité et votre pays pour découvrir les outils disponibles. Gérez vos rendez-vous, publiez vos véhicules ou préparez vos transports.</p>
 <a className="bpGold" href="#metiers">Choisir mon métier ↓</a><a href="#services">Explorer les services</a>
 <div>Portail international · Services et tarifs selon le pays</div></section></div>
 <section className="bpWrap" id="metiers"><PortailPro embedded/></section>
 <div className="bpTint"><Explorer/></div>
 <section className="bpWrap bpSplit"><img loading="lazy" src={photos("port")} alt="Terminal de transport automobile"/><div><small>Réseau international</small><h2>Investisseurs et partenaires</h2><p>Découvrez les conditions de candidature selon votre activité et votre pays.</p><Jump kind="bpLine" to="/investissement/devenir-investisseur">Devenir investisseur →</Jump><Jump kind="bpLine" to={paths.partenaires}>Découvrir les partenariats →</Jump></div></section>
 <Listings/>
 <div id="offres"><Hero id="offres" label="Abonnements pro" title="Une offre à votre mesure" desc="Comparez les services et les tarifs avant de créer un compte."/></div>
 <Offer/>
 <Assistant/>
 <section className="bpWrap" id="guide"><small>Guide du portail international</small><h2>Comment démarrer ?</h2>
 <p><b>1. Choisissez votre pays et votre métier.</b> Vous pouvez commencer par l’un ou l’autre. Vérifiez la disponibilité locale de votre activité.</p>
 <p><b>2. Sélectionnez vos services.</b> Examinez les modules inclus et les options. Consultez le détail des prix et la devise dans « Mon offre ».</p>
 <p><b>3. Préparez votre dossier.</b> Consultez les justificatifs demandés puis connectez-vous pour poursuivre la souscription.</p>
 <a className="bpGold" href="#metiers">Composer mon offre ↑</a>
 <h3>En préparation</h3><FAQ rows={[["Gestion de flotte","Suivi prévu des véhicules, des conducteurs et des échéances du parc."],["Marketplace B2B","Un espace consacré aux achats et aux ventes en gros entre professionnels."],["API MKA.P-MS","Une interface pour relier votre logiciel au portail, par exemple pour synchroniser un stock. L’accès public est en préparation."]]}/>
 <h2>Questions fréquentes des pros</h2>
 <FAQ rows={[
 ["Comment référencer un garage ou un centre de contrôle technique ?","Dans le réseau de partenaires, choisissez votre activité. Renseignez l’établissement, ses coordonnées et sa zone d’intervention. L’inscription au réseau et l’abonnement aux outils sont deux démarches distinctes."],
 ["Puis-je louer mes véhicules aux particuliers ?","Ouvrez « Mettre en location » avec votre compte professionnel. Décrivez le véhicule, ses tarifs et les conditions applicables à vos clients."],
 ["Où suivre mes démarches administratives ?","Ouvrez « Démarches administratives », puis « Mes dossiers professionnels ». Connectez-vous pour retrouver les demandes de votre entreprise."],
 ["Mon pays n’apparaît pas. Que faire ?","Seuls les pays proposés par le portail sont sélectionnables. Contactez un conseiller en précisant le pays et votre métier avant de souscrire."],
["Que puis-je voir sans compte ?","Explorez les métiers et comparez les offres. Connectez-vous pour publier une annonce ou consulter vos dossiers."],["Quels justificatifs préparer ?","Sélectionnez votre pays et votre métier. La liste dépend de votre activité et des conditions locales."],["Comment changer de formule ?","Consultez les abonnements et vérifiez les conditions de votre offre actuelle avant tout changement."],["Puis-je exercer plusieurs métiers ?","Comparez les services pour chaque activité. Vérifiez avec un conseiller les autorisations nécessaires pour les réunir sur votre compte."]]}/>
 <Jump kind="bpLine" to="/aide"><Headphones/>Contacter un conseiller →</Jump></section>
 <div className="bpPort"><h2>Votre espace professionnel</h2><Account to={user?"/espace-pro":"/connexion?tab=register&next=%2Fpro%2Fdemarrer"} label={user?"Ouvrir mon espace":"Créer mon compte pro"} login="/espace-pro"/></div></>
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
 const [from,start]=useState(""),[to,end]=useState(""),[truck,select]=useState(""),[error,alert]=useState("");
 const {go}=useServiceNavigation("/b2b");
 const navigate=useNavigate();
 return <><Hero id="transport" label="Transport & livraison" title="Proposez vos trajets" desc="Indiquez vos destinations et la place disponible."/>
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
 return <><Hero id="partenaires" label="Partenaires" title="Rejoindre le réseau" desc="Présentez votre entreprise et les services que vous proposez."/>
 <section className="bpWrap"><h2>Votre activité</h2><div className="bpPartners">{[["garage","Garage","service-automobile"],["pieces","Pièces et fournitures","pieces-automobiles"],["controle","Contrôle technique","controle"],["depannage","Dépannage","depannage"]].map(([img,t,p])=><Jump key={p} to={partner+"?profil="+p}><img src={photos(img)} alt=""/><b>{t} ›</b></Jump>)}</div>
 <Jump kind="bpLine" to="/partenaires">Voir tous les métiers →</Jump></section>
 <section className="bpTint"><div className="bpWrap"><h2>Préparer votre dossier</h2><p>Les justificatifs dépendent du métier et du pays. Voici des exemples à préparer selon votre situation.</p>
 <ol><li>Identité du représentant</li><li>Immatriculation de l’entreprise</li><li>Assurances et autorisations selon l’activité</li></ol>
 <FAQ rows={[["Que se passe-t-il après l’envoi ?","La candidature est soumise à examen. L’inscription ne vaut pas validation du partenariat."],["Comment décrire ma zone d’intervention ?","Précisez votre pays, votre ville et le rayon que vous pouvez couvrir. Ajoutez vos contraintes dans le message."]]}/></div></section>
 <Account to={partner} label="Commencer ma candidature" login="/espace-pro"/></>
}
export default function HomePro(){
 const domain=useDomain();
 const [params]=useSearchParams();
 const {hash,key,pathname}=useLocation();
 const rental=params.get("metier")==="location";
 const id=getB2BMetier(params.get("metier"));
 const [Page,title]:[typeof Directory,string]=rental?[Rental,"Location pro"]:id==="atelier"?[Atelier,"Atelier Pro"]:id==="vente"?[Vente,"Vente automobile"]:id==="transport"?[Transport,"Transport et livraison"]:id==="partenaires"?[Partners,"Partenaires"]:[Directory,""];
 useEffect(()=>{const frame=requestAnimationFrame(()=>{const anchor=document.getElementById(hash.slice(1));if(anchor)anchor.scrollIntoView();else window.scrollTo(0,0)});return ()=>cancelAnimationFrame(frame)},[key,hash]);
 return <div className="bpSite"><MetaSEO title={rental?"Mettre mes véhicules en location | MKA.P-MS Pro":id?B2B_METIER_SEO[id].title:pathname==="/b2b"?"Portail B2B et services pour professionnels de l’automobile":domain.seoTitle} description={rental?"Présentez vos véhicules aux particuliers et aux entreprises et gérez le calendrier de votre agence.":id?B2B_METIER_SEO[id].description:pathname==="/b2b"?"Explorez les services destinés aux garages, vendeurs, loueurs, fournisseurs et entreprises, ainsi que les parcours professionnels disponibles.":domain.seoDescription} url={id?"/b2b?metier="+id:pathname==="/b2b"?"/b2b":"/"}/><HeaderPro/>
 <main className="bp">{title&&<Jump kind="bpBack" to="/b2b#services">← Tous les services</Jump>}<Page/></main><FooterPro/></div>
}
