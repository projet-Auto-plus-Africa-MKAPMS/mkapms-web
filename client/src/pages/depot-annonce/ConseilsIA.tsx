import { Link } from "react-router-dom";
import { ChevronLeft, Camera, Video, FileText, Calculator, ClipboardCheck } from "lucide-react";
const CONSEILS = [
  ["Photographier les détails", "Présentez les éléments importants et l’état réel avec une lumière suffisante.", Camera],
  ["Organiser les vidéos", "Une vidéo facultative peut compléter les photos, sans masquer les défauts.", Video],
  ["Préparer les documents", "Consultez l'historique et les documents d’entretien disponibles, sans rendre publiques les données personnelles.", FileText],
  ["Décrire les caractéristiques", "Précisez la version, les équipements et les défauts connus. N’ajoutez pas de caractéristique non vérifiée.", ClipboardCheck],
  ["Comparer le prix", "L’estimation est indicative : le prix final reste votre décision, en tenant compte du marché et de l’état.", Calculator],
] as const;
export default function ConseilsIA() {
  return <main className="min-h-screen bg-[#F5F3EF] pb-24">
    <section className="bg-[#111827] px-4 py-5 text-white"><div className="mx-auto max-w-3xl"><Link to="/depot-annonce" className="inline-flex items-center gap-1 text-xs text-white/80"><ChevronLeft size={14}/> Dépôt d’annonce</Link><h1 className="mt-2 text-xl font-bold md:text-3xl">Conseils de publication</h1><p className="mt-2 text-sm text-slate-200">Recommandations générales, non issues d’une analyse IA personnelle. L’assistant de rédaction est accessible dans le dépôt.</p></div></section>
    <div className="mx-auto max-w-3xl space-y-2 px-4 py-4">{CONSEILS.map(([titre,desc,Icon])=><article key={titre} className="flex gap-3 rounded-xl border border-slate-200 bg-white p-3"><Icon size={20} className="mt-1 shrink-0 text-blue-800"/><div><h2 className="text-sm font-bold">{titre}</h2><p className="mt-1 text-xs leading-5 text-slate-600">{desc}</p></div></article>)}<div className="flex flex-wrap gap-2 pt-2"><Link to="/vendre?depot=1" className="rounded-lg bg-[#111827] px-4 py-2.5 text-sm font-bold text-white">Préparer mon annonce</Link><Link to="/acheter/estimation" className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-800">Estimer le véhicule</Link></div></div>
  </main>;
}
