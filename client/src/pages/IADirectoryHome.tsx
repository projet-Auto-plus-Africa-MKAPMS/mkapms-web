import { Link } from "react-router-dom";
import { ArrowRight, BarChart3, ChevronLeft, FileText, HelpCircle, Lock, MessageSquare, ShieldCheck, Sparkles, TrendingUp } from "lucide-react";
import { useDomain } from "../lib/domain";
import MetaSEO from "../components/MetaSEO";
import { IA_DIRECTORY_ITEMS } from "../lib/iaDirectory";

const icons={access:Sparkles,quote:FileText,market:TrendingUp,customer:MessageSquare,shield:ShieldCheck,estimate:BarChart3};
const tones={
 access:"bg-[#e9f0fa] text-[#27517e]",quote:"bg-[#e8f4f3] text-[#246b67]",market:"bg-[#edf1fa] text-[#3d5d98]",
 customer:"bg-[#f0ebf9] text-[#65488e]",shield:"bg-[#f7efdc] text-[#876522]",estimate:"bg-[#e8f3eb] text-[#286344]",
};

/** Dedicated public directory for /ia. The real tools, assistant, credit
 * rules and private account permissions stay on their existing routes. */
export default function IADirectoryHome(){
 const {isPro}=useDomain();
 return <div data-testid="ia-directory-home" className="min-w-0 bg-[#f3f6f8] pb-10 text-[#172d42]">
  <MetaSEO title="AL-HUDHUD·M — Outils et services IA MKA.P-MS" description="Découvrez les parcours d’assistance IA, les offres d’abonnement et les outils disponibles selon votre accès."/>
  <header className="relative overflow-hidden bg-gradient-to-br from-[#0d263b] via-[#174360] to-[#1d5865] text-white">
   <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-32 h-72 w-72 rounded-full border border-white/10 shadow-[0_0_0_30px_rgba(255,255,255,0.035)]"/>
   <div className="relative mx-auto max-w-6xl px-3 py-4 md:px-6 md:py-7 lg:px-8">
    <nav aria-label="Intelligence : navigation" className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
     <Link to="/" className="inline-flex min-h-10 items-center gap-1 rounded-lg px-1 text-slate-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#eaca76]"><ChevronLeft size={17} aria-hidden="true"/>{isPro?"Portail professionnel":"Accueil"}</Link>
     <Link to="/aide" className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-white/20 px-2.5 text-slate-100 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#eaca76]"><HelpCircle size={16} aria-hidden="true"/> Assistance</Link>
    </nav>
    <div className="grid grid-cols-1 min-w-0 items-center gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,.7fr)] lg:gap-8">
     <div className="min-w-0">
      <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-[#eaca76] md:text-xs"><Sparkles size={16} aria-hidden="true"/> MKA.P-MS AI · AL-HUDHUD·M</div>
      <h1 className="mt-2 break-words text-2xl font-black leading-tight tracking-tight md:text-4xl">Intelligence métier</h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-100 md:text-base">Préparez vos projets automobiles, vos démarches professionnelles et vos décisions. Retrouvez les outils existants de MKA.P-MS dans un espace dédié.</p>
     </div>
     <Link to="/intelligence" className="flex min-h-14 min-w-0 items-center gap-3 rounded-xl border border-[#dcc17c]/40 bg-white/10 p-3 transition hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#eaca76] md:p-4">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[#ecd28a] text-[#15364f]"><MessageSquare size={20} aria-hidden="true"/></span>
      <span className="min-w-0 flex-1"><strong className="block text-sm font-bold text-white">Ouvrir AL-HUDHUD·M</strong><small className="mt-0.5 block text-xs leading-relaxed text-slate-100">Assistant généraliste indépendant · discussion sans compte, dans la limite du service.</small></span><ArrowRight size={19} aria-hidden="true" className="shrink-0 text-[#ecd28a]"/>
     </Link>
    </div>
   </div>
  </header>
  <div className="mx-auto max-w-6xl space-y-4 px-3 py-4 md:space-y-6 md:px-6 lg:px-8">
   <div className="flex min-w-0 items-center justify-between gap-2">
    <div className="min-w-0"><h2 className="text-base font-black tracking-tight md:text-xl">Vos outils et accès</h2><p className="text-xs leading-relaxed text-slate-600">Choisissez une démarche pour accéder au service correspondant.</p></div>
    <span className="shrink-0 rounded-full bg-[#dfe9ef] px-2.5 py-1 text-xs font-bold text-[#17456b]">{IA_DIRECTORY_ITEMS.length} accès</span>
   </div>
   <section aria-label="Accès aux outils métier" className="grid grid-cols-1 min-w-0 gap-2 md:grid-cols-2 lg:grid-cols-3">
     {IA_DIRECTORY_ITEMS.map(item=>{
      const Icon=icons[item.icon];
      return <Link key={item.path} to={item.path} data-testid="ia-directory-card" className="group flex min-w-0 items-start gap-2.5 rounded-xl border border-[#cfdde5] bg-white p-3 text-left shadow-sm transition hover:border-[#759aae] hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#b88b23] md:p-4">
       <span className={"grid h-10 w-10 shrink-0 place-items-center rounded-lg "+tones[item.icon]}><Icon size={20} aria-hidden="true"/></span>
       <span className="min-w-0 flex-1"><small className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-[#456980]">{item.category}</small><strong className="block break-words text-sm font-black leading-tight text-[#173c5b] md:text-base">{item.title}</strong><span className="mt-1 block break-words text-xs leading-relaxed text-slate-600 md:text-sm">{item.description}</span><small className="mt-1.5 block break-words text-[11px] font-semibold leading-relaxed text-[#3f667d]">{item.detail}</small></span>
       <ArrowRight size={17} aria-hidden="true" className="mt-0.5 shrink-0 text-[#496e85] transition group-hover:translate-x-0.5"/>
      </Link>;
     })}
   </section>
   <section aria-label="Confidentialité et usage responsable" className="min-w-0 rounded-xl border border-[#cddce5] bg-[#e7eff4] p-3 md:p-4">
    <div className="flex min-w-0 items-start gap-2"><Lock size={19} className="mt-0.5 shrink-0 text-[#17456b]" aria-hidden="true"/><div className="min-w-0"><h2 className="text-sm font-bold">Des outils à utiliser avec discernement</h2><p className="mt-1 text-xs leading-relaxed text-slate-700 md:text-sm">Les brouillons, les résultats publics et les évaluations indicatives ne remplacent ni un professionnel ni une décision officielle. N’introduisez pas de données confidentielles. La disponibilité des services et les droits d’accès restent ceux de chaque parcours.</p></div></div>
    <div className="mt-3 flex flex-wrap gap-2"><Link to="/confidentialite" className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-[#abc2d0] bg-white px-3 text-xs font-bold text-[#17456b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#b88b23]">Confidentialité <ArrowRight size={14} aria-hidden="true"/></Link><Link to="/aide" className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-[#abc2d0] bg-white px-3 text-xs font-bold text-[#17456b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#b88b23]">Centre d’aide <ArrowRight size={14} aria-hidden="true"/></Link></div>
   </section>
  </div>
 </div>;
}
