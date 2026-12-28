import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowRight, BarChart3, CarFront, Check, Plus, Search, X } from "lucide-react";
import { trpc } from "../lib/trpc";
import { useCurrency } from "../lib/currency";
import { getMarketplaceAnnonceUrl } from "../lib/annonceUrl";
import { WORLD_COUNTRIES, countryName } from "@shared/countries";
import { comparableBestPrice, declaredPrice, displayedPrice, equipment, MAX_COMPARE, MISSING, publicVehicles, scalar, suggestedVehicles, toggleComparison, type CompareMode, type CompareVehicle, type PricePeriod } from "../lib/vehicleComparison";
import "./Comparateur.css";

const PER_PAGE = 24;
const periodLabels: Record<PricePeriod,string> = {achat:"Prix de vente",jour:"Tarif par jour",semaine:"Tarif par semaine",mois:"Tarif par mois"};
type Row = {label:string; value:(v:CompareVehicle)=>string; best?:(v:CompareVehicle)=>boolean};
function VehiclePhoto({v}:{v:CompareVehicle}) {
  const [failed,setFailed]=useState(false);
  return v.photoPrincipale&&!failed ? <img className="w-full aspect-[4/3] rounded-lg object-cover bg-slate-100" src={v.photoPrincipale} alt={v.titre} loading="lazy" decoding="async" onError={()=>setFailed(true)}/> :
    <div className="aspect-[4/3] rounded-lg bg-slate-100 grid content-center justify-items-center text-xs text-slate-600 gap-1 px-2 text-center"><CarFront size={24} aria-hidden="true"/>Photo non disponible</div>;
}
function Comparison({mode,country}:{mode:CompareMode;country:string}) {
  const [manual,setManual]=useState<CompareVehicle[]|null>(null);
  const [showAdd,setShowAdd]=useState(false);
  const [q,setQ]=useState("");
  const [search,setSearch]=useState("");
  const [offset,setOffset]=useState(0);
  const [period,setPeriod]=useState<PricePeriod>(mode==="location"?"jour":"achat");
  const initial=trpc.annonces.list.useQuery({type:mode,pays:country||undefined,limit:2,offset:0},{retry:false,refetchOnWindowFocus:true});
  const catalog=trpc.annonces.list.useQuery({type:mode,pays:country||undefined,q:search||undefined,limit:PER_PAGE,offset},{enabled:showAdd,retry:false});
  const suggested=suggestedVehicles(publicVehicles(initial.data?.items??[],mode,country));
  const selected=manual??suggested;
  const catalogVehicles=publicVehicles(catalog.data?.items??[],mode,country);
  const bestPrice=comparableBestPrice(selected,period);
  const allEquipment=[...new Set(selected.flatMap(equipment))].sort((a,b)=>a.localeCompare(b,"fr"));
  const catalogLink=(mode==="location"?"/louer":"/acheter")+(country?"?pays="+encodeURIComponent(country):"");
  const adjust=(v:CompareVehicle)=>setManual(previous=>toggleComparison(previous??suggested,v));
  const priceRows:Row[]=[{label:periodLabels[period],value:v=>displayedPrice(v,period),best:v=>bestPrice!==null&&declaredPrice(v,period)?.amount===bestPrice}];
  if(mode==="location") for(const p of (["jour","semaine","mois"] as const)) if(p!==period) priceRows.push({label:periodLabels[p],value:v=>displayedPrice(v,p)});
  const sections:{title:string;rows:Row[]}[]=[
    {title:"Prix & budget",rows:[...priceRows,{label:"Kilométrage",value:v=>scalar(v.kilometrage," km")},{label:"Consommation déclarée",value:v=>scalar(v.consommation)},{label:"Classe d’émission déclarée",value:v=>scalar(v.classeEmission)},{label:"Émissions CO₂",value:()=>MISSING}]},
    {title:"Caractéristiques déclarées",rows:[{label:"Année",value:v=>scalar(v.annee)},{label:"Carburant",value:v=>scalar(v.carburant)},{label:"Puissance",value:v=>scalar(v.puissanceCv," ch")},{label:"Boîte",value:v=>scalar(v.boite)},{label:"Places",value:v=>scalar(v.places)},{label:"Portes",value:v=>scalar(v.portes)},{label:"État",value:v=>scalar(v.etat)},{label:"Couleur",value:v=>scalar(v.couleur)},{label:"Localisation",value:v=>[v.ville,v.pays?countryName(v.pays)||v.pays:null].filter(Boolean).join(" · ")||MISSING}]},
    {title:"Équipements déclarés",rows:[...(allEquipment.length?allEquipment.map(label=>({label,value:(v:CompareVehicle)=>equipment(v).includes(label)?"Déclaré":MISSING})): [{label:"Équipements",value:()=>MISSING}])]},
    {title:"Synthèse des informations",rows:[{label:"Équipements renseignés",value:v=>equipment(v).length?String(equipment(v).length):MISSING},{label:"Note vérifiée",value:()=>MISSING}]},
  ];
  return <section className="space-y-4 min-w-0" aria-label="Comparaison des annonces">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div><h2 className="text-lg font-extrabold text-slate-900">Votre sélection ({selected.length}/{MAX_COMPARE})</h2>
      <p className="text-sm text-slate-600">{manual===null&&selected.length?"Suggestions issues des annonces publiées, modifiables.": "Ajoutez ou retirez les véhicules à comparer."}</p></div>
      <button type="button" className="compare-primary" onClick={()=>setShowAdd(v=>!v)} disabled={selected.length>=MAX_COMPARE} aria-expanded={showAdd}><Plus size={18} aria-hidden="true"/>Ajouter</button>
    </div>
    {initial.isPending&&manual===null&&<p role="status" className="compare-panel">Chargement des annonces…</p>}
    {initial.isError&&manual===null&&<div role="alert" className="compare-panel"><p>Impossible de charger les suggestions.</p><button className="compare-link" onClick={()=>initial.refetch()}>Réessayer</button></div>}
    {initial.isSuccess&&selected.length===0&&<div className="compare-panel"><p>{manual===null?"Aucune annonce publiée trouvée pour ce pays et cet univers.":"Votre sélection est vide."}</p><Link className="compare-link" to={catalogLink}>Explorer le catalogue <ArrowRight size={16}/></Link></div>}
    {showAdd&&<section aria-label="Ajouter un véhicule" className="compare-panel space-y-3">
      <form className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();setOffset(0);setSearch(q.trim());}}>
        <label className="block flex-1 min-w-[130px]"><span className="text-xs font-bold">Marque ou modèle</span><input className="compare-field" value={q} onChange={e=>setQ(e.target.value)} placeholder="Rechercher une annonce"/></label>
        <button className="compare-primary self-end" type="submit"><Search size={16}/>Rechercher</button>
        <button className="compare-secondary self-end" type="button" onClick={()=>setShowAdd(false)} aria-label="Fermer la recherche"><X size={18}/></button>
      </form>
      {catalog.isPending&&<p role="status">Recherche…</p>}
      {catalog.isError&&<p role="alert">Catalogue indisponible. <button className="compare-link" onClick={()=>catalog.refetch()}>Réessayer</button></p>}
      {catalog.isSuccess&&<><p className="text-xs text-slate-600">{catalog.data.total} annonce(s) publiée(s) dans cette recherche</p>
        <div className="grid gap-2 sm:grid-cols-2">{catalogVehicles.map(v=>{const added=selected.some(s=>s.id===v.id);return <button key={v.id} type="button" disabled={!added&&MAX_COMPARE<=selected.length} onClick={()=>adjust(v)} aria-pressed={added} className="min-w-0 rounded-xl border border-slate-200 bg-white p-2 flex items-center gap-3 text-left hover:border-blue-700 disabled:opacity-50"><div className="w-16 shrink-0"><VehiclePhoto v={v}/></div><div className="min-w-0 flex-1"><strong className="block break-words text-sm text-slate-900">{v.titre}</strong><span className="text-xs text-slate-600">{displayedPrice(v,period)}</span></div>{added?<Check size={18} className="shrink-0 text-emerald-700"/>:<Plus size={18} className="shrink-0 text-blue-800"/>}</button>})}</div>
        {!catalogVehicles.length&&<p>Aucun résultat pour cette recherche.</p>}
        <div className="flex justify-between gap-2"><button type="button" className="compare-secondary" disabled={offset===0} onClick={()=>setOffset(o=>Math.max(0,o-PER_PAGE))}>Précédent</button><button type="button" className="compare-secondary" disabled={catalog.data.total<=offset+PER_PAGE} onClick={()=>setOffset(o=>o+PER_PAGE)}>Suivant</button></div>
      </>}
    </section>}
    {selected.length>0&&<>
      {mode==="location"&&<label className="block max-w-xs text-sm font-bold">Période de comparaison<select className="compare-field" value={period} onChange={e=>setPeriod(e.target.value as PricePeriod)}><option value="jour">Par jour</option><option value="semaine">Par semaine</option><option value="mois">Par mois</option></select></label>}
      <p className="text-xs text-slate-600" id="compare-help">{selected.length===1?"Ajoutez un deuxième véhicule pour comparer.":"Sur petit écran, faites défiler le tableau horizontalement."} Les prix sont dans leur devise d’origine. Aucun classement entre devises ou périodes différentes.</p>
      <div className="compare-scroll" role="region" aria-label="Tableau comparatif" aria-describedby="compare-help" tabIndex={0}>
        <table className="compare-table" style={{minWidth:116+selected.length*168}}>
          <caption className="sr-only">Comparaison des caractéristiques et prix déclarés</caption>
          <thead><tr><th scope="col" className="compare-sticky align-top text-left"><span className="text-sm font-bold">Véhicules</span><p className="text-xs font-normal text-slate-600">Côte à côte</p></th>{selected.map(v=><th key={v.id} scope="col" className="align-top text-left min-w-[168px]"><VehiclePhoto v={v}/><div className="mt-2 text-sm font-bold break-words">{v.titre}</div><p className="mt-1 text-sm font-extrabold text-blue-900">{displayedPrice(v,period)}</p><Link to={getMarketplaceAnnonceUrl(v)} className="compare-link mt-2">Voir la fiche <ArrowRight size={14}/></Link><button type="button" onClick={()=>adjust(v)} className="compare-secondary mt-1 w-full text-xs" aria-label={"Retirer "+v.titre}><X size={15}/>Retirer</button></th>)}</tr></thead>
          {sections.map(section=><tbody key={section.title}><tr><th colSpan={selected.length+1} className="compare-section text-left">{section.title}</th></tr>{section.rows.map(row=><tr key={row.label}><th scope="row" className="compare-sticky text-left">{row.label}</th>{selected.map(v=><td key={v.id} className={row.best?.(v)?"font-bold text-emerald-800":""}>{row.value(v)}</td>)}</tr>)}</tbody>)}
        </table>
      </div>
      <p className="text-sm text-slate-600">Les caractéristiques et prix proviennent des annonces. « Non renseigné » ne signifie pas absent. La fiche du véhicule permet de consulter les détails, les favoris et le contact selon les options du vendeur. En location, les dates et conditions restent à confirmer.</p>
    </>}
    <Link to={catalogLink} className="compare-link">Voir toutes les annonces de {mode==="location"?"location":"vente"} <ArrowRight size={16}/></Link>
  </section>;
}
export default function Comparateur({forceMode}:{forceMode?:CompareMode}={}) {
  const {pathname}=useLocation();
  const mode=forceMode??(pathname.startsWith("/louer/")?"location":"vente");
  const {country}=useCurrency();
  const [countryChoice,setCountryChoice]=useState<string|null>(null);
  const effectiveCountry=countryChoice??(WORLD_COUNTRIES.some(c=>c.code===country)?country!:"");
  return <main className="mx-auto max-w-6xl min-w-0 px-3 sm:px-5 pb-24 pt-4 space-y-4">
    <header className="rounded-2xl bg-gradient-to-br from-slate-950 to-blue-900 px-4 py-6 sm:py-8 text-center text-white">
      <BarChart3 size={28} className="mx-auto text-amber-300" aria-hidden="true"/>
      <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold">Comparateur {mode==="location"?"de location":"de véhicules"}</h1>
      <p className="mt-2 text-sm text-slate-200">Comparez jusqu’à quatre annonces publiées, côte à côte.</p>
      <nav className="mt-4 flex flex-wrap justify-center gap-2" aria-label="Univers du comparateur">
        <Link aria-current={mode==="vente"?"page":undefined} className={mode==="vente"?"compare-primary":"compare-hero-link"} to="/comparateur">Achat</Link>
        <Link aria-current={mode==="location"?"page":undefined} className={mode==="location"?"compare-primary":"compare-hero-link"} to="/louer/comparateur">Location</Link>
      </nav>
    </header>
    <label className="block max-w-xs font-bold text-sm">Pays des annonces<select className="compare-field" value={effectiveCountry} onChange={e=>setCountryChoice(e.target.value)}><option value="">Tous les pays</option>{WORLD_COUNTRIES.map(c=><option key={c.code} value={c.code}>{countryName(c.code)||c.code}</option>)}</select></label>
    <Comparison key={mode+":"+effectiveCountry} mode={mode} country={effectiveCountry}/>
  </main>;
}

