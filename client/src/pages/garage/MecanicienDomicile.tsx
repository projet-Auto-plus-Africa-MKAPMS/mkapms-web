import { Link } from "react-router-dom";
import { Car, Home, MapPin, ShieldCheck, Wrench, ArrowRight } from "lucide-react";
import { useAuth } from "../../lib/auth";
import { estNavigateurAccueilOrdinaire } from "../../lib/native";
import { HOME_MECHANIC_PROVIDER_PATH } from "@shared/partner-journeys";
import { HOME_MECHANIC_QUOTE_PATH } from "@shared/garage-services";

export default function MecanicienDomicile() {
  const {user}=useAuth();
  const app=!estNavigateurAccueilOrdinaire();
  const steps=[
    {icon:Car,title:"Votre véhicule",detail:"Recherchez le véhicule par plaque ou VIN si le registre est disponible, ou complétez les caractéristiques manuellement. Choisissez ensuite les travaux nécessaires."},
    {icon:MapPin,title:"Votre lieu d’intervention",detail:"Sélectionnez votre pays et votre ville, sans partager publiquement votre adresse."},
    {icon:Wrench,title:"Choisissez un prestataire",detail:"Consultez les profils déclarés pour la mécanique à domicile et leurs avis réels, si disponibles."},
  ];
  return <main className="min-h-screen bg-slate-50 text-slate-900 pb-24" data-testid="home-mechanic-portal">
    <header className={app?"bg-[#102A43] px-4 py-8 text-white text-center":"bg-gradient-to-br from-slate-950 to-[#164B59] px-6 py-12 md:py-20 text-white text-center"}>
      <Home className="mx-auto text-[#F4D35E]" size={38}/>
      <p className="mt-3 text-sm font-bold text-amber-200">MKA.P-MS · Intervention sur place</p>
      <h1 className="mx-auto mt-3 max-w-3xl text-[clamp(1.7rem,5vw,3rem)] leading-tight font-black">Mécanicien à domicile</h1>
      <p className="mx-auto mt-4 max-w-xl text-sm md:text-base leading-relaxed text-white/85">Préparez votre demande de devis pour une réparation ou un entretien sur place. La faisabilité et le prix sont confirmés par le professionnel.</p>
      <Link to={user?HOME_MECHANIC_QUOTE_PATH:`/connexion?next=${encodeURIComponent(HOME_MECHANIC_QUOTE_PATH)}`} className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#F4D35E] px-6 py-3 font-black text-[#102A43]">Préparer mon devis <ArrowRight size={18}/></Link>
      {!user&&<p className="mt-2 text-xs text-white/75">Connectez-vous pour enregistrer et suivre votre demande.</p>}
      <Link to={HOME_MECHANIC_PROVIDER_PATH} className="mx-auto mt-3 flex w-fit min-h-11 items-center gap-2 rounded-xl border border-white/60 px-4 py-2 text-sm font-bold text-white">Je suis mécanicien à domicile · Espace prestataire <ArrowRight size={16}/></Link>
    </header>
    <div className="mx-auto max-w-5xl space-y-6 p-4 md:p-8">
      <section><h2 className="mb-4 text-center text-xl font-black">Comment ça marche ?</h2>
      <div className={app?"grid gap-3":"grid gap-4 md:grid-cols-3"}>
        {steps.map(({icon:Icon,title,detail},index)=><article key={title} className="rounded-2xl bg-white border border-slate-200 p-5 text-center"><Icon className="mx-auto text-[#087B91]" size={30}/><h3 className="mt-3 font-black">{index+1}. {title}</h3><p className="mt-2 text-sm text-slate-600">{detail}</p></article>)}
      </div></section>
      <section className="rounded-2xl border border-slate-200 bg-white p-5 text-center">
        <ShieldCheck className="mx-auto text-[#087B91]" size={28}/><h2 className="mt-2 font-black">Un parcours confidentiel</h2>
        <p className="mt-2 text-sm text-slate-600">Les coordonnées directes des professionnels ne sont pas publiées dans ce parcours. Les demandes, offres et leur suivi passent par votre espace MKA.P-MS.</p>
        <p className="mt-2 text-sm text-slate-600">La disponibilité dépend des professionnels référencés dans votre zone. S’il n’y en a pas encore, une demande non attribuée peut être enregistrée, sans engagement.</p>
      </section>
      <Link to="/aide" className="block text-center text-sm font-bold text-[#087B91] underline">Besoin d’aide ?</Link>
    </div>
  </main>;
}
