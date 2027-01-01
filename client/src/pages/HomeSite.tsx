import { MarketCityField } from "../components/MarketCityField";
import { DestinationFirstVisit } from "../components/DestinationFirstVisit";
import {PublicPartnerInvitation} from "../components/PublicPartnerInvitation";
/**
 * MKA.P-MS — Landing page mkapms.site
 * Portail International Mondial
 * Même DB · Même Core Engine · Orientation mondiale
 */
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { getMarketplaceAnnonceUrl } from "../lib/annonceUrl";
import {
  Globe, MapPin, Languages, CreditCard, ChevronRight,
  Search, Shield, Award, Headphones, CheckCircle,
  Car, Wrench, KeyRound, Tag, ArrowRight, Star,
  Building2, Truck, Zap, Package, Navigation,
} from "lucide-react";
import { trpc } from "../lib/trpc";
import { useCurrency } from "../lib/currency";
import { useAuth } from "../lib/auth";
import { lirePosition } from "../lib/position";
import { WORLD_COUNTRIES, countryName } from "@shared/countries";
import { CURRENCIES } from "@shared/currency";
import { approximateHomePosition, homeDistanceKm, type HomeProximity } from "@shared/home-proximity";
import MarketplaceFooter from "../components/MarketplaceFooter";

/* Destinations suggérées : raccourcis de recherche, pas une liste de pays
 * commercialement actifs. Le registre Country OS fournit la configuration réelle. */
const FEATURED_COUNTRIES = ["GN","FR","SN","CI","MA","DZ","TN","GB","DE","US","CN","AE"];

/* ── RÉGIONS ── */
const REGIONS = [
  { name: "Afrique de l’Ouest", icon: "🌍", to: "/expansion/phase-afrique-ouest" },
  { name: "Afrique centrale", icon: "🌍", to: "/expansion/phase-afrique-centrale" },
  { name: "Afrique de l’Est", icon: "🌍", to: "/expansion/phase-afrique-est" },
  { name: "Afrique du Nord", icon: "🌍", to: "/expansion/phase-afrique-nord" },
  { name: "Europe", icon: "🌍", to: "/expansion/phase-europe" },
  { name: "Moyen-Orient", icon: "🌏", to: "/expansion/phase-moyen-orient" },
  { name: "Amérique du Nord", icon: "🌎", to: "/expansion/phase-amerique-nord" },
  { name: "Amérique latine", icon: "🌎", to: "/expansion/phase-amerique-latine" },
  { name: "Asie", icon: "🌏", to: "/expansion/phase-asie" },
  { name: "Océanie", icon: "🌏", to: "/expansion/phase-oceanie" },
];

/* ── SERVICES MONDIAUX ── */
const WORLD_SERVICES = [
  { icon: Car, label: "Acheter", sub: "Catalogue publié", to: "/acheter", color: "bg-[#D4AF37]" },
  { icon: Tag, label: "Vendre", sub: "À l'international", to: "/vendre", color: "bg-[#111]" },
  { icon: KeyRound, label: "Louer", sub: "Offres selon destination", to: "/louer", color: "bg-blue-700" },
  { icon: Wrench, label: "Réparer", sub: "Ateliers et annuaires", to: "/garages", color: "bg-emerald-700" },
  { icon: Truck, label: "Livraison", sub: "Transport de véhicules", to: "/livraison-vehicule", color: "bg-orange-600" },
  { icon: Building2, label: "Pros", sub: "B2B international", to: "/espace-pro", color: "bg-purple-700" },
  { icon: Wrench, label: "Mécanicien à domicile", sub: "Intervention sur place", to: "/mecanicien-domicile", color: "bg-emerald-700" },
  { icon: Package, label: "Pièces", sub: "Catalogue automobile", to: "/pieces", color: "bg-blue-800" },
  { icon: Shield, label: "Contrôle technique", sub: "Trouver un centre", to: "/garage/controle-technique", color: "bg-emerald-700" },
  { icon: CreditCard, label: "Finance+", sub: "Étudier les solutions", to: "/finance", color: "bg-[#111]" },
  { icon: Truck, label: "Dépannage", sub: "Demander une assistance", to: "/depannage", color: "bg-orange-600" },
  { icon: Globe, label: "Tous les services", sub: "Explorer les parcours", to: "/services", color: "bg-purple-700" },
];

type Zone = {pays:string;ville:string;postal:string;proximite?:HomeProximity};
const validCountry=(value?:string|null)=>WORLD_COUNTRIES.some(c=>c.code===value)?value!:"";
const normalise=(value?:string|null)=>(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[\s\p{P}]+/gu," ").trim();
const zoneLabel=(z:Zone)=>[z.proximite?`Position approximative · rayon ${z.proximite.radiusKm} km`:z.ville,z.postal,z.pays?countryName(z.pays):""].filter(Boolean).join(" · ")||"Toutes les destinations";
const catalogueHref=(z:Zone,type:"vente"|"location"="vente")=>{
  const p=new URLSearchParams({resultats:"1",type,pays:z.pays||"monde"});
  if(z.ville){p.set("ville",z.ville);p.set("villeExacte","1");}
  if(z.postal)p.set("codePostal",z.postal);
  return `/acheter?${p.toString()}`;
};

export default function HomeSite() {
  const { selectedCountry, setCountry } = useCurrency();
  const {user}=useAuth();
  const profileCountry=validCountry(user?.country);
  const profileCity=(user?.city||"").trim();
  const paysChoisi=validCountry(selectedCountry);
  // Comme sur l’accueil principal, seul le choix explicite détermine le pays.
  const fallback:Zone={pays:paysChoisi,ville:"",postal:""};
  const [manualZone,setManualZone]=useState<Zone|null>(null);
  const zone=manualZone??fallback;
  const [ville,setVille]=useState(zone.ville);
  const [postal,setPostal]=useState(zone.postal);
  const [gpsMessage,setGpsMessage]=useState("");
  const [locating,setLocating]=useState(false);
  const requestId=useRef(0);
  const previousCountry=useRef(selectedCountry);
  const previousUser=useRef(user?.id);
  useEffect(()=>()=>{requestId.current++;},[]);
  useEffect(()=>{
    if(previousCountry.current!==selectedCountry){
      previousCountry.current=selectedCountry;requestId.current++;setLocating(false);setGpsMessage("");
      setManualZone(previous=>previous?.pays===paysChoisi?previous:null);
    }
  },[selectedCountry,paysChoisi]);
  useEffect(()=>{
    if(previousUser.current!==user?.id){previousUser.current=user?.id;requestId.current++;setLocating(false);setGpsMessage("");setManualZone(previous=>previous?.proximite?null:previous);}
  },[user?.id]);
  useEffect(()=>{setVille(zone.ville);setPostal(zone.postal);},[zone.pays,zone.ville,zone.postal]);
  function choisirPays(pays:string){
    requestId.current++;setLocating(false);setGpsMessage("");
    setManualZone({pays,ville:"",postal:""});setVille("");setPostal("");
    // Le choix mondial est explicite aussi : il ne doit pas retomber sur la France.
    setCountry(pays);
  }
  function appliquerVille(){requestId.current++;setLocating(false);setGpsMessage("");setManualZone({pays:zone.pays,ville:ville.trim(),postal:postal.trim()});}
  function modeManuel(){requestId.current++;setLocating(false);setGpsMessage("");setManualZone({pays:zone.pays,ville:"",postal:""});}
  async function meLocaliser(){
    const token=++requestId.current;setLocating(true);setGpsMessage("");
    try{
      const p=await lirePosition();if(token!==requestId.current)return;
      const proximite=approximateHomePosition(p.lat,p.lng);
      if(!proximite||!Number.isFinite(p.margeMetres)||p.margeMetres>10000){setGpsMessage("Position trop imprécise. Choisissez un pays, une ville ou un code postal.");return;}
      setManualZone({pays:zone.pays,ville:"",postal:"",proximite});
      setGpsMessage("Position approximative (coordonnées arrondies), rayon 50 km. Les annonces sans coordonnées restent accessibles par ville ou code postal.");
    }catch{if(token===requestId.current)setGpsMessage("Position refusée ou indisponible. Choisissez votre destination sans GPS.");}
    finally{if(token===requestId.current)setLocating(false);}
  }
  const paysRegistre = trpc.country.list.useQuery({activeOnly:true},{retry:false,staleTime:5*60*1000});
  const registered=(paysRegistre.data||[]).filter(p=>validCountry(p.code));
  const [searchCountry,setSearchCountry]=useState("");
  const [showAll,setShowAll]=useState(false);
  const allCountries=WORLD_COUNTRIES.map(c=>({ ...c,config:registered.find(r=>r.code===c.code)}));
  const search=normalise(searchCountry);
  const filteredCountries=search
    ? allCountries.filter(c=>normalise(c.name).includes(search)||normalise(c.code)===search)
    : showAll ? allCountries : FEATURED_COUNTRIES.flatMap(code=>allCountries.filter(c=>c.code===code));
  const villesZone=trpc.annonces.facettes.useQuery({pays:zone.pays||undefined},{enabled:Boolean(zone.pays),staleTime:5*60*1000});
  const annonces=trpc.annonces.list.useQuery({pays:zone.pays||undefined,ville:zone.ville||undefined,villeExacte:!!zone.ville,codePostal:zone.postal||undefined,proximite:zone.proximite,limit:8},{retry:false});
  const listings=(annonces.data?.items||[]).filter(a=>(!zone.pays||a.pays===zone.pays)&&(!zone.ville||normalise(a.ville)===normalise(zone.ville))&&(!zone.postal||(a.codePostal||"").toLowerCase().startsWith(zone.postal.toLowerCase()))&&(!zone.proximite||(homeDistanceKm(zone.proximite,a.latitude,a.longitude)??Infinity)<=zone.proximite.radiusKm));
  const stats=[
    {value:paysRegistre.isSuccess?String(registered.length):"Choisir",label:"Pays configurés dans le registre"},
    {value:annonces.data?Number(annonces.data.total).toLocaleString("fr-FR"):"—",label:zone.pays||zone.proximite?"Annonces dans la sélection":"Annonces publiées dans le catalogue mondial"},
    {value:String(Object.keys(CURRENCIES).length),label:"Devises d’affichage"},
    {value:"Services",label:"Acheter, vendre, louer, entretenir"}
  ];
  return (
    <div className="bg-[#F5F3EF] min-h-screen">

      {/* ═══════════════════════════════════════════════════════════════
          HERO INTERNATIONAL
          ═══════════════════════════════════════════════════════════════ */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0A0A0A] via-[#0D1B2A] to-[#111]">
        {/* Globe décoratif */}
        <div className="absolute right-0 top-0 w-[400px] h-[400px] opacity-10"
          style={{ background: "radial-gradient(circle, #D4AF37 0%, transparent 70%)" }}
        />
        <div className="relative z-10 max-w-6xl mx-auto px-4 py-7 md:py-10 lg:py-14">
          <div className="mx-auto max-w-4xl text-center">
            {/* Badge domaine */}
            <div className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3 py-1.5 mb-3">
              <Globe size={14} className="text-[#D4AF37]" />
              <span className="text-xs font-bold uppercase tracking-widest text-[#D4AF37]">MKA.P-MS WORLD — PORTAIL INTERNATIONAL</span>
            </div>

            <h1 className="text-3xl md:text-5xl font-black leading-tight text-white">
              La marketplace automobile<br />
              <span className="text-[#D4AF37]">MONDIALE</span>
            </h1>

            <p className="mt-4 text-sm md:text-base text-white/80 max-w-xl mx-auto">
              Les annonces et services automobiles selon votre destination.
            </p>


            {/* CTA */}
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                onClick={() => document.getElementById("pays")?.scrollIntoView({ behavior: "smooth", block: "start" })}
                className="inline-flex items-center gap-2 rounded-xl bg-[#D4AF37] px-6 py-3 text-sm font-bold text-[#111] hover:bg-[#C9A227] transition"
              >
                <Globe size={16} />
                Choisir mon pays
              </button>
              <Link
                to="/acheter?resultats=1&type=vente&pays=monde"
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-6 py-3 text-sm font-bold text-white hover:bg-white/10 transition"
              >
                <Search size={16} />
                Catalogue mondial
              </Link>
              <Link to="/services" className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-3 text-sm font-bold text-white"><Wrench size={16}/> Explorer les services</Link>
            </div>

            <PublicPartnerInvitation compact/>

            {/* Stats mondiales */}
            <div className="mt-5 grid grid-cols-2 md:grid-cols-4 gap-2">
              {stats.map((s) => (
                <div key={s.label} className="rounded-xl border border-white/10 bg-white/5 p-3 text-center">
                  <p className="text-lg md:text-xl font-black text-[#D4AF37]">{s.value}</p>
                  <p className="text-[10px] text-white/50 mt-0.5">{s.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          SÉLECTEUR DE PAYS
          ═══════════════════════════════════════════════════════════════ */}
      <section id="pays" data-testid="world-market-zone" className="scroll-mt-24 bg-white border-b border-[#E5E7EB] py-5 md:py-8">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center mb-6">
            <p className="text-[10px] uppercase tracking-widest text-[#D4AF37] font-semibold">ACCÈS MONDIAL</p>
            <h2 className="text-xl md:text-2xl font-black uppercase text-[#111] mt-0.5">Choisissez votre pays</h2>
            <p className="text-sm text-[#6B7280] mt-1">Choisissez la destination des annonces. La sélection ne garantit pas la disponibilité d’un service ou d’un véhicule.</p>
          </div>

          <DestinationFirstVisit onCountry={()=>document.querySelector<HTMLInputElement>('input[aria-label="Rechercher un pays"]')?.focus()} onPosition={()=>void meLocaliser()}/>
          <div className="mb-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold text-slate-900"><MapPin size={15} className="mr-1 inline text-blue-800"/> {zoneLabel(zone)}</p>
              <button type="button" onClick={()=>void meLocaliser()} disabled={locating} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold disabled:opacity-50"><Navigation size={14}/>{locating?"Localisation…":"Me localiser"}</button>
              <button type="button" onClick={()=>choisirPays("")} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold">Toutes les destinations</button>
            </div>
            <form onSubmit={e=>{e.preventDefault();appliquerVille();}} className="mt-3 grid gap-2 md:grid-cols-[1fr_1fr_1fr_auto] items-end">
              <label className="text-xs font-semibold text-slate-700">Pays<select aria-label="Pays des annonces" value={zone.pays} onChange={e=>choisirPays(e.target.value)} className="mt-1 block w-full min-w-0 rounded-lg border border-slate-300 bg-white p-2 text-sm"><option value="">Toutes les destinations</option>{WORLD_COUNTRIES.map(c=><option key={c.code} value={c.code}>{c.name}</option>)}</select></label>
              <MarketCityField country={zone.pays} value={ville} onChange={setVille} cities={villesZone.data?.villes??[]} loading={villesZone.isLoading} error={villesZone.isError}/>
              <label className="text-xs font-semibold text-slate-700">Code postal / secteur (facultatif)<input aria-label="Code postal des annonces" value={postal} placeholder="Non obligatoire" onChange={e=>setPostal(e.target.value)} maxLength={16} className="mt-1 block w-full min-w-0 rounded-lg border border-slate-300 bg-white p-2 text-sm disabled:bg-slate-100"/></label>
              <button type="submit" className="rounded-lg bg-[#183B56] px-3 py-2.5 text-xs font-bold text-white disabled:opacity-50">Afficher les annonces</button>
            </form>
            {profileCity && zone.pays && zone.pays === profileCountry && <button type="button" onClick={()=>setVille(profileCity)} className="mt-2 min-h-8 rounded-md px-1 text-xs font-semibold text-slate-700 underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-800">Utiliser la ville de mon profil</button>}
            {gpsMessage&&<p role="status" className="mt-2 text-xs leading-5 text-slate-700">{gpsMessage}</p>}
            {zone.proximite&&<button type="button" onClick={modeManuel} className="mt-2 text-xs font-bold underline">Revenir au filtre manuel</button>}
            <p className="mt-2 text-[11px] leading-4 text-slate-600">La position n’est utilisée qu’à votre demande. Sans position fiable, vous pouvez choisir votre destination.</p>
            <div className="mt-3 flex flex-wrap gap-2"><Link to={catalogueHref(zone)} className="rounded-lg bg-[#183B56] px-3 py-2 text-xs font-bold text-white">{zone.proximite?"Catalogue complet":"Catalogue de la sélection"}</Link><Link to={catalogueHref(zone,"location")} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold">Catalogue location</Link></div>
          </div>
          <div className="max-w-md mx-auto mb-4">
            <label className="flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2.5"><Search size={16} className="shrink-0 text-slate-600"/>
              <input type="text" aria-label="Rechercher un pays" placeholder="Nom du pays ou code ISO" value={searchCountry} onChange={e=>setSearchCountry(e.target.value)} className="min-w-0 flex-1 bg-transparent text-sm outline-none"/>
            </label>
          </div>
          {paysRegistre.isError&&<p className="mb-3 text-xs text-slate-600">Registre des pays momentanément indisponible. Les destinations de recherche restent accessibles, sans confirmation de couverture.</p>}
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4 lg:grid-cols-6">
            {filteredCountries.map(item=><button key={item.code} type="button" aria-pressed={zone.pays===item.code} onClick={()=>choisirPays(item.code)} className={`min-w-0 flex items-center gap-2 rounded-lg border bg-white p-2.5 text-left ${zone.pays===item.code?"border-blue-700 ring-1 ring-blue-700":"border-slate-200 hover:border-blue-300"}`}><span className="shrink-0 text-xl">{item.flag}</span><span className="min-w-0"><span className="block text-xs font-bold break-words">{item.name}</span><span className="block text-[10px] text-slate-600">{item.config?item.config.defaultCurrency:"Destination"}</span></span></button>)}
          </div>
          {filteredCountries.length===0&&<p role="status" className="py-3 text-center text-sm text-slate-600">Aucun pays correspondant. Essayez un nom ou un code ISO.</p>}
          {!search&&<div className="mt-3 flex justify-center"><button type="button" onClick={()=>setShowAll(v=>!v)} aria-expanded={showAll} className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-bold">{showAll?"Afficher les destinations suggérées":"Afficher tous les pays"}</button></div>}
          <div className="mt-3 flex flex-wrap justify-center gap-3 text-xs font-bold"><a href="https://www.mkapms.fr/" className="text-blue-800 underline">Portail France</a><a href="https://www.mkapms.pro/" className="text-blue-800 underline">Portail professionnel</a></div>

        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          SERVICES MONDIAUX
          ═══════════════════════════════════════════════════════════════ */}
      <section className="max-w-6xl mx-auto px-4 py-5 md:py-8">
        <div className="text-center mb-6">
          <p className="text-[10px] uppercase tracking-widest text-[#D4AF37] font-semibold">SERVICES</p>
          <h2 className="text-xl md:text-2xl font-black uppercase text-[#111] mt-0.5">Services et parcours automobiles</h2>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2">
          {WORLD_SERVICES.map((s) => (
            <Link
              key={s.to}
              to={s.to==="/acheter"?catalogueHref(zone):s.to==="/louer"?catalogueHref(zone,"location"):s.to}
              className="group rounded-xl border border-[#E5E7EB] bg-white p-3 text-center hover:border-[#D4AF37] hover:shadow-md transition"
            >
              <div className={`w-10 h-10 rounded-full ${s.color} flex items-center justify-center mx-auto mb-2`}>
                <s.icon size={18} className="text-white" />
              </div>
              <p className="text-xs font-bold text-[#111] group-hover:text-[#D4AF37] transition">{s.label}</p>
              <p className="text-[9px] text-[#9CA3AF] mt-0.5">{s.sub}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          RÉGIONS D'EXPANSION
          ═══════════════════════════════════════════════════════════════ */}
      <section className="bg-[#111] py-5 md:py-8">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center mb-6">
            <p className="text-[10px] uppercase tracking-widest text-[#D4AF37] font-semibold">EXPANSION MONDIALE</p>
            <h2 className="text-xl md:text-2xl font-black uppercase text-white mt-0.5">Nos régions</h2>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {REGIONS.map((r) => (
              <Link
                key={r.to}
                to={r.to}
                className="group rounded-xl border border-white/10 bg-white/5 p-4 hover:border-[#D4AF37]/50 hover:bg-white/10 transition"
              >
                <span className="text-2xl">{r.icon}</span>
                <p className="text-sm font-bold text-white mt-2 group-hover:text-[#D4AF37] transition">{r.name}</p>
                <p className="text-xs text-white/70 mt-0.5">Orientations de développement</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          ANNONCES RÉCENTES (mondiales)
          ═══════════════════════════════════════════════════════════════ */}
      <section className="max-w-6xl mx-auto px-4 py-5 md:py-8" data-testid="world-listings">
        <div className="flex flex-col items-center justify-center gap-2 mb-3 text-center">
          <div className="min-w-0"><p className="text-[10px] uppercase tracking-widest text-[#886514] font-semibold">ANNONCES PUBLIÉES</p><h2 className="text-xl md:text-2xl font-black text-[#111]">Véhicules disponibles</h2><p className="text-xs text-slate-600 mt-1">{zoneLabel(zone)}</p></div>
          <Link to={catalogueHref(zone)} className="shrink-0 rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-bold">{zone.proximite?"Catalogue complet":"Voir le catalogue"} <ChevronRight className="inline" size={14}/></Link>
        </div>
        {listings.length ? <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {listings.map(a=>{
            const prix=a.type==="location"?a.prixJour:a.prix;
            const canShowPrice=prix!=null&&Number.isFinite(Number(prix))&&Number(prix)>0;
            let montant="Sur demande";if(canShowPrice){try{montant=new Intl.NumberFormat("fr",{style:"currency",currency:a.devise||"EUR"}).format(Number(prix));}catch{montant=Number(prix).toLocaleString("fr-FR")+" "+(a.devise||"EUR");}}
            return <Link key={a.id} data-world-annonce={a.id} to={getMarketplaceAnnonceUrl(a)} className="min-w-0 rounded-xl border border-slate-200 bg-white overflow-hidden transition hover:shadow-md">
              <div className="relative aspect-[4/3] bg-slate-100"><div className="absolute inset-0 grid place-items-center text-slate-500"><Car size={28}/></div>{a.photoPrincipale&&<img src={a.photoPrincipale} alt={a.titre} loading="lazy" className="relative h-full w-full object-cover" onError={e=>{e.currentTarget.style.display="none";}}/>}{a.type==="location"&&<span className="absolute right-2 top-2 rounded-lg bg-white px-2 py-1 text-[10px] font-bold">Location</span>}</div>
              <div className="p-2.5"><p className="text-sm font-bold text-slate-900 line-clamp-2 min-h-10">{a.titre}</p><p className="text-xs text-slate-600">{[a.annee,a.kilometrage!=null?`${Number(a.kilometrage).toLocaleString("fr-FR")} km`:null].filter(Boolean).join(" · ")}</p><p className="mt-2 text-sm font-black text-slate-900 break-words">{montant}{canShowPrice&&a.type==="location"?"/jour":""}</p><p className="mt-1 flex items-start gap-1 text-[11px] leading-4 text-slate-600">{(a.ville||a.pays)&&<MapPin size={11} className="mt-0.5 shrink-0"/>}<span>{[a.ville,countryName(a.pays)].filter(Boolean).join(" · ")}</span></p></div>
            </Link>;
          })}
        </div>:<div role="status" className="rounded-xl border border-slate-200 bg-white p-4"><h3 className="text-sm font-bold">{annonces.isLoading?"Recherche des annonces…":annonces.isError?"Catalogue momentanément indisponible":zone.proximite?"Aucune annonce géolocalisée dans ce rayon":(zone.pays||zone.ville||zone.postal)?"Aucune annonce pour cette destination":"Aucune annonce publiée actuellement"}</h3><p className="mt-1 text-xs leading-5 text-slate-600">Aucun véhicule fictif ni résultat provenant d’un autre marché n’est ajouté. Vous pouvez élargir votre recherche.</p><div className="mt-3 flex flex-wrap gap-2"><Link to="/acheter?resultats=1&pays=monde" className="rounded-lg bg-[#183B56] px-3 py-2 text-xs font-bold text-white">Catalogue mondial</Link><Link to="/vendre" className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold">Déposer une annonce</Link>{zone.proximite&&<button onClick={modeManuel} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold">Recherche par ville</button>}</div></div>}
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          CONFIANCE MONDIALE
          ═══════════════════════════════════════════════════════════════ */}
      <section className="bg-white border-t border-[#E5E7EB] py-8">
        <div className="max-w-6xl mx-auto px-4">
          <div className="flex flex-wrap justify-center gap-8">
            {[
              { icon: Shield, label: "Confiance", desc: "Vérifier les conditions de transaction" },
              { icon: Globe, label: "Destinations", desc: "Recherche par pays et ville" },
              { icon: Languages, label: "Langues", desc: "Selon interfaces disponibles" },
              { icon: CreditCard, label: "Devises", desc: "Prix dans la devise déclarée" },
              { icon: Headphones, label: "Assistance", desc: "Centre d’aide et contact" },
            ].map((b) => (
              <div key={b.label} className="flex items-center gap-2">
                <b.icon size={18} className="text-[#D4AF37] shrink-0" />
                <div>
                  <p className="text-xs font-bold text-[#111]">{b.label}</p>
                  <p className="text-[10px] text-[#9CA3AF]">{b.desc}</p>
                </div>
              </div>
            ))}
          </div>
          <p className="text-center text-[10px] text-[#9CA3AF] mt-6">
            MKA.P-MS WORLD · Portail international · <Link to="/aide" className="font-bold underline">Centre d’aide</Link>
          </p>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          PIED DE PAGE
          ═══════════════════════════════════════════════════════════════ */}
      <MarketplaceFooter home />
    </div>
  );
}
