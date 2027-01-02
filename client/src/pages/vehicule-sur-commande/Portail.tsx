import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Car, ClipboardList, FileCheck, Globe2, HelpCircle, Package, Search, Truck, Building2, PlusCircle, Users, Activity, MapPin, Megaphone, ChevronRight, RefreshCw } from "lucide-react";
import { trpc } from "../../lib/trpc";
import { useAuth } from "../../lib/auth";
import { getAnnonceUrl } from "../../lib/annonceUrl";
import { canAccessModule } from "@shared/permissions";
import { orderPortalCapabilities } from "@shared/order-portal-access";
import "./Portail.css";
import { isMainInstalledPresentation } from "../../lib/appVariant";
import RecherchePersonnalisee from "./RecherchePersonnalisee";

const ROOT="/vehicule-sur-commande";
const steps=[
 {Icon:Search,title:"Choisissez votre offre",text:"Consultez la fiche, le véhicule, les informations disponibles et les modalités annoncées."},
 {Icon:FileCheck,title:"Confirmez votre dossier",text:"L'équipe vérifie disponibilité, documents, conditions et montants applicables avant toute étape engageante."},
 {Icon:Truck,title:"Suivez les étapes confirmées",text:"Retrouvez le suivi, les paiements effectivement confirmés et les documents disponibles dans Mes commandes."}
];
const money=(value:string|number,currency:string|null|undefined)=>Number.isFinite(Number(value))&&Number(value)>0?`${Number(value).toLocaleString("fr-FR")} ${currency??""}`:"Prix à vérifier sur la fiche";

export default function PortailVehiculeSurCommande(){
 const {user,isSessionLoading}=useAuth();
 const capabilities=orderPortalCapabilities(user?.role);
 const internal=capabilities.internal&&canAccessModule(user?.role,"back_office");
 const searchAvailable=isMainInstalledPresentation()&&(!user||capabilities.customer);
 const [q,setQ]=useState("");const [country,setCountry]=useState("");const [family,setFamily]=useState<""|"auto"|"moto">("");
 const [filters,setFilters]=useState({q:"",country:"",family:"" as ""|"auto"|"moto"});
 const [offset,setOffset]=useState(0);
 // Published public records only. The ownership flag is canonical regardless
 // of the advertising category chosen by a staff member at publication.
 const listings=trpc.annonces.list.useQuery({type:"vente",ownership:"partenaire",q:filters.q||undefined,pays:filters.country||undefined,famille:filters.family||undefined,limit:12,offset});
 const countries=trpc.country.list.useQuery({activeOnly:true},{staleTime:600_000});
 const video=useRef<HTMLVideoElement>(null);
 const [reduced,setReduced]=useState(false);
 useEffect(()=>{const media=matchMedia("(prefers-reduced-motion: reduce)");const sync=()=>{setReduced(media.matches);if(media.matches)video.current?.pause();else video.current?.play().catch(()=>{});}; sync();media.addEventListener("change",sync);return()=>media.removeEventListener("change",sync);},[]);
 const ordersLink=user?ROOT+"/mes-commandes":"/connexion?next="+encodeURIComponent(ROOT+"/mes-commandes");
 const count=listings.data?.total;
 const items=listings.data?.items??[];
 const clear=()=>{setQ("");setCountry("");setFamily("");setOffset(0);setFilters({q:"",country:"",family:""});};
 return <div className="order-portal" data-testid="order-portal">
 <section className="order-hero"><video ref={video} className="order-hero__video" autoPlay={!reduced} muted loop playsInline preload="metadata" poster="/pubs/hero5-pro.jpg" aria-hidden="true"><source src="/videos/home/home_finance.mp4" type="video/mp4"/></video><div className="order-hero__content">
  <div className="order-hero__brand"><Package size={23}/><span>PORTAIL AUTOMOBILE · MKA.P-MS</span></div>
  <h1>Véhicules sur commande</h1>
  <p>Un parcours distinct du stock déjà disponible : découvrez les véhicules proposés via nos fournisseurs et préparez votre commande à partir de la fiche réelle.</p>
  <div className="order-hero__actions"><a href="#offres" className="order-primary">Voir le catalogue <ArrowRight size={16}/></a><Link to={ordersLink} className="order-ghost">Mes commandes <ClipboardList size={16}/></Link>{searchAvailable&&<a href="#demande" className="order-ghost">Demander une recherche <Search size={16}/></a>}</div>
  <div className="order-hero__notes"><span><Globe2 size={15}/> Consultation internationale</span><span><FileCheck size={15}/> Conditions vérifiées par dossier</span><span><Truck size={15}/> Suivi des étapes confirmées</span></div>
 </div></section>
 <main className="order-main">
  {!isSessionLoading&&internal&&<section className="order-section order-private" aria-label="Espace équipe interne"><div className="order-section-heading"><div><p className="order-eyebrow">Accès interne</p><h2>Espace de travail</h2><p>Les outils ci-dessous sont réservés aux rôles autorisés. Aucune commande ni publication n'est créée en ouvrant ces pages.</p></div></div><div className="order-tools">
    <Link to={ROOT+"/depot"}><PlusCircle/><div><strong>Déposer un véhicule</strong><small>Mode manuel existant ou assistance IA</small></div><ChevronRight size={16}/></Link>
    <Link to={ROOT+"/mes-vehicules"}><ClipboardList/><div><strong>Mes véhicules attribués</strong><small>Dossiers qui vous sont confiés</small></div><ChevronRight size={16}/></Link>
    <Link to={ROOT+"/mes-vehicules?vue=attributions"}><Users/><div><strong>{capabilities.direction?"File de commandes et attributions":"Dossiers à prendre en charge"}</strong><small>{capabilities.direction?"Consulter et affecter les dossiers":"Prise en charge explicite uniquement"}</small></div><ChevronRight size={16}/></Link>
    <Link to="/superadmin/fournisseurs"><Building2/><div><strong>Fournisseurs</strong><small>Profils et connexions existants</small></div><ChevronRight size={16}/></Link>
    {canAccessModule(user?.role,"journal_activite")&&<Link to="/journal-activite"><Activity/><div><strong>Journal d'activité</strong><small>Historique interne autorisé</small></div><ChevronRight size={16}/></Link>}
  </div></section>}
  {!isSessionLoading&&capabilities.supplier&&<section className="order-section order-spotlight"><Building2 size={24}/><div><h2>Espace fournisseur</h2><p>Accédez à votre portail et à vos données autorisées, séparément du catalogue public.</p></div><Link className="order-outline" to="/espace-fournisseur">Mon portail <ArrowRight size={15}/></Link></section>}
  <section className="order-section" id="offres"><div className="order-section-heading"><div><p className="order-eyebrow">Catalogue publié</p><h2>Véhicules proposés sur commande</h2><p>Offres réellement publiées, avec disponibilité et conditions propres à chaque fiche.</p></div>{!listings.isLoading&&!listings.isError&&typeof count==="number"&&<strong className="order-count">{count} offre{count!==1?"s":""}</strong>}</div>
  <form className="order-filters" onSubmit={e=>{e.preventDefault();setOffset(0);setFilters({q:q.trim(),country,family});}}>
   <label className="order-field"><span>Rechercher</span><span className="order-search"><Search size={16}/><input aria-label="Rechercher un véhicule" value={q} onChange={e=>setQ(e.target.value)} placeholder="Marque, modèle, version…"/></span></label>
   <label className="order-field"><span>Pays</span><select aria-label="Pays" value={country} onChange={e=>setCountry(e.target.value)}><option value="">Tous les pays</option>{(countries.data??[]).map(c=><option key={c.code} value={c.code}>{c.nameFr??c.code}</option>)}</select></label>
   <label className="order-field"><span>Type</span><select aria-label="Type" value={family} onChange={e=>setFamily(e.target.value as typeof family)}><option value="">Tous les véhicules</option><option value="auto">Automobiles et autres véhicules</option><option value="moto">Motos et scooters</option></select></label>
   <button className="order-primary" type="submit">Rechercher <ArrowRight size={15}/></button><button type="button" className="order-outline" onClick={clear}>Effacer</button>
  </form>
  {listings.isLoading?<p className="order-empty">Chargement du catalogue…</p>:listings.isError?<div className="order-empty"><strong>Le catalogue est momentanément indisponible.</strong><button className="order-outline" type="button" onClick={()=>listings.refetch()}>Réessayer <RefreshCw size={15}/></button></div>:items.length===0?<div className="order-empty"><Car size={32}/><strong>{filters.q||filters.country||filters.family?"Aucune offre ne correspond à ces critères.":"Aucun véhicule sur commande publié actuellement."}</strong><p>Les véhicules apparaissent lorsqu'une annonce est réellement publiée. Consultez également les véhicules en vente habituelle.</p><div className="order-empty__actions">{filters.q||filters.country||filters.family?<button className="order-outline" type="button" onClick={clear}>Réinitialiser les filtres</button>:null}{searchAvailable&&<a className="order-primary" href="#demande">Déposer une demande de recherche <ArrowRight size={15}/></a>}<Link className="order-outline" to="/acheter?resultats=1">Voir les annonces publiées <ArrowRight size={15}/></Link>{internal&&<Link className="order-primary" to={ROOT+"/depot"}>Ouvrir le dépôt <PlusCircle size={15}/></Link>}</div></div>:<><div className="order-results">{items.map(a=><Link className="order-card" key={a.id} to={getAnnonceUrl(a.id,a.categorieAnnonce,a.vendeurType)}><div className="order-card__photo">{a.photoPrincipale?<img src={a.photoPrincipale} alt="" loading="lazy"/>:<Car size={34}/>}</div><div className="order-card__body"><small>Parcours sur commande</small><h3>{a.titre||[a.marque,a.modele].filter(Boolean).join(" ")||"Véhicule"}</h3><span>{[a.annee,a.kilometrage!=null?`${a.kilometrage.toLocaleString("fr-FR")} km`:null,a.carburant].filter(Boolean).join(" · ")}</span>{(a.ville||a.pays)&&<span><MapPin size={14}/>{[a.ville,a.pays].filter(Boolean).join(" · ")}</span>}<strong>{money(a.prix,a.devise)}</strong><span className="order-textlink">Disponibilité et conditions sur la fiche <ArrowRight size={15}/></span></div></Link>)}</div>{(offset>0||(count??0)>offset+12)&&<div className="order-pages"><button className="order-outline" disabled={!offset} onClick={()=>setOffset(o=>Math.max(0,o-12))}>Précédent</button><button className="order-outline" disabled={(count??0)<=offset+12} onClick={()=>setOffset(o=>o+12)}>Suivant</button></div>}</>}
  </section>
  {searchAvailable&&<RecherchePersonnalisee/>}
  <section className="order-section"><div className="order-section-heading"><div><p className="order-eyebrow">Guide de commande</p><h2>Comment cela fonctionne</h2></div></div><div className="order-steps">{steps.map(({Icon,title,text},i)=><article key={title}><span className="order-step-icon"><Icon size={23}/></span><div><p className="order-eyebrow">Étape 0{i+1}</p><h3>{title}</h3><p>{text}</p></div></article>)}</div></section>
  <section className="order-spotlight" aria-label="Visibilité professionnelle"><Megaphone size={25}/><div><h2>Faire connaître une activité automobile</h2><p>Présentez une demande publicitaire pour une entreprise ou un service. L'équipe examine le contenu et l'emplacement avant diffusion.</p></div><Link className="order-outline" to="/demande-publicite">Présenter une publicité <ArrowRight size={15}/></Link></section>
  <section className="order-section order-guide"><article><FileCheck size={27}/><h2>Avant de commander</h2><p>Vérifiez description, état, documents, disponibilité et frais annoncés. Les conditions de réservation, de remboursement, d'annulation et les modalités de remise dépendent du dossier réel.</p><Link className="order-textlink" to="/historique">Vérifier l'historique <ArrowRight size={15}/></Link></article><article><Truck size={27}/><h2>Préparation et livraison</h2><p>Le suivi progresse selon les confirmations enregistrées. Les montants, délais et modalités de transport peuvent varier selon le pays et le véhicule.</p><Link className="order-textlink" to="/livraison">Préparer un transport <ArrowRight size={15}/></Link></article></section>
  <section className="order-section order-faq"><p className="order-eyebrow">Questions fréquentes</p><h2>Informations utiles</h2>{[
   ["Le véhicule est-il déjà disponible à la visite ?","Vérifiez la mention affichée sur la fiche et demandez confirmation si nécessaire. Une offre sur commande n'est pas nécessairement physiquement présente chez MKA.P-MS."],
   ["Quand payer ?","Les modalités et montants sont communiqués dans le dossier. Un paiement est considéré confirmé uniquement après confirmation par le moteur de paiement."],
   ["Puis-je suivre mon dossier ?","Oui, votre espace Mes commandes affiche votre propre dossier, son état et ses documents disponibles."],
   ["Puis-je déposer une offre sur commande ?","Ce dépôt fournisseur est réservé à l'équipe interne autorisée. Un professionnel extérieur peut présenter son activité dans l'espace partenaires."],
  ].map(([question,answer])=><details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</section>
  <footer className="order-footer"><div><HelpCircle size={25}/><h2>Besoin d'aide ?</h2><p>Retrouvez les guides et vos accès utiles avant de confirmer votre choix.</p></div><nav aria-label="Liens utiles véhicule sur commande"><Link to={ordersLink}>Mes commandes</Link><Link to="/aide">Assistance</Link><Link to="/partenaires">Présenter mon activité</Link><Link to="/confidentialite">Confidentialité</Link><Link to="/acheter">Catalogue automobile</Link></nav></footer>
 </main>
 </div>;
}
