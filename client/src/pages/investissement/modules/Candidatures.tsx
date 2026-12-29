import { Link } from "react-router-dom";
import { ClipboardCheck, ArrowRight } from "lucide-react";
import { trpc } from "../../../lib/trpc";
import { useScopedRead } from "../../../lib/useScopedRead";

const LABELS:Record<string,string>={recue:"Reçue",en_examen:"En cours d’étude",acceptee:"Dossier retenu pour la suite",refusee:"Non retenue"};
export function Candidatures(){
 const client=trpc.useUtils().client;
 const dossiers=useScopedRead(true,"investor-candidatures",signal=>client.investment.mineCandidatures.query(undefined,{signal}));
 return <CandidaturesView dossiers={dossiers}/>;
}
type CandidatureProjection={reference:string;countryCode:string;status:string;createdAt:Date|string;reviewedAt:Date|string|null};
export function CandidaturesView({dossiers}:{dossiers:{data?:CandidatureProjection[];isLoading:boolean;isError:boolean;refetch:()=>void}}){
 return <section id="candidatures" className="min-w-0 scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-3.5 md:p-5"><h2 className="flex items-center gap-2 text-base font-bold text-[#102334]"><ClipboardCheck size={21} className="shrink-0 text-sky-800"/> Mes candidatures</h2><p className="mt-1 text-xs leading-relaxed text-slate-600">Suivi des 100 dernières demandes transmises depuis ce compte. Une candidature retenue ne signifie ni contrat conclu ni droit économique actif.</p>
 {dossiers.isLoading?<p role="status" className="mt-3 text-sm text-slate-600">Chargement des candidatures…</p>:dossiers.isError?<p role="alert" className="mt-3 text-sm text-red-700">Suivi momentanément indisponible. <button type="button" onClick={dossiers.refetch} className="font-bold underline">Réessayer</button></p>:dossiers.data?.length?<div className="mt-3 grid gap-2 md:grid-cols-2">{dossiers.data.map(d=><article key={d.reference} className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-3"><div className="flex flex-wrap items-center justify-between gap-2"><p className="break-all text-sm font-bold">{d.reference}</p><p className="rounded-full bg-[#e6edf2] px-2 py-1 text-xs font-bold text-[#123857]">{LABELS[d.status]??"Statut non reconnu"}</p></div><p className="mt-1 text-xs text-slate-600">Pays : {d.countryCode} · Reçue le {new Date(d.createdAt).toLocaleDateString("fr-FR")}</p>{d.reviewedAt&&<p className="mt-1 text-xs text-slate-600">Dernier examen : {new Date(d.reviewedAt).toLocaleDateString("fr-FR")}</p>}</article>)}</div>:<p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">Aucune candidature liée à ce compte. Si vous avez envoyé une demande sans connexion, conservez sa référence et contactez l’assistance.</p>}
 <div className="mt-3 flex flex-wrap gap-2"><Link to="/investissement/devenir-investisseur" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#123857] px-3 text-xs font-bold text-white">Présenter un projet <ArrowRight size={14}/></Link><Link to="/aide#contact" className="inline-flex min-h-11 items-center rounded-lg border border-sky-800 px-3 text-xs font-bold text-sky-900">Assistance</Link></div></section>;
}
