import { Link } from "react-router-dom";
import { ClipboardCheck, Eye, Home } from "lucide-react";
export default function PublicationAnnonce() {
  return <div className="min-h-screen bg-[#f5f7fa] pb-24">
    <header className="bg-[#173c5b] px-4 py-7 text-center text-white"><ClipboardCheck size={30} className="mx-auto mb-2 text-[#eaca76]"/><h1 className="text-xl font-black">Suivi de publication</h1><p className="mt-2 text-sm text-slate-200">Vérifiez le statut réel de vos annonces dans votre compte.</p></header>
    <div className="mx-auto max-w-xl space-y-3 p-4">
      <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700">Cet écran ne confirme aucune publication. Votre annonce doit être validée depuis le formulaire réel avant sa mise en ligne. Consultez votre compte pour vérifier le statut enregistré.</p>
      <Link to="/compte" className="flex items-center justify-center gap-2 rounded-lg bg-[#173c5b] p-3 text-sm font-bold text-white"><Eye size={16}/> Mon compte et mes annonces</Link>
      <Link to="/vendre?depot=1" className="flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white p-3 text-sm font-bold text-[#173c5b]"><Home size={16}/> Ouvrir le formulaire d’annonce</Link>
    </div>
  </div>;
}
