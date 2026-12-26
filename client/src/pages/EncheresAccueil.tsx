import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Award, Car, CheckCircle, FileText, Gavel, Globe2, Lock, Shield, Truck, Users, Search, CalendarDays, Wrench, Building2, Package, Clock, MapPin, Megaphone, ChevronRight, HelpCircle } from "lucide-react";
import { useAuth } from "../lib/auth";
import { trpc } from "../lib/trpc";
import { getAnnonceUrl } from "../lib/annonceUrl";
import MetaSEO from "../components/MetaSEO";
import "./EncheresAccueil.css";

const categories = [
  ["reprise","Reprises clients","Véhicules repris",Car,"/categories/cover_particulier.jpg"],
  ["stock","Stock MKA.P-MS","Stock officiel",Car,"/categories/cover_mkapms.jpg"],
  ["flotte","Flottes","Renouvellements de parc",Building2,"/categories/cover_pro.jpg"],
  ["accidente","Accidentés","État et dommages déclarés",Shield,"/categories/cover_encheres.jpg"],
  ["mecanique","Mécanique","Travaux à prévoir",Wrench,"/videos/home/home_reparer.jpg"],
  ["carrosserie","Carrosserie","Travaux extérieurs",Wrench,"/videos/home/home_reparer.jpg"],
  ["export","Export","Acheteurs internationaux",Globe2,"/videos/home/home_livraison.jpg"],
  ["lot","Lots professionnels","Véhicules groupés",Package,"/categories/cover_pro.jpg"],
  ["roulant","Véhicules roulants","État indiqué sur chaque lot",Car,"/categories/cover_utilitaires.jpg"],
  ["non_roulant","Non roulants","Acheminement adapté",Truck,"/videos/home/home_depannage.jpg"],
] as const;
const PROFILES = ["Garages et ateliers automobiles","Marchands et négociants","Exportateurs et importateurs","Carrossiers et réparateurs","Loueurs, concessionnaires et flottes","Centres de recyclage automobile agréés"];
const route = (view:string,category?:string,id?:number) => "/acheter/encheres/operations?vue="+encodeURIComponent(view)+(category?"&categorie="+encodeURIComponent(category):"")+(id?"&lot="+id:"");
const info = (query:{isLoading:boolean;isError:boolean;data?:unknown[]}, unit:string) => query.isLoading?"Chargement…":query.isError?"Catalogue indisponible":`${query.data?.length ?? 0} ${unit} affiché(s)`;
function date(value:Date|string) {const d=new Date(value);return Number.isNaN(d.getTime())?"Date à confirmer":d.toLocaleString("fr-FR",{dateStyle:"medium",timeStyle:"short"});}
function price(amount:string|number,currency:string){const num=Number(amount);return Number.isFinite(num)?`${num.toLocaleString("fr-FR")} ${currency}`:"Non renseigné";}
export default function EncheresAccueil() {
 const { user }=useAuth();
 const active=trpc.auctionEngine.list.useQuery({audience:"professionnel",status:"en_cours"});
 const upcoming=trpc.auctionEngine.list.useQuery({audience:"professionnel",status:"programmee"});
 const [period,setPeriod]=useState<"en_cours"|"programmee">("en_cours");
 const [category,setCategory]=useState("");
 const [search,setSearch]=useState("");
 const [offset,setOffset]=useState(0);
 const orders=trpc.annonces.list.useQuery({type:"vente",ownership:"partenaire",categorieAnnonce:"officielle",limit:12,offset});
 const [reduce,setReduce]=useState(false);
 const video=useRef<HTMLVideoElement>(null);
 useEffect(()=>{const media=matchMedia("(prefers-reduced-motion: reduce)"); const update=()=>{setReduce(media.matches);if(media.matches)video.current?.pause();else video.current?.play().catch(()=>{});};update();media.addEventListener("change",update);return()=>media.removeEventListener("change",update);},[]);
 const query=period==="en_cours"?active:upcoming;
 const lots=(query.data??[]).filter(l=>(!category||l.category===category)&&(!search.trim()||[l.title,l.reference,l.city,l.countryCode].join(" ").toLowerCase().includes(search.trim().toLowerCase())));
 const registered=user?.accountType==="professionnel";
 const accessRoute=!user?"/acheter/inscription-pro":registered?"/compte/validation":"/acheter/inscription-pro";
 return <div className="auction-portal" data-testid="auction-home">
 <MetaSEO title="Enchères automobiles internationales pour professionnels" description="Consultez les enchères automobiles, les reprises, flottes et lots export. Participation réservée aux professionnels vérifiés. Véhicules sur commande : parcours séparé." url="https://www.mkapms.site/acheter/encheres" image="https://www.mkapms.site/pubs/hero5-pro.jpg" schema={{"@context":"https://schema.org","@type":"Service",name:"Enchères automobiles MKA.P-MS",serviceType:"Marketplace automobile internationale",areaServed:"Worldwide",url:"https://www.mkapms.site/acheter/encheres",provider:{"@type":"Organization",name:"MKA.P-MS",url:"https://www.mkapms.site"}}}/>
 <section className="auction-hero">
   <video ref={video} className="auction-hero__video" autoPlay={!reduce} muted loop playsInline preload="metadata" poster="/pubs/hero5-pro.jpg" aria-hidden="true"><source src="/videos/home/home_finance.mp4" type="video/mp4"/></video>
   <div className="auction-hero__content">
     <div className="auction-hero__brand"><img src={user?"/logo-closed.png":"/logo-open.png"} alt="MKA.P-MS" draggable={false}/><span><Globe2 size={15}/> Portail international</span></div>
     <p className="auction-eyebrow">MARCHÉ AUTOMOBILE · B2B</p>
     <h1>Enchères automobiles<span>Réservées aux professionnels vérifiés.</span></h1>
     <p>Reprises, flottes, véhicules nécessitant des travaux et lots export. Consultez le catalogue librement ; vérifiez votre accès avant d'enchérir.</p>
     <div className="auction-actions"><Link className="auction-primary" to={route("lots")}>Voir les lots <ArrowRight size={17}/></Link><Link className="auction-ghost" to={accessRoute}>{registered?"Vérifier mon dossier":"Accès professionnel"} <Shield size={17}/></Link></div>
   </div>
 </section>
 <main className="auction-main">
   <nav className="auction-shortcuts" aria-label="Accès rapides aux enchères">
    <Link to={route("lots")}><Gavel/><div><strong>Enchères en cours</strong><small>{info(active,"lot")}</small></div><ChevronRight size={15}/></Link>
    <Link to={route("prochaines")}><CalendarDays/><div><strong>Prochaines ventes</strong><small>{info(upcoming,"vente")}</small></div><ChevronRight size={15}/></Link>
    <Link to={user?route("mes_encheres"):"/connexion"}><Award/><div><strong>Mes enchères</strong><small>Mes offres et mon suivi</small></div><ChevronRight size={15}/></Link>
    <Link to={user?route("remportes"):"/connexion"}><Award/><div><strong>Lots remportés</strong><small>Mes acquisitions</small></div><ChevronRight size={15}/></Link>
    <Link to={route("conditions")}><Shield/><div><strong>Conditions d'accès</strong><small>Vérification et règles</small></div><ChevronRight size={15}/></Link>
   </nav>
   <section className="auction-spotlight" aria-label="Visibilité professionnelle"><Megaphone size={24}/><div><strong>Présentez votre activité aux professionnels</strong><p>Un garage, une entreprise ou un service automobile à faire connaître ? Préparez une demande de visibilité, sans réservation ni paiement automatique.</p></div><Link className="auction-outline" to="/demande-publicite">Présenter une publicité <ArrowRight size={15}/></Link></section>
   <section className="auction-section" aria-labelledby="auction-catalogue">
    <div className="auction-section__heading"><div><p className="auction-eyebrow">Catalogue réel</p><h2 id="auction-catalogue">Trouvez votre prochain lot</h2><p>Les résultats proviennent du moteur d'enchères, jamais d'un stock fictif.</p></div><Link className="auction-textlink" to={route("lots")}>Catalogue complet <ArrowRight size={15}/></Link></div>
    <div className="auction-catalogue-tools"><div className="auction-tabs"><button type="button" aria-pressed={period==="en_cours"} onClick={()=>setPeriod("en_cours")}>En cours</button><button type="button" aria-pressed={period==="programmee"} onClick={()=>setPeriod("programmee")}>À venir</button></div><label className="auction-search"><Search size={16}/><input aria-label="Rechercher un lot" placeholder="Marque, référence, pays…" value={search} onChange={e=>setSearch(e.target.value)}/></label><select aria-label="Catégorie de lot" value={category} onChange={e=>setCategory(e.target.value)}><option value="">Toutes les catégories</option>{categories.map(c=><option key={c[0]} value={c[0]}>{c[1]}</option>)}</select></div>
    {query.isLoading?<p className="auction-empty">Chargement des lots…</p>:query.isError?<div className="auction-empty"><strong>Le catalogue est momentanément indisponible.</strong><button className="auction-outline" onClick={()=>query.refetch()}>Réessayer</button></div>:lots.length===0?<div className="auction-empty"><Gavel size={29}/><strong>{query.data?.length?"Aucun lot avec ces critères.":period==="en_cours"?"Aucun lot en cours actuellement.":"Aucune prochaine vente annoncée."}</strong><p>Les prochaines publications apparaîtront ici. Aucun véhicule de démonstration n'est ajouté.</p><button className="auction-outline" onClick={()=>{setSearch("");setCategory("");setPeriod(period==="en_cours"?"programmee":"en_cours");}}>Consulter {period==="en_cours"?"les prochaines ventes":"les enchères en cours"}</button></div>:<div className="auction-lot-grid">{lots.slice(0,6).map(l=><Link className="auction-lot" to={route("detail",undefined,l.id)} key={l.id}><div className="auction-lot__image">{l.photos?.[0]?<img src={l.photos[0]} alt="" loading="lazy"/>:<Gavel size={35} aria-hidden="true"/>}</div><div className="auction-lot__body"><small>{l.reference} · {l.status==="programmee"?"À venir":"En cours"}</small><strong>{l.title}</strong><span><MapPin size={14}/>{[l.city,l.countryCode].filter(Boolean).join(" · ")}</span><b>{price(l.currentPrice??l.startPrice,l.currency)}</b><span><Clock size={14}/> {date(l.status==="programmee"?l.startsAt:l.endsAt)}</span><span className="auction-textlink">Voir ce lot <ArrowRight size={14}/></span></div></Link>)}</div>}
   </section>
   <section className="auction-section"><div className="auction-section__heading"><div><p className="auction-eyebrow">Origine et état</p><h2>Explorez les catégories</h2><p>Accédez directement à la catégorie du catalogue.</p></div></div><div className="auction-category-grid">{categories.map(([key,title,description,Icon,img])=><Link key={key} to={route("lots",key)} className="auction-category" style={{backgroundImage:`linear-gradient(180deg,#0b203744,#0b2037ee),url("${img}")`}}><Icon size={20}/><strong>{title}</strong><small>{description}</small><ArrowRight size={15}/></Link>)}</div></section>
   <section className="auction-section auction-access" id="conditions"><div><p className="auction-eyebrow">Accès professionnel</p><h2>Préparez votre dossier</h2><p>La participation requiert un compte professionnel actif et un dossier vérifié. Chaque lot peut imposer une qualification supplémentaire. Les justificatifs dépendent de votre pays et de votre activité.</p><div className="auction-profiles">{PROFILES.map(p=><div key={p}><Users size={19}/><span>{p}</span></div>)}</div></div><div className="auction-access__card"><Shield size={30}/><h3>Avant de participer</h3><ul><li>Identité et activité de l'entreprise.</li><li>Validation du dossier selon votre pays.</li><li>Respect des conditions du lot et du montant minimal.</li></ul><Link className="auction-primary" to={accessRoute}>{registered?"Vérifier mon dossier":"Préparer mon accès pro"} <ArrowRight size={16}/></Link><Link className="auction-textlink" to={route("conditions")}>Conditions complètes <ArrowRight size={15}/></Link></div></section>
   <section className="auction-section" id="sur-commande"><div className="auction-section__heading"><div><p className="auction-eyebrow">Parcours particulier distinct</p><h2>Véhicules sur commande</h2><p>Pas d'enchère pour les particuliers. Consultez seulement les offres officielles associées au parcours sur commande ; leur disponibilité est précisée sur chaque fiche.</p></div><Link className="auction-textlink" to="/vehicule-sur-commande/mes-commandes">Mes commandes <ArrowRight size={15}/></Link></div>
    {orders.isLoading?<p className="auction-empty">Chargement des offres sur commande…</p>:orders.isError?<div className="auction-empty"><strong>Offres indisponibles pour le moment.</strong><button className="auction-outline" onClick={()=>orders.refetch()}>Réessayer</button></div>:!orders.data?.items?.length?<div className="auction-empty"><Car size={28}/><strong>Aucune offre sur commande affichée actuellement.</strong><p>Vous pouvez aussi consulter le catalogue automobile général.</p><Link className="auction-outline" to="/acheter?resultats=1">Voir les annonces publiées <ArrowRight size={15}/></Link></div>:<><div className="auction-lot-grid">{orders.data.items.map(a=><Link className="auction-lot" key={a.id} to={getAnnonceUrl(a.id,a.categorieAnnonce,a.vendeurType)}><div className="auction-lot__image">{a.photoPrincipale?<img src={a.photoPrincipale} alt="" loading="lazy"/>:<Car size={35}/>}</div><div className="auction-lot__body"><small>Parcours sur commande</small><strong>{a.titre}</strong><span>{[a.ville,a.pays].filter(Boolean).join(" · ")}</span><b>{price(a.prix,a.devise??"")}</b><span className="auction-textlink">Voir la fiche et la disponibilité <ArrowRight size={14}/></span></div></Link>)}</div>{(offset>0||orders.data.total>offset+12)&&<div className="auction-pages"><button className="auction-outline" disabled={!offset} onClick={()=>setOffset(o=>Math.max(0,o-12))}>Précédent</button><button className="auction-outline" disabled={orders.data.total<=offset+12} onClick={()=>setOffset(o=>o+12)}>Suivant</button></div>}</>}
   </section>
   <section className="auction-section"><div className="auction-section__heading"><div><p className="auction-eyebrow">Guide d'achat</p><h2>De la consultation à l'enlèvement</h2></div></div><div className="auction-steps">{[{icon:Shield,title:"Valider votre accès",desc:"Ouvrez votre dossier et transmettez les justificatifs demandés.",to:accessRoute},{icon:Search,title:"Examiner le lot",desc:"Vérifiez photos, état déclaré, documents, frais et règles avant une offre.",to:route("lots")},{icon:Gavel,title:"Placer une offre",desc:"Le moteur vérifie l'accès, le montant minimal et la période de vente.",to:route("conditions")},{icon:Truck,title:"Retrait ou transport",desc:"Après confirmation du paiement et des documents, préparez l'acheminement.",to:"/livraison"}].map((s,i)=><Link className="auction-step" to={s.to} key={s.title}><span>0{i+1}</span><s.icon size={23}/><h3>{s.title}</h3><p>{s.desc}</p><ArrowRight size={17}/></Link>)}</div></section>
   <section className="auction-section auction-guide"><article><FileText size={25}/><h2>Avant chaque offre</h2><p>Une offre acceptée peut engager l'achat. Contrôlez les documents, les frais, le prix minimal et les conditions du vendeur. Certaines ventes requièrent un prix de réserve dont le montant reste confidentiel.</p><Link className="auction-textlink" to="/historique">Vérifier l'historique d'un véhicule <ArrowRight size={15}/></Link></article><article><Truck size={25}/><h2>Après l'adjudication</h2><p>Le paiement, l'autorisation de retrait, le transport et les formalités d'export dépendent du lot, du pays et de l'état du véhicule. Ne présumez pas d'un délai ni d'une garantie non confirmée.</p><Link className="auction-textlink" to="/livraison">Préparer un transport <ArrowRight size={15}/></Link></article></section>
   <section className="auction-section auction-faq"><p className="auction-eyebrow">Questions fréquentes</p><h2>Comprendre avant de participer</h2>{[
     ["Qui peut enchérir ?","Les professionnels actifs dont le dossier est validé, et dont l'activité correspond aux restrictions du lot. Les visiteurs peuvent consulter le catalogue."],
     ["Comment connaître le prix total ?","Consultez le dossier, le prix de départ, le palier d'offre et les frais indiqués. Demandez confirmation des frais ou documents manquants avant tout engagement."],
     ["Puis-je participer depuis un autre pays ?","La consultation est internationale. L'accès, les justificatifs, les conditions commerciales et les formalités d'importation dépendent du pays et du dossier."],
     ["Que signifie un prix de réserve ?","Le montant de réserve reste confidentiel. Le lot peut rester sans suite si les offres ne l'atteignent pas."],
     ["Un particulier peut-il acheter ?","Oui via les annonces et les offres sur commande disponibles, dans un parcours distinct des enchères professionnelles."]
   ].map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>
   <footer className="auction-service-footer"><div><HelpCircle size={25}/><h2>Besoin d'accompagnement ?</h2><p>Retrouvez l'assistance et les parcours professionnels avant de déposer une offre.</p></div><nav aria-label="Guides et services enchères"><Link to="/aide">Centre d'aide</Link><Link to="/partenaires">Présenter mon activité</Link><Link to="/compte/validation">Mon dossier</Link><Link to={route("conditions")}>Conditions d'accès</Link><Link to="/confidentialite">Confidentialité</Link><Link to="/acheter">Retour à l'achat</Link></nav></footer>
 </main>
 </div>;
}
