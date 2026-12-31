import { Link } from "react-router-dom";
import { Search, Wrench, ChevronRight, Star, MapPin } from "lucide-react";
import MetaSEO from "../components/MetaSEO";

const SERVICES = [
  { label: "Réparation", to: "/garage/ordre-reparation" }, { label: "Entretien", to: "/garage/garage-particulier" },
  { label: "Contrôle technique", to: "/garage/controle-technique" }, { label: "Carrosserie", to: "/garage/carrosserie-garage" },
  { label: "Pneumatiques", to: "/garage/pneumatiques" }, { label: "Dépannage", to: "/depannage" },
];

export default function GarageAuto() {
  return (
    <div className="min-h-screen bg-[#F5F3EF] pb-24">
      <MetaSEO title="Garage auto" description="Trouvez un garage auto sur MKA.P-MS. Réparation, entretien, contrôle technique, carrosserie, pneumatiques. Garages vérifiés et notés." url="https://www.mkapms.site/garage-auto" />
      <div className="bg-[#F59E0B] px-4 pt-6 pb-5">
        <h1 className="text-xl font-black text-white flex items-center justify-center gap-2"><Wrench size={20} /> Garage auto</h1>
        <p className="mt-1 text-center text-sm text-white/90">Consultez les établissements référencés et les prestations du réseau</p>
      </div>
      <div className="px-4 -mt-3 relative z-10 rounded-xl bg-white border border-[#E5E7EB] p-3 mx-4 shadow-sm">
        <Link to="/garages?proximite=1" className="flex items-center justify-center gap-2 rounded-lg bg-[#F5F3EF] px-3 py-2.5 text-sm font-bold"><Search size={16} className="text-[#6B7280]" /> Rechercher par pays et ville</Link>
      </div>
      <Link to="/garages" className="mx-4 mt-4 flex justify-center rounded-xl bg-[#102A43] px-3 py-3 text-center text-sm font-bold text-white">Accueil du réseau de garages et tous les services</Link>
      <div className="px-4 mt-4 grid grid-cols-2 gap-2">{SERVICES.map(s => (
        <Link key={s.label} to={s.to} className="rounded-xl bg-white border border-[#E5E7EB] p-3 text-center shadow-sm active:scale-[0.98]">
          <p className="text-sm font-bold text-[#111]">{s.label}</p>
        </Link>
      ))}</div>
    </div>
  );
}
