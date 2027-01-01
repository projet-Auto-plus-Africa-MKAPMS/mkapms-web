import {useState,useMemo} from "react";
import {useNavigate} from "react-router-dom";
import {Search,ChevronDown,ArrowRight,MapPin,Check,ClipboardCheck} from "lucide-react";
import {DIAGNOSTIC_QUOTE_GROUPS,DIAGNOSTIC_QUOTE_OPTIONS} from "@shared/garage-services";
import {WORLD_COUNTRIES} from "@shared/countries";
import {useCurrency} from "../lib/currency";
import {useAuth} from "../lib/auth";
import {trpc} from "../lib/trpc";
import {DIAGNOSTIC_QUOTE_PATH,readDiagnosticDraft,saveDiagnosticDraft,diagnosticDescription} from "../lib/diagnosticDraft";

/** Replaces only the cramped choice section on installed MAIN. Existing
 * vehicle identification, attachments and submission remain in the quote form. */
export default function DiagnosticSelection(){
 const navigate=useNavigate(),{user}=useAuth(),{selectedCountry}=useCurrency();
 const [draft]=useState(readDiagnosticDraft);
 const [keys,setKeys]=useState<string[]>(draft?.keys??[]);
 const [country,setCountry]=useState(draft?.country||selectedCountry||"");
 const [city,setCity]=useState(draft?.city||"");
 const [search,setSearch]=useState("");
 const [expanded,setExpanded]=useState<string[]>([DIAGNOSTIC_QUOTE_GROUPS[0].id]);
 const [prices,setPrices]=useState(false);
 const toggle=(key:string)=>{setKeys(prev=>prev.includes(key)?prev.filter(x=>x!==key):[...prev,key]);};
 const normalize=(text:string)=>text.normalize("NFD").replace(/\p{M}/gu,"").trim().toLowerCase();
 const filtered=useMemo(()=>DIAGNOSTIC_QUOTE_GROUPS.map(g=>({...g,options:g.options.filter(o=>!search.trim()||normalize(g.title+" "+o.label+" "+g.detail).includes(normalize(search)))})).filter(g=>g.options.length),[search]);
 const zoneValid=WORLD_COUNTRIES.some(c=>c.code===country)&&city.trim().length>0&&city.trim().length<=128;
 const garagesQuery=trpc.garages.list.useQuery({country:country||undefined,city:city.trim()||undefined,publicDirectory:true,limit:20},{enabled:prices&&zoneValid,retry:false});
 const garages=(garagesQuery.data?.items??[]).filter(g=>g.country===country&&normalize(g.city??"")===normalize(city));
 const tariffs=trpc.devis.estimerTarifs.useQuery({garageIds:garages.map(g=>g.id),keys,country},{enabled:prices&&zoneValid&&garages.length>0&&keys.length>0,retry:false});
 const selected=DIAGNOSTIC_QUOTE_OPTIONS.filter(o=>keys.includes(o.key));
 const go=(garageSlug?:string)=>{
  const checked={keys,country,city,garageSlug};
  saveDiagnosticDraft(checked);
  if(!user){navigate("/connexion?next="+encodeURIComponent(DIAGNOSTIC_QUOTE_PATH));return;}
  navigate(DIAGNOSTIC_QUOTE_PATH,{state:{diagnosticDraft:checked,diagnosticDescription:diagnosticDescription(keys)}});
 };
 return <section className="mt-5 min-w-0 rounded-3xl border-2 border-[#0B6B8F]/35 bg-white p-3 shadow-sm sm:p-4" data-testid="diagnostic-app-selection" aria-labelledby="diagnostic-choice-title">
  <header className="flex items-start gap-3"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EAF8FA] text-[#0B6B8F]"><ClipboardCheck size={23}/></span><div className="min-w-0"><p className="text-xs font-bold uppercase tracking-wider text-[#0B6B8F]">Choisir un contrôle</p><h2 id="diagnostic-choice-title" className="mt-1 text-xl font-black text-[#102A43]">Que souhaitez-vous vérifier ?</h2><p className="mt-1 text-sm text-slate-600">Cochez les contrôles à demander. Sélection multiple possible.</p></div></header>
  <div className="mt-4 flex min-w-0 items-center gap-2 rounded-xl border border-slate-300 px-3 py-1"><Search className="shrink-0 text-[#0B6B8F]" size={20}/><input aria-label="Rechercher un contrôle" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Rechercher : freinage, voyant, pneus…" className="min-h-11 min-w-0 w-full bg-transparent text-base outline-none"/></div>
  <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 divide-y divide-slate-200">
   {filtered.map(g=>{const open=Boolean(search.trim())||expanded.includes(g.id);const count=g.options.filter(o=>keys.includes(o.key)).length;return <section key={g.id} data-diagnostic-group={g.id}><button type="button" aria-expanded={open} aria-controls={"diag-group-"+g.id} disabled={!!search.trim()} onClick={()=>setExpanded(old=>old.includes(g.id)?old.filter(x=>x!==g.id):[...old,g.id])} className="flex min-h-14 w-full items-center gap-2 px-3 py-3 text-left"><span className="min-w-0 flex-1"><span className="block font-black leading-snug text-[#102A43]">{g.title}</span><span className="mt-1 block text-xs leading-snug text-slate-600">{g.detail}</span></span>{count>0&&<b className="shrink-0 rounded-full bg-[#EAF8FA] px-2 py-1 text-xs text-[#0B6B8F]">{count}</b>}<ChevronDown size={20} className={"shrink-0 text-[#0B6B8F] "+(open?"rotate-180":"")}/></button>{open&&<div id={"diag-group-"+g.id} className="divide-y divide-slate-100 bg-slate-50 p-1">{g.options.map(o=><label key={o.key} className="flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-lg bg-white px-3 py-3 text-sm text-[#102A43]"><span className="min-w-0 break-words leading-snug font-semibold">{o.label}</span><input type="checkbox" checked={keys.includes(o.key)} onChange={()=>toggle(o.key)} className="h-6 w-6 shrink-0 accent-[#0B6B8F]"/></label>)}</div>}</section>})}
   {!filtered.length&&<p role="status" className="p-3 text-sm text-slate-600">Aucun contrôle trouvé.</p>}
  </div>
  <div className="mt-4 rounded-xl bg-[#F0F7F9] p-3" aria-live="polite"><p className="flex items-center gap-2 font-black text-[#102A43]"><Check size={18}/>{keys.length} contrôle{keys.length!==1?"s":""} sélectionné{keys.length!==1?"s":""}</p>{selected.length>0&&<ul className="mt-2 space-y-1 text-sm text-slate-700">{selected.map(o=><li key={o.key}>{o.label} <button type="button" onClick={()=>toggle(o.key)} aria-label={"Retirer "+o.label} className="ml-1 min-h-11 font-bold text-[#0B6B8F] underline">Retirer</button></li>)}</ul>}</div>
  <button type="button" disabled={!keys.length} aria-expanded={prices} onClick={()=>setPrices(v=>!v)} className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-[#0B6B8F] px-3 text-sm font-bold text-[#0B6B8F] disabled:opacity-40"><MapPin size={19}/>Voir les tarifs dans ma zone<ChevronDown size={18}/></button>
  {prices&&<div className="mt-3 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3" data-testid="diagnostic-price-comparison"><label className="block text-sm font-bold">Pays de l’intervention<select value={country} onChange={e=>setCountry(e.target.value)} className="mt-1 block min-h-11 w-full rounded-lg border bg-white px-2 text-base"><option value="">Choisir un pays</option>{WORLD_COUNTRIES.map(c=><option key={c.code} value={c.code}>{c.name}</option>)}</select></label><label className="block text-sm font-bold">Ville<input value={city} onChange={e=>setCity(e.target.value)} maxLength={128} placeholder="Votre ville" className="mt-1 block min-h-11 w-full rounded-lg border bg-white px-3 text-base"/></label>
   {!zoneValid?<p className="text-sm text-slate-600">Choisissez le pays et la ville pour comparer les tarifs des garages.</p>:garagesQuery.isError?<p role="alert" className="text-sm text-red-700">Annuaire indisponible. <button onClick={()=>garagesQuery.refetch()} className="underline">Réessayer</button></p>:garagesQuery.isFetching?<p role="status" className="text-sm">Recherche des garages de votre ville…</p>:!garages.length?<p role="status" className="text-sm text-slate-600">Aucun garage référencé dans cette ville. Vous pouvez demander un devis.</p>:tariffs.isError?<p role="alert" className="text-sm text-red-700">Tarifs indisponibles. <button onClick={()=>tariffs.refetch()} className="underline">Réessayer</button></p>:tariffs.isFetching?<p role="status" className="text-sm">Vérification des tarifs renseignés…</p>:<div className="space-y-2">{garages.map(g=>{const offer=tariffs.data?.find(t=>t.garageId===g.id);const complete=offer&&offer.missing.length===0&&offer.totalTtc!==null&&offer.lines.length===keys.length;return <article key={g.id} className="rounded-xl border bg-white p-3"><h3 className="font-bold break-words">{g.name}</h3><p className="text-xs text-slate-600">{g.city}</p><p className="mt-2 text-lg font-black text-[#0B6B8F]">{complete?offer.totalTtc!.toLocaleString("fr-FR")+" "+offer.currency+" TTC":"À chiffrer"}</p><p className="text-xs text-slate-600">{complete?"Barème du garage pour cette sélection, à confirmer selon le véhicule.":"Un ou plusieurs tarifs ne sont pas renseignés. Aucun total inventé."}</p>{offer?.lines.length?<details className="mt-2 text-sm"><summary className="font-bold">Prestations tarifées</summary>{offer.lines.map(l=><p key={l.id} className="mt-2 break-words">{l.label} : {l.totalHt.toLocaleString("fr-FR")} {offer.currency} HT<br/><span className="text-xs text-slate-600">{l.scope} · {l.source}</span></p>)}</details>:null}<button type="button" disabled={!keys.length||!g.slug} onClick={()=>go(g.slug||undefined)} className="mt-3 min-h-11 w-full rounded-xl bg-[#0B6B8F] px-3 text-sm font-bold text-white">Demander un devis à ce garage</button></article>})}</div>}
  </div>}
  <button type="button" disabled={!keys.length} onClick={()=>go()} className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-3 text-sm font-black text-[#102A43] shadow-sm disabled:opacity-40">Demander un devis pour ma sélection <ArrowRight size={17}/></button><p className="mt-2 text-center text-xs text-slate-600">Étape suivante : identification du véhicule et envoi de votre demande. Aucun diagnostic à distance ni paiement automatique.</p>
 </section>;
}
