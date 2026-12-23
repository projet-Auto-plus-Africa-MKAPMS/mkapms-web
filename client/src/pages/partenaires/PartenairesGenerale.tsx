import { Link } from "react-router-dom";
import { useState } from "react";
import { Wrench, Car, Home, Truck, Shield, Package, Paintbrush, Globe, Building2, BatteryCharging, Users, ClipboardCheck, Droplets, Warehouse, ArrowRight, Search } from "lucide-react";
import { trpc } from "../../lib/trpc";
import FooterPro from "../../components/FooterPro";

const base = "/partenaires/inscription-partenaire";
const cats = [
  {label:"Garages et ateliers",icon:Wrench,photo:"garage",profile:"service-automobile",desc:"Entretien, diagnostic, mécanique et réparation."},
  {label:"Vendeurs VN et VO",icon:Car,photo:"vente",profile:"vendeur-vehicules",desc:"Vente de véhicules neufs et d’occasion."},
  {label:"Loueurs",icon:Home,photo:"auto",profile:"location-mobilite",desc:"Location courte et longue durée."},
  {label:"Dépanneurs",icon:Truck,photo:"depannage",profile:"depannage",desc:"Assistance, remorquage et dépannage."},
  {label:"Centres de contrôle technique",icon:Shield,photo:"controle",profile:"controle",desc:"Contrôles réglementaires et rendez-vous."},
  {label:"Transporteurs",icon:Truck,photo:"transport",profile:"transporteur",desc:"Transport et livraison de véhicules."},
  {label:"Vendeurs de pièces",icon:Package,photo:"pieces",profile:"pieces-automobiles",desc:"Pièces détachées, accessoires et fournitures."},
  {label:"Préparateurs",icon:Paintbrush,photo:null,profile:"",desc:"Préparation, personnalisation et esthétique."},
  {label:"Concessionnaires",icon:Building2,photo:"partenaires",profile:"vendeur-vehicules",desc:"Distribution et commercialisation automobile."},
  {label:"Bornes électriques",icon:BatteryCharging,photo:null,profile:"",desc:"Recharge et infrastructures électriques."},
  {label:"Import-export",icon:Globe,photo:"import",profile:"",desc:"Commerce international de véhicules et pièces."},
  {label:"Fournisseurs et grossistes",icon:Warehouse,photo:"port",profile:"fournisseur",desc:"Approvisionnement et distribution professionnelle."},
  {label:"VTC et taxis",icon:Users,photo:null,profile:"",desc:"Transport de personnes et mobilité."},
  {label:"Experts automobiles",icon:ClipboardCheck,photo:null,profile:"",desc:"Expertise, évaluation et accompagnement."},
  {label:"Lavage automobile",icon:Droplets,photo:null,profile:"",desc:"Nettoyage et entretien esthétique."},
  {label:"Gestionnaires de flottes",icon:Warehouse,photo:null,profile:"",desc:"Gestion et suivi de parcs automobiles."},
];
const faq = [
 ["Puis-je candidater depuis un autre pays ?","Oui, sélectionnez votre pays et votre activité dans le formulaire. Les conditions et la disponibilité des services varient selon le territoire."],
 ["Quels documents préparer ?","Selon votre métier : immatriculation de l’entreprise, identité du représentant, assurances et autorisations professionnelles applicables."],
 ["La candidature est-elle payante ?","Aucun paiement n’est demandé au dépôt de la candidature. Les offres et leurs conditions sont présentées séparément."],
 ["Quand mon partenariat sera-t-il actif ?","Votre candidature est examinée avant activation. Son envoi ne garantit pas l’acceptation."],
 ["Comment recevoir des demandes ?","Indiquez les services couverts et votre zone d’intervention. Les demandes dépendent de votre activité et des services disponibles."],
 ["Mon activité n’est pas dans la liste ?","Consultez le formulaire et les métiers disponibles ou contactez notre assistance pour étudier votre situation."],
];
export default function PartenairesGenerale(){
 const [query,setQuery]=useState("");
 const professions=trpc.proPortal.professions.useQuery(undefined);
 const norm=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 const filtered=cats.filter(c=>norm(c.label+" "+c.desc).includes(norm(query)));
 return <div className="min-h-screen bg-white text-[#07182c] pb-20">
 <section className="bg-[#07182c] bg-cover bg-center text-white px-5 py-12 md:py-24" style={{backgroundImage:"linear-gradient(90deg,#07182cf2,#07182c70),url(/b2b-pro/partenaires.webp)"}}>
 <div className="max-w-5xl mx-auto"><Link to="/b2b?metier=partenaires" className="text-sm text-white/80">← Portail partenaires B2B</Link><p className="mt-6 font-bold tracking-widest text-[#edc16c] uppercase text-xs">Réseau professionnel international</p><h1 className="text-3xl md:text-5xl font-black mt-3">Tous nos métiers et services</h1><p className="mt-4 max-w-xl text-white/90">Développez votre activité avec MKA.P-MS. Découvrez les parcours professionnels et les possibilités de partenariat selon votre pays.</p><a href="#services" className="inline-flex mt-6 rounded-lg bg-[#edc16c] text-[#07182c] px-5 py-3 font-bold">Explorer les métiers <ArrowRight className="ml-2" size={20}/></a></div></section>
 <section id="services" className="max-w-5xl mx-auto px-4 py-10 scroll-mt-32"><p className="text-[#825507] text-xs font-bold uppercase tracking-widest">Votre activité</p><h2 className="text-2xl md:text-3xl font-black mt-2">Choisissez votre métier</h2><p className="text-slate-600 mt-2">Découvrez les services et préparez votre candidature. Les activités complémentaires sont soumises à disponibilité et examen.</p>
 <label className="flex items-center gap-3 border border-slate-300 rounded-lg px-3 py-2 mt-5"><Search size={20}/><input aria-label="Rechercher un métier" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Rechercher un métier ou un service" className="w-full bg-transparent py-2 outline-none"/></label>
 <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-6">{filtered.map(c=>{const Icon=c.icon;return <Link key={c.label} to={c.profile?base+"?profil="+c.profile:base} className="group border border-slate-200 rounded-xl overflow-hidden bg-white hover:border-[#b88a30] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#b88a30]">{c.photo?<img src={"/b2b-pro/"+c.photo+".webp"} alt="" loading="lazy" className="w-full aspect-[1.6] object-cover"/>:<div className="aspect-[1.6] bg-[#07182c] flex items-center justify-center"><Icon size={42} className="text-[#edc16c]"/></div>}<div className="p-3"><h3 className="font-bold text-sm md:text-base">{c.label}</h3><p className="text-xs md:text-sm text-slate-600 mt-1">{c.desc}</p><span className="inline-flex items-center gap-1 mt-3 text-xs font-bold text-[#825507]">{c.profile?"Candidater":"Étudier mon activité"} <ArrowRight size={14}/></span></div></Link>})}</div>
 {filtered.length===0&&<p className="py-6 text-slate-600">Aucun résultat. Essayez un autre métier.</p>}
 <details className="mt-6 border-y border-slate-200 py-4"><summary className="font-bold cursor-pointer">Autres métiers disponibles dans le formulaire</summary><div className="flex flex-wrap gap-2 mt-3">{(professions.data??[]).map(p=><Link key={p.code} to={base} className="border rounded-lg px-3 py-2 text-sm">{p.label}</Link>)}</div><p className="text-sm text-slate-600 mt-3">Sélectionnez votre métier dans le formulaire de candidature.</p></details></section>
 <section className="bg-[#f7f7f4] px-4 py-10"><div className="max-w-5xl mx-auto"><h2 className="text-2xl font-black">Comment rejoindre le réseau ?</h2><div className="grid md:grid-cols-2 gap-4 mt-5">{[["01","Présentez votre entreprise","Renseignez votre métier, pays, ville et coordonnées."],["02","Définissez vos services","Précisez votre zone d’intervention et les prestations couvertes."],["03","Préparez vos justificatifs","Selon votre activité et la réglementation locale."],["04","Examen de la candidature","Attendez la décision avant toute activation."]].map(([n,t,d])=><div key={n} className="flex gap-4 border-b border-slate-200 py-4"><span className="text-[#825507] font-black text-xl">{n}</span><div><h3 className="font-bold">{t}</h3><p className="text-sm text-slate-600 mt-1">{d}</p></div></div>)}</div><Link to={base} className="inline-flex mt-6 bg-[#07182c] text-white rounded-lg px-5 py-3 font-bold">Commencer ma candidature</Link></div></section>
 <section className="max-w-5xl mx-auto px-4 py-10"><div className="grid md:grid-cols-2 gap-6 items-center"><img src="/b2b-pro/offres.webp" alt="Espace professionnel" loading="lazy" className="rounded-xl w-full object-cover"/><div><p className="text-xs uppercase font-bold text-[#825507]">Offres professionnelles</p><h2 className="text-2xl font-black mt-2">Abonnements et conditions</h2><p className="mt-3 text-slate-600">Comparez les offres, les fonctionnalités et les tarifs applicables à votre activité et votre pays avant de souscrire. Vérifiez la durée, le renouvellement et les conditions de résiliation.</p><p className="mt-3 text-sm text-slate-600">Le dépôt d’une candidature ne déclenche aucun paiement ni abonnement automatique.</p><Link to="/b2b#offres" className="inline-flex mt-5 bg-[#edc16c] rounded-lg px-5 py-3 font-bold">Comparer les offres <ArrowRight size={20}/></Link></div></div></section>
 <section className="bg-[#f7f7f4] px-4 py-10"><div className="max-w-5xl mx-auto"><h2 className="text-2xl font-black">Développez votre activité</h2><p className="mt-2 text-slate-600">Découvrez les outils professionnels existants et les parcours adaptés à votre entreprise.</p><div className="grid md:grid-cols-2 gap-3 mt-5">{[["Atelier Pro","/b2b?metier=atelier"],["Garage+","/garage-plus"],["Vente automobile","/b2b?metier=vente"],["Transport et livraison","/b2b?metier=transport"],["Import Afrique","/import-africa"],["Espace professionnel","/espace-pro"]].map(([t,url])=><Link key={url} to={url} className="flex justify-between bg-white border border-slate-200 rounded-lg p-4 font-bold">{t}<ArrowRight size={18}/></Link>)}</div></div></section>
 <section className="max-w-5xl mx-auto px-4 py-10"><h2 className="text-2xl font-black">Questions fréquentes</h2>{faq.map(([q,a])=><details key={q} className="border-b border-slate-200 py-4"><summary className="font-bold cursor-pointer">{q}</summary><p className="mt-3 text-slate-600">{a}</p></details>)}<Link to="/aide" className="inline-block mt-5 underline font-bold">Contacter un conseiller</Link></section>
 <section className="bg-[#07182c] text-white text-center px-4 py-10"><h2 className="text-2xl font-black">Rejoignez le réseau MKA.P-MS</h2><p className="mt-2 text-white/80">Présentez votre activité et préparez votre dossier.</p><Link to={base} className="inline-block mt-5 bg-[#edc16c] text-[#07182c] px-5 py-3 rounded-lg font-bold">Devenir partenaire</Link></section>
 <FooterPro/>
 </div>
}
