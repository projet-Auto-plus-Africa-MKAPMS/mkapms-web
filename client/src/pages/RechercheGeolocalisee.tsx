import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Bike, Building2, Car, ChevronDown, Globe2, Loader2, MapPin, Navigation, Search, ShieldCheck, Truck, Wrench, ArrowRight, Package } from "lucide-react";
import MetaSEO from "../components/MetaSEO";
import { MarketCityField } from "../components/MarketCityField";
import VehicleCard, { type VehicleCardData } from "../components/VehicleCard";
import { trpc } from "../lib/trpc";
import { useCurrency } from "../lib/currency";
import { canShowNearbyVehicles, nearbyDistanceMatches } from "@shared/search-service-destinations";
import { WORLD_COUNTRIES, countryName } from "@shared/countries";

const RAYONS = [5, 10, 25, 50, 100, 250];
const TYPES_RECHERCHE = [
  { label: "Véhicules", icon: Car },
  { label: "Motos", icon: Bike },
  { label: "Utilitaires", icon: Truck },
  { label: "Location", icon: Building2 },
  { label: "Garages", icon: Wrench },
] as const;

function distanceKm(a: { latitude: number; longitude: number }, latitude: unknown, longitude: unknown): number | null {
  if (latitude == null || longitude == null || latitude === "" || longitude === "") return null;
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat)>90 || Math.abs(lng)>180) return null;
  const radians = (value: number) => value * Math.PI / 180;
  const dLat = radians(lat - a.latitude);
  const dLng = radians(lng - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(radians(a.latitude)) * Math.cos(radians(lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)) * 10) / 10;
}

export default function RechercheGeolocalisee() {
  const { selectedCountry: preferredCountry, setCountry } = useCurrency();
  const [params, setParams] = useSearchParams();
  const [position, setPosition] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState("");
  const [rayon, setRayon] = useState(50);
  const [showRayons, setShowRayons] = useState(false);
  const [typeActif, setTypeActif] = useState<(typeof TYPES_RECHERCHE)[number]["label"]>(() => params.get("type") === "location" ? "Location" : "Véhicules");
  useEffect(() => {
    const type = params.get("type");
    if (type === "location") setTypeActif("Location");
    else if (type === "vente") setTypeActif("Véhicules");
  }, [params]);
  const [query, setQuery] = useState("");
  const [ville, setVille] = useState("");
  const explicitCountry = params.get("pays") === "monde" ? "" : params.get("pays") || preferredCountry || "";
  const initialCountry = WORLD_COUNTRIES.some(c=>c.code===explicitCountry) ? explicitCountry : "";
  const [selectedCountry, setSelectedCountry] = useState(initialCountry);
  const [applied, setApplied] = useState({ query: "", ville: "", country: initialCountry });
  const cityFacets = trpc.annonces.facettes.useQuery({pays:selectedCountry||undefined}, {enabled:Boolean(selectedCountry),staleTime:5*60*1000});
  function choisirPays(next: string) {
    if (selectedCountry && next !== selectedCountry) setVille("");
    if (next !== selectedCountry) setPosition(null);
    setSelectedCountry(next);
  }

  const localReady = canShowNearbyVehicles(position, applied.ville, applied.country);
  const annonces = trpc.annonces.list.useQuery({
    type: typeActif === "Location" ? "location" : "vente",
    q: applied.query.trim() || undefined,
    ville: applied.ville.trim() || undefined,
    villeExacte: Boolean(applied.ville.trim()),
    pays: applied.country || undefined,
    famille: typeActif === "Motos" ? "moto" : undefined,
    categorie: typeActif === "Utilitaires" ? "utilitaire" : undefined,
    limit: 100,
  }, { enabled: typeActif !== "Garages" && localReady });

  const resultats = useMemo(() => {
    if (!localReady) return [];
    return (annonces.data?.items ?? [])
      .map((annonce) => ({ annonce, distance: position ? distanceKm(position, annonce.latitude, annonce.longitude) : null }))
      .filter(({ distance }) => nearbyDistanceMatches(Boolean(position), distance, rayon))
      .sort((a, b) => a.distance === null ? 1 : b.distance === null ? -1 : a.distance - b.distance);
  }, [annonces.data?.items, position, rayon, localReady]);

  function localiser() {
    if (!navigator.geolocation) {
      setGeoError("La géolocalisation n’est pas disponible sur cet appareil. Recherchez par ville.");
      return;
    }
    setLocating(true);
    setGeoError("");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setPosition({ latitude: coords.latitude, longitude: coords.longitude });
        setApplied({ query: query.trim(), ville: "", country: selectedCountry || "" });
        setLocating(false);
      },
      () => {
        setGeoError("Position refusée ou indisponible. Vous pouvez toujours rechercher par ville.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  }

  const title = typeActif === "Location" ? "Véhicule à louer autour de moi" : typeActif === "Garages" ? "Garage automobile près de moi" : typeActif === "Motos" ? "Moto à acheter autour de moi" : typeActif === "Utilitaires" ? "Utilitaire à acheter autour de moi" : "Véhicule à acheter autour de moi";
  const catalogue = typeActif === "Location" ? "/louer" : typeActif === "Motos" ? "/acheter/moto" : typeActif === "Utilitaires" ? "/acheter/utilitaires" : "/acheter";
  const catalogueHref = catalogue + "?pays=" + encodeURIComponent(applied.country||"monde");
  function rechercher() {
    if (selectedCountry !== (preferredCountry||"")) setCountry(selectedCountry);
    // Recherche explicite par commune : quitter le mode rayon, y compris
    // lorsque certaines annonces de la commune ne fournissent pas de coordonnées.
    if (ville.trim()) setPosition(null);
    setApplied({ query: query.trim(), ville: ville.trim(), country: selectedCountry });
  }

  return (
    <div className="min-h-screen bg-[#F6F4EF] pb-8 text-[#0A1630]" data-testid="nearby-page">
      <MetaSEO title={title} description="Recherchez les annonces publiées par ville, pays ou selon votre position autorisée." url="/recherche" />

      <section className="relative isolate overflow-hidden bg-[#07111F] px-4 pb-12 pt-6 text-white sm:px-8 sm:pb-16 sm:pt-10" data-testid="nearby-hero" style={{paddingTop:"clamp(16px,3vw,40px)",paddingBottom:"clamp(30px,5vw,64px)",paddingInline:"clamp(12px,3vw,32px)",minHeight:0}}>
        <img src="/hero/car_hero_2.jpg" alt="" className="absolute inset-0 -z-20 h-full w-full object-cover opacity-35" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#050B14] via-[#07111F]/90 to-[#07111F]/45" />
        <div className="mx-auto flex max-w-4xl flex-col items-center text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold backdrop-blur" style={{fontSize:"11px",lineHeight:1.3,padding:"5px 10px"}}><Navigation className="h-4 w-4 text-[#E2B82D]" style={{width:14,height:14}} /> Recherche locale mondiale</span>
          <h1 className="mt-3 max-w-3xl font-black leading-tight tracking-tight" style={{fontSize:"clamp(22px,4.5vw,48px)",lineHeight:1.16,marginTop:8,maxWidth:720}}>{title}</h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/85 sm:text-base" style={{fontSize:"clamp(13px,1.2vw,16px)",lineHeight:1.4,marginTop:8,maxWidth:560}}>Choisissez un pays et une ville ou utilisez votre position pour retrouver les annonces publiées près de vous.</p>
        </div>
      </section>

      <main className="relative z-10 mx-auto -mt-6 max-w-6xl px-3 sm:px-6">
        <section className="rounded-2xl border border-black/5 bg-white p-3 shadow-[0_12px_35px_rgba(15,23,42,.12)] sm:p-5" aria-label="Recherche locale internationale">
          <form onSubmit={event=>{event.preventDefault();rechercher();}} className="grid items-start gap-3 md:grid-cols-[1fr_1fr_1fr]">
            <label className="min-w-0 text-xs font-semibold text-slate-700">Marque, modèle ou mot-clé<span className="mt-1 flex min-h-11 items-center gap-2 rounded-lg border border-slate-300 px-3"><Search className="h-4 w-4 shrink-0 text-slate-500"/><input value={query} onChange={(e)=>setQuery(e.target.value)} className="min-w-0 flex-1 bg-transparent text-sm outline-none" placeholder="Marque, modèle ou mot-clé" /></span></label>
            <label className="min-w-0 text-xs font-semibold text-slate-700">Pays<span className="mt-1 flex min-h-11 items-center gap-2 rounded-lg border border-slate-300 px-3"><Globe2 className="h-4 w-4 shrink-0 text-slate-500"/><select value={selectedCountry} onChange={(event)=>choisirPays(event.target.value)} className="min-w-0 flex-1 bg-transparent text-sm outline-none" aria-label="Pays des annonces"><option value="">Toutes les destinations</option>{WORLD_COUNTRIES.map(item=><option key={item.code} value={item.code}>{item.flag} {item.name}</option>)}</select></span></label>
            <MarketCityField country={selectedCountry} value={ville} onChange={setVille} cities={cityFacets.data?.villes??[]} loading={cityFacets.isLoading} error={cityFacets.isError}/>
            <p className="text-xs leading-relaxed text-slate-600 md:col-span-2">Pour une recherche locale sans GPS, choisissez votre pays et votre ville. Sans zone, vous pouvez parcourir le catalogue mondial.</p>
            <button type="submit" className="min-h-11 rounded-xl bg-[#D9B323] px-5 text-sm font-black text-[#111] shadow-sm">Rechercher</button>
          </form>
          <div className="mt-4 flex flex-col gap-3 border-t border-black/5 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <button type="button" onClick={localiser} disabled={locating} className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-emerald-50 px-4 text-sm font-black text-emerald-700 ring-1 ring-emerald-200 disabled:opacity-60">{locating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Navigation className="h-4 w-4" />}{position ? "Position détectée" : "Utiliser ma position"}</button>
            <div className="relative">
              <button type="button" onClick={() => setShowRayons((open) => !open)} aria-expanded={showRayons} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-black/10 px-4 text-sm font-bold sm:w-auto">Rayon : {rayon} km <ChevronDown className="h-4 w-4" /></button>
              {showRayons && <div className="absolute right-0 top-full z-30 mt-2 grid w-full grid-cols-3 gap-1 rounded-2xl border border-black/10 bg-white p-2 shadow-xl sm:w-64">{RAYONS.map((r) => <button type="button" key={r} onClick={() => { setRayon(r); setShowRayons(false); }} className={`rounded-xl px-2 py-2 text-xs font-bold ${rayon === r ? "bg-[#D4AF37] text-[#111]" : "hover:bg-black/5"}`}>{r} km</button>)}</div>}
            </div>
          </div>
          {position && <div className="mt-3 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">Le rayon GPS ne comprend que les annonces munies de coordonnées. Pour retrouver aussi celles dont seule la ville est connue, renseignez la ville et le pays puis sélectionnez Rechercher. <button type="button" className="font-bold underline" onClick={()=>{setPosition(null);setApplied(a=>({...a,ville:""}));}}>Passer à la recherche par ville</button></div>}
          {geoError && <p className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">{geoError}</p>}
        </section>

        <nav className="mt-4 flex flex-wrap justify-center gap-2 pb-2" aria-label="Type de recherche">{TYPES_RECHERCHE.map(({ label, icon: Icon }) => <button type="button" key={label} aria-pressed={typeActif===label} onClick={() => { setTypeActif(label); setParams(label === "Location" ? {type: "location"} : label === "Véhicules" ? {type: "vente"} : {}, {replace: true}); }} className={`flex min-h-11 items-center justify-center gap-1.5 rounded-full px-3 text-xs sm:px-4 sm:text-sm font-bold transition ${typeActif === label ? "bg-[#0A1630] text-white shadow-lg" : "border border-black/10 bg-white text-black/60"}`}><Icon className="h-4 w-4" />{label}</button>)}</nav>

        {typeActif === "Garages" ? (
          <section className="mt-6 overflow-hidden rounded-[28px] bg-[#0A1630] p-6 text-white sm:p-10"><Wrench className="h-9 w-9 text-[#D4AF37]" /><h2 className="mt-4 text-2xl font-black">Ateliers et professionnels près de vous</h2><p className="mt-2 max-w-2xl text-white/65">Accédez à l’annuaire local réel, avec distance lorsque le professionnel a renseigné ses coordonnées.</p><Link to="/garages?proximite=1" className="mt-6 inline-flex rounded-xl bg-[#D4AF37] px-5 py-3 text-sm font-black text-[#111]">Rechercher un garage</Link></section>
        ) : (
          <section className="mt-7">
            <div className="flex flex-col gap-2 text-center lg:flex-row lg:items-end lg:justify-between lg:text-left"><div><p className="text-xs font-black uppercase tracking-[.14em] text-[#9A7400]">{applied.country ? `Stock publié · ${countryName(applied.country)}` : "Stock publié mondial"}</p><h2 className="mt-1 text-xl font-black sm:text-2xl">{!localReady ? "Choisissez votre zone de recherche" : annonces.isLoading ? "Recherche en cours…" : annonces.isError ? "Recherche indisponible" : `${resultats.length} annonce${resultats.length === 1 ? "" : "s"} disponible${resultats.length === 1 ? "" : "s"}`}</h2></div><p className="text-xs text-black/45">{position ? "Seules les annonces localisées dans le rayon choisi sont affichées." : "Indiquez une ville ou utilisez votre position pour rechercher à proximité."}</p></div>
            {!localReady ? <div className="mt-6 rounded-[28px] border border-black/5 bg-white p-8 text-center"><MapPin className="mx-auto h-10 w-10 text-[#D4AF37]" /><h3 className="mt-3 text-lg font-black">Où souhaitez-vous rechercher ?</h3><p className="mt-2 text-sm text-black/60">Indiquez votre ville et votre pays, ou utilisez votre position. Aucun résultat éloigné n’est présenté comme une annonce à proximité.</p><Link to={catalogueHref} className="mt-4 inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-4 text-sm font-bold">Parcourir le catalogue sans proximité <ArrowRight className="ml-2 h-4 w-4"/></Link></div> : annonces.isLoading ? <div className="mt-6 flex min-h-48 items-center justify-center rounded-3xl bg-white"><Loader2 className="h-7 w-7 animate-spin text-[#D4AF37]" /></div> : annonces.isError ? <div role="status" className="mt-6 rounded-2xl bg-white p-5 text-center"><p className="font-bold">Recherche momentanément indisponible</p><button type="button" className="mt-3 min-h-11 rounded-lg border px-4 text-sm font-semibold" onClick={()=>void annonces.refetch()}>Réessayer</button></div> : resultats.length ? <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{resultats.map(({ annonce, distance }) => {
              const vehicle: VehicleCardData = { ...annonce, createdAt: annonce.createdAt ? new Date(annonce.createdAt).toISOString() : null };
              return <div key={annonce.id} className="relative min-w-0"><VehicleCard v={vehicle} compact />{distance !== null && <span className="absolute right-3 top-3 z-10 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-black text-[#0A1630] shadow"><MapPin className="mr-1 inline h-3 w-3 text-[#D4AF37]" />{distance} km</span>}</div>;
            })}</div> : <div className="mt-6 rounded-[28px] border border-black/5 bg-white p-8 text-center shadow-sm"><Car className="mx-auto h-10 w-10 text-[#D4AF37]" /><h3 className="mt-4 text-lg font-black">Aucune annonce pour ces critères</h3><p className="mt-2 text-sm text-black/50">Élargissez le rayon, changez de ville ou consultez le catalogue correspondant.</p><Link to={catalogueHref} className="mt-5 inline-flex rounded-xl bg-[#0A1630] px-5 py-3 text-sm font-black text-white">{typeActif === "Location" ? "Voir les offres de location" : "Voir les véhicules à vendre"}</Link></div>}
          </section>
        )}

        <section className="mt-10 grid gap-4 rounded-[28px] border border-black/5 bg-white p-6 sm:grid-cols-3 sm:p-8"><div><ShieldCheck className="h-6 w-6 text-emerald-600" /><h3 className="mt-3 font-black">Annonces réelles</h3><p className="mt-1 text-sm text-black/50">Aucun véhicule fictif n’est ajouté aux résultats.</p></div><div><Navigation className="h-6 w-6 text-[#D4AF37]" /><h3 className="mt-3 font-black">Distance vérifiée</h3><p className="mt-1 text-sm text-black/50">Une distance n’est affichée que lorsqu’elle peut être calculée.</p></div><div><Car className="h-6 w-6 text-blue-600" /><h3 className="mt-3 font-black">Tout l’écosystème</h3><p className="mt-1 text-sm text-black/50">Vente, location, motos, utilitaires et garages au même endroit.</p></div></section>
        <section data-testid="nearby-services-footer" aria-label="Autres services MKA.P-MS" className="mt-6 rounded-2xl bg-[#102940] p-4 text-white sm:p-6">
          <h2 className="text-center text-lg font-black text-[#F2D16A]">Explorez les services MKA.P-MS</h2>
          <p className="mx-auto mt-2 max-w-xl text-center text-sm text-white/80">Retrouvez les univers automobiles et les établissements référencés selon votre destination.</p>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {([["Acheter","/acheter",Car],["Louer","/louer",Building2],["Garages","/garages",Wrench],["Pièces automobiles","/pieces",Package],["Carte mondiale","/carte",Globe2],["Tous les services","/services",Navigation ]] as const).map(([label,href,ServiceIcon])=><Link key={href} to={href} className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/20 px-2 py-2 text-center text-xs font-bold hover:bg-white/10 sm:text-sm"><ServiceIcon className="h-4 w-4 shrink-0 text-[#F2D16A]"/>{label}</Link>)}
          </div>
        </section>
      </main>
    </div>
  );
}
