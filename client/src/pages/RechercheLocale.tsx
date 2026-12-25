import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowRight, Car, ChevronLeft, ChevronRight, MapPin, Navigation, PlusCircle, Search, SlidersHorizontal, X } from "lucide-react";
import { getAnnonceUrl } from "../lib/annonceUrl";
import MetaSEO, { generateBreadcrumbSchema } from "../components/MetaSEO";
import { trpc } from "../lib/trpc";
import { WORLD_COUNTRIES } from "@shared/countries";
import { CURRENCIES, COUNTRY_CURRENCY } from "@shared/currency";

const VILLES: Record<string, string[]> = {
  FR: ["Paris", "Lyon", "Marseille", "Toulouse", "Nice", "Nantes", "Strasbourg", "Bordeaux", "Lille", "Rennes"],
  SN: ["Dakar", "Thiès", "Saint-Louis", "Kaolack", "Ziguinchor"],
  GN: ["Conakry", "Kankan", "Kindia", "Labé", "Nzérékoré"],
  BE: ["Bruxelles", "Anvers", "Gand", "Liège", "Charleroi"],
  ML: ["Bamako", "Sikasso", "Ségou", "Mopti", "Kayes"],
  CA: ["Montréal", "Toronto", "Vancouver", "Ottawa", "Québec"],
  ES: ["Madrid", "Barcelone", "Valence", "Séville", "Malaga"],
};
const normalize = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[\s\p{P}]+/gu, " ").trim();
const citySlug = (s: string) => encodeURIComponent(s.trim().toLowerCase().replace(/\s+/g, "-"));
const countryByRoute = (value: string) => WORLD_COUNTRIES.find((c) => c.code === value.toUpperCase() || normalize(c.name) === normalize(value));
const pageSize = 24;
const ANNEES = Array.from({ length: 20 }, (_, i) => String(new Date().getFullYear() - i));
type Filtres = { q: string; annee: string; kmMax: string; prixMin: string; prixMax: string; devise: string };
const numberFilter = (v: string) => v.trim() && Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : undefined;
function prixAnnonce(prix: string | number, devise: string) {
  const montant = Number(prix);
  if (!Number.isFinite(montant)) return "Prix sur demande";
  try { return new Intl.NumberFormat("fr-FR", { style: "currency", currency: devise }).format(montant); }
  catch { return `${montant.toLocaleString("fr-FR")} ${devise || ""}`.trim(); }
}

export default function RechercheLocale() {
  const params = useParams<{ pays?: string; ville?: string; modele?: string }>();
  // Remonter le pays de la route et non celui supposé du visiteur. Le key
  // réinitialise les filtres à chaque changement de ville ou modèle.
  return <RechercheLocaleContenu key={`${params.pays}/${params.ville}/${params.modele ?? ""}`} paysRoute={params.pays ?? ""} villeRoute={params.ville ?? ""} modeleRoute={params.modele ?? ""}/>;
}

function RechercheLocaleContenu({ paysRoute, villeRoute, modeleRoute }: { paysRoute: string; villeRoute: string; modeleRoute: string }) {
  const navigate = useNavigate();
  const pays = countryByRoute(paysRoute);
  const city = VILLES[pays?.code ?? ""]?.find((v) => normalize(v) === normalize(villeRoute)) ?? villeRoute.replace(/-/g, " ").replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase()).trim();
  const modele = modeleRoute.replace(/-/g, " ").trim();
  const initial: Filtres = { q: modele, annee: "", kmMax: "", prixMin: "", prixMax: "", devise: COUNTRY_CURRENCY[pays?.code ?? ""] ?? "EUR" };
  const [draft, setDraft] = useState(initial);
  const [applied, setApplied] = useState(initial);
  const [page, setPage] = useState(0);
  const [showFilters, setShowFilters] = useState(false);
  const [showZone, setShowZone] = useState(!pays || !city);
  const [zonePays, setZonePays] = useState(pays?.code ?? "");
  const [zoneVille, setZoneVille] = useState(city);
  const [erreur, setErreur] = useState("");
  const valid = !!pays && !!city && city.length <= 128;
  const budgetActif = applied.prixMin !== "" || applied.prixMax !== "";
  const filtresActifs = [applied.q, applied.annee, applied.kmMax, applied.prixMin, applied.prixMax].filter(Boolean).length;
  const liste = trpc.annonces.list.useQuery({
    type: "vente", pays: pays?.code, ville: city, villeExacte: true, q: applied.q.trim() || undefined,
    anneeMin: numberFilter(applied.annee), kmMax: numberFilter(applied.kmMax),
    prixMin: numberFilter(applied.prixMin), prixMax: numberFilter(applied.prixMax),
    devise: budgetActif ? applied.devise : undefined,
    limit: pageSize, offset: page * pageSize,
  }, { enabled: valid });
  const title = valid ? `${modele || "Véhicules"} à ${city}, ${pays?.name}` : "Recherche automobile par ville";
  const autresVilles = (VILLES[pays?.code ?? ""] ?? []).filter((v) => normalize(v) !== normalize(city));
  const urlVille = (v: string) => `/${(pays?.code ?? "").toLowerCase()}/${citySlug(v)}${modeleRoute ? "/" + encodeURIComponent(modeleRoute) : ""}`;
  const paysUrl = pays ? `/acheter?${new URLSearchParams({ pays: pays.code, ...(applied.q ? { q: applied.q } : {}) }).toString()}` : "/recherche";
  const total = liste.data?.total ?? 0;
  const pages = Math.ceil(total / pageSize);
  const set = (key: keyof Filtres, value: string) => setDraft((d) => ({...d, [key]:value}));
  function rechercher(e?: React.FormEvent) {
    e?.preventDefault();
    const min = numberFilter(draft.prixMin), max = numberFilter(draft.prixMax);
    if ((draft.prixMin && min === undefined) || (draft.prixMax && max === undefined) || (min !== undefined && max !== undefined && min > max)) {
      setErreur("Vérifiez les montants minimum et maximum."); return;
    }
    setErreur(""); setPage(0); setApplied({...draft, q:draft.q.trim()});
  }
  function effacer() { const clean = {...initial, q:""}; setDraft(clean); setApplied(clean); setPage(0); setErreur(""); }
  return <div className="min-h-screen min-w-0 bg-[#f3f6f9] text-[#122638] pb-10">
    <MetaSEO title={title} description={valid ? `Consultez les annonces automobiles publiées à ${city}, ${pays?.name}. Recherche locale par marque, modèle, année, kilométrage et prix.` : "Recherche de véhicules par pays et ville."}
      url={typeof window !== "undefined" ? `${window.location.origin}${window.location.pathname}` : undefined}
      schema={generateBreadcrumbSchema([{name:"Accueil",url:"/"},{name:title,url:valid?urlVille(city):"/recherche"}])}/>
    <header className="relative isolate overflow-hidden bg-[#102b42] text-white">
      <img src="/videos/home/home_acheter.jpg" alt="" className="absolute inset-0 -z-20 h-full w-full object-cover opacity-35"/>
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#102b42] via-[#102b42]/85 to-[#102b42]/45"/>
      <div className="mx-auto max-w-6xl px-4 pb-8 pt-4 md:px-7 md:pb-10 md:pt-6">
        <Link to="/recherche" className="inline-flex items-center gap-1 text-xs font-semibold text-slate-200 md:text-sm"><ChevronLeft size={16}/> Recherche automobile</Link>
        {valid && <p className="mt-4 flex flex-wrap items-center gap-2 text-xs font-bold tracking-wide text-[#efcf7a]"><MapPin size={16}/>{pays?.flag} {pays?.name} · {city}</p>}
        <h1 className="mt-2 text-2xl font-black leading-tight break-words md:text-4xl">{title}</h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-200">{valid ? "Annonces de vente publiées dans cette ville. Choisissez vous-même une autre zone pour élargir votre recherche." : "Indiquez un pays et une ville afin d’obtenir les annonces locales correspondantes."}</p>
      </div>
    </header>
    <div className="relative mx-auto -mt-4 max-w-6xl px-3 md:px-7">
      <section className="rounded-2xl border border-[#d6e0e8] bg-white p-3 shadow-sm md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2"><p className="flex min-w-0 items-center gap-1.5 text-sm font-bold"><MapPin size={17} className="shrink-0 text-[#9b741e]"/><span className="break-words">{valid ? `${city} · ${pays?.name}` : "Zone à définir"}</span></p><button type="button" aria-expanded={showZone} onClick={() => setShowZone((v)=>!v)} className="rounded-full bg-[#eef4f8] px-3 py-2 text-xs font-bold text-[#17456b]">{showZone ? "Fermer" : "Changer de zone"}</button></div>
        {showZone && <form className="mt-3 grid gap-2 border-t border-slate-100 pt-3 md:grid-cols-[1fr_1fr_auto]" onSubmit={(e)=>{e.preventDefault(); if(zonePays && zoneVille.trim()) navigate(`/${zonePays.toLowerCase()}/${citySlug(zoneVille)}${modeleRoute ? "/" + encodeURIComponent(modeleRoute) : ""}`);}}>
          <label className="min-w-0 text-xs font-semibold">Pays<select aria-label="Pays de recherche" value={zonePays} onChange={(e)=>setZonePays(e.target.value)} required className="mt-1 block w-full min-w-0 rounded-xl border border-slate-300 bg-white px-2 py-2.5 text-sm"><option value="">Choisir un pays</option>{WORLD_COUNTRIES.map(c=><option key={c.code} value={c.code}>{c.name}</option>)}</select></label>
          <label className="min-w-0 text-xs font-semibold">Ville<input aria-label="Ville de recherche" value={zoneVille} onChange={(e)=>setZoneVille(e.target.value)} maxLength={128} required className="mt-1 block w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" placeholder="Nom de la ville"/></label>
          <button type="submit" className="self-end rounded-xl bg-[#163d61] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50" disabled={!zonePays || !zoneVille.trim()}>Ouvrir cette ville</button>
        </form>}
        {valid && <form onSubmit={rechercher} className="mt-4 border-t border-slate-100 pt-3" data-testid="recherche-locale-form">
          <div className="grid min-w-0 gap-2 md:grid-cols-[minmax(0,1fr)_auto_auto]">
            <label className="flex min-w-0 items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3 py-3 focus-within:ring-2 focus-within:ring-[#8cb5d3]"><Search size={18} className="shrink-0 text-slate-500"/><input aria-label="Marque ou modèle" value={draft.q} onChange={e=>set("q",e.target.value)} placeholder="Marque, modèle…" className="w-full min-w-0 bg-transparent text-base outline-none"/></label>
            <div className="grid grid-cols-2 gap-2 md:contents">
              <button type="button" aria-expanded={showFilters} aria-label="Afficher les filtres" onClick={()=>setShowFilters(!showFilters)} className="inline-flex min-w-0 items-center justify-center gap-1.5 rounded-xl border border-[#c8d6e1] bg-white px-3 py-2.5 text-sm font-bold text-[#17456b]"><SlidersHorizontal size={17}/> Filtres {filtresActifs ? `(${filtresActifs})` : ""}</button>
              <button type="submit" className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#163d61] px-4 py-2.5 text-sm font-bold text-white">Rechercher <ArrowRight size={16}/></button>
            </div>
          </div>
          {showFilters && <div className="mt-3 grid min-w-0 gap-3 md:grid-cols-2 lg:grid-cols-4">
            <label className="min-w-0 text-xs font-semibold">Année minimum<select value={draft.annee} onChange={e=>set("annee",e.target.value)} className="mt-1 w-full min-w-0 rounded-lg border border-slate-300 bg-white p-2 text-sm"><option value="">Toutes les années</option>{ANNEES.map(a=><option key={a} value={a}>{a}</option>)}</select></label>
            <label className="min-w-0 text-xs font-semibold">Kilométrage maximum<select value={draft.kmMax} onChange={e=>set("kmMax",e.target.value)} className="mt-1 w-full min-w-0 rounded-lg border border-slate-300 bg-white p-2 text-sm"><option value="">Sans limite</option>{[50000,100000,150000,200000].map(k=><option key={k} value={k}>{k.toLocaleString("fr-FR")} km</option>)}</select></label>
            <label className="min-w-0 text-xs font-semibold">Prix minimum ({draft.devise})<input type="number" min="0" value={draft.prixMin} onChange={e=>set("prixMin",e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 p-2 text-sm"/></label>
            <label className="min-w-0 text-xs font-semibold">Prix maximum ({draft.devise})<input type="number" min="0" value={draft.prixMax} onChange={e=>set("prixMax",e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 p-2 text-sm"/></label>
            <label className="min-w-0 text-xs font-semibold">Devise du budget<select value={draft.devise} onChange={e=>set("devise",e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm">{Object.keys(CURRENCIES).map(c=><option key={c}>{c}</option>)}</select></label>
            <p className="self-end text-xs leading-relaxed text-slate-500 md:col-span-2">Le budget compare uniquement les prix publiés dans la devise choisie, sans conversion approximative.</p>
            <button type="button" onClick={effacer} className="self-end rounded-lg border border-slate-300 p-2 text-sm font-bold"><X size={15} className="mr-1 inline"/> Effacer les filtres</button>
          </div>}
          {erreur && <p role="alert" className="mt-2 text-sm text-red-700">{erreur}</p>}
        </form>}
      </section>

      {valid && <section className="mt-5" aria-labelledby="annonces-locales">
        <h2 id="annonces-locales" className="text-xl font-black">{liste.isLoading ? "Recherche des annonces…" : liste.isError ? "Les annonces sont indisponibles" : `${total.toLocaleString("fr-FR")} annonce${total===1?"":"s"} à ${city}`}</h2>
        <p className="mt-1 flex items-center gap-1.5 text-xs leading-relaxed text-slate-600"><MapPin size={14} className="shrink-0"/> Périmètre exact : {city}, {pays?.name}{budgetActif ? ` · Budget en ${applied.devise}` : ""}</p>
        {liste.isLoading ? <div role="status" className="mt-3 rounded-xl bg-white p-4 text-sm">Chargement des annonces publiées…</div> : liste.isError ? <div role="alert" className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm">Impossible de vérifier les annonces de cette ville. <button onClick={()=>void liste.refetch()} type="button" className="font-bold underline">Réessayer</button></div> : total===0 ? <div className="mt-3 rounded-2xl border border-[#d6e0e8] bg-white p-4 md:p-6">
          <div className="flex items-start gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#e7f1f8] text-[#17456b]"><Car size={23}/></span><div><h3 className="font-bold">{filtresActifs ? "Aucune annonce ne correspond à ces critères" : "Aucune annonce publiée dans cette ville"}</h3><p className="mt-1 text-sm leading-relaxed text-slate-600">La recherche reste limitée à {city}. {filtresActifs ? "Modifiez vos filtres ou choisissez une autre zone." : "Vous pouvez consulter les annonces nationales ou lancer une recherche près de votre position."}</p></div></div>
          <div className="mt-4 flex flex-wrap gap-2">{filtresActifs>0 && <button type="button" onClick={effacer} className="rounded-xl border border-[#c8d6e1] px-3 py-2.5 text-sm font-bold text-[#17456b]">Effacer les critères</button>}<Link to={paysUrl} className="inline-flex items-center gap-1.5 rounded-xl bg-[#163d61] px-3 py-2.5 text-sm font-bold text-white">Voir tout le pays <ArrowRight size={15}/></Link><Link to="/recherche" className="inline-flex items-center gap-1.5 rounded-xl border border-[#c8d6e1] px-3 py-2.5 text-sm font-bold text-[#17456b]"><Navigation size={15}/> Près de ma position</Link></div>
        </div> : <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
          {liste.data?.items.map(a=><Link key={a.id} to={getAnnonceUrl(a.id,a.categorieAnnonce,a.vendeurType)} className="flex min-w-0 overflow-hidden rounded-xl border border-[#d6e0e8] bg-white shadow-sm transition hover:border-[#9bb4c9]"><div className="grid w-28 shrink-0 place-items-center bg-slate-100 text-slate-400 md:w-36">{a.photoPrincipale?<img src={a.photoPrincipale} alt={a.titre} loading="lazy" className="h-full min-h-[106px] w-full object-cover"/>:<Car size={27}/>}</div><div className="min-w-0 flex-1 p-3"><h3 className="break-words text-sm font-bold">{a.titre}</h3><p className="mt-1 text-xs leading-relaxed text-slate-600">{[a.annee,a.kilometrage!=null?`${a.kilometrage.toLocaleString("fr-FR")} km`:null,a.ville].filter(Boolean).join(" · ")}</p><p className="mt-2 break-words font-black text-[#17456b]">{prixAnnonce(a.prix,a.devise)}</p></div><ChevronRight size={16} className="mr-2 mt-3 shrink-0 text-slate-400"/></Link>)}
        </div>}
        {pages>1 && !liste.isLoading && !liste.isError && <div className="mt-4 flex items-center justify-between gap-2"><button type="button" disabled={page===0} onClick={()=>setPage(p=>p-1)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold disabled:opacity-40">Précédent</button><span className="text-xs">Page {page+1}/{pages}</span><button type="button" disabled={page+1>=pages} onClick={()=>setPage(p=>p+1)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold disabled:opacity-40">Suivant</button></div>}
      </section>}

      <section className="mt-6 grid gap-3 md:grid-cols-2">
        {autresVilles.length>0&&<div className="rounded-2xl border border-[#d6e0e8] bg-white p-4"><h2 className="font-bold">Autres villes · {pays?.name}</h2><p className="mt-1 text-xs text-slate-600">Chaque lien ouvre sa propre recherche, sans mélanger les résultats.</p><div className="mt-3 flex flex-wrap gap-2">{autresVilles.map(v=><Link key={v} to={urlVille(v)} className="rounded-full border border-[#d6e0e8] bg-[#f4f7fa] px-3 py-2 text-xs font-semibold text-[#17456b]">{v}</Link>)}</div></div>}
        <div className="rounded-2xl border border-[#d6e0e8] bg-white p-4"><h2 className="font-bold">Explorez les services automobiles</h2><p className="mt-1 text-sm text-slate-600">Rechercher un véhicule, un professionnel ou publier votre annonce.</p><div className="mt-3 flex flex-wrap gap-2"><Link to="/recherche" className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6e0e8] px-3 py-2 text-xs font-bold"><Navigation size={15}/> Recherche géographique</Link><Link to="/vendre" className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6e0e8] px-3 py-2 text-xs font-bold"><PlusCircle size={15}/> Publier un véhicule</Link></div></div>
      </section>
    </div>
  </div>;
}
