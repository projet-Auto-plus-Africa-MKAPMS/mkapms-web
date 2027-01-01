/**
 * « Devenir investisseur MKA.P-MS » — entrée publique, sans compte requis.
 *
 * Distincte du tableau de bord privé (index.tsx, /investissement, réservé aux
 * investisseurs déjà sous contrat) et du « Mode Investisseurs » interne
 * (/investisseurs/*, tableau de bord direction pour investisseurs en
 * capital) — sans rapport, jamais touché ici.
 *
 * Réutilise le Partner Engine déjà réel et public (« Devenir partenaire »,
 * server/partner-engine/) plutôt que de créer un second moteur de
 * candidature : une candidature investisseur est enregistrée exactement
 * comme une candidature partenaire, avec profession="investisseur".
 *
 * Contenu volontairement minimal et honnête : décrit uniquement le
 * mécanisme réel déjà construit (server/investment/ — droit économique
 * temporaire sur un univers, un pays et une durée), sans aucun chiffre de
 * rendement, taux ou promesse inventés. La décision revient à l'équipe
 * MKA.P-MS après examen, jamais une adhésion automatique.
 */
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {isDedicatedVariant} from "../../lib/appVariant";
import {
  ChevronLeft,
  TrendingUp,
  Check,
  ShieldCheck,
  Clock,
  Globe2,
  Building2,
  UserRound,
  Calculator,
  ArrowRight,
} from "lucide-react";
import { trpc } from "../../lib/trpc";
import SelecteurPays from "../../components/SelecteurPays";
import InvestorJourneyGuide from "../investisseurs/InvestorJourneyGuide";

const PRINCIPES = [
  { icon: Globe2, texte: "Droit économique temporaire sur un univers d'activité, dans un pays et pour une durée définis au contrat." },
  { icon: ShieldCheck, texte: "Jamais une propriété de MKA.P-MS : un droit contractuel borné, pas une part de l'entreprise." },
  { icon: Clock, texte: "Dossier vérifié (KYC) avant toute signature — aucun versement n'est demandé avant l'examen de votre candidature." },
];

/** Libellés FR des univers investissables (server/investment/schema.ts::INVESTABLE_UNIVERSES) — un univers sans libellé connu affiche son code brut plutôt que de disparaître. */
const UNIVERS_FAMILLES = [
  {nom:"Vente et enchères",codes:["vente_particulier","vente_pro","vente_officiel","auction_engine"]},
  {nom:"Location de véhicules",codes:["location_particulier","location_pro"]},
  {nom:"Ateliers, entretien et pièces",codes:["garage","atelier","depannage","controle_technique","pieces"]},
  {nom:"Transport et logistique",codes:["livraison","livraison_vehicule","transport"]},
  {nom:"Services aux entreprises",codes:["assurance","comptabilite"]},
];
const UNIVERS_LABELS: Record<string, string> = {
  vente_particulier: "Vente — particuliers",
  vente_pro: "Vente — professionnels",
  vente_officiel: "Vente — concessionnaires officiels",
  location_particulier: "Location de véhicules — particuliers",
  location_pro: "Location de véhicules — professionnels",
  garage: "Garage / entretien",
  atelier: "Atelier mécanique",
  depannage: "Dépannage",
  auction_engine: "Enchères",
  controle_technique: "Contrôle technique",
  livraison: "Livraison",
  livraison_vehicule: "Livraison de véhicules",
  pieces: "Pièces détachées",
  transport: "Transport",
  assurance: "Assurance",
  comptabilite: "Comptabilité",
};

const PROFILS_INVESTISSEUR = [
  { valeur: "PASSIVE_INVESTOR", libelle: "Investisseur passif — financement uniquement" },
  { valeur: "OPERATOR_INVESTOR", libelle: "Investisseur opérateur — implication dans l'activité" },
  { valeur: "STRATEGIC_PARTNER", libelle: "Partenaire stratégique" },
];

const HORIZONS_MOIS = [12, 24, 36, 60];

const INPUT = "min-w-0 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 focus:border-sky-700 focus:outline-none focus:ring-1 focus:ring-sky-700";
const PANEL = "min-w-0 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm md:p-5";
const LABEL = "mb-1 block text-sm font-medium text-slate-800";
function StepTitle({number,title,desc}: {number:string;title:string;desc:string}) {
  return <div className="mb-4 flex items-start gap-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#e6edf2] text-xs font-bold text-sky-900">{number}</span><div className="min-w-0"><h2 className="text-base font-bold text-[#102334] md:text-lg">{title}</h2><p className="mt-0.5 text-xs leading-relaxed text-slate-600">{desc}</p></div></div>;
}
export default function DevenirInvestisseur() {
  // Liste mondiale (≈190 pays) : un investisseur peut candidater depuis
  // n'importe quel pays, pas seulement ceux où MKA.P-MS opère déjà
  // (server/partner-engine/world-countries.ts, distinct du Country OS).
  const countries = trpc.partnerEngine.worldCountries.useQuery();
  const universes = trpc.partnerEngine.investorUniverses.useQuery();
  const apply = trpc.partnerEngine.candidater.useMutation();

  const [companyName, setCompanyName] = useState("");
  const [countryCode, setCountryCode] = useState("");
  const [ville, setVille] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [message, setMessage] = useState("");
  const [investorType, setInvestorType] = useState("PASSIVE_INVESTOR");
  const [universesInteret, setUniversesInteret] = useState<string[]>([]);
  const [searchParams] = useSearchParams();
  const preselection = useRef(false);
  const paysPreselection=useRef(false);
  useEffect(()=>{if(paysPreselection.current||!countries.data)return;paysPreselection.current=true;const pays=searchParams.get("pays");if(pays&&countries.data.some(c=>c.code===pays))setCountryCode(pays);},[countries.data,searchParams]);
  useEffect(() => {
    if (preselection.current || !universes.data) return;
    preselection.current = true;
    const cible = searchParams.get("univers");
    if (cible && universes.data.some(u => u === cible)) setUniversesInteret([cible]);
  }, [universes.data, searchParams]);
  const [montantEnvisage, setMontantEnvisage] = useState("");
  const [horizonMois, setHorizonMois] = useState<number | "">("");

  // Branche « possède une société / pas encore » — demandée pour que les
  // deux parcours (KYB léger vs. orientation comptabilité) soient réellement
  // distincts, au lieu de forcer tout le monde dans un seul champ générique.
  const [hasCompany, setHasCompany] = useState<boolean | null>(null);
  const [legalForm, setLegalForm] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [vatNumber, setVatNumber] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [website, setWebsite] = useState("");
  const [wantsAccountingHelp, setWantsAccountingHelp] = useState(false);
  const [accountingNote, setAccountingNote] = useState("");

  const toggleUnivers = (u: string) =>
    setUniversesInteret((cur) => (cur.includes(u) ? cur.filter((x) => x !== u) : [...cur, u]));

  const canSubmit =
    companyName.trim().length >= 2 && companyName.trim().length <= 180 &&
    !!countries.data?.some(c=>c.code===countryCode) &&
    (!contactEmail.trim()||/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) &&
    (!montantEnvisage||Number.isSafeInteger(Number(montantEnvisage))) &&
    hasCompany !== null &&
    !apply.isPending;

  const comptablesHref = `/comptables?specialty=creation_entreprise${
    countryCode ? `&country=${countryCode}` : ""
  }${ville.trim() ? `&city=${encodeURIComponent(ville.trim())}` : ""}`;

  if (apply.data) {
    return (
      <div className="min-h-screen bg-[#f3f5f7] px-4 py-8 pb-24 text-[#102334]">
        <section className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-8">
          <span className="inline-flex rounded-full bg-emerald-50 p-3 text-emerald-700"><Check size={26} /></span>
          <h1 className="mt-4 text-2xl font-bold">Candidature enregistrée</h1>
          <p role="status" className="mt-3 break-words rounded-xl bg-[#e6edf2] p-3 text-sm font-bold">Référence {apply.data.reference}</p>
          <p className="mt-3 text-sm leading-relaxed text-slate-700">{apply.data.suite}</p>
          <p className="mt-3 text-xs leading-relaxed text-slate-600">La candidature ne constitue ni une validation du projet ni une demande de paiement. Conservez votre référence. Seules les candidatures envoyées avec un compte connecté sont associées à cet espace ; si vous avez candidaté sans compte, contactez l’assistance avec cette référence.</p>
          <Link to={isDedicatedVariant("investor")?"/investissement?onglet=dashboard":"/investissement"} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-sky-900 px-4 py-3 text-sm font-bold text-white">Espace investisseur <ArrowRight size={16}/></Link>
        </section>
      </div>
    );
  }
  const native=isDedicatedVariant("investor");
  const etapesProjet=<section className="rounded-2xl bg-white p-4 shadow-sm md:p-6" aria-label="Étapes du projet"><h2 className="text-xl font-bold">Un parcours clair pour chaque projet</h2><p className="mt-2 text-sm leading-relaxed text-slate-600">Vous pouvez présenter votre projet depuis tout pays de la liste. La disponibilité commerciale et les conditions sont étudiées séparément pour chaque territoire.</p><ol className="mt-4 grid gap-3 sm:grid-cols-2">{[["01","Présenter votre identité et votre projet"],["02","Examiner les justificatifs et le périmètre"],["03","Étudier les conditions écrites et les risques"],["04","Retrouver votre dossier et suivre les suites"]].map(([n,label])=><li key={n} className="flex items-center gap-3 rounded-xl bg-slate-50 p-3 text-sm font-semibold"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#e6edf2] text-sky-900">{n}</span>{label}</li>)}</ol><p className="mt-3 text-xs text-slate-600">Toute éventuelle activation reste distincte de la candidature et soumise à vérification. Pour des précisions avant l’envoi, <Link to="/aide#contact" className="font-bold text-sky-900 underline">contactez l’assistance</Link>.</p></section>;
  return (
    <div className="min-h-screen bg-[#f3f5f7] pb-24 text-[#102334]">
      <header className={"relative isolate overflow-hidden bg-[#102334] text-white"+(isDedicatedVariant("investor")?" mka-investor-application-header":"")}>
        <img src="/b2b-pro/partenaires.webp" alt="" className="absolute inset-0 -z-20 h-full w-full object-cover"/>
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#081b30] via-[#102334]/90 to-[#102334]/65"/>
        <div className="mx-auto max-w-5xl px-4 py-7 md:px-8 md:py-12">
          <Link to="/investisseurs/espace-investisseurs" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-slate-100"><ChevronLeft size={16} /> Espace investisseurs</Link>
          <div className="mx-auto mt-3 max-w-3xl text-center">
            <p className="flex items-center justify-center gap-3 text-xs font-bold uppercase tracking-wide text-[#f4d181]"><span aria-hidden="true" className="h-0.5 w-7 shrink-0 bg-[#edc16c]"/><TrendingUp size={17} className="shrink-0"/> MKA.P-MS · Investisseurs<span aria-hidden="true" className="h-0.5 w-7 shrink-0 bg-[#edc16c]"/></p>
            <h1 className="mt-3 text-3xl font-bold leading-tight tracking-tight md:text-5xl">Devenir investisseur</h1>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-slate-100 md:text-lg">Présentez votre profil et votre projet pour étude. Découvrez le cadre économique, les étapes de vérification et les conditions avant toute décision.</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3"><a href="#candidature-investisseur" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#deb94e] px-4 py-3 text-sm font-bold text-[#102334]">Préparer ma candidature <ArrowRight size={16}/></a><Link to={isDedicatedVariant("investor")?"/investisseurs/espace-investisseurs?vue=univers":"/investisseurs/espace-investisseurs"} className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-white/60 px-4 py-3 text-sm font-bold">Explorer les univers</Link></div>
            <p className="mt-4 text-xs leading-relaxed text-slate-200">À ce stade, aucun engagement ni versement n’est demandé. Aucun rendement n’est garanti.</p>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-3xl space-y-3 px-3 py-4 md:space-y-4 md:px-6 md:py-6">
        <section className="rounded-xl border border-[#d6bc75] bg-[#fffcf2] p-3"><p className="flex items-start gap-2 text-sm leading-relaxed text-slate-800"><ShieldCheck size={19} className="mt-0.5 shrink-0 text-[#9b7418]"/><span>La candidature concerne un droit économique temporaire, défini au contrat. Elle ne cède aucune part de MKA.P-MS et ne garantit aucun rendement.</span></p><details className="mt-2"><summary className="cursor-pointer text-xs font-semibold text-sky-900">Comprendre le cadre avant de candidater</summary><ul className="mt-2 space-y-2">{PRINCIPES.map(({icon:Icon,texte})=><li key={texte} className="flex items-start gap-2 text-xs leading-relaxed text-slate-700"><Icon size={15} className="mt-0.5 shrink-0 text-[#9b7418]"/>{texte}</li>)}</ul><p className="mt-2 text-xs leading-relaxed text-slate-700">La qualification juridique, comptable et fiscale du modèle doit être validée avant commercialisation.</p></details></section>
        {isDedicatedVariant("investor")?<details className="mka-investor-info-card"><summary>Les étapes et le cadre de votre candidature</summary>{etapesProjet}</details>:etapesProjet}
        {native&&<nav aria-label="Étapes de la candidature investisseur" className="mka-investor-application-nav">{[["identite","1. Identité"],["societe","2. Situation"],["projet","3. Projet"],["transmettre","4. Envoi"]].map(([id,label])=><a key={id} href={"#investor-"+id}>{label}</a>)}</nav>}
        <p id="candidature-investisseur" className="scroll-mt-24 text-xs text-slate-600">Les champs signalés * sont nécessaires à l’enregistrement de la candidature.</p>
        <section id="investor-identite" className={PANEL+(native?" mka-investor-application-section":"")}>
          <StepTitle number="01" title="Votre identité et vos coordonnées" desc="Les informations de contact permettent de reprendre votre dossier. Indiquez de préférence une adresse e-mail ou un téléphone joignable."/>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <label className="min-w-0 md:col-span-2"><span className={LABEL}>Nom ou raison sociale *</span><input value={companyName} onChange={(e)=>setCompanyName(e.target.value)} maxLength={180} className={INPUT} placeholder="Votre nom ou votre société"/></label>
            <div className="min-w-0" role="group" aria-label="Pays"><p className={LABEL}>Pays *</p><SelecteurPays options={countries.data??[]} value={countryCode} onChange={setCountryCode} placeholder="Rechercher un pays…"/><p className="mt-1 text-xs leading-relaxed text-slate-600">Candidatures internationales, même dans un pays non encore ouvert à l’activité.</p>{countries.isError&&<p role="alert" className="mt-1 text-xs text-red-700">Liste indisponible. <button type="button" className="font-bold underline" onClick={()=>void countries.refetch()}>Réessayer</button></p>}</div>
            <label className="min-w-0"><span className={LABEL}>Ville (optionnel)</span><input value={ville} onChange={(e)=>setVille(e.target.value)} className={INPUT} placeholder="Votre ville"/></label>
            <label className="min-w-0"><span className={LABEL}>Nom du contact (optionnel)</span><input value={contactName} onChange={(e)=>setContactName(e.target.value)} className={INPUT} placeholder="Nom du contact"/></label>
            <label className="min-w-0"><span className={LABEL}>Adresse e-mail (optionnel)</span><input value={contactEmail} onChange={(e)=>setContactEmail(e.target.value)} maxLength={255} className={INPUT} placeholder="Votre e-mail" type="email"/>{contactEmail.trim()&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())&&<span role="alert" className="mt-1 block text-xs text-red-700">Adresse e-mail invalide.</span>}</label>
            <label className="min-w-0 md:col-span-2"><span className={LABEL}>Téléphone (optionnel)</span><input value={contactPhone} onChange={(e)=>setContactPhone(e.target.value)} maxLength={32} className={INPUT} placeholder="Indicatif international + numéro" type="tel"/></label>
            <label className="min-w-0 md:col-span-2"><span className={LABEL}>Précisions utiles (optionnel)</span><textarea value={message} onChange={(e)=>setMessage(e.target.value)} className={INPUT} rows={3} maxLength={2000} placeholder="Contexte et questions éventuelles"/></label>
          </div>
          {native&&<a href="#investor-societe" className="mka-investor-application-next">Étape suivante <ArrowRight size={15}/></a>}
        </section>
        <section id="investor-societe" className={PANEL+(native?" mka-investor-application-section":"")}>
          <StepTitle number="02" title="Votre situation professionnelle" desc="Adaptez le dossier à votre situation. Une société n’est pas obligatoire pour candidater."/>
          <fieldset><legend className={LABEL}>Possédez-vous déjà une société ? *</legend><div className="grid grid-cols-1 gap-2 md:grid-cols-2">{[{value:true,icon:Building2,label:"J’ai déjà une société"},{value:false,icon:UserRound,label:"Pas encore"}].map(({value,icon:Icon,label})=><button type="button" key={String(value)} aria-pressed={hasCompany===value} onClick={()=>setHasCompany(value)} className={`flex min-w-0 items-center justify-start gap-2 rounded-xl border p-2.5 text-left text-sm font-bold leading-snug ${hasCompany===value?"border-sky-800 bg-sky-50 text-sky-900 ring-1 ring-sky-800":"border-slate-300 bg-white text-slate-700"}`}><Icon size={17} className="shrink-0"/><span className="min-w-0">{label}</span></button>)}</div></fieldset>
          {hasCompany===true&&<div className="mt-4"><p className="mb-3 text-xs leading-relaxed text-slate-600">Ces informations préparent l’examen. La vérification complète du profil intervient ultérieurement, avant signature.</p><div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <label className="min-w-0"><span className={LABEL}>Forme juridique</span><input value={legalForm} onChange={(e)=>setLegalForm(e.target.value)} className={INPUT} placeholder="SARL, SAS, Ltd…"/></label>
            <label className="min-w-0"><span className={LABEL}>N° d’immatriculation</span><input value={registrationNumber} onChange={(e)=>setRegistrationNumber(e.target.value)} className={INPUT} placeholder="SIREN, RCCM, NIF…"/></label>
            <label className="min-w-0"><span className={LABEL}>N° de TVA (optionnel)</span><input value={vatNumber} onChange={(e)=>setVatNumber(e.target.value)} className={INPUT}/></label>
            <label className="min-w-0"><span className={LABEL}>Site web (optionnel)</span><input value={website} onChange={(e)=>setWebsite(e.target.value)} className={INPUT} placeholder="https://…"/></label>
            <label className="min-w-0 md:col-span-2"><span className={LABEL}>Adresse du siège</span><input value={addressLine} onChange={(e)=>setAddressLine(e.target.value)} className={INPUT}/></label>
            <label className="min-w-0"><span className={LABEL}>Code postal</span><input value={postalCode} onChange={(e)=>setPostalCode(e.target.value)} className={INPUT}/></label>
          </div></div>}
          {hasCompany===false&&<div className="mt-4 rounded-xl bg-slate-50 p-3"><label className="flex items-start gap-2 text-sm text-slate-800"><input type="checkbox" checked={wantsAccountingHelp} onChange={(e)=>setWantsAccountingHelp(e.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-sky-800"/><span>Je souhaite être mis en relation avec la comptabilité pour créer ma société.</span></label>{wantsAccountingHelp&&<div className="mt-3 space-y-2"><label className="block min-w-0"><span className={LABEL}>Précisions sur votre besoin (optionnel)</span><textarea value={accountingNote} onChange={(e)=>setAccountingNote(e.target.value)} rows={2} className={INPUT} placeholder="Pays d’immatriculation, type d’activité…"/></label><p className="text-xs leading-relaxed text-slate-600">Les modalités et le devis éventuel dépendent du cabinet. Aucun tarif automatique.</p><Link to={comptablesHref} className="inline-flex max-w-full items-center gap-2 rounded-lg border border-sky-800 px-3 py-2 text-xs font-bold text-sky-900"><Calculator size={16} className="shrink-0"/><span className="min-w-0">Voir les comptables spécialisés en création d’entreprise</span><ArrowRight size={14} className="shrink-0"/></Link></div>}</div>}
          {native&&<a href="#investor-projet" className="mka-investor-application-next">Étape suivante <ArrowRight size={15}/></a>}
        </section>
        <section id="investor-projet" className={PANEL+(native?" mka-investor-application-section":"")}>
          <StepTitle number="03" title="Votre projet" desc="Ces préférences orientent l’étude du projet, sans engagement financier."/>
          <label className="block min-w-0"><span className={LABEL}>Profil d’investisseur</span><select value={investorType} onChange={(e)=>setInvestorType(e.target.value)} className={INPUT}>{PROFILS_INVESTISSEUR.map((p)=><option key={p.valeur} value={p.valeur}>{p.libelle}</option>)}</select></label>
          <fieldset className="mt-4 min-w-0"><legend className={LABEL}>Univers d’activité</legend><p className="mb-2 text-xs leading-relaxed text-slate-600">Plusieurs choix possibles · {universesInteret.length} sélectionné(s)</p>{universes.isLoading?<p className="text-sm text-slate-600">Chargement des univers…</p>:universes.isError?<p role="alert" className="text-xs text-red-700">Liste indisponible. <button type="button" className="font-bold underline" onClick={()=>void universes.refetch()}>Réessayer</button></p>:<div className="space-y-3">{[...UNIVERS_FAMILLES,{nom:"Autres périmètres",codes:(universes.data??[]).filter(u=>!UNIVERS_FAMILLES.some(f=>f.codes.includes(u)))}].map(f=>{const codes=f.codes.filter(u=>new Set<string>(universes.data??[]).has(u));return codes.length>0&&<div key={f.nom}><h3 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-600">{f.nom}</h3><div className="grid grid-cols-1 gap-1.5 md:grid-cols-2">{codes.map(u=><label key={u} className={`flex min-w-0 items-center gap-2 rounded-lg border px-2.5 py-2.5 text-sm leading-snug text-slate-800 ${universesInteret.includes(u)?"border-sky-700 bg-sky-50":"border-slate-200 bg-white"}`}><input type="checkbox" checked={universesInteret.includes(u)} onChange={()=>toggleUnivers(u)} className="h-4 w-4 shrink-0 accent-sky-800"/><span className="min-w-0 break-words">{UNIVERS_LABELS[u]??u}</span></label>)}</div></div>})}{!universes.data?.length&&<p className="text-xs text-slate-600">Aucun périmètre actuellement proposé pour candidature.</p>}</div>}</fieldset>
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2"><label className="min-w-0"><span className={LABEL}>Montant envisagé (€)</span><input value={montantEnvisage} onChange={e=>setMontantEnvisage(e.target.value.replace(/[^0-9]/g,""))} inputMode="numeric" className={INPUT} placeholder="Montant indicatif"/></label><label className="min-w-0"><span className={LABEL}>Durée envisagée</span><select value={horizonMois} onChange={(e)=>setHorizonMois(e.target.value?Number(e.target.value):"")} className={INPUT}><option value="">Non précisé</option>{HORIZONS_MOIS.map(m=><option key={m} value={m}>{m} mois</option>)}</select></label></div><p className="mt-2 text-xs leading-relaxed text-slate-600">Montant et durée restent indicatifs ; les conditions finales ne peuvent être fixées qu’après étude, par écrit.</p>
          {native&&<a href="#investor-transmettre" className="mka-investor-application-next">Étape suivante <ArrowRight size={15}/></a>}
        </section>
        <section id="investor-transmettre" className={PANEL+(native?" mka-investor-application-section":"")}>
          <StepTitle number="04" title="Transmettre votre candidature" desc="La Direction étudie votre demande avant de proposer les suites éventuelles."/>
          <details className="mb-4 rounded-xl bg-slate-50 p-3"><summary className="cursor-pointer text-sm font-semibold text-sky-900">Et après l’envoi ?</summary><ol className="mt-3 list-decimal space-y-2 pl-5 text-xs leading-relaxed text-slate-700"><li>Votre projet et son périmètre sont examinés.</li><li>Les éléments d’identité et de société sont vérifiés avant une éventuelle signature.</li><li>Si le projet est retenu, des conditions écrites précisent le périmètre, la durée, la devise et les obligations de chaque partie.</li><li>Le suivi ne débute qu’après validation contractuelle et vérification des conditions d’activation.</li></ol></details>
          {apply.error&&<p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{apply.error.message}</p>}
          <button type="button" disabled={!canSubmit}
          onClick={() =>
            apply.mutate({
              companyName: companyName.trim(),
              profession: "investisseur",
              countryCode,
              city: ville.trim() || undefined,
              contactName: contactName.trim() || undefined,
              contactEmail: contactEmail.trim() || undefined,
              contactPhone: contactPhone.trim() || undefined,
              message: message.trim() || undefined,
              details: {
                investorType,
                universesInteret,
                ...(montantEnvisage ? { montantEnvisageEur: Number(montantEnvisage) } : {}),
                ...(horizonMois ? { horizonMois } : {}),
                hasCompany: hasCompany ?? false,
                ...(hasCompany
                  ? {
                      ...(legalForm.trim() ? { legalForm: legalForm.trim() } : {}),
                      ...(registrationNumber.trim()
                        ? { registrationNumber: registrationNumber.trim() }
                        : {}),
                      ...(vatNumber.trim() ? { vatNumber: vatNumber.trim() } : {}),
                      ...(addressLine.trim() ? { addressLine: addressLine.trim() } : {}),
                      ...(postalCode.trim() ? { postalCode: postalCode.trim() } : {}),
                      ...(website.trim() ? { website: website.trim() } : {}),
                    }
                  : {
                      wantsCompanyCreationHelp: wantsAccountingHelp,
                      ...(wantsAccountingHelp && accountingNote.trim()
                        ? { accountingNote: accountingNote.trim() }
                        : {}),
                    }),
              },
            })
          }
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-900 px-4 py-3 text-sm font-bold text-white disabled:opacity-40"
          >{apply.isPending ? "Envoi…" : "Envoyer ma candidature"}<ArrowRight size={16}/></button>
          {!canSubmit&&!apply.isPending&&<p className="mt-2 text-xs text-slate-600">Renseignez le nom, le pays disponible dans la liste et votre situation de société. Vérifiez l’adresse e-mail et le montant si renseignés.</p>}
          <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-slate-600"><ShieldCheck size={16} className="mt-0.5 shrink-0 text-[#9b7418]"/>Aucun paiement ni contrat n’est déclenché par cette candidature. Le dossier est examiné avant toute activation.</p>
        </section>
        {isDedicatedVariant("investor")?<details className="mka-investor-info-card"><summary>Guide de préparation et de suivi du projet</summary><InvestorJourneyGuide candidature/></details>:<InvestorJourneyGuide candidature/>}
      </div>
    </div>
  );
}
