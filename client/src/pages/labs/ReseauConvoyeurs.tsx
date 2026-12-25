import { Link } from "react-router-dom";
import { ChevronLeft, Users, Car, Truck, ArrowRight, ShieldCheck, FileCheck2, Route, MapPin, AlertTriangle } from "lucide-react";
import { useAuth } from "../../lib/auth";

/** Page publique du réseau : oriente vers les vrais parcours, pas d’annuaire ni d’attribution simulés. */
export default function ReseauConvoyeurs() {
  const { user } = useAuth();
  return (
    <div className="min-h-screen bg-[#F4F5F7] pb-20 text-slate-900">
      <header className="overflow-hidden bg-[#102538] text-white">
        <div className="mx-auto grid max-w-6xl gap-5 px-4 py-6 sm:px-6 sm:py-9 md:grid-cols-[1.05fr_.95fr] md:items-center">
          <div className="min-w-0">
            <Link to="/labs" className="mb-3 inline-flex items-center gap-1.5 text-xs text-slate-200 hover:text-white"><ChevronLeft size={15}/> MKA.P-MS Labs</Link>
            <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.13em] text-[#E8CA70]"><Users size={16}/> MKA.P-MS · Mobilité professionnelle</p>
            <h1 className="mt-2 text-[1.65rem] font-extrabold leading-tight sm:text-4xl">Réseau de convoyage automobile</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-200 sm:text-base">Préparez l’acheminement d’un véhicule par chauffeur et accédez aux parcours de candidature et de gestion professionnelle des transporteurs.</p>
            <Link to="/livraison-vehicule?mode=convoyage_chauffeur" className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#E4C35D] px-3.5 py-2 text-sm font-bold text-[#102538]">Préparer un devis de convoyage <ArrowRight size={17}/></Link>
          </div>
          <img src="/b2b-pro/auto.webp" alt="Véhicule automobile, illustration du convoyage" className="h-28 w-full rounded-xl object-cover sm:h-40 md:h-56"/>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 sm:px-6">
        <section className="mt-4 rounded-xl border border-slate-200 bg-white p-4 text-sm leading-6 sm:p-5">
          <h2 className="text-lg font-extrabold">Convoyage : un mode de transport à étudier</h2>
          <p className="mt-1 text-slate-600">Le convoyage désigne le déplacement d’un véhicule conduit par un chauffeur. Le moteur de transport permet d’étudier ce mode pour les gabarits compatibles. L’existence d’un devis ne signifie pas qu’un convoyeur a été attribué, qu’il est disponible ou qu’une date de livraison a été confirmée.</p>
          <div className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-900"><AlertTriangle size={17} className="shrink-0"/><p>L’annuaire nominatif des convoyeurs et l’attribution automatique des missions ne sont pas disponibles ici. N’envoyez aucun véhicule sans confirmation des conditions, des responsabilités et des documents nécessaires.</p></div>
        </section>
        <section className="mt-5 grid gap-3 md:grid-cols-2">
          {[{Icon:Car,image:"/b2b-pro/auto.webp",title:"Faire convoyer un véhicule",desc:"Précisez le trajet et le gabarit. Le moteur évalue les modes compatibles et les étapes chiffrables.",to:"/livraison-vehicule?mode=convoyage_chauffeur",cta:"Estimer le convoyage"},
            {Icon:Truck,image:"/b2b-pro/transport.webp",title:"Comparer les modes de transport",desc:"Étudiez un plateau, un camion porte-voitures ou d’autres solutions compatibles lorsqu’un véhicule ne peut pas être conduit.",to:"/livraison-vehicule",cta:"Voir les options d’acheminement"},
            {Icon:Users,image:"/b2b-pro/partenaires.webp",title:"Devenir transporteur partenaire",desc:"Présentez votre activité, vos zones de service et vos justificatifs. Toute candidature est soumise à examen.",to:"/partenaires/inscription-partenaire?profil=transporteur",cta:"Présenter mon activité"},
            {Icon:FileCheck2,image:"/b2b-pro/fourgon.webp",title:"Espace transporteur",desc:"Consultez les informations de votre compte professionnel lorsque l’accès correspondant est actif.",to:user?"/espace-transporteur":"/connexion?next=%2Fespace-transporteur",cta:"Accéder à mon espace"}
          ].map(({Icon,image,title,desc,to,cta})=><Link key={title} to={to} className="group min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm hover:border-[#0d7391]">
            <img src={image} alt="" className="h-28 w-full object-cover sm:h-36" loading="lazy"/><div className="p-4"><h2 className="flex items-center gap-2 text-base font-extrabold"><Icon size={20} className="shrink-0 text-[#0d7391]"/>{title}</h2><p className="mt-2 text-sm leading-6 text-slate-600">{desc}</p><span className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-[#0d607e]">{cta}<ArrowRight size={17}/></span></div>
          </Link>)}
        </section>
        <section className="mt-6">
          <h2 className="text-xl font-extrabold">Les points de contrôle avant un convoyage</h2>
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            {[{Icon:MapPin,title:"Trajet et accès",desc:"Indiquez les points de départ et d’arrivée, les conditions d’accès et le lieu de remise."},{Icon:ShieldCheck,title:"Véhicule et responsabilités",desc:"Confirmez l’état roulant, les documents nécessaires, les obligations du chauffeur et la couverture applicable."},{Icon:Route,title:"Suivi et réception",desc:"Retrouvez le statut du dossier dans le service d’acheminement. Prévoyez la remise des clés et une vérification d’état."}].map(({Icon,title,desc})=><article key={title} className="rounded-xl border border-slate-200 bg-white p-4"><Icon size={20} className="text-[#0d7391]"/><h3 className="mt-2 font-bold">{title}</h3><p className="mt-1 text-sm leading-6 text-slate-600">{desc}</p></article>)}
          </div>
        </section>
        <section className="mt-5 rounded-xl border border-slate-200 bg-white p-4 sm:p-5"><h2 className="text-lg font-extrabold">Besoin de préciser les modalités ?</h2><p className="mt-2 text-sm leading-6 text-slate-600">Les exigences professionnelles et les règles de circulation diffèrent selon les territoires. Les prestations, disponibilités et responsabilités doivent être confirmées pour votre trajet.</p><Link className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-[#0d607e] underline" to="/aide#contact">Contacter l’assistance MKA.P-MS <ArrowRight size={16}/></Link></section>
      </main>
    </div>
  );
}
