import { Link } from "react-router-dom";
import { ChevronLeft, Sparkles, ClipboardCheck } from "lucide-react";
export default function AnalyseIA() {
  return <div className="min-h-screen bg-[#f5f7fa] pb-24">
    <header className="bg-[#173c5b] px-4 py-6 text-white"><Link to="/depot-annonce" className="mb-3 flex items-center gap-1 text-xs text-[#eaca76]"><ChevronLeft size={16}/> Dépôt d’annonce</Link><h1 className="flex items-center gap-2 text-xl font-black"><Sparkles size={20} className="text-[#eaca76]"/> Préparation assistée</h1><p className="mt-2 text-sm text-slate-200">Vente et location automobile</p></header>
    <div className="mx-auto max-w-xl space-y-3 p-4">
      <section className="rounded-xl border border-slate-200 bg-white p-4"><h2 className="flex items-center gap-2 font-bold text-[#173c5b]"><ClipboardCheck size={18}/> Informations et vérification humaine</h2><p className="mt-2 text-sm text-slate-700">Aucune analyse, certification de documents ou validation de prix n’a été effectuée dans cet écran. Dans le formulaire réel, confirmez les caractéristiques du véhicule puis préparez une proposition de titre et de description à relire.</p><p className="mt-3 text-xs text-slate-600">L'option IA payante à l’annonce attend sa tarification et son activation. Aucun paiement, aucune publication automatique.</p><Link to="/vendre?depot=1" className="mt-4 block rounded-lg bg-[#173c5b] p-3 text-center text-sm font-bold text-white">Ouvrir le formulaire d’annonce</Link></section>
      <Link to="/ia/abonnements/automobile" className="block rounded-lg border border-slate-300 bg-white p-3 text-center text-sm font-bold text-[#173c5b]">Découvrir les offres IA disponibles</Link>
    </div>
  </div>;
}
