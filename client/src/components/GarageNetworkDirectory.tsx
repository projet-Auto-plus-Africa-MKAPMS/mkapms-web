import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Building2, FileText, Grid2X2, List, MapPin, Search, Star, Wrench } from "lucide-react";
import { WORLD_COUNTRIES, countryName } from "@shared/countries";
import { publicGarageText } from "@shared/garage-public-profile";
import { trpc } from "../lib/trpc";
import { estNavigateurAccueilOrdinaire } from "../lib/native";
import { useCurrency } from "../lib/currency";

/** Directory preview only: stricter sanitation than the public detail text.
 * Raw phone/email/website fields are already excluded by the public API.
 * No contact href is created even when a provider puts one in free text. */
function directoryText(value?: string | null): string {
  return publicGarageText(value)
    .replace(/(?<![\p{L}\p{N}])\d{8,15}(?![\p{L}\p{N}])/gu, "[contact via la plateforme]")
    .replace(/\b(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s]*)?/gi, "[contact via la plateforme]")
    .replace(/\[contact via la plateforme\]/g,"")
    .replace(/\*+/g,"")
    .replace(/\s+/g," ").trim();
}

type Filter = { country: string; city: string; q: string; note: string; reviews: boolean };
const blank: Filter = {country:"",city:"",q:"",note:"",reviews:false};
const validCountry=(value?:string|null)=>WORLD_COUNTRIES.some(c=>c.code===value)?value!:"";
const input="block w-full min-w-0 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2.5 text-base sm:text-sm text-center text-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0B6B8F]";
const label="block min-w-0 text-xs font-bold text-slate-700";
const primary="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#102A43] px-3 py-2 text-center text-sm font-bold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D4AF37]";
const secondary="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-center text-sm font-bold text-[#102A43] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0B6B8F]";

/** /garages?annuaire=1 has an independent directory, not the quote wizard.
 * No GPS or language-derived country; the prior explicit destination is allowed. */
export default function GarageNetworkDirectory() {
  const {selectedCountry}=useCurrency();
  const [params]=useSearchParams();
  const [site]=useState(estNavigateurAccueilOrdinaire);
  const [draft,setDraft]=useState<Filter>(()=>({...blank,country:validCountry(selectedCountry),q:(params.get("nom")||"").trim().slice(0,120)}));
  const [applied,setApplied]=useState<Filter>(draft);
  const [mode,setMode]=useState<"cartes"|"liste">(site?"cartes":"liste");
  const [page,setPage]=useState(0);
  const pageSize=24;
  const list=trpc.garages.list.useQuery({q:applied.q||undefined,city:applied.city||undefined,country:applied.country||undefined,publicDirectory:true,limit:pageSize,offset:page*pageSize},{retry:false});
  // The actual published garage records supply city suggestions. A country
  // with no returned city still allows manual entry; this is not geolocation.
  const townSource=trpc.garages.list.useQuery({country:draft.country||undefined,publicDirectory:true,limit:100},{enabled:Boolean(draft.country),retry:false,staleTime:5*60*1000});
  const cities=[...new Set((townSource.data?.items||[]).filter(g=>g.country===draft.country).map(g=>g.city?.trim()).filter((v):v is string=>Boolean(v)))].sort((a,b)=>a.localeCompare(b));
  const rows=(list.data?.items||[]).filter(g=>!applied.country||g.country===applied.country);
  // Same public reputation query as GaragePublicFiche; never use legacy g.rating,
  // g.reviewCount or g.featured to claim reviews/certification. Bound to one page.
  const reputations=trpc.useQueries(t=>rows.map(g=>t.reputationEngine.reputation({targetType:"garage",targetId:g.id,univers:"garage"},{retry:false,staleTime:60_000})));
  const checked=rows.map((g,i)=>({g,rep:reputations[i]}));
  const filtered=checked.filter(({rep})=>{
    if(!applied.reviews&&!applied.note)return true;
    if(!rep?.data||rep.isError||rep.data.totalReviews<1||rep.data.averageRating===null)return false;
    return !applied.note||rep.data.averageRating>=Number(applied.note);
  });
  const pending=checked.some(({rep})=>rep?.isLoading);
  const reputationError=checked.some(({rep})=>rep?.isError);
  const filtersOn=Boolean(applied.note||applied.reviews);
  const total=list.data?.total??0;
  const set=<K extends keyof Filter>(key:K,value:Filter[K])=>setDraft(old=>({...old,[key]:value}));
  function search(){
    const next={...draft,city:draft.city.trim(),q:draft.q.trim()};
    if(JSON.stringify(next)===JSON.stringify(applied)&&page===0){void list.refetch();reputations.forEach(r=>void r.refetch());}
    setPage(0);setApplied(next);
  }
  function reset(){setPage(0);setDraft({...blank});setApplied({...blank});}
  return <main data-testid="garage-network-directory" data-presentation={site?"site":"application"} className="min-h-screen bg-[#F5F3EF] pb-20 text-[#102A43]">
    <div className="mx-auto max-w-6xl px-3 pt-3 sm:px-5">
      <Link to="/garages" className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-[#0B6B8F]"><ArrowLeft size={16}/> Réseau de garages</Link>
      <header className={`rounded-2xl text-center ${site?"bg-gradient-to-br from-[#102A43] to-[#0B6B8F] px-4 py-8 text-white sm:py-12":"border border-[#DCE6EE] bg-white px-3 py-4"}`}>
        <span className={`mx-auto inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider ${site?"text-[#F4D35E]":"text-[#866515]"}`}><Wrench size={16}/> MKA.P-MS</span>
        <h1 className="mt-2 text-xl font-black leading-snug sm:text-3xl">Annuaire des garages</h1>
        <p className={`mx-auto mt-2 max-w-md text-sm ${site?"text-white/85":"text-slate-600"}`}>Recherchez un établissement référencé et consultez ses prestations.</p>
        <div className="mx-auto mt-3 grid max-w-xl grid-cols-1 gap-2 min-[360px]:grid-cols-2">
          <Link to="/garages?proximite=1" className={site?secondary:primary}><MapPin size={16} className="shrink-0"/> Recherche de proximité</Link>
          <Link to="/garages?devis=1" className={secondary}><FileText size={16} className="shrink-0"/> Demander un devis</Link>
        </div>
      </header>
      <form aria-label="Filtres de l’annuaire" className="mt-3 rounded-2xl border border-[#DCE6EE] bg-white p-3 sm:p-4" onSubmit={e=>{e.preventDefault();search();}}>
        <h2 className="mb-3 text-center text-base font-extrabold">Rechercher un garage</h2>
        <div className="space-y-2 text-center">
          <div className="mx-auto max-w-xl"><label className={label}>Nom du garage<input aria-label="Nom du garage" value={draft.q} maxLength={120} onChange={e=>set("q",e.target.value)} placeholder="Nom" className={input}/></label></div>
          <div className="grid min-w-0 grid-cols-2 gap-2">
          <label className={label}>Pays<select aria-label="Pays du garage" value={draft.country} onChange={e=>setDraft(old=>({...old,country:e.target.value,city:""}))} className={input}><option value="">Tous les pays</option>{WORLD_COUNTRIES.map(c=><option key={c.code} value={c.code}>{c.name}</option>)}</select></label>
          <div className="min-w-0">
            {draft.country&&cities.length>0&&<label className={label}>Choisir une ville<select aria-label="Villes des garages" className={input} value={cities.includes(draft.city)?draft.city:""} onChange={e=>set("city",e.target.value)}><option value="">Toutes les villes</option>{cities.map(city=><option key={city} value={city}>{city}</option>)}</select></label>}
            <label className={label}>{draft.country&&cities.length>0?"Autre ville (facultatif)":"Ville (facultatif)"}<input aria-label="Ville du garage" value={draft.city} maxLength={120} onChange={e=>set("city",e.target.value)} placeholder="Ville" className={input}/></label>
            {draft.country&&<p role="status" className="mt-1 text-[11px] leading-4 text-slate-600">{townSource.isLoading?"Recherche des villes…":townSource.isError?"Liste temporairement indisponible. Saisissez votre ville.":cities.length?"Villes des garages référencés disponibles.":"Vous pouvez saisir la ville de votre choix."}</p>}
          </div>
          </div>
          <div className="grid min-w-0 grid-cols-2 items-end gap-2"><label className={label}>Note minimale<select aria-label="Note minimale" value={draft.note} onChange={e=>set("note",e.target.value)} className={input}><option value="">Toutes les notes</option><option value="3">3 ★ et plus</option><option value="4">4 ★ et plus</option><option value="4.5">4,5 ★ et plus</option></select></label>
          <label className="flex min-h-11 items-center justify-center gap-2 text-sm font-semibold text-slate-700"><input type="checkbox" checked={draft.reviews} onChange={e=>set("reviews",e.target.checked)} className="h-4 w-4"/> Uniquement avec avis</label>
        </div>
          </div>
        <div className="mx-auto mt-3 grid max-w-sm grid-cols-2 gap-2"><button type="submit" className={primary}><Search size={16}/> Rechercher</button><button type="button" onClick={reset} className={secondary}>Effacer</button></div>
      </form>
      <section aria-label="Résultats de l’annuaire" className="mt-4">
        <h2 className="text-center text-lg font-black">Établissements référencés</h2>
        <p role="status" className="mt-1 text-center text-xs text-slate-600">{list.isLoading?"Chargement…":list.isError?"Annuaire temporairement indisponible":applied.country?`${total} établissement(s) dans ce pays`:`${total} établissement(s) dans la recherche`}{applied.country?` · ${countryName(applied.country)}`:" · Toutes les destinations"}</p>
        <div className="mx-auto mt-3 flex max-w-sm justify-center gap-2" role="group" aria-label="Mode d’affichage">
          <button type="button" aria-pressed={mode==="liste"} onClick={()=>setMode("liste")} className={mode==="liste"?primary:secondary}><List size={16}/> Liste</button>
          <button type="button" aria-pressed={mode==="cartes"} onClick={()=>setMode("cartes")} className={mode==="cartes"?primary:secondary}><Grid2X2 size={16}/> Cartes</button>
        </div>
        {filtersOn&&<p className="mt-2 text-center text-xs text-slate-600">{pending?"Vérification des avis de cette page…":`${filtered.length} résultat(s) sur cette page avec les critères d’avis.`}{reputationError?" Certains avis sont momentanément indisponibles.":""}</p>}
        {list.isError?<p role="alert" className="mt-4 text-center text-sm">La recherche n’a pas abouti. <button className="underline" onClick={()=>void list.refetch()}>Réessayer</button></p>:!list.isLoading&&filtered.length===0&&!pending?<p className="mt-5 rounded-xl border bg-white p-4 text-center text-sm">Aucun garage ne correspond aux critères sur cette page.</p>:null}
        <div data-testid="garage-directory-results" className={`mt-3 grid gap-3 ${mode==="cartes"?"grid-cols-1 sm:grid-cols-2 lg:grid-cols-3":"grid-cols-1 max-w-4xl mx-auto"}`}>
          {filtered.map(({g,rep})=>{
            const href=`/garages/${encodeURIComponent(g.slug||String(g.id))}`;
            const desc=directoryText(g.description);
            const location=[directoryText(g.city),directoryText(g.postalCode),g.country?countryName(g.country):""].filter(Boolean).join(" · ");
            const published=rep?.data;
            const rating=published?.averageRating;
            const count=published?.totalReviews??0;
            const hasRating=Boolean(!rep?.isError&&count>0&&rating!=null&&Number.isFinite(rating)&&rating>=1&&rating<=5);
            return <article key={g.id} data-garage-id={g.id} className="min-w-0 overflow-hidden rounded-2xl border border-[#DCE6EE] bg-white shadow-sm">
              <div className={`min-w-0 ${mode==="liste"?"flex gap-3 p-3":"flex flex-col"}`}>
                {g.coverUrl||g.logoUrl?<img src={(g.coverUrl||g.logoUrl)!} alt="" loading="lazy" className={mode==="liste"?"h-20 w-20 shrink-0 rounded-xl object-cover":"h-36 w-full object-cover"} onError={e=>{e.currentTarget.style.display="none";}}/>:<div aria-hidden="true" className={mode==="liste"?"grid h-20 w-20 shrink-0 place-items-center rounded-xl bg-[#EAF2F5] text-[#0B6B8F]":"grid h-24 place-items-center bg-[#EAF2F5] text-[#0B6B8F]"}><Building2 size={30}/></div>}
                <div className={`min-w-0 flex-1 text-center ${mode==="cartes"?"p-3":""}`}>
                  <p className="text-[11px] font-semibold text-[#0B6B8F]">Fiche publiée</p>
                  <h3 className="mt-1 break-words text-base font-black"><Link to={href}>{directoryText(g.name)||"Garage référencé"}</Link></h3>
                  {location&&<p className="mt-1 flex justify-center gap-1 text-xs text-slate-600"><MapPin size={13} className="shrink-0"/><span className="break-words">{location}</span></p>}
                  <p className="mt-2 flex items-center justify-center gap-1 text-xs font-semibold text-slate-700">
                    <Star size={15} className={hasRating?"shrink-0 fill-[#D4AF37] text-[#946b13]":"shrink-0 text-slate-400"}/>
                    {rep?.isError?"Avis indisponibles":rep?.isLoading||rep?.isPending?"Vérification des avis…":hasRating?`${rating!.toFixed(1)}/5 · ${count} avis publiés`:published?.totalReviews===0?"Aucun avis publié":"Avis indisponibles"}
                  </p>
                  {desc&&<p className="mt-2 line-clamp-2 break-words text-xs leading-relaxed text-slate-600">{desc}</p>}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 border-t border-[#E5E7EB] p-3"><Link to={href} className={secondary}>Voir la fiche <ArrowRight size={14} className="shrink-0"/></Link><Link to={`/garage/demande-devis?garage=${g.id}`} className={primary}>Devis <FileText size={14} className="shrink-0"/></Link></div>
            </article>;
          })}
        </div>
        {list.data&&total>pageSize&&<div className="mx-auto mt-4 flex max-w-md items-center justify-center gap-2 text-xs font-bold"><button type="button" className={secondary} disabled={page===0} onClick={()=>setPage(p=>Math.max(0,p-1))}>Précédent</button><span>Page {page+1} / {Math.ceil(total/pageSize)}</span><button type="button" className={secondary} disabled={(page+1)*pageSize>=total} onClick={()=>setPage(p=>p+1)}>Suivant</button></div>}
        <p className="mt-5 text-center text-xs text-slate-600">Les échanges et les demandes sont gérés sur MKA.P-MS.</p>
        <Link to="/aide#contact" className="mx-auto mt-2 flex w-fit items-center justify-center text-sm font-bold text-[#0B6B8F]">Besoin d’aide ?</Link>
      </section>
    </div>
  </main>;
}
