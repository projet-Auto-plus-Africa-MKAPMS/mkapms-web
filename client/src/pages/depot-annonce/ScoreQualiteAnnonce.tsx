import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, Camera, ClipboardCheck } from "lucide-react";

const CHECKS = [
  ["Identification", "Marque, modèle, année et kilométrage vérifiés."],
  ["État", "Équipements et défauts connus décrits précisément."],
  ["Photos", "Vue générale, habitacle, détails et défauts visibles."],
  ["Documents", "Documents utiles disponibles, données personnelles non exposées."],
  ["Conditions", "Prix, localisation et coordonnées relus."],
  ["Publication", "Le récapitulatif correspond à l’annonce que vous souhaitez publier."],
] as const;
export default function ScoreQualiteAnnonce() {
  const [checked, setChecked] = useState<boolean[]>(CHECKS.map(()=>false));
  return <main className="min-h-screen bg-[#F5F3EF] pb-24">
    <section className="bg-[#111827] px-4 py-5 text-white"><div className="mx-auto max-w-3xl"><Link to="/depot-annonce" className="inline-flex items-center gap-1 text-xs text-white/80"><ChevronLeft size={14}/> Dépôt d’annonce</Link><h1 className="mt-2 text-xl font-bold md:text-3xl">Vérification de l’annonce</h1><p className="mt-2 text-sm text-slate-200">Liste de vérification personnelle. Aucun score du moteur qualité ni classement n’est attribué ici.</p></div></section>
    <div className="mx-auto max-w-3xl space-y-3 px-4 py-4">
      <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3"><ClipboardCheck size={24} className="shrink-0 text-emerald-700"/><div><h2 className="text-sm font-bold">{checked.filter(Boolean).length} / {CHECKS.length} points vérifiés par vous</h2><p className="text-xs text-slate-600">Cette liste reste locale et ne modifie aucune annonce.</p></div></div>
      {CHECKS.map(([titre,desc],i)=><label key={titre} className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3"><input type="checkbox" className="mt-1 h-5 w-5 shrink-0" checked={checked[i]} onChange={e=>setChecked(prev=>prev.map((c,j)=>i===j?e.target.checked:c))}/><span><strong className="block text-sm">{titre}</strong><span className="block text-xs leading-5 text-slate-600">{desc}</span></span></label>)}
      <Link to="/vendre?depot=1" className="inline-flex items-center gap-2 rounded-lg bg-[#111827] px-4 py-2.5 text-sm font-bold text-white"><Camera size={16}/> Ouvrir le dépôt d’annonce</Link>
    </div>
  </main>;
}
