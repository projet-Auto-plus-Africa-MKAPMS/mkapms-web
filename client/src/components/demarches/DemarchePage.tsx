import type {ReactNode} from "react";
import {Link} from "react-router-dom";
import {ArrowLeft,CheckCircle2,Globe,ShieldCheck} from "lucide-react";
import {SERVICES_DEMARCHES,routeDemarche} from "./presentation";
import {DemarcheCountrySelect,useDemarcheCountry} from "./country";
import DemarcheFormulaire from "./DemarcheFormulaire";
import {trpc} from "../../lib/trpc";
export default function DemarchePage({code,children}:{code:string;children?:ReactNode}){
 const selection=useDemarcheCountry();
 const {countryCode}=selection;
 const catalogue=trpc.carteGrise.catalogue.useQuery({countryCode:countryCode||undefined},{staleTime:300000});
 const service=SERVICES_DEMARCHES.find(s=>s.code===code)!;
 const d=catalogue.data?.demarches.find(x=>x.code===code);
 const Icon=service.icon;
 const local=countryCode==="FR";
 return <main className="min-h-screen bg-[#f7f7f5] pb-20">
 <header className="bg-[#102538] text-white px-5 py-10 md:py-16" style={{backgroundImage:`linear-gradient(100deg,rgba(8,24,39,.94),rgba(8,24,39,.78)),url('${code==="importation-vehicule"?"/b2b-pro/port.webp":code==="ww-garage"?"/b2b-pro/garage.webp":"/b2b-pro/vente.webp"}')`,backgroundSize:"cover",backgroundPosition:"center"}}>
 <div className="mx-auto max-w-4xl"><Link to={"/demarches"+(countryCode?"?pays="+countryCode:"")} className="text-white/85 text-sm inline-flex gap-2 items-center"><ArrowLeft size={16}/> Toutes les démarches</Link><div className="text-center mt-6"><Icon size={34} className="mx-auto text-[#f1cd77]"/><p className="mt-3 uppercase text-xs font-bold tracking-widest text-[#f1cd77]">MKA.P-MS · Démarches</p><h1 className="mt-3 text-3xl md:text-5xl font-black">{countryCode&&d?d.titre:service.label}</h1><p className="mt-4 mx-auto max-w-2xl text-sm md:text-base leading-relaxed text-white/90">{countryCode&&d?d.description:service.desc}</p></div></div></header>
 <div className="max-w-4xl mx-auto px-4 md:px-8 space-y-6"><section className="relative -mt-2 rounded-2xl bg-white border p-5 shadow-sm"><DemarcheCountrySelect {...selection}/></section>
 <section className="rounded-2xl border bg-white p-5 md:p-8"><h2 className="text-xl font-black text-[#102538]">À quoi sert cette démarche ?</h2><p className="mt-3 text-sm leading-relaxed text-slate-700">{service.detail}</p><div className="mt-4 bg-[#f7f3e7] rounded-xl p-4"><p className="text-xs font-bold uppercase text-[#85601b]">Exemple indicatif</p><p className="mt-1 text-sm">{service.example}</p></div>{local?<div className="mt-4 border-t pt-4"><p className="font-bold">Repères pour la France</p><p className="mt-2 text-sm leading-relaxed text-slate-700">{service.fr}</p><a href={service.source} target="_blank" rel="noreferrer" className="mt-3 inline-block underline text-sm font-bold text-[#8c671d]">Consulter les informations officielles</a></div>:<div className="mt-4 flex gap-2 text-sm text-slate-700"><Globe size={20} className="shrink-0 text-[#8c671d]"/><p>Pour les autres pays, l’autorité, les pièces, les délais et la disponibilité doivent être vérifiés. L’orientation est enregistrée sans transmettre de dossier officiel.</p></div>}</section>
 {countryCode?<DemarcheFormulaire key={countryCode} code={code} countryCode={countryCode} accent="bg-[#102538]"/>:<p className="rounded-xl bg-white border p-4 font-bold text-sm">Choisissez le pays ci-dessus pour afficher le formulaire correspondant.</p>}
 <section className="rounded-2xl bg-white border p-5 md:p-8"><h2 className="text-xl font-black text-[#102538]">Après le dépôt</h2><div className="mt-4 space-y-3">{["Votre demande reçoit une référence et apparaît dans le suivi.","L’équipe doit vérifier la faisabilité et les informations, puis préciser les étapes utiles.","Les frais et les responsabilités sont à confirmer avant toute opération. Le dépôt MKA.P-MS n’est pas une décision de l’administration."].map(t=><p key={t} className="flex items-start gap-2 text-sm"><CheckCircle2 size={18} className="text-[#8c671d] shrink-0"/>{t}</p>)}</div><Link to="/demarches/suivi-dossier" className="mt-5 inline-block rounded-xl bg-[#102538] text-white px-4 py-3 font-bold text-sm">Suivre mes dossiers</Link></section>
 {children}
 {code!=="carte-grise-demarche"&&<section className="rounded-2xl bg-white border p-5"><h2 className="flex items-center gap-2 font-bold text-lg"><ShieldCheck size={20}/> Autres démarches</h2><div className="mt-3 grid sm:grid-cols-2 gap-2">{SERVICES_DEMARCHES.filter(s=>s.code!==code).map(s=><Link className="rounded-lg border p-3 text-sm font-semibold text-[#102538]" key={s.code} to={routeDemarche(s,countryCode)}>{s.label} →</Link>)}</div></section>}
 </div></main>
}
