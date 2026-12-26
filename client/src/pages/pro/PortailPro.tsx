/**
 * MKA.P-MS — Portail Professionnel (.pro)
 *
 * Porte d'entrée des professionnels, distincte du site grand public :
 * métier → pays → besoins → composition de l'offre → panier → compte →
 * paiement → activation.
 *
 * Les métiers, les services et les montants viennent tous du serveur : rien
 * n'est codé en dur ici, de sorte qu'un nouveau métier apparaisse sans
 * retoucher cette page.
 */
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  Briefcase, Globe, Layers, ShoppingCart, Check, ChevronLeft, ChevronRight,
  AlertCircle, Lock, FileText, Loader2,
} from "lucide-react";
import { trpc } from "../../lib/trpc";
import { useAuth } from "../../lib/auth";
import ProServiceProposals from "./ProServiceProposals";

type Step = "metier" | "pays" | "besoins" | "panier";

const STEPS: { id: Step; label: string; icon: typeof Briefcase }[] = [
  { id: "metier", label: "Mon métier", icon: Briefcase },
  { id: "pays", label: "Mon pays", icon: Globe },
  { id: "besoins", label: "Mes services", icon: Layers },
  { id: "panier", label: "Mon offre", icon: ShoppingCart },
];

const DRAFT_KEY = "mkapms_pro_portal_session";

/** Clé anonyme stable : permet de reprendre un parcours abandonné. */
function useSessionKey(): string {
  return useMemo(() => {
    const existing = localStorage.getItem(DRAFT_KEY);
    if (existing) return existing;
    const key = `pp_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(DRAFT_KEY, key);
    return key;
  }, []);
}

function money(value: number, currency: string) {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency, maximumFractionDigits: 2 }).format(value);
}

export default function PortailPro({embedded=false}:{embedded?:boolean} = {}) {
  const [query,search]=useState("");
  const [expanded,expand]=useState(false);
  const [notice,notify]=useState("");
  const normalize=(text:string)=>text.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  const navigate = useNavigate();
  const { user } = useAuth();
  const sessionKey = useSessionKey();

  const [step, setStep] = useState<Step>("metier");
  const [profession, setProfession] = useState<string | null>(null);
  const [country, setCountry] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);

  const professions = trpc.proPortal.professions.useQuery(
    country ? { countryCode: country } : undefined,
  );
  const countries = trpc.proPortal.countries.useQuery();
  const modules = trpc.proPortal.modules.useQuery(
    { professionCode: profession ?? "", countryCode: country ?? "" },
    { enabled: !!profession && !!country },
  );
  const quote = trpc.proPortal.quote.useQuery(
    { professionCode: profession ?? "", countryCode: country ?? "", moduleCodes: selected },
    { enabled: !!profession && !!country && step === "panier" },
  );
  const requirements = trpc.proPortal.requirements.useQuery(
    { professionCode: profession ?? "", countryCode: country ?? "" },
    { enabled: !!profession && !!country && step === "panier" },
  );
  const saveDraft = trpc.proPortal.saveDraft.useMutation({scope:{id:"pro-draft-"+sessionKey}});

  // Reprise du parcours abandonné.
  const draft = trpc.proPortal.draft.useQuery({ sessionKey },{refetchOnMount:"always"});
  const offer = useLocation().state?.offer;
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    if (embedded || restored || !offer || !countries.data || !professions.data) return;
    if (countries.data.some(c=>c.code===offer.country) && professions.data.some(p=>p.code===offer.job)) {
      setProfession(offer.job);
      setCountry(offer.country);
      setStep("besoins");
    }
    setRestored(true);
  }, [offer, countries.data, professions.data, restored]);
  useEffect(() => {
    if (offer || restored || !draft.isFetchedAfterMount || draft.isError || !draft.data) return;
    setRestored(true);
    if (draft.data.professionCode) setProfession(draft.data.professionCode);
    if (draft.data.countryCode) setCountry(draft.data.countryCode);
    if (draft.data.moduleCodes?.length) setSelected(draft.data.moduleCodes);
    if (!embedded && draft.data.step) setStep(draft.data.step as Step);
  }, [draft.data, draft.isFetchedAfterMount, draft.isError, restored, offer, embedded]);

  // Pré-cochage des services recommandés au premier passage sur l'étape.
  const [prefilled, setPrefilled] = useState(false);
  useEffect(() => {
    if (prefilled || step !== "besoins" || !modules.data) return;
    setPrefilled(true);
    if (selected.length === 0) {
      setSelected(modules.data.filter((m) => (m.recommended && m.code !== "mod_publicite") || m.required).map((m) => m.code));
    }
  }, [step, modules.data, prefilled, selected.length]);

  function persist(next: Partial<{ step: Step; profession: string | null; country: string | null; selected: string[] }>) {
    return saveDraft.mutateAsync({
      sessionKey,
      professionCode: next.profession !== undefined ? next.profession : profession,
      countryCode: next.country !== undefined ? next.country : country,
      moduleCodes: next.selected ?? selected,
      step: next.step ?? step,
    }).then(()=>true,()=>false);
  }

  function goTo(next: Step, message="") {
    setRestored(true);
    search("");
    notify(message);
    setStep(next);
    persist({ step: next });
    requestAnimationFrame(()=>document.getElementById("bpSteps")?.scrollIntoView({block:"start"}));
  }

  function goToSelection(next:Step,job:string|null,place:string|null){
    setRestored(true);search("");notify("");setStep(next);
    persist({profession:job,country:place,selected:job===profession&&place===country?selected:[],step:next});
    requestAnimationFrame(()=>document.getElementById("bpSteps")?.scrollIntoView({block:"start"}));
  }
  function toggleModule(code: string, required: boolean) {
    if (required) return;
    const next = selected.includes(code) ? selected.filter((c) => c !== code) : [...selected, code];
    setSelected(next);
    persist({ selected: next });
  }

  const stepIndex = STEPS.findIndex((s) => s.id === step);
  const selectedCountry = countries.data?.find((c) => c.code === country);
  const selectedProfession = professions.data?.find((p) => p.code === profession);

  const jobs=(professions.data??[]).filter(p=>normalize(p.label+" "+(p.description||"")).includes(normalize(query.trim())));
  const ready=!!selectedCountry && !!selectedProfession;
  function openStep(next: Step){
    if(next==="besoins" || next==="panier"){
      if(!profession) return goTo("metier","Sélectionnez un métier pour personnaliser votre offre.");
      if(!selectedCountry) return goTo("pays","Choisissez votre pays pour voir les services et leurs tarifs.");
      if(!selectedProfession) return goTo("metier","Vérifiez votre métier pour ce pays.");
      if(next==="panier" && (!modules.data?.length || (!selected.length && !modules.data.some(m=>m.required)))) return goTo("besoins","Choisissez vos services avant de consulter votre offre.");
    }
    goTo(next);
  }
  return (
    <div className={embedded?"pb-6":"min-h-screen bg-[#F5F3EF] pb-24"}>
      {!embedded && <>
      {/* En-tête */}
      <div className="bg-[#111] px-4 pt-6 pb-5">
        <Link to="/" className="flex items-center gap-1 text-sm text-white/60 mb-2">
          <ChevronLeft size={14} /> Accueil
        </Link>
        <h1 className="text-xl font-black text-white">
          Portail Professionnel <span className="text-[#D4AF37]">MKA.P-MS</span>
        </h1>
        <p className="mt-1 text-xs text-white/60">
          Composez votre offre service par service. Sélectionnez vos services et options, sans paiement à cette étape.
        </p>
        {/* Point 36 — entrée partenariat : autre relation commerciale que l'abonnement. */}
        <Link
          to="/partenaires/inscription-partenaire"
          className="mt-3 inline-block rounded-lg border border-[#D4AF37]/60 px-3 py-1.5 text-[12px] font-bold text-[#D4AF37]"
        >
          Devenir partenaire MKA.P-MS →
        </Link>
      </div>

      </>}
      <div id="bpSteps" style={{scrollMarginTop:125}}>
      {embedded && <h2 style={{textAlign:"center"}}>Composez votre offre</h2>}
      <div className="px-4 pt-3">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {STEPS.map((s, i) => {
            const Icon = s.icon;
            const active = i === stepIndex;
            return (
              <button
                key={s.id}
                type="button" aria-pressed={active}
                onClick={()=>openStep(s.id)}
                className={`flex items-center justify-center gap-2 rounded-xl py-3 px-1 border font-bold text-sm ${active?"bg-[#07182c] text-white":"bg-white text-[#07182c] border-[#adb7c1]"}`}
              >
                <Icon size={19} color={active?"#efc474":"currentColor"}/> {s.label}
              </button>
            );
          })}
        </div>
      </div>

      {notice && <div role="status" className="mx-4 mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-950">{notice}</div>}
      {(countries.isError||professions.isError) && <div role="alert" className="p-4">Liste indisponible. <button onClick={()=>{void countries.refetch();void professions.refetch()}}>Réessayer</button></div>}
      </div>
      {/* ── Étape 1 : métier ── */}
      {step === "metier" && (
        <div className="px-4 mt-4">
          {!embedded && <h2 className="text-lg text-center font-black mb-3">Quel est votre métier ?</h2>}
          <input type="search" aria-label="Rechercher un métier" placeholder="Rechercher un métier" className="w-full bg-white rounded-xl mb-3 border p-3" value={query} onChange={e=>search(e.target.value)}/>
          {!jobs.length && !!professions.data?.length && <div role="status">Aucun métier trouvé. Modifiez la recherche.</div>}
          {professions.isLoading && <Loading />}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {jobs.slice(0,embedded&&!expanded&&!query?4:jobs.length).map((p) => (
              <button
                key={p.code}
                onClick={() => {
                  const next=country?"besoins":"pays";
                  setProfession(p.code);
                  if(profession!==p.code){setPrefilled(false);setSelected([])}
                  goToSelection(next,p.code,country);
                }}
                style={embedded?{backgroundImage:"linear-gradient(0deg,#03172bf5, #03172b11),url(/b2b-pro/"+(/garage|carros/i.test(p.label)?"garage":/transport|dépann/i.test(p.label)?"transport":/pièce/i.test(p.label)?"pieces":/loueur/i.test(p.label)?"interieur":"vente")+".webp)",backgroundSize:"cover",backgroundPosition:"center",display:"grid",alignContent:"end",minHeight:135}:undefined}
                className={`text-left rounded-xl border p-3 transition hover:border-[#D4AF37] hover:shadow-sm ${
                  profession === p.code ? "border-[#D4AF37] bg-white ring-2 ring-[#D4AF37]/30" : "border-[#E5E7EB] bg-white"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className={embedded?"text-white font-bold text-sm":"text-sm font-bold text-[#111]"}>{p.label}</span>
                  <ChevronRight size={14} className="text-[#D4AF37]" />
                </div>
                {!embedded && p.description && <p className="mt-0.5 text-[11px] text-[#6B7280]">{p.description}</p>}
              </button>
            ))}
          </div>
          {embedded && !query && jobs.length>4 && <button className="mt-3 w-full py-3 font-bold" onClick={()=>expand(!expanded)}>{expanded?"Réduire la liste":"Tous les métiers ("+jobs.length+")"}</button>}
          {professions.data?.length === 0 && !professions.isLoading && (
            <Empty text="Aucun métier n'est encore ouvert pour ce pays." />
          )}
        </div>
      )}

      {/* ── Étape 2 : pays ── */}
      {step === "pays" && (
        <div className="px-4 mt-4">
          <h2 className="text-sm font-black text-[#111] mb-2">Dans quel pays exercez-vous ?</h2>
          <input type="search" aria-label="Rechercher un pays" placeholder="Rechercher un pays" className="w-full bg-white rounded-xl mb-3 border p-3" value={query} onChange={e=>search(e.target.value)}/>
          {countries.isLoading && <Loading />}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {(countries.data ?? []).filter(c=>normalize(c.name+" "+c.code).includes(normalize(query.trim()))).map((c) => (
              <button
                key={c.code}
                onClick={() => {
                  setCountry(c.code);
                  if(country!==c.code){setPrefilled(false);setSelected([])}
                  goToSelection(profession?"besoins":"metier",profession,c.code);
                }}
                className={`rounded-xl border bg-white p-3 text-left transition hover:border-[#D4AF37] ${
                  country === c.code ? "border-[#D4AF37] ring-2 ring-[#D4AF37]/30" : "border-[#E5E7EB]"
                }`}
              >
                <div className="text-sm font-bold text-[#111]">{c.name}</div>
                <div className="text-[10px] text-[#6B7280]">{c.currency}</div>
                {!c.paymentReady && (
                  <div className="mt-1 text-[10px] font-semibold text-orange-600">
                    Prestataire de paiement manquant
                  </div>
                )}
              </button>
            ))}
          </div>
          {countries.data?.length === 0 && !countries.isLoading && (
            <Empty text="Aucun pays n'est actuellement ouvert." />
          )}
        </div>
      )}

      {/* ── Étape 3 : besoins ── */}
      {(step==="besoins"||step==="panier") && !ready && !professions.isLoading && !countries.isLoading && <div role="status" className="p-4">Choisissez un métier disponible dans ce pays. <button className="underline" onClick={()=>openStep(country?"metier":"pays")}>Modifier mon choix</button></div>}
      {ready && step === "besoins" && (
        <div className="px-4 mt-4">
          <h2 className="text-sm font-black text-[#111]">De quoi avez-vous besoin ?</h2>
          <p className="text-[11px] text-[#6B7280] mb-2">
            {selectedProfession?.label} · {selectedCountry?.name}. Cochez ce que vous voulez, retirez le reste.
          </p>
          {modules.isLoading && <Loading />}{(modules.isError||modules.data?.length===0)&&<div role="status">Aucun service disponible pour cette sélection. Modifiez le métier ou le pays.</div>}
          <div className="space-y-2">
            {(modules.data ?? []).map((m) => {
              const isOn = selected.includes(m.code) || m.required;
              return (
                <button
                  key={m.code}
                  onClick={() => toggleModule(m.code, m.required)}
                  aria-pressed={isOn}
                  className={`w-full text-left rounded-xl border p-3 transition ${
                    isOn ? "border-[#D4AF37] bg-white ring-2 ring-[#D4AF37]/30" : "border-[#E5E7EB] bg-white hover:border-[#D4AF37]"
                  } ${m.required ? "cursor-default" : ""}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-bold text-[#111]">{m.label}</span>
                        {m.required && (
                          <span className="rounded-full bg-[#111] px-1.5 py-0.5 text-[9px] font-bold text-[#D4AF37] flex items-center gap-0.5">
                            <Lock size={8} /> Inclus
                          </span>
                        )}
                      </div>
                      {m.description && <p className="mt-0.5 text-[11px] text-[#6B7280]">{m.description}</p>}
                      {m.code === "mod_publicite" && <p className="mt-1 text-[11px] font-semibold text-[#71571e]">Option facultative · demande de visibilité interne à valider. Aucun achat ni diffusion externe automatique.</p>}
                    </div>
                    <div className="shrink-0 text-right">
                      {m.price == null ? (
                        <span className="text-[10px] font-semibold text-orange-600">Tarif à publier</span>
                      ) : (
                        <span className="text-xs font-black text-[#111]">
                          {money(m.price, m.currency ?? "EUR")}
                          {m.periodicity === "monthly" && <span className="text-[10px] font-semibold text-[#6B7280]">/mois</span>}
                        </span>
                      )}
                      <div
                        className={`mt-1 ml-auto h-4 w-4 rounded border flex items-center justify-center ${
                          isOn ? "bg-[#D4AF37] border-[#D4AF37]" : "border-[#D1D5DB]"
                        }`}
                      >
                        {isOn && <Check size={11} className="text-white" />}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
          <button
            onClick={() => openStep("panier")}
            className="mt-4 w-full rounded-xl bg-[#111] py-3 text-sm font-black text-[#D4AF37]"
          >
            Voir mon offre
          </button>
        </div>
      )}

      {/* ── Étape 4 : panier ── */}
      {ready && step === "panier" && (
        <div className="px-4 mt-4 space-y-3">
          <h2 className="text-sm font-black text-[#111]">Votre offre MKA.P-MS Pro</h2>
          {quote.isLoading && <Loading />}
          {quote.isError && <div role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900"><p>{quote.error.message}</p><button className="mt-2 font-bold underline" onClick={() => goTo("besoins")}>Modifier ma sélection</button></div>}
          {quote.data && (
            <>
              <div className="rounded-xl bg-white border border-[#E5E7EB] p-3">
                <div className="text-[11px] text-[#6B7280] mb-2">
                  {selectedProfession?.label} · {selectedCountry?.name}
                </div>
                {quote.data.lines.map((l) => (
                  <div key={l.code} className="flex items-center justify-between py-1.5 border-b border-[#F3F4F6] last:border-0">
                    <span className="text-xs text-[#111]">
                      {l.label}
                      {l.required && <span className="ml-1 text-[9px] font-bold text-[#D4AF37]">INCLUS</span>}
                    </span>
                    <span className="text-xs font-bold text-[#111]">
                      {money(l.price, l.currency)}
                      {l.periodicity === "monthly" && <span className="text-[10px] text-[#6B7280]">/mois</span>}
                    </span>
                  </div>
                ))}
                {quote.data.lines.length === 0 && (
                  <p className="text-xs text-[#6B7280] py-2">Aucun service sélectionné.</p>
                )}
                <div className="mt-2 flex items-center justify-between border-t border-[#E5E7EB] pt-2">
                  <span className="text-sm font-black text-[#111]">Total mensuel</span>
                  <span className="text-lg font-black text-[#111]">
                    {money(quote.data.monthlyTotal, quote.data.currency)}
                    <span className="text-[11px] font-semibold text-[#6B7280]">/mois</span>
                  </span>
                </div>
                {quote.data.oneTimeTotal > 0 && (
                  <div className="flex items-center justify-between text-xs text-[#6B7280]">
                    <span>Frais uniques</span>
                    <span className="font-bold">{money(quote.data.oneTimeTotal, quote.data.currency)}</span>
                  </div>
                )}
              </div>

              {quote.data.unpriced.length > 0 && (
                <Notice
                  tone="warn"
                  title="Services sans tarif publié"
                  text={`${quote.data.unpriced.join(", ")} — ils ne sont pas facturés tant que leur tarif n'est pas publié.`}
                />
              )}

              {!quote.data.paymentReady && (
                <Notice
                  tone="warn"
                  title="Pays configuré — prestataire de paiement manquant"
                  text="Votre offre est enregistrée, mais aucun moyen de paiement n'est encore disponible pour ce pays. Notre équipe vous contacte pour l'activation."
                />
              )}

              {requirements.data && requirements.data.length > 0 && (
                <div className="rounded-xl bg-white border border-[#E5E7EB] p-3">
                  <h3 className="text-xs font-black text-[#111] flex items-center gap-1.5">
                    <FileText size={13} className="text-[#D4AF37]" /> À préparer pour l'activation
                  </h3>
                  <ul className="mt-1.5 space-y-1">
                    {requirements.data.map((r) => (
                      <li key={r} className="text-[11px] text-[#6B7280] flex items-start gap-1.5">
                        <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-[#D4AF37]" /> {r}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {saveDraft.isError && <p role="alert">Votre sélection n’a pas pu être sauvegardée. Réessayez avant de continuer.</p>}
              <button
                disabled={saveDraft.isPending}
                onClick={async () => {
                  if (!await persist({ step: "panier" })) return;
                  // Le dossier légal précède le paiement : métier, pays et
                  // services choisis sont transmis pour ne rien ressaisir.
                  const q = new URLSearchParams({
                    metier: profession ?? "",
                    pays: country ?? "",
                    modules: selected.join(","),
                  });
                  navigate(user ? `/pro/dossier?${q}` : "/connexion?tab=register&next=%2Fpro%2Fdemarrer");
                }}
                className="w-full rounded-xl bg-[#D4AF37] py-3 text-sm font-black text-white"
              >
                {user ? "Créer mon dossier professionnel" : "Créer mon compte professionnel"}
              </button>
              {!user && <button className="w-full py-3 underline" disabled={saveDraft.isPending} onClick={async()=>{
                if(await persist({step:"panier"})) navigate("/connexion?next=%2Fpro%2Fdemarrer");
              }}>Déjà inscrit ? Se connecter pour reprendre mon offre</button>}
              <button
                onClick={() => goTo("besoins")}
                className="w-full rounded-xl border border-[#E5E7EB] bg-white py-2.5 text-xs font-bold text-[#111]"
              >
                Modifier mes services
              </button>
            </>
          )}
        </div>
      )}
      <ProServiceProposals profession={profession} country={country} selected={selected} />
    </div>
  );
}

function Loading() {
  return (
    <div className="flex items-center justify-center py-8 text-[#9CA3AF]">
      <Loader2 size={18} className="animate-spin" />
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="rounded-xl bg-white border border-[#E5E7EB] p-6 text-center">
      <AlertCircle size={24} className="mx-auto text-[#D1D5DB]" />
      <p className="mt-2 text-xs text-[#6B7280]">{text}</p>
    </div>
  );
}

function Notice({ tone, title, text }: { tone: "warn" | "info"; title: string; text: string }) {
  const cls = tone === "warn" ? "border-orange-200 bg-orange-50 text-orange-800" : "border-blue-200 bg-blue-50 text-blue-800";
  return (
    <div className={`rounded-xl border p-3 ${cls}`}>
      <div className="text-xs font-black">{title}</div>
      <p className="mt-0.5 text-[11px]">{text}</p>
    </div>
  );
}
