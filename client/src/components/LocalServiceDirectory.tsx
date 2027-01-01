import {partsShopHref} from "@shared/parts-shop-public";
import {useState} from "react";
import {Link} from "react-router-dom";
import {MapPin, Navigation, Search, Wrench, Store, ArrowRight} from "lucide-react";
import {WORLD_COUNTRIES} from "@shared/countries";
import {trpc} from "../lib/trpc";
import {useCurrency} from "../lib/currency";
import {lirePosition, margePosition, type PositionAppareil} from "../lib/position";

/** A genuine local directory: one selected service, no generic interstitial, no invented distances. */
export default function LocalServiceDirectory({service}:{service:"garage"|"pieces"}) {
  const {country}=useCurrency();
  const garage=service==="garage";
  const [chosen,setChosen]=useState(country??"");
  const [city,setCity]=useState("");
  const [appliedCity,setAppliedCity]=useState("");
  const [position,setPosition]=useState<PositionAppareil|null>(null);
  const [radius,setRadius]=useState(50);
  const [locating,setLocating]=useState(false);
  const [geoError,setGeoError]=useState("");
  const enabled=!!chosen && (!!appliedCity || (garage && !!position));
  const nearby=trpc.proximity.nearby.useQuery({service,countryCode:chosen||undefined,city:appliedCity||undefined,latitude:garage?position?.lat:undefined,longitude:garage?position?.lng:undefined,radiusKm:radius,limit:60},{enabled});
  function searchCity(e:React.FormEvent){e.preventDefault();setPosition(null);setAppliedCity(city.trim());setGeoError("");}
  async function localiser(){setLocating(true);setGeoError("");try{const p=await lirePosition();setPosition(p);setAppliedCity("");setCity("");}catch{setGeoError("Position indisponible ou refusée. Vous pouvez rechercher directement par ville.");}finally{setLocating(false);}}
  const Icon=garage?Wrench:Store;
  return <main className="min-h-screen bg-[#f5f7fb] px-4 pb-20 pt-6 text-slate-900" data-testid={`local-directory-${service}`}>
    <div className="mx-auto max-w-5xl space-y-5">
      <header className="rounded-3xl bg-gradient-to-br from-slate-950 to-slate-700 p-6 text-center text-white"><Icon size={34} className="mx-auto text-amber-300"/><h1 className="mt-3 font-black" style={{fontSize:"clamp(24px,6vw,42px)"}}>{garage?"Garages près de moi":"Magasins de pièces près de moi"}</h1><p className="mx-auto mt-2 max-w-lg text-sm text-slate-200">{garage?"Trouvez un garage référencé par ville ou selon votre position.":"Recherchez les magasins référencés dans votre ville et votre pays."}</p></header>
      <form className="space-y-4 rounded-2xl bg-white p-4 shadow-sm" onSubmit={searchCity}>
        <label className="block text-sm font-bold">Pays<select aria-label="Pays de recherche locale" className="mt-1 w-full rounded-xl bg-slate-100 p-3" value={chosen} onChange={e=>{setChosen(e.target.value);setPosition(null);setAppliedCity("");}}><option value="">Sélectionner un pays</option>{WORLD_COUNTRIES.map(c=><option key={c.code} value={c.code}>{c.name}</option>)}</select></label>
        <div className="flex flex-wrap gap-2"><label className="min-w-0 flex-1 text-sm font-bold">Ville<input aria-label="Ville de recherche locale" value={city} placeholder="Votre ville" maxLength={120} className="mt-1 w-full rounded-xl bg-slate-100 p-3" onChange={e=>setCity(e.target.value)}/></label><button type="submit" disabled={!chosen||!city.trim()} className="self-end rounded-xl bg-[#0b2440] px-4 py-3 font-bold text-white disabled:opacity-40"><Search size={16} className="inline mr-1"/>Rechercher</button></div>
        {garage&&<div className="flex flex-wrap items-center gap-3"><button type="button" disabled={!chosen||locating} onClick={localiser} className="rounded-xl bg-emerald-50 px-4 py-3 font-bold text-emerald-800 disabled:opacity-40"><Navigation size={17} className="inline mr-1"/>{locating?"Localisation…":position?"Actualiser ma position":"Utiliser ma position"}</button>{position&&<label className="text-sm font-bold">Rayon <select aria-label="Rayon de recherche" value={radius} onChange={e=>setRadius(Number(e.target.value))} className="rounded-lg bg-slate-100 p-2">{[5,10,25,50,100,250].map(r=><option key={r} value={r}>{r} km</option>)}</select></label>}</div>}
        {position&&<p className="text-sm text-slate-600">Position de l’appareil estimée {margePosition(position)}. Les distances sont approximatives.</p>}{geoError&&<p role="alert" className="text-sm text-amber-800">{geoError}</p>}
      </form>
      {!enabled&&<p className="text-center text-sm text-slate-600">{garage?"Indiquez votre ville ou utilisez votre position pour obtenir uniquement des résultats locaux.":"Indiquez votre ville pour trouver les magasins locaux. Les distances ne sont pas calculées faute de coordonnées."}</p>}
      {enabled&&nearby.isLoading&&<p role="status" className="text-center">Recherche en cours…</p>}
      {enabled&&nearby.isError&&<p role="alert" className="rounded-xl bg-white p-4">La recherche locale est temporairement indisponible. <button className="font-bold underline" type="button" onClick={()=>void nearby.refetch()}>Réessayer</button></p>}
      {enabled&&nearby.data&&<section aria-label="Résultats de proximité"><h2 className="text-lg font-black">{nearby.data.results.length} résultat{nearby.data.results.length===1?"":"s"}</h2><p className="mt-1 text-sm text-slate-600">{nearby.data.explication}</p>{nearby.data.results.length===0&&nearby.data.mode!=="non_configure"&&<p className="mt-3 rounded-xl bg-white p-4">Aucun prestataire référencé ne correspond à ces critères.</p>}<div className="mt-4 grid gap-3 md:grid-cols-2">{nearby.data.results.map(p=><article key={p.id} className="space-y-2 rounded-2xl bg-white p-4 shadow-sm"><h3 className="font-black">{p.name}</h3><p className="text-sm text-slate-600"><MapPin size={15} className="inline mr-1"/>{[p.address,p.city,p.country].filter(Boolean).join(" · ")||"Adresse non renseignée"}</p>{p.distanceKm!=null&&<p className="font-bold text-emerald-800">{p.distanceKm} km environ</p>}{garage&&p.phone&&<a href={`tel:${p.phone}`} className="block text-sm font-bold text-sky-800">Appeler</a>}{garage&&<div className="flex flex-wrap gap-2"><Link to={`/garages/${p.id}`} className="rounded-lg bg-slate-100 px-3 py-2 text-sm font-bold">Voir le garage <ArrowRight size={14} className="inline"/></Link><Link to={`/garages?devis=1&garage=${p.id}`} className="rounded-lg bg-[#0b2440] px-3 py-2 text-sm font-bold text-white">Demander un devis</Link></div>}{!garage&&<Link to={partsShopHref(p.id)} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#0b2440] px-3 py-2 text-sm font-bold text-white">Voir le magasin<ArrowRight size={14}/></Link>}</article>)}</div></section>}
      <Link to={garage?"/garages?annuaire=1":"/pieces"} className="block text-center text-sm font-bold text-sky-800 underline">{garage?"Annuaire complet des garages":"Catalogue de pièces"}</Link>
    </div>
  </main>;
}
