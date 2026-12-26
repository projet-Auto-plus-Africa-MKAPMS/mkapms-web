import { Link } from "react-router-dom";
import { Globe, Search, MapPin, Megaphone, ArrowRight } from "lucide-react";
import { planHref } from "@shared/plan-navigation";
export default function SEOAbonnements(){
 return <main className="min-h-screen bg-[#f4f3ef] text-slate-900 pb-24">
  <header className="bg-[#0d263b] text-white px-4 py-9 md:py-12"><div className="max-w-4xl mx-auto"><Link className="text-sm underline text-slate-200" to="/abonnements">Toutes les offres</Link><h1 className="mt-4 text-3xl font-black flex items-center gap-2"><Globe size={27}/> Visibilité et référencement</h1><p className="mt-2 text-sm text-slate-200">Comprendre le référencement des annonces et les possibilités de mise en avant.</p></div></header>
  <div className="max-w-4xl mx-auto px-4 py-5 grid gap-3 md:grid-cols-2">{[
    {Icon:Search,title:"Référencement naturel",copy:"La structure des annonces facilite leur lecture par les moteurs de recherche. L'indexation et le classement ne sont pas garantis.",link:planHref("pro_vente"),label:"Offres professionnelles"},
    {Icon:MapPin,title:"Recherche locale et internationale",copy:"Les informations détaillées sur le véhicule, le pays et la localisation aident les acheteurs à identifier une annonce pertinente.",link:"/vendre?depot=1",label:"Déposer une annonce"},
    {Icon:Megaphone,title:"Mise en avant d'une annonce",copy:"Comparez les options ponctuelles de la plateforme ; elles ne constituent pas une promesse de position Google.",link:planHref("particulier"),label:"Options de visibilité"},
    {Icon:Megaphone,title:"Publicité professionnelle",copy:"Consultez les packs et emplacements du catalogue réel. Une campagne externe ou spécifique doit être confirmée séparément.",link:planHref("publicite"),label:"Offres publicitaires"},
  ].map(({Icon,title,copy,link,label})=><article key={title} className="rounded-2xl bg-white border border-slate-200 p-4"><Icon className="text-sky-800" size={22}/><h2 className="mt-2 font-bold">{title}</h2><p className="mt-2 text-sm leading-relaxed text-slate-600">{copy}</p><Link className="mt-3 inline-flex gap-2 items-center text-sm font-bold text-sky-800 underline" to={link}>{label}<ArrowRight size={14}/></Link></article>)}</div>
 </main>;
}
