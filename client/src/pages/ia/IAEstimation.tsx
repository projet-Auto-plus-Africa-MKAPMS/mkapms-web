import { Link } from "react-router-dom";
import { ArrowRight, BarChart3 } from "lucide-react";

/**
 * L'estimation de véhicule est déjà un moteur réel et complet
 * (VehicleIdentification + trpc.voEngine.estimate, page /acheter/estimation)
 * — cette vitrine y renvoie directement plutôt que d'en bâtir une seconde.
 */
export default function IAEstimation() {
  return (
    <div className="min-h-screen bg-[#F5F3EF] pb-24">
      <div className="bg-[#111] px-4 pt-6 pb-5">
        <h1 className="flex items-center gap-2 text-xl font-black text-white">
          <BarChart3 size={20} className="text-[#D4AF37]" /> Estimation
        </h1>
        <p className="mt-1 text-xs text-white/60">
          Valeur de marché d'un véhicule à partir de sa plaque, son VIN ou ses caractéristiques.
        </p>
      </div>
      <div className="mx-4 mt-4 rounded-xl border border-[#E5E7EB] bg-white p-5 text-center">
        <p className="text-sm text-[#6B7280]">
          L'outil d'estimation complet de MKA.P-MS vit sur sa propre page, avec identification du
          véhicule et niveau de confiance de la réponse.
        </p>
        <Link
          to="/acheter/estimation"
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-3 text-sm font-bold text-white hover:bg-[#C5A028]"
        >
          Ouvrir l'estimation de véhicule <ArrowRight size={16} />
        </Link>
      </div>
    </div>
  );
}
