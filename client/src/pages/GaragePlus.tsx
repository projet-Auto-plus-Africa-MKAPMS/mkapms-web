import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Calendar, Package, Users, FileText, Receipt, Wrench, ArrowRight, ShieldCheck, Globe2 } from "lucide-react";
import { trpc } from "../lib/trpc";
import { useAuth } from "../lib/auth";
import { useCurrency } from "../lib/currency";
import { WORLD_COUNTRIES } from "@shared/countries";

const OUTILS = [
  { icon: FileText, t: "Devis", d: "Émission des offres chiffrées et suivi de décision client.", photo: "/b2b-pro/tableau.webp", tab: "devis" },
  { icon: Wrench, t: "Interventions", d: "Suivi des interventions enregistrées.", photo: "/b2b-pro/atelier.webp", tab: "suivi" },
  { icon: Calendar, t: "Agenda", d: "Rendez-vous et planning de l’atelier.", photo: "/b2b-pro/garage.webp", tab: "planning" },
  { icon: Package, t: "Stock pièces", d: "Inventaire, mouvements et alertes.", photo: "/b2b-pro/pieces.webp", tab: "stock" },
  { icon: Users, t: "Clients & employés", d: "Clients enregistrés ; gestion d’équipe à connecter.", photo: "/b2b-pro/partenaires.webp", tab: "clients" },
  { icon: Receipt, t: "Facturation", d: "Émission des factures atelier à connecter.", photo: "/b2b-pro/offres.webp", tab: "factures" },
];

function AtelierTools({ connected }: { connected: boolean }) {
  return <section className="mx-auto max-w-6xl px-3 md:px-4" aria-label="Outils Garage Pro">
    <div className="mb-3 flex items-center justify-between gap-2"><h2 className="text-lg md:text-2xl font-black text-[#102A43]">Gestion de votre atelier</h2><span className="text-[10px] md:text-xs font-semibold text-slate-600">Accès professionnel</span></div>
    <div className="grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3">{OUTILS.map(o=>{
      const Icon=o.icon, dest=`/atelier-pro?onglet=${o.tab}`;
      return <Link key={o.t} to={connected?dest:`/connexion?next=${encodeURIComponent(dest)}`} className="group min-w-0 flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm hover:border-[#D4AF37] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D4AF37]">
        <div className="relative aspect-[2] bg-slate-100"><img src={o.photo} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover"/><span className="absolute left-1.5 bottom-1.5 rounded-lg bg-[#0A1630]/90 p-1.5 text-[#F4D35E]"><Icon size={15}/></span></div>
        <div className="flex-1 flex flex-col p-2.5"><h3 className="text-sm md:text-base font-black text-[#102A43] leading-snug">{o.t}</h3><p className="mt-1 text-[11px] leading-relaxed text-slate-600 md:text-xs">{o.d}</p><span className="mt-auto pt-2 inline-flex items-center gap-1 text-[11px] font-bold text-[#0B6B8F]">Accéder <ArrowRight size={13}/></span></div>
      </Link>
    })}</div>
  </section>;
}

export default function GaragePlus() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const {country:marketCountry}=useCurrency();
  const [country,setCountry]=useState(WORLD_COUNTRIES.some(c=>c.code===marketCountry)?marketCountry??"": "");
  const [form, setForm] = useState({ name: "", city: "", phone: "", description: "" });
  const [domicile,setDomicile]=useState(false);
  const register = trpc.garages.register.useMutation({ onSuccess: () => navigate("/compte") });

  if (!user) {
    return (
      <div className="min-h-screen bg-[#F5F3EF] pb-24">
        <section className="relative overflow-hidden bg-[#102A43] px-4 py-6 md:py-10 text-white">
          <div className="absolute inset-0 bg-[url('/b2b-pro/atelier.webp')] bg-cover bg-center opacity-30" aria-hidden="true"/><div className="absolute inset-0 bg-gradient-to-r from-[#081C31] via-[#081C31]/80 to-[#081C31]/35" aria-hidden="true"/>
          <div className="relative mx-auto max-w-6xl"><p className="text-xs font-bold tracking-wider uppercase text-[#F4D35E] flex items-center gap-2"><Globe2 size={16}/> Réseau international</p><h1 className="mt-2 text-2xl font-black md:text-4xl">Garage+ Pro</h1><p className="mt-2 max-w-xl text-xs md:text-sm text-white/85">Pilotez les activités de votre atelier selon les services effectivement connectés à votre compte professionnel.</p><div className="mt-4 flex flex-wrap gap-2"><Link to="/connexion?next=%2Fatelier-pro" className="rounded-lg bg-[#D4AF37] px-4 py-3 text-xs font-black text-[#102A43]">Connexion professionnelle</Link><Link to="/partenaires/inscription-partenaire?profil=service-automobile" className="rounded-lg border border-white/40 px-4 py-3 text-xs font-bold text-white">Candidater comme garage</Link></div></div>
        </section>
        <div className="pt-4"><AtelierTools connected={false}/></div>
        <div className="mx-auto mt-5 max-w-6xl px-4"><p className="flex items-start gap-2 rounded-xl bg-white border border-slate-200 p-3 text-xs leading-relaxed text-slate-600"><ShieldCheck size={18} className="shrink-0 text-[#0B6B8F]"/> Toute activation est examinée selon l’activité, le pays et les justificatifs applicables. Aucun abonnement ni droit d’accès n’est accordé automatiquement.</p></div>
      </div>
    );
  }

  return (
    <div className="container-page py-8">
      <AtelierTools connected={true}/><h1 className="mt-8 text-xl font-extrabold text-slate-900">Inscrire mon garage</h1>
      <p className="mt-1 text-sm text-slate-500">
        Votre dossier sera vérifié selon les justificatifs professionnels applicables à votre pays avant publication.
      </p>
      <div className="card mt-6 max-w-xl space-y-4 p-6">
        <div><label className="label">Nom du garage *</label><input className="input" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></div>
        <div><label className="label" htmlFor="garage-plus-country">Pays d’établissement *</label><select id="garage-plus-country" className="input" value={country} onChange={e=>setCountry(e.target.value)}><option value="">Sélectionner un pays</option>{WORLD_COUNTRIES.map(c=><option key={c.code} value={c.code}>{c.name}</option>)}</select></div>
        <div><label className="label">Ville</label><input className="input" value={form.city} onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))} /></div>
        <div><label className="label">Téléphone</label><input className="input" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} /></div>
        <div><label className="label">Description des services</label><textarea className="input min-h-24" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} /></div>
        <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={domicile} onChange={e=>setDomicile(e.target.checked)} className="mt-1"/> Je propose la mécanique à domicile dans cette ville (soumis à validation).</label>
        <button
          className="btn-primary w-full"
          disabled={register.isPending || !form.name || !country}
          onClick={() => register.mutate({ name: form.name, city: form.city, phone: form.phone, description: form.description, country, services: domicile ? ["Mécanicien à domicile"] : [] })}
        >
          {register.isPending ? "Envoi…" : "Soumettre mon garage"}
        </button>
        {register.error && <p className="text-sm text-red-600">{register.error.message}</p>}
      </div>
    </div>
  );
}
