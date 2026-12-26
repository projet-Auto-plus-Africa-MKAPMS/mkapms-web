import { useMemo, useRef, useState, useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup, CircleMarker, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Link } from "react-router-dom";
import { Globe2, MapPin, LocateFixed, Search, ArrowRight, RefreshCw } from "lucide-react";
import { trpc } from "../lib/trpc";
import { lirePosition, margePosition } from "../lib/position";
import { WORLD_COUNTRIES, countryName } from "@shared/countries";
import { mapPosition, selectMapPoints, validMapPoint, type PublicMapPoint } from "@shared/platform-map-view";
import type { HomeProximity } from "@shared/home-proximity";

const CATEGORY_COLORS: Record<string, string> = {garage:"#9a711c",boutique:"#167650",entrepot:"#2563eb",siege:"#111827",agence:"#7c3aed",lavage:"#087a91",karting:"#a66310"};
const CATEGORY_LABELS: Record<string, string> = {garage:"Garage",boutique:"Boutique pièces",entrepot:"Entrepôt",siege:"Siège",agence:"Agence",lavage:"Lavage auto",karting:"Karting"};
function makeIcon(category:string) {
  const color=CATEGORY_COLORS[category]??"#485469";
  return L.divIcon({className:"",html:`<div style="width:24px;height:24px;border-radius:50%;background:${color};border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.3)"></div>`,iconSize:[24,24],iconAnchor:[12,12]});
}
const pointKey=(p:PublicMapPoint)=>`${p.category}-${p.id}`;
function serviceLink(category:string) {
  if(category==="garage")return {to:"/garages",label:"Trouver un garage"};
  if(category==="boutique")return {to:"/pieces",label:"Rechercher des pièces"};
  return null; // No invented point-specific public route for a physical site.
}
function FitView({points,position,selected}:{points:PublicMapPoint[];position:HomeProximity|null;selected:PublicMapPoint|null}) {
  const map=useMap();
  useEffect(()=>{
    if(selected){map.setView([selected.lat,selected.lng],12,{animate:false});return;}
    if(position){map.setView([position.latitude,position.longitude],8,{animate:false});return;}
    if(points.length===1){map.setView([points[0].lat,points[0].lng],10,{animate:false});return;}
    if(points.length>1){map.fitBounds(L.latLngBounds(points.map(p=>[p.lat,p.lng] as L.LatLngTuple)),{padding:[25,25],maxZoom:9,animate:false});return;}
    map.setView([20,0],2,{animate:false});
  },[map,points,position,selected]);
  return null;
}
export default function CarteMondiale() {
  const [category,setCategory]=useState("");
  const [country,setCountry]=useState("");
  const [search,setSearch]=useState("");
  const [position,setPosition]=useState<HomeProximity|null>(null);
  const [positionNotice,setPositionNotice]=useState("");
  const [locating,setLocating]=useState(false);
  const geoRequest=useRef(0);
  const [selectedKey,setSelectedKey]=useState("");
  const [tileError,setTileError]=useState(false);
  const [tileVersion,setTileVersion]=useState(0);
  const mapRef=useRef<HTMLDivElement>(null);
  const query=trpc.platformMap.publicMap.useQuery(undefined,{staleTime:60_000,retry:1});
  const all=useMemo(()=>(query.data??[]).filter(validMapPoint),[query.data]);
  const categories=useMemo(()=>[...new Set(all.map(p=>p.category))].sort(),[all]);
  const filtered=useMemo(()=>selectMapPoints(all,{category,country,search,position}),[all,category,country,search,position]);
  const points=useMemo(()=>filtered.map(x=>x.point),[filtered]);
  const selected=points.find(p=>pointKey(p)===selectedKey)??null;
  useEffect(()=>()=>{geoRequest.current++;},[]);
  const reset=()=>{geoRequest.current++;setLocating(false);setPosition(null);setPositionNotice("");setCategory("");setCountry("");setSearch("");setSelectedKey("");};
  async function locate(){
    const attempt=++geoRequest.current;
    setLocating(true);setPositionNotice("");setPosition(null);setSelectedKey("");
    try{
      const device=await lirePosition();
      if(attempt!==geoRequest.current)return;
      const approx=mapPosition(device.lat,device.lng,device.margeMetres);
      if(!approx){setPositionNotice("Position trop imprécise ou invalide. Choisissez un pays ou une ville.");return;}
      setPosition(approx);setPositionNotice(`Position de l’appareil ${margePosition(device)}, arrondie sur la carte. Distances indicatives à vol d’oiseau.`);
    }catch{if(attempt===geoRequest.current)setPositionNotice("Position refusée ou indisponible. Recherchez un pays, une ville ou un établissement.");}
    finally{if(attempt===geoRequest.current)setLocating(false);}
  }
  function focusPoint(p:PublicMapPoint) {
    setSelectedKey(pointKey(p));
    mapRef.current?.scrollIntoView({block:"start",behavior:"instant"});
  }
  return <main className="mx-auto max-w-7xl px-3 py-5 sm:px-6 sm:py-8" data-testid="platform-map">
    <header className="rounded-2xl bg-[#172f3e] p-5 text-white sm:p-7">
      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#f1d98c]"><Globe2 size={18}/> Réseau international</p>
      <h1 className="mt-2 text-2xl font-black sm:text-4xl">Carte mondiale MKA.P-MS</h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-100">Retrouvez les établissements réellement référencés. Recherchez un pays, une ville ou un service. Cette carte n’affiche ni itinéraire routier ni trafic en direct.</p>
    </header>
    <section className="my-4 rounded-2xl border border-slate-200 bg-white p-3 sm:p-4" aria-label="Recherche sur la carte">
      <div className="grid gap-3 md:grid-cols-3">
        <label className="min-w-0 text-sm font-bold text-slate-800">Nom ou ville<div className="mt-1 flex items-center gap-2 rounded-xl border border-slate-300 px-3"><Search size={16} className="shrink-0 text-slate-500"/><input aria-label="Nom ou ville" className="min-h-11 w-full min-w-0 bg-transparent font-normal outline-none" value={search} onChange={e=>{setSearch(e.target.value);setSelectedKey("");}} placeholder="Ex. Conakry"/></div></label>
        <label className="min-w-0 text-sm font-bold text-slate-800">Pays<select aria-label="Pays" className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-2 font-normal" value={country} onChange={e=>{setCountry(e.target.value);setSelectedKey("");}}><option value="">Tous les pays</option>{WORLD_COUNTRIES.map(c=><option key={c.code} value={c.code}>{c.name}</option>)}</select></label>
        <label className="min-w-0 text-sm font-bold text-slate-800">Type d’établissement<select aria-label="Type d’établissement" className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-2 font-normal" value={category} onChange={e=>{setCategory(e.target.value);setSelectedKey("");}}><option value="">Tous les types</option>{categories.map(c=><option key={c} value={c}>{CATEGORY_LABELS[c]??c}</option>)}</select></label>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#172f3e] px-3 text-sm font-bold text-white disabled:opacity-60" disabled={locating} onClick={locate}><LocateFixed size={18}/>{locating?"Localisation…":position?"Actualiser ma position":"Me localiser"}</button>
        <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 px-3 text-sm font-bold text-slate-700" onClick={reset}><RefreshCw size={16}/> Réinitialiser</button>
        {position&&<button type="button" className="min-h-11 px-2 text-sm font-bold text-slate-700 underline" onClick={()=>{geoRequest.current++;setPosition(null);setPositionNotice("");}}>Retirer ma position</button>}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-slate-600">La localisation est facultative. Les coordonnées arrondies sont utilisées dans cet écran, sans les enregistrer. L’affichage du fond de carte utilise OpenStreetMap.</p>
      {positionNotice&&<p role="status" className="mt-2 rounded-xl bg-slate-100 px-3 py-2 text-sm text-slate-800">{positionNotice}</p>}
    </section>
    {query.isLoading?<p role="status" className="rounded-xl bg-slate-100 p-4">Chargement du réseau…</p>:query.isError&&!query.data?<section role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-slate-800"><p>Impossible de charger les établissements. Aucune position n’est inventée.</p><button className="mt-2 min-h-11 font-bold underline" onClick={()=>query.refetch()}>Réessayer</button></section>:null}
    <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)]">
      <div ref={mapRef} className="min-w-0 scroll-mt-24">
        {tileError&&<p role="status" className="mb-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-slate-800">Fond de carte partiellement ou totalement indisponible. La liste reste consultable. <button className="min-h-9 font-bold underline" onClick={()=>{setTileError(false);setTileVersion(v=>v+1);}}>Recharger la carte</button></p>}
        <div className="relative isolate h-[clamp(280px,48vh,440px)] overflow-hidden rounded-2xl border border-slate-300 bg-slate-100 lg:h-[520px]" data-testid="platform-map-canvas">
          <MapContainer center={[20,0]} zoom={2} style={{height:"100%",width:"100%"}} scrollWheelZoom={false}>
            <TileLayer key={tileVersion} attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" eventHandlers={{tileerror:()=>setTileError(true)}}/>
            <FitView points={points} position={position} selected={selected}/>
            {position&&<CircleMarker center={[position.latitude,position.longitude]} radius={9} pathOptions={{color:"#fff",weight:3,fillColor:"#2563eb",fillOpacity:1}}><Popup>Votre position approximative</Popup></CircleMarker>}
            {points.map(pt=><Marker key={pointKey(pt)} position={[pt.lat,pt.lng]} icon={makeIcon(pt.category)} title={pt.name}><Popup><strong>{pt.name}</strong><p>{CATEGORY_LABELS[pt.category]??pt.category} · {[pt.city,countryName(pt.countryCode)].filter(Boolean).join(" · ")}</p></Popup></Marker>)}
          </MapContainer>
        </div>
      </div>
      <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-3 sm:p-4" aria-label="Établissements référencés">
        <h2 className="text-lg font-black text-[#172f3e]">Établissements référencés</h2>
        {!query.isLoading&&(!query.isError||query.data)&&<p className="mt-1 text-sm text-slate-600" role="status">{filtered.length} établissement(s){country?` · ${countryName(country)}`:""}</p>}
        {query.isError&&query.data&&<p className="mt-1 text-sm text-amber-800">Dernière liste chargée ; actualisation indisponible.</p>}
        {!query.isLoading&&!query.isError&&filtered.length===0&&<p className="mt-3 rounded-xl bg-slate-100 p-3 text-sm text-slate-700">Aucun établissement référencé pour cette recherche. Modifiez le pays, la ville ou le type de service.</p>}
        <div className="mt-3 grid gap-2 lg:max-h-[440px] lg:overflow-y-auto">
          {filtered.map(({point,distance})=>{
            const service=serviceLink(point.category);
            return <article key={pointKey(point)} data-map-point={pointKey(point)} className="min-w-0 rounded-xl border border-slate-200 p-3">
              <p className="text-[11px] font-bold uppercase tracking-wide text-[#87631a]">{CATEGORY_LABELS[point.category]??point.category}</p>
              <h3 className="break-words font-bold text-slate-900">{point.name}</h3>
              <p className="mt-1 flex items-start gap-1 text-sm text-slate-600"><MapPin size={15} className="shrink-0"/><span className="min-w-0 break-words">{[point.city,countryName(point.countryCode)].filter(Boolean).join(" · ")||"Localisation cartographique"}</span></p>
              {distance!==null&&<p className="mt-1 text-xs text-slate-600">Environ {Math.round(distance).toLocaleString("fr-FR")} km à vol d’oiseau</p>}
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" className="min-h-11 rounded-lg bg-slate-100 px-3 text-xs font-bold text-slate-800" onClick={()=>focusPoint(point)}>Voir sur la carte</button>
                {service&&<Link className="inline-flex min-h-11 items-center gap-1 px-2 text-xs font-bold text-[#86641b]" to={service.to}>{service.label}<ArrowRight size={14}/></Link>}
              </div>
            </article>;
          })}
        </div>
      </section>
    </div>
    <section className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4"><h2 className="font-bold text-[#172f3e]">Vous cherchez un véhicule ou un service ?</h2><p className="mt-1 text-sm text-slate-600">Les véhicules, locations et demandes d’assistance se recherchent directement dans leurs catalogues.</p><div className="mt-3 flex flex-wrap gap-2">{[["Acheter","/acheter"],["Louer","/louer"],["Garages","/garages"],["Dépannage","/depannage"]].map(([label,to])=><Link key={to} to={to} className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-800">{label}<ArrowRight size={14}/></Link>)}</div></section>
  </main>;
}
