import {digitalCommerceReadOnly} from "../lib/nativeDigitalCommerce";
import {NATIVE_DIGITAL_PURCHASE_UNAVAILABLE,NATIVE_DIGITAL_CONSUMPTION_ONLY} from "@shared/native-digital-commerce";
import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import {isDedicatedVariant} from "../lib/appVariant";
import {IA_GENERAL_AUDIENCES,IA_GENERAL_CATALOG,IA_AUTOMOTIVE_CATALOG,iaCatalogPath,iaOfferInCatalog,type IaCatalogScope} from "@shared/ia-catalog-scope";
import "./OffresIA.css";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronRight,
  Gift,
  Loader2,
  Sparkles,
  Wallet,
} from "lucide-react";
import MetaSEO from "../components/MetaSEO";
import { trpc } from "../lib/trpc";
import { getToken,useAuth } from "../lib/auth";
import {useScopedRead} from "../lib/useScopedRead";
import {iaPeriodEndMs,iaSubscriptionPeriodActive} from "@shared/ia-subscription-period";
import { useCurrency } from "../lib/currency";

/* ══════════════════════════════════════════════════════════════════════════
   AL-HOUDOUD·M — Abonnements (/ia/abonnements), page commerciale PUBLIQUE.
   Données réelles : trpc.iaCommerce.catalog (uniquement les offres actives —
   rien n'est vendable ici tant que le PDG ne l'a pas validé depuis
   /superadmin/tarifs-ia). Jamais de prix ni de catalogue en dur : tout vient
   du registre central via le routeur iaCommerce, déjà construit et figé.

   Mêmes libellés d'audience que l'écran PDG (AdminTarifsIA.tsx) — non
   importés (cet écran n'exporte rien), simplement recopiés à l'identique
   pour ne jamais diverger dans le vocabulaire présenté au PDG et au public.
   ══════════════════════════════════════════════════════════════════════════ */

const AUDIENCE_LABELS: Record<string, string> = {
  particulier: "Particuliers",
  professionnel: "Professionnels",
  developpeur: "Développeurs",
  automobile: "Automobile (add-on)",
  marchand: "Marchands & e-commerce",
  equipe: "Équipes & organisations",
  specialise: "Offres spécialisées",
};

const DUREE_LABELS: Record<string, string> = {
  hebdomadaire: "Hebdo",
  mensuel: "Mensuel",
  annuel: "Annuel",
};
const DUREE_ORDER = ["hebdomadaire", "mensuel", "annuel"];

interface TierProductMeta {
  tier: string;
  periodiciteLabel: "hebdomadaire" | "mensuel" | "annuel" | "ponctuel";
  creditsInclus: number;
  overageEurParUnite: number | null;
  features: string[];
  seatBased?: boolean;
}
interface TierProduct {
  code: string;
  name: string;
  price: number;
  meta: TierProductMeta | null;
  refundPolicy?: string | null;
  validityDays?: number;
}

/** Une formule (ex. « Particulier Essentiel ») avec un sélecteur de durée quand plusieurs existent. */
function TierCard({
  produits,
  codesActifs,
  onChoisir,
  codePending,
  format,
  checking,
  readonly,
}: {
  produits: TierProduct[];
  codesActifs: Set<string>;
  onChoisir: (code: string) => void;
  codePending: string | null;
  format: (eur: number) => string;
  checking:boolean;
  readonly:boolean;
}) {
  const durees = DUREE_ORDER.filter((d) => produits.some((p) => p.meta?.periodiciteLabel === d));
  const [duree, setDuree] = useState<string>(durees[0] ?? produits[0]?.meta?.periodiciteLabel ?? "mensuel");
  const actuel = produits.find((p) => p.meta?.periodiciteLabel === duree) ?? produits[0];
  if (!actuel) return null;
  const estActif = codesActifs.has(actuel.code);

  return (
    <div data-testid="ia-tier-card" className="alhud-offer-card flex min-w-0 flex-col rounded-xl bg-white border border-[#E5E7EB] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="alhud-tier-title min-w-0 break-words text-sm font-bold text-[#111]">{actuel.meta?.tier ?? actuel.name}</h3>
        {actuel.meta?.seatBased && (
          <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-600">Prix / siège</span>
        )}
      </div>

      {durees.length > 1 && (
        <div role="group" aria-label="Période de facturation" className={`alhud-cadence mt-3 grid gap-1.5 ${durees.length===2?"grid-cols-2":"grid-cols-3"}`}>
          {durees.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDuree(d)}
              aria-pressed={duree === d}
              className={`min-h-11 min-w-0 rounded-lg px-1 py-2 text-xs leading-tight break-words font-bold transition ${
                duree === d ? "bg-[#111] text-white" : "bg-[#F5F3EF] text-[#6B7280] hover:bg-[#EDE9E1]"
              }`}
            >
              {DUREE_LABELS[d] ?? d}
            </button>
          ))}
        </div>
      )}

      <div className="alhud-tier-price mt-3 flex flex-wrap items-baseline gap-1">
        <span className="min-w-0 break-words text-xl font-black text-[#111]">{format(actuel.price)}</span>
        <span className="text-[11px] text-[#9CA3AF]">/ {DUREE_LABELS[actuel.meta?.periodiciteLabel ?? ""] ?? actuel.meta?.periodiciteLabel}</span>
      </div>
      <p className="alhud-tier-quota mt-1 text-[11px] text-[#6B7280]">
        {actuel.meta?.creditsInclus ?? 0} unités AL-HOUDOUD·M incluses
        {actuel.meta?.overageEurParUnite != null ? ` · dépassement ${actuel.meta.overageEurParUnite.toFixed(2)} €/unité` : ""}
      </p>

      <ul className="alhud-tier-features mt-3 flex-1 space-y-1.5">
        {(actuel.meta?.features ?? []).map((f, i) => (
          <li key={i} className="flex gap-1.5 text-[11px] text-[#374151]">
            <Check size={12} className="mt-0.5 shrink-0 text-[#D4AF37]" />
            <span className="min-w-0 break-words">{f}</span>
          </li>
        ))}
      </ul>

      {(actuel.refundPolicy||!!actuel.validityDays)&&<details className="alhud-tier-conditions"><summary>Conditions de cette période</summary>{!!actuel.validityDays&&<p>Durée : {actuel.validityDays} jours.</p>}{actuel.refundPolicy&&<p>{actuel.refundPolicy}</p>}</details>}
      <button
        type="button"
        data-testid={"ia-choose-"+actuel.code}
        onClick={() => onChoisir(actuel.code)}
        disabled={readonly || checking || estActif || codePending !== null}
        className={`alhud-tier-action mt-4 min-h-11 rounded-lg px-2 py-2 text-xs font-bold transition disabled:opacity-70 ${
          estActif ? "bg-green-50 text-green-700" : "bg-[#111] text-white hover:bg-[#222]"
        }`}
      >
        {checking?"Vérification de la période…":estActif ? "Abonnement actif" : readonly ? NATIVE_DIGITAL_PURCHASE_UNAVAILABLE : codePending === actuel.code ? "Redirection…" : "Choisir cette formule"}
      </button>
    </div>
  );
}

export default function OffresIA({scope="generaliste"}:{scope?:IaCatalogScope}={}) {
  const [params]=useSearchParams();
  // Former automobile deep links lead to the separate integrated catalogue.
  // The dedicated IA app never displays the automotive family, even by direct URL.
  if(isDedicatedVariant("intelligence")&&(scope==="automobile"||params.get("audience")==="automobile"))return <Navigate to={IA_GENERAL_CATALOG} replace/>;
  if(scope==="generaliste"&&params.get("audience")==="automobile")return <Navigate to={IA_AUTOMOTIVE_CATALOG} replace/>;
  return <OffresIACatalogue key={scope} scope={scope}/>;
}
function OffresIACatalogue({scope}:{scope:IaCatalogScope}) {
  const automotive=scope==="automobile", catalogPath=iaCatalogPath(scope);
  const audiences:readonly string[]=automotive?["automobile"]:IA_GENERAL_AUDIENCES;
  const readonly=digitalCommerceReadOnly();
  const { user,token,isSessionLoading } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { format } = useCurrency();

  const catalog = trpc.iaCommerce.catalog.useQuery({scope});
  const utils=trpc.useUtils();
  const mesAbonnements=useScopedRead(!!user,"ia-subscription-periods",signal=>utils.client.iaCommerce.mine.query(undefined,{signal}));
  const [clock,setClock]=useState(Date.now);

  const produits = (catalog.data ?? []).filter(p=>iaOfferInCatalog(p,scope));
  type P = (typeof produits)[number];

  const chargement = catalog.isLoading;
  const erreur = catalog.error;
  const vide = !chargement && !erreur && produits.length === 0;

  const decouverte = produits.find((p) => p.meta?.kind === "decouverte");
  const essaiProduit = produits.find((p) => p.meta?.kind === "essai_gratuit");
  const aDesAbonnements = produits.some((p) => p.meta?.kind === "abonnement");

  const now=Math.max(clock,Date.now());
  const ownPeriods=(mesAbonnements.data??[]).filter(s=>s.userId===user?.id);
  const codesActifs=new Set(ownPeriods.filter(s=>iaSubscriptionPeriodActive(s,now)).map(s=>s.planCode));
  const nextExpiry=ownPeriods.reduce<number|null>((nearest,s)=>{
    const end=iaPeriodEndMs(s.currentPeriodEnd);
    return s.status==="active"&&end!==null&&end>now&&(nearest===null||end<nearest)?end:nearest;
  },null);
  // Re-evaluate the exact boundary even on a long-lived open page. Timer
  // is capped to the browser maximum; validation is repeated on visibility.
  useEffect(()=>{
    const refresh=()=>setClock(Date.now());
    const timer=nextExpiry===null?undefined:window.setTimeout(refresh,Math.min(2147483647,Math.max(1,nextExpiry-Date.now()+1)));
    window.addEventListener("focus",refresh);
    document.addEventListener("visibilitychange",refresh);
    return()=>{if(timer!==undefined)window.clearTimeout(timer);window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh);};
  },[nextExpiry,clock]);

  const parAudience = new Map<string, Map<string, P[]>>();
  for (const p of produits) {
    if (p.meta?.kind !== "abonnement") continue;
    const audience = p.meta.audience;
    const byTier = parAudience.get(audience) ?? new Map<string, P[]>();
    const liste = byTier.get(p.meta.tier) ?? [];
    liste.push(p);
    byTier.set(p.meta.tier, liste);
    parAudience.set(audience, byTier);
  }

  const audienceDemandee=params.get("audience");
  const [tab, setTab] = useState<string>(audienceDemandee&&audiences.includes(audienceDemandee)?audienceDemandee:audiences[0]);
  const [tabChoisiManuellement, setTabChoisiManuellement] = useState(false);
  useEffect(()=>{if(audienceDemandee&&audiences.includes(audienceDemandee)){setTab(audienceDemandee);setTabChoisiManuellement(false);}},[audienceDemandee]);

  // Par défaut, ouvre la première catégorie qui a réellement des offres
  // actives plutôt qu'une catégorie vide (normal en début de déploiement,
  // le PDG activant les audiences une à une).
  useEffect(() => {
    if (tabChoisiManuellement || !catalog.data) return;
    if(audienceDemandee&&audiences.includes(audienceDemandee)){setTab(audienceDemandee);return;}
    const premiereNonVide = audiences.find((a) => (parAudience.get(a)?.size ?? 0) > 0);
    if (premiereNonVide) setTab(premiereNonVide);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalog.data,audienceDemandee]);

  const [pendingCode, setPendingCode] = useState<string | null>(null);
  const [checkoutErr, setCheckoutErr] = useState<string | null>(null);
  const [essaiOk, setEssaiOk] = useState<{ creditsInclus: number; finPeriode: Date } | null>(null);
  const [essaiErr, setEssaiErr] = useState<string | null>(null);

  const checkout=trpc.iaCommerce.checkoutAbonnement.useMutation();
  useEffect(()=>{setPendingCode(null);setCheckoutErr(null);setEssaiOk(null);setEssaiErr(null);},[token]);
  const essai = trpc.iaCommerce.startFreeTrial.useMutation();

  function lancerCheckout(code: string) {
    if(readonly)return;
    setCheckoutErr(null);
    if(isSessionLoading)return;
    if (!user) {
      navigate(`/connexion?next=${encodeURIComponent(automotive?catalogPath:audiences.includes(tab)?catalogPath+"?audience="+tab:catalogPath)}`);
      return;
    }
    if(!token||token!==getToken()||isSessionLoading||checkout.isPending)return;
    const product=produits.find(p=>p.code===code);
    if(!product)return;
    if(product.meta?.kind==="abonnement"&&(mesAbonnements.isLoading||codesActifs.has(code)))return;
    setPendingCode(code);
    const credential=token;
    checkout.mutate({code},{
      onSuccess:r=>{if(credential!==getToken())return;if(r.configured&&r.url)window.location.href=r.url;else {setPendingCode(null);setCheckoutErr("Le paiement est momentanément indisponible. Aucun abonnement n’a été activé.");}},
      onError:err=>{if(credential!==getToken())return;setCheckoutErr(err.message||"Impossible de démarrer le paiement pour le moment.");setPendingCode(null);},
    });
  }

  function lancerEssai() {
    if(automotive||!essaiProduit)return;
    setEssaiErr(null);
    if (!user) {
      navigate(`/connexion?next=${encodeURIComponent(automotive?catalogPath:audiences.includes(tab)?catalogPath+"?audience="+tab:catalogPath)}`);
      return;
    }
    if(!token||token!==getToken()||isSessionLoading||essai.isPending)return;
    const credential=token;
    essai.mutate(undefined,{
      onSuccess:r=>{if(credential!==getToken())return;setEssaiErr(null);setEssaiOk({creditsInclus:r.creditsInclus,finPeriode:new Date(r.finPeriode)});},
      onError:err=>{if(credential!==getToken())return;setEssaiErr(err.message||"Impossible d'activer l'essai gratuit pour le moment.");},
    });
  }

  return (
    <div className="alhud-offers min-h-screen pb-16" data-ia-catalog-scope={scope}>
      <MetaSEO
        title={automotive?"IA automobile MKA.P-MS — Abonnements et options":"AL-HUDHUD·M — Abonnements & crédits IA"}
        description={automotive?"Découvrez les options IA automobiles intégrées à MKA.P-MS, distinctes de la plateforme IA généraliste.":"Découvrez AL-HUDHUD·M, votre assistant généraliste indépendant, puis comparez les offres réelles par profil et période."}
        url={"https://www.mkapms.site"+catalogPath}
      />

      <div className="alhud-offer-hero">
        {automotive?<nav className="alhud-family-nav" aria-label="Familles d’offres IA">
          <Link to={IA_AUTOMOTIVE_CATALOG} aria-current="page">Automobile</Link>
          <Link to={IA_GENERAL_CATALOG}>IA généraliste</Link>
        </nav>:null}
        <p className="alhud-offer-eyebrow">{automotive?"MKA.P-MS · IA intégrée":"Votre assistant indépendant"}</p>
        <h1 className="alhud-offer-title"><Sparkles size={26} aria-hidden="true"/> {automotive?"IA automobile — Abonnements":"AL-HUDHUD·M — Abonnements"}</h1>
        {automotive?<><p>Les options IA automobiles accompagnent votre activité sur la plateforme MKA.P-MS. Elles complètent les abonnements marketplace existants sans les remplacer.</p><Link to="/intelligences" className="alhud-offer-cta">Ouvrir l’assistant de la plateforme <ChevronRight size={16}/></Link><p className="alhud-offer-note">L’accès Travail & activité professionnelle de l’assistant requiert son propre abonnement IA professionnel éligible. Consultez la famille « IA généraliste » pour ces offres distinctes. Les fonctionnalités restent soumises aux droits vérifiés : la préparation d’annonce assistée exige actuellement un abonnement Vitrine éligible et des crédits.</p></>:<>
          <p>Choisissez l’offre adaptée à vos usages : vie quotidienne, rédaction, analyse, projets, développement et travail professionnel, selon les fonctionnalités et droits réels de votre formule. La préparation ou l’assistance ne vaut pas exécution ou publication automatique.</p>
          <Link to="/intelligence" className="alhud-offer-cta">Ouvrir la discussion publique sans abonnement <ChevronRight size={16}/></Link>
          <p className="alhud-offer-note">Discussion générale gratuite sans compte, dans les limites du service disponible. Les projets privés et les offres payantes ont leurs propres conditions d’accès.</p>
        </>}
      </div>
      <div className="alhud-offer-content">
      {readonly&&<p role="status" className="mx-4 mt-4 rounded-xl border bg-white p-3 text-sm">{NATIVE_DIGITAL_CONSUMPTION_ONLY}</p>}
      {!readonly&&params.get("success") === "1" && (
        <div className="mx-4 mt-4 rounded-xl border border-green-200 bg-green-50 p-3 text-xs text-green-800">
          <p className="flex items-center gap-2 font-bold"><CheckCircle2 size={14} /> Retour du prestataire de paiement</p>
          <p className="mt-1">La confirmation définitive arrive automatiquement dès que l'encaissement est confirmé.</p>
        </div>
      )}
      {!readonly&&params.get("canceled") === "1" && (
        <div className="mx-4 mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          <p className="flex items-center gap-2 font-bold"><AlertTriangle size={14} /> Paiement annulé</p>
          <p className="mt-1">Rien n'a été débité, vous pouvez réessayer quand vous voulez.</p>
        </div>
      )}
      {user&&mesAbonnements.isError&&<p role="status" className="mx-4 mt-4 text-sm text-slate-600">Impossible de vérifier vos périodes. Une souscription éventuelle sera vérifiée par le serveur avant paiement.</p>}
      {checkoutErr && (
        <div className="mx-4 mt-4 flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
          <span>{checkoutErr}</span>
          <button onClick={() => setCheckoutErr(null)} aria-label="Fermer" className="shrink-0 text-red-500">✕</button>
        </div>
      )}

      {chargement && (
        <div className="flex justify-center py-10 text-[#6B7280]"><Loader2 className="animate-spin" size={20} /></div>
      )}
      {erreur && !chargement && (
        <p className="px-4 py-6 text-center text-sm text-red-600">Catalogue indisponible pour le moment : {erreur.message}</p>
      )}

      {vide && (
        <div className="px-4 py-14 text-center">
          <Sparkles size={32} className="mx-auto text-[#D4AF37]" />
          <p className="mt-3 text-sm font-bold text-[#111]">Rien n'est encore disponible à l'achat.</p>
          <p className="mx-auto mt-2 max-w-sm text-xs text-[#6B7280]">
            {automotive?"Aucune option automobile active pour le moment.":"La grille tarifaire AL-HUDHUD·M est en préparation et sera publiée dès validation par la Direction."} Revenez bientôt.
          </p>
        </div>
      )}

      {!chargement && !erreur && (decouverte || essaiProduit) && (
        <section className="alhud-discovery mx-4 mt-4">
          <div className="rounded-xl border-2 border-dashed border-[#D4AF37] bg-[#FFFDF5] p-4">
            <p className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wide text-[#B8960C]">
              <Gift size={14} /> Offre découverte — pas l'abonnement normal
            </p>
            <p className="mt-1 text-[11px] text-[#6B7280]">
              Pour essayer AL-HOUDOUD·M avant de choisir un abonnement : courte durée, prix symbolique ou gratuit, jamais reconduit automatiquement.
            </p>

            <div className="mt-3 grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2">
              {decouverte && (
                <div className="rounded-xl bg-white border border-[#D4AF37]/40 p-4">
                  <h3 className="text-sm font-bold text-[#111]">{decouverte.name}</h3>
                  <p className="mt-1 text-lg font-black text-[#B8960C]">
                    {format(decouverte.price)} <span className="text-[10px] font-normal text-[#9CA3AF]">/ {decouverte.validityDays} jours</span>
                  </p>
                  <ul className="mt-2 space-y-1.5">
                    {(decouverte.meta?.features ?? []).map((f, i) => (
                      <li key={i} className="flex gap-1.5 text-[11px] text-[#374151]">
                        <Check size={12} className="mt-0.5 shrink-0 text-[#D4AF37]" /> <span className="min-w-0 break-words">{f}</span>
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    onClick={() => lancerCheckout(decouverte.code)}
                    disabled={readonly||checkout.isPending}
                    className="mt-3 w-full rounded-lg bg-[#D4AF37] py-2 text-xs font-bold text-white transition hover:bg-[#c29f2f] disabled:opacity-70"
                  >
                    {readonly?NATIVE_DIGITAL_PURCHASE_UNAVAILABLE:checkout.isPending && pendingCode === decouverte.code ? "Redirection…" : `Découvrir pour ${format(decouverte.price)}`}
                  </button>
                </div>
              )}

              {essaiProduit && (
                <div className="rounded-xl bg-white border border-[#D4AF37]/40 p-4">
                  <h3 className="text-sm font-bold text-[#111]">{essaiProduit.name}</h3>
                  <p className="mt-1 text-lg font-black text-green-600">
                    Gratuit <span className="text-[10px] font-normal text-[#9CA3AF]">/ {essaiProduit.validityDays} jours — une fois par compte</span>
                  </p>
                  <ul className="mt-2 space-y-1.5">
                    {(essaiProduit.meta?.features ?? []).map((f, i) => (
                      <li key={i} className="flex gap-1.5 text-[11px] text-[#374151]">
                        <Check size={12} className="mt-0.5 shrink-0 text-[#D4AF37]" /> <span className="min-w-0 break-words">{f}</span>
                      </li>
                    ))}
                  </ul>
                  {essaiOk ? (
                    <p className="mt-3 rounded-lg bg-green-50 p-2 text-[11px] font-semibold text-green-700">
                      Essai activé : {essaiOk.creditsInclus} unités jusqu'au {essaiOk.finPeriode.toLocaleDateString("fr-FR")}.
                    </p>
                  ) : (
                    <button
                      type="button"
                      onClick={lancerEssai}
                      disabled={essai.isPending}
                      className="mt-3 w-full rounded-lg bg-[#111] py-2 text-xs font-bold text-white transition hover:bg-[#222] disabled:opacity-70"
                    >
                      {essai.isPending ? "Activation…" : "Essai gratuit (3 jours)"}
                    </button>
                  )}
                  {essaiErr && <p className="mt-2 text-[11px] text-red-600">{essaiErr}</p>}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {!chargement && !erreur && aDesAbonnements && (
        <section className="alhud-plan-comparison mt-8 px-4">
          <h2 className="alhud-offer-section-heading text-center">Abonnements par profil</h2><p className="alhud-offer-section-note">Comparez les offres et sélectionnez la même période pour comparer les tarifs et les unités. Chaque période se souscrit explicitement, sans reconduction automatique.</p>
          <div className="mt-3 pb-1">
            <div role="group" aria-label="Profils d’abonnement" className="flex flex-wrap justify-center gap-2">
              {audiences.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => {
                    setTabChoisiManuellement(true);
                    setTab(a);
                  }}
                  aria-pressed={tab === a}
                  className={`alhud-profile-tab min-h-11 max-w-full rounded-xl px-3 py-2 text-xs font-bold transition ${
                    tab === a ? "bg-[#111] text-white" : "border border-[#E5E7EB] bg-white text-[#6B7280] hover:bg-[#F0EEE8]"
                  }`}
                >
                  {AUDIENCE_LABELS[a]}
                </button>
              ))}
            </div>
          </div>

          <div className="alhud-plan-grid mx-auto mt-5 grid max-w-7xl min-w-0 grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[...(parAudience.get(tab)?.entries() ?? [])].map(([tier, prods]) => (
              <TierCard readonly={readonly} key={tab+":"+tier} produits={prods} codesActifs={codesActifs} onChoisir={lancerCheckout} codePending={pendingCode} format={format} checking={isSessionLoading||!!user&&mesAbonnements.isLoading} />
            ))}
          </div>

          {!(parAudience.get(tab)?.size) && (
            <p className="mt-8 text-center text-xs text-[#9CA3AF]">Aucune offre active dans cette catégorie pour le moment.</p>
          )}
        </section>
      )}

      {!chargement && !erreur && !vide && (
        <div className="alhud-credit-card mx-4 mt-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-white p-4">
          <div className="flex items-center gap-2 text-xs text-[#6B7280]">
            <Wallet size={16} className="shrink-0 text-[#D4AF37]" />
            <span>{readonly?"Consultez vos unités existantes et leur historique.":"Besoin de recharger votre solde sans reprendre un abonnement ? Des packs de crédits sont disponibles dans votre portefeuille."}</span>
          </div>
          <Link to="/utilisateurs/portefeuille-ia" className="flex shrink-0 items-center gap-1 text-xs font-bold text-[#D4AF37]">
            Portefeuille <ChevronRight size={14} />
          </Link>
        </div>
      )}
      </div>
    </div>
  );
}
