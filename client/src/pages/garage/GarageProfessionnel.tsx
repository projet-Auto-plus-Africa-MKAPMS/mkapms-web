import { Link } from "react-router-dom";
import { ChevronLeft, Building2, Users, Truck, FileText, BarChart3, Clock, ArrowRight, Shield, Calendar, Wrench, MapPin, ClipboardList, Package, Headphones } from "lucide-react";
import GarageProfessionnelTrustSection from "../../components/editorial/GarageProfessionnelTrustSection";
import { estNavigateurAccueilOrdinaire } from "../../lib/native";
import { useAuth } from "../../lib/auth";

// Each tile opens an existing scoped workspace or a real quote route.
const FONCTIONS = [
  { label: "Gestion multi-véhicules", desc: "Ajoutez tous vos véhicules de flotte", detail:"Dossiers véhicules enregistrés, recherches et historique par véhicule.", icon: Truck, to:"/atelier-pro?onglet=vehicules" },
  { label: "Suivi entretien flotte", desc: "Calendrier d’entretien par véhicule", detail:"Organisation des interventions et créneaux réellement enregistrés.", icon: Clock, to:"/atelier-pro?onglet=planning" },
  { label: "Facturation entreprise", desc: "Factures, TVA, exports automatiques", detail:"Consultez les documents disponibles pour votre compte ; les exports dépendent des fonctions configurées.", icon: FileText, to:"/atelier-pro?onglet=factures" },
  { label: "Historique complet", desc: "Toutes les interventions conservées", detail:"Retrouvez les interventions effectivement enregistrées dans votre espace.", icon: BarChart3, to:"/atelier-pro?onglet=suivi" },
  { label: "Multi-employés", desc: "Droits par rôle (conducteur, gestionnaire)", detail:"Accès à l’équipe selon les droits réellement accordés.", icon: Users, to:"/atelier-pro?onglet=employes" },
  { label: "Contrats d’entretien", desc: "Forfaits et abonnements sur mesure", detail:"Consultez les formules existantes et préparez un devis personnalisé ; aucun contrat automatique.", icon: Shield, to:"/garage/contrats-flottes" },
];
const SERVICES=[
 {label:"Devis et réparations",desc:"Préparer les travaux, pièces, délais et conditions.",to:"/atelier-pro?onglet=devis",icon:ClipboardList},
 {label:"Ordres de réparation",desc:"Organiser les opérations autorisées.",to:"/atelier-pro?onglet=ordres",icon:Wrench},
 {label:"Maintenance préventive",desc:"Planifier les vérifications et entretiens.",to:"/garage/entretiens-preventifs",icon:Calendar},
 {label:"Pièces et stock",desc:"Consulter l’inventaire réel de votre atelier.",to:"/atelier-pro?onglet=stock",icon:Package},
 {label:"Prestations entre professionnels",desc:"Renfort, contrats par lots ou prestation sur devis.",to:"/missions-professionnelles",icon:Users},
 {label:"Le réseau de garages",desc:"Trouver un professionnel référencé dans votre zone.",to:"/garages?annuaire=1",icon:MapPin},
];
const cta="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-3 text-center text-sm font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400";
export default function GarageProfessionnel() {
  const app=!estNavigateurAccueilOrdinaire(); const {user}=useAuth();
  const access=(to:string)=>!user&&to.startsWith("/atelier-pro")?`/connexion?next=${encodeURIComponent(to)}`:to;
  return <main data-testid="garage-professional-home" data-presentation={app?"application":"site"} className="min-h-screen bg-[#F5F3EF] pb-16 text-[#102A43]">
    <header className={app?"bg-[#102A43] px-4 py-5 text-white":"bg-gradient-to-br from-[#102A43] via-[#174660] to-[#0B6B8F] px-4 py-8 text-white md:py-12"}>
      <Link to="/garage" className="mx-auto flex min-h-11 w-fit items-center justify-center gap-1 text-center text-sm text-white/85"><ChevronLeft size={16}/> Garage</Link>
      <div className="mx-auto max-w-3xl text-center"><Building2 size={32} className="mx-auto text-[#F4D35E]"/><p className="mt-2 text-xs font-bold uppercase tracking-wider text-[#F4D35E]">MKA.P-MS · Espace professionnel</p>
        <h1 className="mt-2 text-[clamp(1.45rem,5vw,2.9rem)] font-black leading-tight">Garage Professionnel</h1>
        <p className="mt-2 text-sm text-white/85 sm:text-base">Sociétés · VTC · Taxis · Flottes</p>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-white/85">Préparez vos opérations de maintenance, organisez votre parc et suivez les demandes, documents et prestations réellement disponibles pour votre compte.</p>
        <div className="mx-auto mt-4 grid max-w-xl gap-2 sm:grid-cols-2"><Link to={access("/atelier-pro?onglet=suivi")} className={`${cta} bg-[#F4D35E] text-[#102A43]`}>Ouvrir mon espace de travail <ArrowRight size={17}/></Link><Link to="/garage/demande-devis" className={`${cta} border border-white/60 text-white`}>Demander un devis flotte <FileText size={17}/></Link></div>
      </div>
    </header>
    <div className="mx-auto max-w-6xl space-y-6 px-3 py-5 sm:px-5 md:py-8">
      <section aria-label="Fonctions professionnelles"><h2 className="text-center text-xl font-black sm:text-2xl">Votre espace de gestion</h2><p className="mx-auto mt-2 max-w-xl text-center text-sm text-slate-600">Les fonctionnalités dépendent du rôle, des dossiers enregistrés et des outils configurés. Connectez-vous pour consulter les données de votre entreprise.</p>
        <div className={`mt-4 grid gap-2 ${app?"min-[360px]:grid-cols-2 sm:grid-cols-3":"sm:grid-cols-2 lg:grid-cols-3"}`}>{FONCTIONS.map(({label,desc,detail,icon:Icon,to})=><Link key={label} to={access(to)} className="group flex min-w-0 flex-col items-center rounded-2xl border border-[#DCE6EE] bg-white p-3 text-center shadow-sm hover:border-[#0B6B8F] sm:p-5">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#EAF2F5] text-[#0B6B8F]"><Icon size={23}/></span><h3 className="mt-2 break-words text-sm font-black sm:text-base">{label}</h3><p className="mt-1 break-words text-xs font-medium text-slate-600">{desc}</p><p className="mt-2 text-xs leading-relaxed text-slate-600">{detail}</p><ArrowRight size={17} className="mt-auto box-content pt-3 text-[#0B6B8F]"/>
        </Link>)}</div>
      </section>
      <section aria-label="Services et prestations professionnelles" className="rounded-2xl border border-[#DCE6EE] bg-white p-3 sm:p-5"><h2 className="text-center text-xl font-black">Prestations et gestion d’atelier</h2><p className="mt-2 text-center text-sm text-slate-600">Accédez directement aux services utiles à votre activité, sans quitter le réseau MKA.P-MS.</p><div className={`mt-4 grid gap-2 ${app?"min-[360px]:grid-cols-2":"sm:grid-cols-2 lg:grid-cols-3"}`}>{SERVICES.map(({label,desc,icon:Icon,to})=><Link key={label} to={access(to)} className="flex min-w-0 flex-col items-center rounded-xl border border-slate-200 bg-slate-50 p-3 text-center"><Icon size={24} className="text-[#087B91]"/><h3 className="mt-2 text-sm font-bold">{label}</h3><p className="mt-1 text-xs text-slate-600">{desc}</p><ArrowRight size={16} className="mt-3 text-[#087B91]"/></Link>)}</div></section>
      <section className="rounded-2xl bg-[#102A43] p-5 text-center text-white"><h2 className="text-xl font-black">Préparer un devis pour votre parc</h2><p className="mx-auto mt-2 max-w-xl text-sm text-white/85">Indiquez les véhicules, le volume, les opérations et les périodes souhaitées. Les prix, taxes, devises et conditions dépendent du lieu et du professionnel.</p><Link to="/garage/demande-devis" className={`${cta} mt-4 bg-[#F4D35E] text-[#102A43]`}>Demander un devis flotte <ArrowRight size={17}/></Link></section>
    </div>
    <div className={`[&_h2]:text-center [&_h3]:text-center ${app?"text-center":""}`}><GarageProfessionnelTrustSection /></div>
    <section aria-label="Suivi professionnel" className="mx-auto mt-5 max-w-5xl rounded-2xl border bg-white p-4 text-center"><Headphones size={24} className="mx-auto text-[#087B91]"/><h2 className="mt-2 text-lg font-black">Suivre vos dossiers professionnels</h2><div className="mx-auto mt-3 grid max-w-lg gap-2 sm:grid-cols-2"><Link to="/compte" className={`${cta} bg-[#102A43] text-white`}>Mon compte</Link><Link to="/aide#contact" className={`${cta} border border-slate-300`}>Assistance professionnelle</Link></div></section>
  </main>;
}
