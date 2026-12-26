import { useId, useState } from "react";
import "./RentalCatalog.css";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, CarFront, MapPin, Search, CalendarDays, ChevronDown } from "lucide-react";
import { trpc } from "../../lib/trpc";
import { useCurrency } from "../../lib/currency";
import { getMarketplaceAnnonceUrl } from "../../lib/annonceUrl";
import { WORLD_COUNTRIES, countryName } from "@shared/countries";

const groups = {
  all: { title: "Toutes les locations", desc: "Comparez les véhicules proposés à la location dans votre destination.", image: "loc_cover_particulier.jpg" },
  particulier: { title: "Location de voitures", desc: "Déplacements privés, voyages et besoins temporaires.", image: "loc_cover_particulier.jpg", segmentLocation: "particulier" as const },
  pro: { title: "Location professionnelle", desc: "Mobilité des équipes, activités et flottes d'entreprise.", image: "loc_cover_pro.jpg", segmentLocation: "professionnel" as const },
  "vtc-taxi": { title: "Location VTC & Taxi", desc: "Véhicules proposés pour les activités de transport de personnes.", image: "loc_cover_vtc_taxi.jpg", segmentLocation: "vtc_taxi" as const },
  utilitaires: { title: "Utilitaires & camionnettes", desc: "Transport de matériel, livraison et déménagement.", image: "loc_cover_utilitaires.jpg", categoriesLocation: ["utilitaire","fourgon","camping-car"] as const },
  camions: { title: "Camions & engins", desc: "Transport lourd, chantier et besoins spécialisés.", image: "loc_cover_camions.jpg", categoriesLocation: ["camion","pick-up","engin","machine","tracteur","pelleteuse","grue","chariot","nacelle","compacteur"] as const },
  minibus: { title: "Minibus", desc: "Déplacements collectifs et transport de groupes.", image: "loc_cover_minibus.jpg", categoriesLocation: ["minibus"] as const },
  mkapms: { title: "Location MKA.P-MS Officiel", desc: "Retrouvez les annonces publiées dans l'espace officiel.", image: "cover_mkapms.jpg", categorieAnnonce: "officielle" as const },
  certifies: { title: "Sélection MKA.P-MS", desc: "Annonces de location portant le label attribué par la Direction.", image: "cover_mkapms.jpg", selectionMka: true },
};
type Group = keyof typeof groups;
const categoryOptions = ["citadine","berline","break","suv","suv / crossover","coupe","coupé","cabriolet","monospace","ludospace","4x4","limousine","luxe","luxe / prestige","utilitaire","fourgon","camping-car","camion","pick-up","minibus","engin","machine","tracteur","pelleteuse","grue","chariot","nacelle","compacteur","moto","scooter","quad","autre"] as const;
const fuelOptions = ["essence","diesel","hybride","hybride_rechargeable","electrique","gpl","hydrogene","ethanol","autre"];
const field = "block w-full max-w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900";
const validDate = (s:string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0,10)===s;
export function rentalDateQuery(debut:string,fin:string) { const p=new URLSearchParams(); if(validDate(debut)&&validDate(fin)&&fin>debut){p.set("debut",debut);p.set("fin",fin);} return p.size ? "?"+p.toString() : ""; }
export function rentalAmount(value: string | number | null | undefined, devise: string) { if(value==null||!Number.isFinite(Number(value))||Number(value)<=0)return null; try{return new Intl.NumberFormat("fr",{style:"currency",currency:devise}).format(Number(value));}catch{return Number(value).toLocaleString("fr")+" "+devise;} }
export function RentalGuide(){return <section className="rounded-2xl bg-slate-900 p-5 text-white"><h2 className="text-xl font-bold">Préparer votre location</h2><div className="mt-4 grid gap-3 md:grid-cols-3">{[
["1. Rechercher","Sélectionnez le pays, la ville et le type de véhicule. Les résultats correspondent aux annonces publiées."],
["2. Soumettre une demande","Le loueur doit confirmer les dates, les lieux de remise et de restitution, le prix et les conditions applicables."],
["3. Finaliser le dossier","Vérifiez permis, assurance, franchise, caution, kilométrage et conditions d'annulation avant de conclure. Les exigences varient selon le pays et le loueur."]
].map(([title,desc])=><div key={title} className="rounded-xl bg-white/10 p-4"><h3 className="font-bold text-amber-300">{title}</h3><p className="mt-2 text-sm text-slate-200">{desc}</p></div>)}</div><div className="mt-4 flex flex-wrap gap-3"><Link className="rounded-lg bg-white px-4 py-2 text-sm font-bold text-slate-900" to="/louer/historique">Mes demandes et contrats</Link><Link className="rounded-lg border border-white/40 px-4 py-2 text-sm font-bold" to="/louer/tableau-bord-loueur">Espace loueur</Link><Link className="rounded-lg border border-white/40 px-4 py-2 text-sm font-bold" to="/louer/pro/candidature">Demande de flotte</Link><Link className="rounded-lg border border-white/40 px-4 py-2 text-sm font-bold" to="/aide">Assistance</Link></div></section>}
function RentalIllustration({image,className="",eager=false}:{image:string;className?:string;eager?:boolean}) {
  const [unavailable,setUnavailable]=useState(false);
  return <div className={`relative min-w-0 overflow-hidden bg-slate-100 ${className}`}>
    {unavailable?<div className="flex h-full flex-col items-center justify-center gap-1 px-2 text-center text-slate-600"><CarFront size={22} aria-hidden="true"/><span className="text-[10px]">Illustration indisponible</span></div>
      :<img src={`/categories/rental-optimized/${image.replace(/\.jpg$/,".webp")}`} alt="" loading={eager?"eager":"lazy"} decoding="async" width={840} height={560} onError={()=>setUnavailable(true)} className="absolute inset-0 h-full w-full object-cover"/>}
  </div>;
}
export function RentalUniverses(){
  return <section className="space-y-3" aria-label="Choisir votre univers" data-testid="rental-universes">
    <h2 className="text-lg font-bold md:text-xl">Choisir votre univers</h2>
    <div className="grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3 lg:grid-cols-4">
      {(Object.keys(groups) as Group[]).filter(g=>g!=="all"&&g!=="certifies").map(g=><Link key={g} to={"/louer/"+g} className="group flex min-w-0 flex-col rounded-xl border border-slate-200 bg-white p-2 transition hover:border-amber-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-700">
        <RentalIllustration image={groups[g].image} className="aspect-[16/10] w-full rounded-lg"/>
        <div className="flex min-w-0 flex-1 flex-col pt-2">
          <h3 className="break-words text-xs font-extrabold leading-4 text-slate-900 md:text-sm">{groups[g].title}</h3>
          <p className="mt-1 break-words text-[11px] leading-4 text-slate-600 md:text-xs">{groups[g].desc}</p>
          <div className="mt-auto flex items-center justify-end pt-1.5"><ArrowRight className="shrink-0 text-amber-700" size={16} aria-hidden="true"/></div>
        </div>
      </Link>)}
    </div>
  </section>;
}
export default function RentalCatalog({mode="all",embedded=false}:{mode?:Group;embedded?:boolean}){
  const cfg=groups[mode], {country}=useCurrency(), [params,setParams]=useSearchParams();
  const searchCountry=params.has("pays") ? params.get("pays")||"" : country||"";
  const [pays,setPays]=useState(WORLD_COUNTRIES.some(c=>c.code===searchCountry)?searchCountry:"");
  const [ville,setVille]=useState(params.get("ville")||""), [q,setQ]=useState(params.get("q")||"");
  const [debut,setDebut]=useState(params.get("debut")||""),[fin,setFin]=useState(params.get("fin")||"");
  const [boite,setBoite]=useState(params.get("boite")||"");
  const categoryChoices="categoriesLocation" in cfg ? [...cfg.categoriesLocation] : [...categoryOptions];
  const oldType=(params.get("type")||"").toLowerCase();
  const defaultCategory=categoryChoices.find(c=>c===params.get("categorie")||c===oldType) || "";
  const [categorie,setCategorie]=useState<string>(defaultCategory);
  const [carburant,setCarburant]=useState(params.get("carburant")||"");
  const [places,setPlaces]=useState(params.get("places")||"");
  const [gps,setGps]=useState(params.get("gps")==="1"),[siege,setSiege]=useState(params.get("siege")==="1");
  const [offset,setOffset]=useState(0);
  const [error,setError]=useState("");
  const [searchOpen,setSearchOpen]=useState(false);
  const searchId=useId();
  const input={type:"location" as const,pays:WORLD_COUNTRIES.some(c=>c.code===searchCountry)?searchCountry:undefined,ville:params.get("ville")||undefined,villeExacte:true,q:params.get("q")||undefined,boite:params.get("boite")||undefined,limit:24,offset,
    ...((categoryOptions as readonly string[]).includes(defaultCategory)?{categorie:defaultCategory as typeof categoryOptions[number]}:{}),
    carburant:fuelOptions.includes(params.get("carburant")||"")?params.get("carburant")!:undefined,
    places:/^[1-9][0-9]?$/.test(params.get("places")||"")?Number(params.get("places")):undefined,
    equipements:[params.get("gps")==="1"?"GPS":null,params.get("siege")==="1"?"Siège bébé":null].filter((v):v is string=>!!v),
    ...("segmentLocation" in cfg?{segmentLocation:cfg.segmentLocation}:{}),
    ...("categoriesLocation" in cfg?{categoriesLocation:[...cfg.categoriesLocation]}:{}),
    ...("categorieAnnonce" in cfg?{categorieAnnonce:cfg.categorieAnnonce}:{}),
    ...("selectionMka" in cfg?{selectionMka:cfg.selectionMka}:{})};
  const results=trpc.annonces.list.useQuery(input,{retry:false});
  const dates=rentalDateQuery(params.get("debut")||"",params.get("fin")||"");
  const appliedSummary=[params.get("ville"),countryName(input.pays)||"Tous les pays",params.get("q"),defaultCategory,dates?"Dates renseignées":null].filter(Boolean).join(" · ");
  return <main className={embedded?"space-y-5":"mx-auto max-w-6xl space-y-5 bg-[#F5F3EF] px-4 pb-24 pt-4"}>
    {!embedded&&<><Link to="/louer" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700">← Univers Location</Link><header className="grid overflow-hidden rounded-2xl bg-slate-900 text-white md:grid-cols-[1fr_34%]"><div className="p-5 md:p-8"><p className="text-xs font-bold uppercase tracking-wider text-amber-300">MKA.P-MS · Mobilité</p><h1 className="mt-2 text-2xl font-bold md:text-3xl">{cfg.title}</h1><p className="mt-2 max-w-lg text-sm text-slate-200">{cfg.desc}</p></div><RentalIllustration key={cfg.image} image={cfg.image} className="h-28 w-full md:h-full md:min-h-[120px]" eager/></header></>}
    <form className="mka-rental-search-form min-w-0 rounded-xl border border-slate-200 bg-white p-3 shadow-sm md:p-4" data-testid="rental-search" data-expanded={searchOpen} onSubmit={e=>{e.preventDefault();if((debut||fin)&&!rentalDateQuery(debut,fin)){setError("Sélectionnez une date de retour postérieure au départ.");return;}setError("");const p=new URLSearchParams();p.set("pays",pays);for(const [k,v] of Object.entries({ville:ville.trim(),q:q.trim(),boite,debut,fin,categorie,carburant,places,gps:gps?"1":"",siege:siege?"1":""}))if(v)p.set(k,v);setOffset(0);setParams(p,{replace:true});}}>
      <h2><button type="button" onClick={()=>setSearchOpen(open=>!open)} aria-expanded={searchOpen} aria-controls={searchId} className="mka-rental-search-toggle flex min-h-[44px] w-full min-w-0 items-center gap-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-700">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-amber-400/60 bg-slate-900 text-amber-300"><Search size={18}/></span>
        <span className="min-w-0 flex-1"><span className="mka-rental-search-title block font-bold text-slate-900">Rechercher une location</span><span className="mka-rental-search-summary block truncate font-medium text-slate-600" title={appliedSummary}>{appliedSummary}</span></span>
        <ChevronDown size={18} aria-hidden="true" className={`shrink-0 text-amber-700 transition-transform ${searchOpen?"rotate-180":""}`}/>
      </button></h2>
      <div id={searchId} hidden={!searchOpen}>
       {searchOpen&&<>
      <div className="mka-rental-filter-grid mt-3 grid gap-2.5">
        <label className="grid gap-1 text-xs font-semibold">Pays de location<select value={pays} onChange={e=>setPays(e.target.value)} className={field}><option value="">Tous les pays</option>{WORLD_COUNTRIES.map(c=><option value={c.code} key={c.code}>{c.name}</option>)}</select></label>
        <label className="grid gap-1 text-xs font-semibold">Ville<input value={ville} onChange={e=>setVille(e.target.value)} placeholder="Ville de retrait" className={field}/></label>
        <label className="grid gap-1 text-xs font-semibold">Marque, modèle ou mot-clé<input value={q} onChange={e=>setQ(e.target.value)} placeholder="Ex. Toyota" className={field}/></label>
        <label className="grid gap-1 text-xs font-semibold">Départ souhaité<input type="date" value={debut} onChange={e=>setDebut(e.target.value)} className={field}/></label>
        <label className="grid gap-1 text-xs font-semibold">Retour souhaité<input type="date" value={fin} min={debut||undefined} onChange={e=>setFin(e.target.value)} className={field}/></label>
        <label className="grid gap-1 text-xs font-semibold">Transmission<select value={boite} onChange={e=>setBoite(e.target.value)} className={field}><option value="">Toutes</option><option value="manuelle">Manuelle</option><option value="automatique">Automatique</option><option value="semi_automatique">Semi-automatique</option></select></label>
        <label className="grid gap-1 text-xs font-semibold">Type de véhicule<select className={field} value={categorie} onChange={e=>setCategorie(e.target.value)}><option value="">Tous types</option>{categoryChoices.map(c=><option key={c} value={c}>{c}</option>)}</select></label>
        <label className="grid gap-1 text-xs font-semibold">Énergie<select className={field} value={carburant} onChange={e=>setCarburant(e.target.value)}><option value="">Toutes</option>{fuelOptions.map(c=><option key={c} value={c}>{c.replaceAll("_"," ")}</option>)}</select></label>
        <label className="grid gap-1 text-xs font-semibold">Nombre de places<input className={field} type="number" min="1" max="99" placeholder="Toutes" value={places} onChange={e=>setPlaces(e.target.value)}/></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={gps} onChange={e=>setGps(e.target.checked)}/>GPS</label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={siege} onChange={e=>setSiege(e.target.checked)}/>Siège bébé</label>
      </div>
      <p className="mt-3 flex items-start gap-2 text-xs text-slate-600"><CalendarDays size={15} className="shrink-0"/>Les dates sont une préférence transmise au loueur ; les disponibilités ne sont pas confirmées par le catalogue.</p>
      {error&&<p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      <div className="mt-3 flex flex-wrap gap-2"><button className="min-h-[44px] rounded-lg bg-slate-900 px-4 py-2 text-sm font-bold text-white" type="submit">Rechercher</button> <button type="button" className="min-h-[44px] rounded-lg border px-3 py-2 text-sm font-bold" onClick={()=>{setVille("");setQ("");setBoite("");setDebut("");setFin("");setCategorie("");setCarburant("");setPlaces("");setGps(false);setSiege(false);setOffset(0);setError("");setParams(new URLSearchParams({pays}),{replace:true});}}>Réinitialiser</button></div>
      </>}
      </div>
    </form>
    <section className="space-y-3"><h2 className="text-xl font-bold">{results.data?results.data.total+" annonce(s) publiée(s)":"Annonces publiées"}</h2>
      {results.isLoading?<p>Chargement des annonces…</p>:results.isError?<div role="alert" className="rounded-xl bg-white p-4">Le catalogue est momentanément inaccessible. <button onClick={()=>results.refetch()} className="underline">Réessayer</button></div>:!results.data?.items.length?<div className="rounded-xl border bg-white p-5"><CarFront className="text-slate-400"/><h3 className="mt-2 font-bold">Aucune annonce ne correspond</h3><p className="mt-1 text-sm text-slate-600">Modifiez le pays, la ville ou votre recherche. Aucun véhicule ni tarif fictif n'est affiché.</p><Link className="mt-2 inline-flex font-semibold text-blue-800" to="/louer/liste-attente">Consulter mes inscriptions →</Link></div>:<div className="grid min-w-0 gap-3 md:grid-cols-2 lg:grid-cols-3">{results.data.items.map(a=><Link key={a.id} to={getMarketplaceAnnonceUrl(a)+dates} className="overflow-hidden rounded-xl border border-slate-200 bg-white"><div className="aspect-video bg-slate-100">{a.photoPrincipale?<img src={a.photoPrincipale} alt={a.titre} loading="lazy" className="h-full w-full object-cover"/>:<div className="flex h-full flex-col items-center justify-center text-slate-500"><CarFront/><p className="text-xs">Photo non fournie</p></div>}</div><div className="p-4"><h3 className="font-bold text-slate-900">{a.titre}</h3><p className="mt-1 flex gap-1 text-xs text-slate-500"><MapPin size={14}/>{[a.ville,a.pays].filter(Boolean).join(" · ")||"Lieu à préciser"}</p><p className="mt-2 text-xs text-slate-600">{[a.annee,a.carburant,a.boite,a.places? a.places+" places":null].filter(Boolean).join(" · ")}</p><p className="mt-3 font-bold text-slate-900">{rentalAmount(a.prixJour,a.devise)?rentalAmount(a.prixJour,a.devise)+" / jour":"Tarif journalier à confirmer"}</p><span className="mt-2 flex items-center gap-1 text-sm font-semibold text-blue-800">Consulter l'offre <ArrowRight size={14}/></span></div></Link>)}</div>}
      {results.data&&results.data.total>24&&<div className="flex gap-3"><button className={field} disabled={offset===0} onClick={()=>setOffset(n=>Math.max(0,n-24))}>Précédent</button><button className={field} onClick={()=>setOffset(n=>n+24)} disabled={offset+24>=results.data.total}>Suivant</button></div>}
    </section>
    {!embedded&&<><RentalGuide/><RentalServices/><RentalUniverses/></>}
  </main>
}

export function RentalServices(){const services=[
["Location et contrats",[["Mes demandes","/louer/historique"],["Liste d'attente","/louer/liste-attente"],["Calendrier","/louer/calendrier"],["Prolongation et restitution","/louer/renouvellement"],["Remplacement de véhicule","/louer/remplacement"],["Transport de véhicule","/livraison-vehicule"],["Carte mondiale","/carte"],["Acheter un véhicule","/acheter"],["Messagerie","/messagerie"],["Favoris","/louer/favoris"],["Comparateur","/louer/comparateur"]]],
["Dossier et protection",[["Dossier documentaire","/louer/controle-documents"],["Inspection numérique","/louer/inspection"],["État du véhicule","/louer/etats-vehicule"],["Assistance","/louer/assistance"],["Caution et franchise","/louer/franchises"],["Contestation de frais","/louer/penalites"],["Confiance","/louer/score-confiance"],["Sélection MKA.P-MS","/louer/certifies"]]],
["Professionnels et flottes",[["Espace loueur","/louer/tableau-bord-loueur"],["Candidature flotte","/louer/pro/candidature"],["Mes candidatures","/location/mes-candidatures"],["Échéances flotte","/louer/renouvellement-flotte"],["Plusieurs véhicules","/louer/multi-vehicules"],["Locations récurrentes","/louer/reservations-recurrentes"],["Conducteurs","/louer/conducteurs"],["Programme VTC & Taxi","/louer/programme-vtc"],["LOA","/louer/loa"],["Qualité loueur","/louer/score-loueur"],["Portail partenaires","/partenaires"]]]
] as const;return <section className="space-y-3"><h2 className="text-xl font-bold">Vos services de location</h2><div className="grid gap-3 lg:grid-cols-3">{services.map(([title,links])=><div key={title} className="rounded-xl border border-slate-200 bg-white p-4"><h3 className="font-bold text-slate-900">{title}</h3><div className="mt-3 divide-y divide-slate-100">{links.map(([label,route])=><Link key={route} to={route} className="flex items-center justify-between gap-3 py-2.5 text-sm font-semibold text-slate-700">{label}<ArrowRight size={14} className="shrink-0 text-amber-700"/></Link>)}</div></div>)}</div></section>}
