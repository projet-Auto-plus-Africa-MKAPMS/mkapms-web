/**
 * Centre de Contrôle Intelligent — Système Intelligent MKA.P-MS
 *
 * Page réservée : PDG uniquement (super_admin).
 *
 * Affiche :
 * - Recherches sans résultat
 * - Données à valider
 * - Doublons détectés
 * - Faux comptes suspects
 * - Annonces suspectes
 * - Erreurs détectées
 * - Recommandations
 * - Activité en temps réel
 */
import { useState, useEffect, useRef } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { trpc } from "../../lib/trpc";
import { getToken, useAuth } from "../../lib/auth";
import {useScopedRead} from "../../lib/useScopedRead";
import { DEV_WATCH_PAGE_SIZE, DEV_WATCH_SELECTION_MAX } from "@shared/smart-dev-watch";
import "./control-room.css";
import {
  Brain,
  ChevronLeft,
  AlertTriangle,
  Search,
  Activity,
  Shield,
  Eye,
  Database,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  ChevronRight,
  Star,
  BarChart3,
  FileWarning,
  Users,
  Layers,
  GraduationCap,
  Send,
  Globe,
  Share2,
  Link2,
  Lightbulb,
  Plus,
  Cpu,
  ExternalLink,
  BookOpen,
  Zap,
  HeartPulse,
  Boxes,
  Gauge,
  TrendingUp,
  TrendingDown,
  CalendarDays,
} from "lucide-react";

type Tab = "dashboard" | "rapport" | "etat" | "qualite" | "evolution" | "alertes" | "apprentissage" | "connaissances" | "savoir" | "optimisation" | "moteurs" | "developpements" | "recherches" | "doublons" | "suspects" | "annonces" | "badges" | "sante" | "journal" | "validations" | "avis" | "comportement" | "iaVisibilite";

const TABS: { key: Tab; label: string; icon: typeof Brain }[] = [
  { key: "dashboard", label: "Vue d'ensemble", icon: BarChart3 },
  { key: "rapport", label: "Rapport quotidien", icon: CalendarDays },
  { key: "etat", label: "État plateforme", icon: HeartPulse },
  { key: "qualite", label: "Qualité", icon: Gauge },
  { key: "evolution", label: "Évolution autonome", icon: Lightbulb },
  { key: "alertes", label: "Alertes", icon: AlertTriangle },
  { key: "apprentissage", label: "Apprentissage privé", icon: GraduationCap },
  { key: "connaissances", label: "Connaissances externes", icon: Globe },
  { key: "savoir", label: "Base de connaissances", icon: BookOpen },
  { key: "optimisation", label: "Auto-optimisation", icon: Zap },
  { key: "moteurs", label: "Moteurs connectés", icon: Cpu },
  { key: "developpements", label: "Développements", icon: Boxes },
  { key: "recherches", label: "Recherches", icon: Search },
  { key: "doublons", label: "Doublons", icon: Layers },
  { key: "suspects", label: "Comptes suspects", icon: Users },
  { key: "annonces", label: "Annonces", icon: FileWarning },
  { key: "badges", label: "Badges", icon: Star },
  { key: "sante", label: "Santé plateforme", icon: Activity },
  { key: "journal", label: "Journal", icon: Database },
  { key: "validations", label: "Validations", icon: CheckCircle2 },
  { key: "avis", label: "Avis", icon: Eye },
  { key: "comportement", label: "Comportement", icon: Activity },
  { key: "iaVisibilite", label: "IA — Visibilité et pilotage intelligent", icon: Globe },
];

const TAB_GROUPS: {label:string; keys:Tab[]}[] = [
  {label:"Pilotage",keys:["dashboard","rapport","etat","qualite","sante","alertes","journal","validations"]},
  {label:"Moteurs & évolution",keys:["moteurs","evolution","optimisation","developpements"]},
  {label:"Confiance & activité",keys:["recherches","doublons","suspects","annonces","badges","avis","comportement"]},
  {label:"Intelligence & connaissances",keys:["apprentissage","connaissances","savoir","iaVisibilite"]},
];

const normalizeSearch = (s:string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
export default function ControlCenter() {
  const { user,token,isSessionLoading } = useAuth();
  if (isSessionLoading || token !== getToken()) return <div className="p-5 text-sm" role="status">Vérification de la session…</div>;
  if (!user || !token || user.role!=="super_admin") return <Navigate to="/" replace />;
  return <ControlRoom key={`${user.id}:${token}`} isPdg={true}/>;
}

function ControlRoom({isPdg}:{isPdg:boolean}) {
  const [params,setParams]=useSearchParams();
  const [query,setQuery]=useState("");
  const heading=useRef<HTMLHeadingElement>(null);
  const rail=useRef<HTMLElement>(null);
  const [edges,setEdges]=useState({left:false,right:false});
  const tabs=TABS.filter(t=>isPdg||!["apprentissage","iaVisibilite"].includes(t.key));
  const current=tabs.find(t=>t.key===params.get("tab"))??tabs[0];
  const tab=current.key;
  const journalPendingOnly=tab==="journal"&&params.get("validation")==="pending";
  const alertSeverity=tab==="alertes"&&params.get("severity")==="critical"?"critical":undefined;
  function navigate(t: Tab, opts?: { journalPendingOnly?: boolean;alertSeverity?:"critical" }, fromRail=false) {
    if(!tabs.some(x=>x.key===t))return;
    setParams(previous=>{
      const next=new URLSearchParams(previous);
      next.set("tab",t);
      next.delete("validation");next.delete("severity");
      if(t==="journal"&&opts?.journalPendingOnly)next.set("validation","pending");
      if(t==="alertes"&&opts?.alertSeverity)next.set("severity",opts.alertSeverity);
      return next;
    });
    setQuery("");
    if(!fromRail)requestAnimationFrame(()=>heading.current?.focus({preventScroll:true}));
  }
  const matches=(s:string)=>normalizeSearch(s).includes(normalizeSearch(query.trim()));
  const visibleTabs=tabs.filter(t=>matches(t.label)||TAB_GROUPS.some(g=>g.keys.includes(t.key)&&matches(g.label)));
  function measureRail(){
    const node=rail.current;if(!node)return;
    const left=node.scrollLeft>1,right=node.scrollWidth-node.clientWidth-node.scrollLeft>1;
    setEdges(previous=>previous.left===left&&previous.right===right?previous:{left,right});
  }
  function scrollRail(direction:number){
    const node=rail.current;if(!node)return;
    node.scrollBy({left:direction*Math.max(120,node.clientWidth*.8),behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
  }
  useEffect(()=>{
    const node=rail.current;if(!node)return;
    const active=node.querySelector<HTMLButtonElement>('[aria-current="page"]');
    if(active&&!query){
      const bounds=node.getBoundingClientRect(),item=active.getBoundingClientRect();
      if(item.left<bounds.left+8)node.scrollLeft+=item.left-bounds.left-8;
      else if(item.right>bounds.right-8)node.scrollLeft+=item.right-bounds.right+8;
    }
    measureRail();
    const observer=new ResizeObserver(measureRail);observer.observe(node);
    return ()=>observer.disconnect();
  },[tab,query]);
  return (
    <div className="smart-control-room min-h-screen pb-24">
      <header className="smart-control-hero">
        <div className="smart-control-atmosphere" aria-hidden="true"/>
        <div className="smart-control-header">
          <Link to="/admin" className="smart-control-back"><ChevronLeft size={17}/> Administration</Link>
          <span className="smart-control-role"><Shield size={15}/> {isPdg?"Direction générale":"Direction"}</span>
        </div>
        <div className="smart-control-brand">
          <span className="smart-control-mark"><Brain size={28}/></span>
          <div><p>MKA.P-MS · SMART ENGINE</p><h1>Système Intelligent MKA.P-MS</h1><span>Centre de contrôle et de pilotage de la plateforme principale.</span></div>
        </div>
        <div className="smart-control-header-links">
          <Link to="/admin/systeme-intelligent"><Gauge size={17}/> Audit & capacités <ChevronLeft className="rotate-180" size={16}/></Link>
          {isPdg&&<Link to="/admin/intelligences/direction"><Brain size={17}/> AL-HUDHUD·M · Direction <ChevronLeft className="rotate-180" size={16}/></Link>}
        </div>
      </header>
      <div className="smart-control-layout">
        <section className="smart-control-module-rail" aria-label="Accès aux modules">
          <div className="smart-control-module-toolbar">
            <label className="smart-control-search"><Search size={16} aria-hidden="true"/><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Rechercher un module" aria-label="Rechercher un module"/></label>
            <div className="smart-control-scroll-buttons">
              <button type="button" aria-label="Modules précédents" aria-controls="smart-control-nav" disabled={!edges.left} onClick={()=>scrollRail(-1)}><ChevronLeft size={20}/></button>
              <button type="button" aria-label="Modules suivants" aria-controls="smart-control-nav" disabled={!edges.right} onClick={()=>scrollRail(1)}><ChevronRight size={20}/></button>
            </div>
          </div>
          <nav id="smart-control-nav" ref={rail} className="smart-control-navigation" aria-label="Modules du Système Intelligent" onScroll={measureRail}>
            {visibleTabs.map(t=><button type="button" key={t.key} aria-current={tab===t.key?"page":undefined} aria-controls="smart-control-panel" onClick={()=>navigate(t.key,undefined,true)}><t.icon size={16} aria-hidden="true"/><span>{t.label}</span></button>)}
            {!visibleTabs.length&&<p className="smart-control-no-modules" role="status">Aucun module trouvé.</p>}
          </nav>
        </section>
      {/* Content */}
      <div id="smart-control-panel" className="smart-control-content" role="region" aria-labelledby="smart-control-heading">
        <h2 id="smart-control-heading" className="smart-control-current" ref={heading} tabIndex={-1}>{current.label}</h2>
        {tab === "dashboard" && <DashboardTab onNavigate={navigate} isPdg={isPdg} />}
        {tab === "rapport" && <RapportTab onNavigate={navigate} />}
        {tab === "etat" && <EtatPlateformeTab onNavigate={navigate} />}
        {tab === "qualite" && <QualiteTab />}
        {tab === "evolution" && <EvolutionTab isPdg={isPdg} />}
        {tab === "alertes" && <AlertesTab initialSeverity={alertSeverity} />}
        {tab === "apprentissage" && <ApprentissageTab />}
        {tab === "connaissances" && <ConnaissancesTab />}
        {tab === "savoir" && <BaseConnaissancesTab />}
        {tab === "optimisation" && <OptimisationTab />}
        {tab === "moteurs" && <MoteursTab />}
        {tab === "developpements" && <DeveloppementsTab />}
        {tab === "recherches" && <RecherchesTab />}
        {tab === "doublons" && <DoublonsTab />}
        {tab === "suspects" && <SuspectsTab />}
        {tab === "annonces" && <AnnoncesTab />}
        {tab === "badges" && <BadgesTab />}
        {tab === "sante" && <SanteTab />}
        {tab === "journal" && <JournalTab pendingOnly={journalPendingOnly} onClearFilter={() => navigate("journal")} />}
        {tab === "validations" && <ValidationsTab />}
        {tab === "avis" && <AvisTab />}
        {tab === "comportement" && <ComportementTab />}
        {tab === "iaVisibilite" && <IaVisibiliteTab onNavigate={navigate} />}
      </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   TAB : Vue d'ensemble (Dashboard)
   ═══════════════════════════════════════════════════════════ */
function DashboardTab({ onNavigate,isPdg }: { onNavigate: (tab: Tab, opts?: { journalPendingOnly?: boolean;alertSeverity?:"critical" }) => void;isPdg:boolean }) {
  const { data,isLoading,isError,isFetching,refetch,dataUpdatedAt } = trpc.smartEngine.dashboard.useQuery(undefined,{staleTime:30_000,refetchOnWindowFocus:false});
  const d=!isError?data:undefined;
  const screens = [
    {label:"Surveillance & alertes",icon:Shield,items:[
      ["Alertes ouvertes",d?.alerts.openAlerts,"alertes","red"],
      ["Critiques ouvertes",d?.alerts.criticalAlerts,"alertes","red"],
      ["Total des alertes",d?.alerts.totalAlerts,"alertes","gray"],
    ]},
    {label:"Recherche & découverte · 30 j",icon:Search,items:[
      ["Recherches totales",d?.searches?.total,"recherches","blue"],
      ["Sans résultat",d?.searches?.withoutResults,"recherches","orange"],
    ]},
    {label:"Santé des éléments contrôlés",icon:HeartPulse,items:[
      ["Éléments OK",d?.health.ok,"sante","green"],
      ["Cassés",d?.health.broken,"sante","red"],
      ["Lents",d?.health.slow,"sante","yellow"],
    ]},
    {label:"Activité & validation · 30 j",icon:Activity,items:[
      ["Actions système",d?.activity?.total,"journal","purple"],
      ["À valider",d?.activity?.needsValidation,"journal","orange",true],
      ["Actifs (15 min)",d?.activeUsers,"comportement","blue"],
    ]},
  ] as const;
  const pulse=[
    ["Visites pages",d?.pulse?.pageVisits,"comportement"],
    ["Utilisateurs uniques",d?.pulse?.uniqueUsers,"comportement"],
    ["Recherches",d?.pulse?.searches,"recherches"],
    ["Vues annonces",d?.pulse?.annonceViews,"comportement"],
    ["Dépôts",d?.pulse?.deposits,"comportement"],
    ["Modifications",d?.pulse?.modifications,"journal"],
  ] as const;
  return <div className="smart-control-screens">
    <div className="smart-screen-toolbar"><div><p>Tableau des signaux</p><small>{isLoading?"Chargement des données…":isError?"Données non vérifiées":d?`Relevé reçu le ${new Date(dataUpdatedAt).toLocaleString("fr-FR")}`:"Aucune donnée reçue"}</small></div>
      <button type="button" onClick={()=>void refetch()} disabled={isFetching}><RefreshCw size={16} className={isFetching?"animate-spin":""}/> Actualiser</button>
    </div>
    {isError&&<p className="smart-screen-error" role="alert">Impossible de vérifier les indicateurs. Les données indisponibles ne sont pas assimilées à zéro.</p>}
    <div className="smart-screen-grid" aria-label="Écrans de surveillance">{screens.map(({label,icon:Icon,items})=><section key={label} className="smart-screen" aria-label={label}>
      <h3><Icon size={18}/>{label}</h3>
      <div className="smart-screen-metrics">{items.map(([name,value,target,color,pending])=><button type="button" key={name} data-color={color} onClick={()=>onNavigate(target,pending?{journalPendingOnly:true}:name==="Critiques ouvertes"?{alertSeverity:"critical"}:undefined)}><span>{name}</span><strong>{typeof value==="number"&&Number.isFinite(value)?value.toLocaleString("fr-FR"):"—"}</strong><ChevronLeft size={14} className="rotate-180" aria-hidden="true"/></button>)}</div>
    </section>)}</div>
    <section className="smart-screen smart-screen-wide" aria-label="Pouls de la plateforme"><h3><BarChart3 size={18}/> Pouls de la plateforme · 7 jours</h3><div className="smart-pulse-grid">{pulse.map(([label,value,target])=><button key={label} type="button" onClick={()=>onNavigate(target)}><span>{label}</span><strong>{typeof value==="number"&&Number.isFinite(value)?value.toLocaleString("fr-FR"):"—"}</strong></button>)}</div></section>
    <section className="smart-quick-actions"><h3>Accès opérationnels</h3><div className="smart-quick-links">{(["rapport","etat","qualite","moteurs","evolution","validations"] as Tab[]).map(key=>{const t=TABS.find(x=>x.key===key)!;return <button key={key} type="button" onClick={()=>onNavigate(key)}><t.icon size={20}/><span>{t.label}</span><ChevronLeft className="rotate-180" size={16}/></button>;})}</div>
      {isPdg?<><h3>Actions de direction</h3><ActionButtons/></>:<p className="text-sm text-slate-600">Les actions de validation réservées au PDG restent limitées à ce rôle.</p>}
    </section>
  </div>;
}

function ActionButtons() {
  const [feedback,setFeedback]=useState("");
  const utils=trpc.useUtils();
  const options={onSuccess:()=>{setFeedback("Opération terminée. Les indicateurs sont actualisés.");void utils.smartEngine.dashboard.invalidate();},onError:()=>setFeedback("L’opération n’a pas pu être confirmée. Réessayez depuis le module concerné.")};
  const analyzeReviews = trpc.smartEngine.analyzeReviews.useMutation(options);
  const validateUnivers = trpc.smartEngine.validateUnivers.useMutation(options);
  const validateBadges = trpc.smartEngine.validateBadges.useMutation(options);
  const registerElements = trpc.smartEngine.registerCriticalElements.useMutation(options);

  return (
    <div className="grid grid-cols-2 gap-2">
      <ActionBtn label="Analyser les avis" icon={Eye} loading={analyzeReviews.isPending} onClick={() => analyzeReviews.mutate()} />
      <ActionBtn label="Vérifier univers" icon={Layers} loading={validateUnivers.isPending} onClick={() => validateUnivers.mutate()} />
      <ActionBtn label="Vérifier badges" icon={Star} loading={validateBadges.isPending} onClick={() => validateBadges.mutate()} />
      <ActionBtn label="Enregistrer éléments" icon={Shield} loading={registerElements.isPending} onClick={() => registerElements.mutate()} />
      {feedback&&<p role="status" className="col-span-2 text-sm text-slate-700">{feedback}</p>}
    </div>
  );
}

function ActionBtn({ label, icon: Icon, loading, onClick }: { label: string; icon: typeof Brain; loading: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      disabled={loading}
      className="flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-3 py-2.5 text-xs font-semibold text-[#374151] hover:bg-[#F5F3EF] transition disabled:opacity-50"
    >
      {loading ? <RefreshCw size={12} className="animate-spin" /> : <Icon size={12} />}
      {label}
    </button>
  );
}

/* ═══════════════════════════════════════════════════════════
   TAB : Rapport quotidien (anomalies + propositions consolidées)
   ═══════════════════════════════════════════════════════════ */
const SEVERITY_STYLE: Record<string, { badge: string; label: string }> = {
  critical: { badge: "bg-red-100 text-red-700", label: "Critique" },
  important: { badge: "bg-orange-100 text-orange-700", label: "Important" },
  warning: { badge: "bg-yellow-100 text-yellow-700", label: "Attention" },
  info: { badge: "bg-blue-100 text-blue-700", label: "Info" },
};

/** Libellés de remise du rapport quotidien (point 39). */
const DELIVERY_LABELS: Record<string, string> = {
  en_attente: "en attente",
  remis: "remis à la direction",
  deja_remis: "déjà remis",
  sans_destinataire: "archivé, aucun destinataire",
  echec: "échec de remise",
};

/**
 * Destination réelle de chaque domaine du rapport : une anomalie signalée doit
 * mener à l'écran qui permet de la traiter, sinon le rapport reste décoratif.
 */
const REPORT_DOMAIN_TAB: Record<string, Tab> = {
  Interface: "sante",
  Alertes: "alertes",
  Qualité: "qualite",
  Santé: "etat",
  Recherche: "recherches",
};

function RapportTab({ onNavigate }: { onNavigate: (t: Tab) => void }) {
  const { data, isLoading, refetch, isFetching } = trpc.smartEngine.dailyReport.useQuery();
  const delivery = trpc.smartEngine.dailyReportDelivery.useQuery();
  const archives = trpc.smartEngine.dailyReportArchives.useQuery({ limit: 14 });
  const send = trpc.smartEngine.sendDailyReport.useMutation({
    onSuccess: () => {
      delivery.refetch();
      archives.refetch();
    },
  });

  if (isLoading) return <Loading />;
  if (!data) return <Empty msg="Rapport indisponible" />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-[#111]">Rapport quotidien</h2>
        <button
          onClick={() => refetch()}
          disabled={isFetching}
          className="flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-semibold text-[#374151] hover:bg-[#F5F3EF] transition disabled:opacity-50"
        >
          {isFetching ? <RefreshCw size={12} className="animate-spin" /> : <RefreshCw size={12} />}
          Actualiser
        </button>
      </div>
      <p className="text-[11px] text-[#9CA3AF]">
        Généré le {new Date(data.generatedAt).toLocaleString("fr-FR")} · lecture seule (aucune action sensible).
      </p>

      {/* Remise du rapport à la direction (point 39) */}
      {delivery.data && (
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#111]">
                Remise du {new Date(delivery.data.date).toLocaleDateString("fr-FR")} :{" "}
                {DELIVERY_LABELS[delivery.data.status] ?? delivery.data.status}
              </p>
              <p className="mt-0.5 text-[10px] text-[#6B7280]">
                {delivery.data.deliveredAt
                  ? `Remis à ${delivery.data.recipients.length} compte(s) de direction le ${new Date(delivery.data.deliveredAt).toLocaleString("fr-FR")}.`
                  : `Remise automatique prévue à partir de ${delivery.data.dueHour} h.`}
              </p>
              {delivery.data.error && (
                <p className="mt-0.5 text-[10px] font-semibold text-red-600">
                  {delivery.data.error}
                </p>
              )}
              <p className="mt-0.5 text-[10px] text-[#9CA3AF]">
                {delivery.data.archives} rapport(s) archivé(s).
              </p>
            </div>
            <button
              onClick={() => send.mutate()}
              disabled={send.isPending}
              className="shrink-0 rounded-full bg-[#111] px-3 py-1.5 text-[11px] font-bold text-white disabled:opacity-50"
            >
              {send.isPending ? "Envoi…" : "Envoyer maintenant"}
            </button>
          </div>
          {send.data && (
            <p className="mt-2 text-[10px] font-semibold text-[#D4AF37]">
              {send.data.status === "sans_destinataire"
                ? "Aucun compte de direction destinataire : le rapport est archivé mais n'a été remis à personne."
                : `Rapport du ${send.data.date} remis à ${send.data.recipients.length} compte(s).`}
            </p>
          )}
        </div>
      )}

      {/* Synthèse */}
      <div className="grid grid-cols-3 gap-2">
        <StatCard label="Anomalies" value={data.summary.anomalies} color="orange" icon={AlertTriangle} onClick={() => onNavigate("etat")} />
        <StatCard label="Critiques" value={data.summary.criticalAnomalies} color="red" icon={XCircle} onClick={() => onNavigate("alertes")} />
        <StatCard label="Propositions" value={data.summary.suggestions} color="blue" icon={Lightbulb} onClick={() => document.getElementById("propositions-amelioration")?.scrollIntoView({ behavior: "smooth", block: "start" })} />
        <StatCard label="Éléments cassés" value={data.summary.brokenElements} color="red" icon={FileWarning} onClick={() => onNavigate("sante")} />
        <StatCard label="Alertes ouvertes" value={data.summary.openAlerts} color="orange" icon={Shield} onClick={() => onNavigate("alertes")} />
        <StatCard label="Score qualité" value={data.summary.qualityScore} color="green" icon={Gauge} onClick={() => onNavigate("qualite")} />
      </div>

      {/* Anomalies détectées */}
      <div className="space-y-2">
        <h3 className="text-sm font-bold text-[#111]">Anomalies détectées</h3>
        {data.anomalies.length === 0 ? (
          <div className="rounded-xl border border-green-200 bg-green-50 p-3 text-xs font-medium text-green-700">
            Aucune anomalie détectée. Plateforme saine.
          </div>
        ) : (
          data.anomalies.map((a, i) => {
            const style = SEVERITY_STYLE[a.severity] ?? SEVERITY_STYLE.info;
            const target = REPORT_DOMAIN_TAB[a.domain];
            const body = (
              <>
                <div className="flex items-center gap-2">
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${style.badge}`}>{style.label}</span>
                  <span className="text-[10px] font-semibold text-[#9CA3AF]">{a.domain}</span>
                </div>
                <p className="mt-1 text-xs font-semibold text-[#111]">{a.title}</p>
                <p className="text-[11px] text-[#6B7280]">{a.detail}</p>
                {target && (
                  <p className="mt-1 text-[10px] font-semibold text-[#D4AF37]">
                    Appuyez pour ouvrir « {TABS.find((t) => t.key === target)?.label} » →
                  </p>
                )}
              </>
            );
            if (!target) {
              return (
                <div key={i} className="rounded-xl border border-[#E5E7EB] bg-white p-3">{body}</div>
              );
            }
            return (
              <button
                key={i}
                onClick={() => onNavigate(target)}
                className="w-full rounded-xl border border-[#E5E7EB] bg-white p-3 text-left transition hover:ring-2 hover:ring-[#D4AF37]/60 active:scale-[0.99]"
              >
                {body}
              </button>
            );
          })
        )}
      </div>

      {/* Propositions d'amélioration — même liste que celle comptée par la
          carte "Propositions" ci-dessus : ce ne sont pas les propositions
          d'Évolution autonome (table smart_staging), un système de décision
          PDG séparé. La carte pointait à tort vers cet autre écran, où le
          nombre affiché ne correspondait jamais à ce compteur ni ne changeait
          quand une décision y était prise — corrigé pour rester sur la même
          liste que celle réellement comptée. */}
      <div id="propositions-amelioration" className="space-y-2 scroll-mt-4">
        <h3 className="text-sm font-bold text-[#111]">Propositions d'amélioration</h3>
        {data.suggestions.length === 0 ? (
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-3 text-xs text-[#9CA3AF]">
            Aucune proposition pour le moment.
          </div>
        ) : (
          data.suggestions.map((s, i) => (
            <div key={i} className="flex items-start gap-2 rounded-xl border border-[#E5E7EB] bg-white p-3">
              <Lightbulb size={14} className="mt-0.5 shrink-0 text-[#D4AF37]" />
              <div>
                <p className="text-[10px] font-semibold text-[#9CA3AF]">{s.domain}</p>
                <p className="text-xs text-[#374151]">{s.action}</p>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Historique des rapports archivés (point 39) */}
      <div className="space-y-2">
        <h3 className="text-sm font-bold text-[#111]">Rapports archivés</h3>
        {(archives.data ?? []).length === 0 ? (
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-3 text-xs text-[#9CA3AF]">
            Aucun rapport archivé pour l'instant. Le premier sera conservé dès la
            remise du soir.
          </div>
        ) : (
          (archives.data ?? []).map((r) => {
            const s = r.summary as {
              anomalies?: number;
              criticalAnomalies?: number;
              qualityScore?: number;
            } | null;
            return (
              <div
                key={r.id}
                className="flex items-start justify-between gap-2 rounded-xl border border-[#E5E7EB] bg-white p-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#111]">
                    {new Date(r.reportDate).toLocaleDateString("fr-FR")}
                  </p>
                  <p className="text-[10px] text-[#6B7280]">
                    {s?.anomalies ?? 0} anomalie(s) dont {s?.criticalAnomalies ?? 0}{" "}
                    critique(s) · qualité {s?.qualityScore ?? 0}/100
                  </p>
                  {r.deliveryError && (
                    <p className="text-[10px] font-semibold text-red-600">{r.deliveryError}</p>
                  )}
                </div>
                <span className="shrink-0 rounded-full bg-[#F5F3EF] px-2 py-0.5 text-[10px] font-bold text-[#374151]">
                  {DELIVERY_LABELS[r.deliveryStatus] ?? r.deliveryStatus}
                </span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   TAB : Apprentissage privé (chat PDG ↔ Système Intelligent)
   ═══════════════════════════════════════════════════════════ */
function ApprentissageTab() {
  const { user } = useAuth();
  const authorized = user?.role === "super_admin";
  const utils = trpc.useUtils();
  const [text, setText] = useState("");
  const [showLessons, setShowLessons] = useState(false);
  const [query, setQuery] = useState("");
  const [beforeId, setBeforeId] = useState<number | undefined>();
  const conversation = useScopedRead(authorized, "pdg-private-conversation", signal => utils.client.smartEngine.teachingConversation.query({ limit: 200 }, { signal }));
  const stats = useScopedRead(authorized, "pdg-private-statistics", signal => utils.client.smartEngine.teachingStats.query(undefined, { signal }));
  const lessonFilter = { limit: 25, query, beforeId };
  const lessons = useScopedRead(authorized && showLessons, JSON.stringify(lessonFilter), signal => utils.client.smartEngine.teachingLessons.query(lessonFilter, { signal }));
  const teach = trpc.smartEngine.teach.useMutation({
    onSuccess: (_res, variables) => {
      setText(current => current.trim() === variables.message ? "" : current);
      conversation.refetch();
      stats.refetch();
      lessons.refetch();
    },
  });
  const scrollRef = useRef<HTMLDivElement>(null);

  const messages = conversation.data ?? [];

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length]);

  function send() {
    const msg = text.trim();
    if (!authorized || !msg || teach.isPending) return;
    teach.mutate({ message: msg });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-[#111]">Apprentissage privé</h2>
        <span className="rounded-full bg-[#111] px-2.5 py-1 text-[10px] font-bold text-[#D4AF37]">
          {stats.isError ? "Mémoire indisponible" : stats.data ? `${stats.data.lessons} leçon(s) mémorisée(s)` : "Chargement…"}
        </span>
      </div>
      <p className="text-[11px] text-[#6B7280]">
        Espace confidentiel — toi seul (PDG) discutes ici avec le Système Intelligent. Écris-lui une
        information (une affirmation) et il la mémorise ; pose une question (avec « ? ») et il répond
        à partir des leçons correspondantes, sans API externe. Les leçons mémorisées sont des règles, pas une preuve de mise en service.
      </p>

      <button type="button" aria-expanded={showLessons} aria-controls="pdg-private-lessons" onClick={() => setShowLessons(value => !value)} className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm font-semibold text-slate-800">
        {showLessons ? "Masquer les leçons" : "Consulter les leçons mémorisées"}
      </button>
      {showLessons && <section id="pdg-private-lessons" className="space-y-2 rounded-xl border border-slate-200 bg-white p-3" aria-label="Leçons mémorisées">
        <label className="block text-xs font-semibold text-slate-700" htmlFor="pdg-lesson-search">Rechercher dans la mémoire privée</label>
        <input id="pdg-lesson-search" value={query} maxLength={200} onChange={(e) => { setQuery(e.target.value); setBeforeId(undefined); }} className="w-full min-h-11 rounded-lg border border-slate-300 px-3 text-sm" placeholder="Sujet ou texte de la leçon" />
        {lessons.isError ? <p role="alert" className="text-sm text-red-700">Impossible de consulter les leçons. <button onClick={() => lessons.refetch()} className="underline min-h-11">Réessayer</button></p>
          : lessons.isLoading ? <Loading /> : <div className="max-h-[42vh] space-y-2 overflow-auto">
            {lessons.data?.rows.length === 0 && <p className="text-sm text-slate-600">Aucune leçon correspondante.</p>}
            {lessons.data?.rows.map(lesson => <article key={lesson.id} className="rounded-lg border border-slate-200 p-2 text-sm">
              <div className="flex flex-wrap gap-2 text-xs font-semibold text-slate-600">Leçon #{lesson.id}{lesson.createdAt && <span>{new Date(lesson.createdAt).toLocaleDateString("fr-FR")}</span>}{lesson.topic && <span>{lesson.topic}</span>}</div>
              <p className="whitespace-pre-wrap break-words">{lesson.message}</p>
            </article>)}
          </div>}
        <div className="flex flex-wrap gap-2">
          {beforeId !== undefined && <button className="min-h-11 underline text-xs" onClick={() => setBeforeId(undefined)}>Première page</button>}
          {lessons.data?.nextBeforeId != null && <button className="min-h-11 underline text-xs" onClick={() => setBeforeId(lessons.data?.nextBeforeId ?? undefined)}>Leçons plus anciennes</button>}
        </div>
      </section>}

      <div
        ref={scrollRef}
        className="max-h-[52vh] space-y-2 overflow-y-auto rounded-xl border border-[#E5E7EB] bg-white p-3"
      >
        {conversation.isLoading ? (
          <Loading />
        ) : conversation.isError ? (
          <p role="alert" className="text-sm text-red-700">Conversation indisponible. <button onClick={() => conversation.refetch()} className="min-h-11 underline">Réessayer</button></p>
        ) : messages.length === 0 ? (
          <div className="py-8 text-center">
            <GraduationCap size={28} className="mx-auto text-[#D4AF37]" />
            <p className="mt-2 text-sm text-[#6B7280]">
              Commence à lui apprendre. Exemple :<br />
              « Un véhicule VO interne ne doit jamais être visible par un particulier. »
            </p>
          </div>
        ) : (
          messages.map((m: any) => (
            <div key={m.id} className={`flex ${m.role === "pdg" ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm ${
                  m.role === "pdg"
                    ? "bg-[#D4AF37] text-white"
                    : "bg-[#F5F3EF] text-[#111] border border-[#E5E7EB]"
                }`}
              >
                {m.role === "system" && (
                  <span className="mb-0.5 block text-[10px] font-bold text-[#D4AF37]">Système Intelligent</span>
                )}
                {m.role === "pdg" && m.isLesson && <span className="mb-0.5 block text-[10px] font-bold">Leçon #{m.id}</span>}
                {m.message}
              </div>
            </div>
          ))
        )}
        {teach.isPending && (
          <div className="flex justify-start">
            <div className="rounded-2xl border border-[#E5E7EB] bg-[#F5F3EF] px-3 py-2">
              <RefreshCw size={14} className="animate-spin text-[#D4AF37]" />
            </div>
          </div>
        )}
      </div>

      {teach.isError && <p role="alert" className="text-sm text-red-700">Le message n'a pas été confirmé. Le texte est conservé pour réessayer.</p>}
      <div className="flex items-end gap-2">
        <textarea
          value={text}
          maxLength={4000}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          rows={2}
          placeholder="Apprends-lui quelque chose, ou pose une question…"
          className="flex-1 resize-none rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-sm text-[#111] focus:border-[#D4AF37] focus:outline-none"
        />
        <button
          onClick={send}
          disabled={teach.isPending || !text.trim()}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#D4AF37] text-white transition disabled:opacity-40"
          aria-label="Envoyer"
        >
          <Send size={18} />
        </button>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   TAB : Connaissances externes (veille / benchmark)
   ═══════════════════════════════════════════════════════════ */
const KNOWLEDGE_CATS: { key: string; label: string }[] = [
  { key: "marketplace", label: "Marketplace auto" },
  { key: "concessionnaire", label: "Concessionnaire" },
  { key: "garage", label: "Garage" },
  { key: "location", label: "Location" },
  { key: "pieces", label: "Pièces" },
  { key: "general", label: "Général" },
];

function ConnaissancesTab() {
  const isPdg=useAuth().user?.role==="super_admin";
  const list = trpc.smartEngine.knowledgeList.useQuery({ limit: 300 });
  const stats = trpc.smartEngine.knowledgeStats.useQuery();
  const utils = trpc.useUtils();
  const refresh = () => {
    utils.smartEngine.knowledgeList.invalidate();
    utils.smartEngine.knowledgeStats.invalidate();
  };
  const seed = trpc.smartEngine.seedKnowledge.useMutation({ onSuccess: refresh });
  const add = trpc.smartEngine.addKnowledge.useMutation({ onSuccess: refresh });
  const mark = trpc.smartEngine.markKnowledgeApplied.useMutation({ onSuccess: refresh });

  const [showForm, setShowForm] = useState(false);
  const [category, setCategory] = useState("marketplace");
  const [source, setSource] = useState("");
  const [insight, setInsight] = useState("");
  const [recommendation, setRecommendation] = useState("");
  const [url, setUrl] = useState("");

  const items = list.data ?? [];

  function submit() {
    if (!isPdg || !insight.trim() || add.isPending) return;
    add.mutate(
      {
        category: category as any,
        source: source.trim() || undefined,
        insight: insight.trim(),
        recommendation: recommendation.trim() || undefined,
        url: url.trim() || undefined,
      },
      {
        onSuccess: () => {
          setSource("");
          setInsight("");
          setRecommendation("");
          setUrl("");
          setShowForm(false);
        },
      },
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-[#111]">Connaissances externes</h2>
        <span className="rounded-full bg-[#111] px-2.5 py-1 text-[10px] font-bold text-[#D4AF37]">
          {stats.data?.total ?? 0} connaissance(s)
        </span>
      </div>
      <p className="text-[11px] text-[#6B7280]">
        Veille : bonnes pratiques observées ailleurs (marketplaces, concessionnaires, garages…) avec un
        conseil concret pour MKA.P-MS. Ajoute une connaissance, ou charge la base de départ du secteur.
      </p>

      <div className="flex gap-2">
        <button
          title={!isPdg?"Action réservée au PDG":undefined} disabled={!isPdg} onClick={() => setShowForm((v) => !v)}
          className="flex items-center gap-1 rounded-xl bg-[#D4AF37] px-3 py-1.5 text-xs font-bold text-white"
        >
          <Plus size={14} /> Ajouter
        </button>
        {items.length === 0 && (
          <button
            onClick={() => seed.mutate()}
            title={!isPdg?"Action réservée au PDG":undefined} disabled={!isPdg || seed.isPending}
            className="flex items-center gap-1 rounded-xl border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-semibold text-[#374151] disabled:opacity-40"
          >
            <RefreshCw size={14} className={seed.isPending ? "animate-spin" : ""} /> Charger la base de départ
          </button>
        )}
      </div>

      {showForm && (
        <div className="space-y-2 rounded-xl border border-[#E5E7EB] bg-white p-3">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-lg border border-[#E5E7EB] px-2 py-1.5 text-sm"
          >
            {KNOWLEDGE_CATS.map((c) => (
              <option key={c.key} value={c.key}>{c.label}</option>
            ))}
          </select>
          <input
            value={source}
            onChange={(e) => setSource(e.target.value)}
            placeholder="Source / acteur observé (optionnel)"
            className="w-full rounded-lg border border-[#E5E7EB] px-2 py-1.5 text-sm"
          />
          <textarea
            value={insight}
            onChange={(e) => setInsight(e.target.value)}
            rows={2}
            placeholder="Ce qui a été observé / appris"
            className="w-full resize-none rounded-lg border border-[#E5E7EB] px-2 py-1.5 text-sm"
          />
          <textarea
            value={recommendation}
            onChange={(e) => setRecommendation(e.target.value)}
            rows={2}
            placeholder="Conseil concret pour MKA.P-MS (optionnel)"
            className="w-full resize-none rounded-lg border border-[#E5E7EB] px-2 py-1.5 text-sm"
          />
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Lien (optionnel)"
            className="w-full rounded-lg border border-[#E5E7EB] px-2 py-1.5 text-sm"
          />
          <button
            onClick={submit}
            title={!isPdg?"Action réservée au PDG":undefined} disabled={!isPdg || add.isPending || !insight.trim()}
            className="w-full rounded-lg bg-[#111] py-2 text-sm font-bold text-white disabled:opacity-40"
          >
            Enregistrer
          </button>
        </div>
      )}

      {list.isLoading ? (
        <Loading />
      ) : items.length === 0 ? (
        <div className="py-8 text-center text-sm text-[#6B7280]">
          <Globe size={28} className="mx-auto text-[#D4AF37]" />
          <p className="mt-2">Aucune connaissance pour l'instant.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((k: any) => (
            <div key={k.id} className="rounded-xl border border-[#E5E7EB] bg-white p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-[#F5F3EF] px-2 py-0.5 text-[10px] font-bold text-[#374151]">
                  {KNOWLEDGE_CATS.find((c) => c.key === k.category)?.label ?? k.category}
                </span>
                {k.applied && (
                  <span className="flex items-center gap-1 text-[10px] font-bold text-green-600">
                    <CheckCircle2 size={12} /> Appliqué
                  </span>
                )}
              </div>
              {k.source && <p className="mt-1 text-[11px] font-semibold text-[#6B7280]">{k.source}</p>}
              <p className="mt-1 text-sm text-[#111]">{k.insight}</p>
              {k.recommendation && (
                <div className="mt-2 flex items-start gap-1.5 rounded-lg bg-[#FFF8E1] p-2">
                  <Lightbulb size={14} className="mt-0.5 shrink-0 text-[#D4AF37]" />
                  <p className="text-xs text-[#7A5C00]">{k.recommendation}</p>
                </div>
              )}
              {k.url && (
                <a href={k.url} target="_blank" rel="noreferrer" className="mt-1 block text-[11px] text-blue-600 underline">
                  {k.url}
                </a>
              )}
              <button
                title={!isPdg?"Action réservée au PDG":undefined} disabled={!isPdg} onClick={() => mark.mutate({ id: k.id, applied: !k.applied })}
                className="mt-2 text-[11px] font-semibold text-[#6B7280] underline"
              >
                {k.applied ? "Marquer comme non appliqué" : "Marquer comme appliqué"}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   TAB : Base de connaissances officielle (Parties 6 & 7)
   Mémoire officielle de MKA.P-MS, alimentée automatiquement.
   ═══════════════════════════════════════════════════════════ */
const KB_DOMAIN_LABELS: Record<string, string> = {
  vehicule: "Véhicules",
  piece: "Pièces",
  panne: "Pannes",
  utilisateur: "Utilisateurs",
  recherche: "Recherches",
  mot_cle: "Mots-clés",
  service: "Services",
  garage: "Garages",
};

function BaseConnaissancesTab() {
  const isPdg=useAuth().user?.role==="super_admin";
  const [domain, setDomain] = useState<string>("");
  const [status, setStatus] = useState<string>("");
  // Fiche dépliée : la carte d'une connaissance doit pouvoir s'ouvrir pour
  // montrer d'où elle vient, sinon son contexte reste invisible.
  const [openId, setOpenId] = useState<number | null>(null);
  const stats = trpc.smartEngine.kbStats.useQuery();
  const list = trpc.smartEngine.kbList.useQuery({
    domain: domain || undefined,
    status: (status || undefined) as "proposed" | "confirmed" | "rejected" | undefined,
    limit: 200,
  });
  const utils = trpc.useUtils();
  const validate = trpc.smartEngine.kbValidate.useMutation({
    onSuccess: () => {
      utils.smartEngine.kbList.invalidate();
      utils.smartEngine.kbStats.invalidate();
    },
  });

  const items = list.data ?? [];
  const totals = stats.data?.totals;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-[#111]">Base de connaissances</h2>
        <span className="rounded-full bg-[#111] px-2.5 py-1 text-[10px] font-bold text-[#D4AF37]">
          {totals?.total ?? 0} entrée(s)
        </span>
      </div>
      <p className="text-[11px] text-[#6B7280]">
        Mémoire officielle de MKA.P-MS. Chaque action (recherche, dépôt, nouvelle version/pièce…) est
        observée automatiquement. Une donnée cohérente qui revient plusieurs fois passe de
        « proposée » à « confirmée ». Aucune donnée n'est perdue — tu peux confirmer ou rejeter.
      </p>

      {/* Stats globales */}
      <div className="grid grid-cols-4 gap-2">
        <StatCard label="Proposées" value={totals?.proposed ?? 0} color="orange" icon={Clock} />
        <StatCard label="Confirmées" value={totals?.confirmed ?? 0} color="green" icon={CheckCircle2} />
        <StatCard label="Rejetées" value={totals?.rejected ?? 0} color="red" icon={XCircle} />
        <StatCard label="Observations" value={totals?.observations ?? 0} color="blue" icon={Activity} />
      </div>

      {/* Répartition par domaine */}
      {stats.data && stats.data.byDomain.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => setDomain("")}
            className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${domain === "" ? "bg-[#D4AF37] text-white" : "bg-white text-[#374151] border border-[#E5E7EB]"}`}
          >
            Tous
          </button>
          {stats.data.byDomain.map((d) => (
            <button
              key={d.domain}
              onClick={() => setDomain(d.domain)}
              className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${domain === d.domain ? "bg-[#D4AF37] text-white" : "bg-white text-[#374151] border border-[#E5E7EB]"}`}
            >
              {KB_DOMAIN_LABELS[d.domain] ?? d.domain} · {d.count}
            </button>
          ))}
        </div>
      )}

      {/* Filtre statut */}
      <div className="flex gap-1.5">
        {[
          { key: "", label: "Tous statuts" },
          { key: "proposed", label: "Proposées" },
          { key: "confirmed", label: "Confirmées" },
          { key: "rejected", label: "Rejetées" },
        ].map((s) => (
          <button
            key={s.key}
            onClick={() => setStatus(s.key)}
            className={`rounded-lg px-2.5 py-1 text-[10px] font-semibold ${status === s.key ? "bg-[#111] text-white" : "bg-white text-[#374151] border border-[#E5E7EB]"}`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {list.isLoading ? (
        <Loading />
      ) : items.length === 0 ? (
        <Empty msg="Aucune connaissance pour ce filtre. La base se remplit automatiquement à chaque action." />
      ) : (
        <div className="space-y-2">
          {items.map((e) => (
            <div key={e.id} className="rounded-xl border border-[#E5E7EB] bg-white p-3">
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setOpenId(openId === e.id ? null : e.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="rounded-full bg-[#F5F3EF] px-2 py-0.5 text-[9px] font-bold uppercase text-[#6B7280]">
                      {KB_DOMAIN_LABELS[e.domain] ?? e.domain}
                    </span>
                    <span className="text-[10px] text-[#9CA3AF]">{e.type}</span>
                  </div>
                  <p className="mt-1 truncate text-sm font-semibold text-[#111]">{e.value}</p>
                  {e.parentKey && (
                    <p className="text-[10px] text-[#9CA3AF]">Contexte : {e.parentKey}</p>
                  )}
                  <p className="mt-0.5 text-[10px] text-[#9CA3AF]">
                    {e.observations ?? 1} observation(s) · source : {e.firstSource ?? "système"}
                  </p>
                  <p className="mt-0.5 text-[10px] font-semibold text-[#D4AF37]">
                    {openId === e.id ? "Masquer la fiche" : "Appuyez pour voir la fiche"}
                  </p>
                </button>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
                      e.status === "confirmed"
                        ? "bg-green-100 text-green-700"
                        : e.status === "rejected"
                        ? "bg-red-100 text-red-700"
                        : "bg-orange-100 text-orange-700"
                    }`}
                  >
                    {e.status === "confirmed" ? "Confirmée" : e.status === "rejected" ? "Rejetée" : "Proposée"}
                  </span>
                  {e.status !== "confirmed" && (
                    <button
                      onClick={() => validate.mutate({ id: e.id, approved: true })}
                      title={!isPdg?"Action réservée au PDG":undefined} disabled={!isPdg || validate.isPending}
                      className="rounded-lg bg-green-600 px-2 py-1 text-[10px] font-bold text-white disabled:opacity-40"
                    >
                      Confirmer
                    </button>
                  )}
                  {e.status !== "rejected" && (
                    <button
                      onClick={() => validate.mutate({ id: e.id, approved: false })}
                      title={!isPdg?"Action réservée au PDG":undefined} disabled={!isPdg || validate.isPending}
                      className="rounded-lg border border-[#E5E7EB] px-2 py-1 text-[10px] font-semibold text-[#374151] disabled:opacity-40"
                    >
                      Rejeter
                    </button>
                  )}
                </div>
              </div>

              {openId === e.id && (
                <div className="mt-2 space-y-1 rounded-lg bg-[#F9FAFB] p-2.5">
                  <KbLine label="Valeur mémorisée" value={e.value} />
                  <KbLine label="Domaine" value={KB_DOMAIN_LABELS[e.domain] ?? e.domain} />
                  <KbLine label="Type de donnée" value={e.type} />
                  <KbLine label="Contexte" value={e.parentKey} />
                  <KbLine label="Fois observée" value={String(e.observations ?? 1)} />
                  <KbLine label="Première source" value={e.firstSource} />
                  <KbLine
                    label="Première fois vue"
                    value={e.createdAt ? new Date(e.createdAt).toLocaleString("fr-FR") : null}
                  />
                  <KbLine
                    label="Dernière mise à jour"
                    value={e.updatedAt ? new Date(e.updatedAt).toLocaleString("fr-FR") : null}
                  />
                  {e.attributes && Object.keys(e.attributes).length > 0 && (
                    <div className="pt-1">
                      <p className="text-[10px] font-bold text-[#6B7280]">Détails mémorisés</p>
                      {Object.entries(e.attributes).map(([k, v]) => (
                        <KbLine key={k} label={k} value={typeof v === "string" || typeof v === "number" ? String(v) : JSON.stringify(v)} />
                      ))}
                    </div>
                  )}
                  <p className="pt-1 text-[10px] text-[#9CA3AF]">
                    Cette donnée est reproposée automatiquement au dépôt et à la modification
                    lorsqu'elle est confirmée.
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Une ligne de la fiche d'une connaissance. Une valeur absente est dite, pas inventée. */
function KbLine({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="flex items-start justify-between gap-2">
      <span className="text-[10px] text-[#6B7280]">{label}</span>
      <span className="text-[10px] font-semibold text-[#111] text-right">
        {value && value.trim() !== "" ? value : "non renseigné"}
      </span>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   TAB : Qualité — Moteur Qualité (Partie 12)
   Score qualité par domaine + global. 100% lecture seule.
   ═══════════════════════════════════════════════════════════ */
function qualityColor(status: string): string {
  if (status === "bon") return "text-green-600";
  if (status === "moyen") return "text-orange-500";
  return "text-red-500";
}
function qualityDot(status: string): string {
  if (status === "bon") return "bg-green-500";
  if (status === "moyen") return "bg-orange-500";
  return "bg-red-500";
}

function QualiteTab() {
  const isPdg=useAuth().user?.role==="super_admin";
  const overview = trpc.smartEngine.qualityOverview.useQuery();
  const utils = trpc.useUtils();
  const run = trpc.smartEngine.qualityAuditRun.useMutation({
    onSuccess: () => utils.smartEngine.qualityOverview.invalidate(),
  });

  const data = overview.data;
  const cats = data?.categories ?? [];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-[#111]">Moteur Qualité</h2>
        {data?.hasData && (
          <span className={`rounded-full bg-[#111] px-2.5 py-1 text-[10px] font-bold ${qualityColor(data.globalStatus)}`}>
            Global {data.globalScore}/100
          </span>
        )}
      </div>
      <p className="text-[11px] text-[#6B7280]">
        Le Système Intelligent mesure la <b>qualité réelle</b> de la plateforme (complétude des
        annonces, photos, descriptions, prix, confiance, doublons, santé, avis). Il <b>ne modifie
        rien</b> et ne décide jamais seul : il mesure, explique et <b>recommande</b> — toi seul
        décides des suites.
      </p>

      <div className="flex items-center gap-2">
        <button
          onClick={() => run.mutate()}
          title={!isPdg?"Action réservée au PDG":undefined} disabled={!isPdg || run.isPending}
          className="flex items-center gap-1 rounded-xl bg-[#D4AF37] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40"
        >
          <RefreshCw size={14} className={run.isPending ? "animate-spin" : ""} /> Lancer un audit qualité
        </button>
        {run.data && (
          <span className="text-[11px] text-[#6B7280]">
            Audit terminé — {run.data.results.length} domaine(s), global {run.data.globalScore}/100
          </span>
        )}
      </div>

      {overview.isLoading ? (
        <p className="text-xs text-[#6B7280]">Chargement…</p>
      ) : !data?.hasData ? (
        <p className="rounded-xl bg-white p-4 text-center text-xs text-[#6B7280]">
          Aucun audit encore. Clique sur « Lancer un audit qualité ».
        </p>
      ) : (
        <div className="space-y-2">
          {cats.map((c) => (
            <div key={c.category} className="rounded-xl bg-white p-3 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className={`h-2.5 w-2.5 rounded-full ${qualityDot(c.status)}`} />
                  <span className="text-sm font-semibold text-[#111]">{c.label}</span>
                </div>
                <span className={`text-sm font-black ${qualityColor(c.status)}`}>{c.score}/100</span>
              </div>
              <p className="mt-1 text-[11px] text-[#374151]">{c.headline}</p>
              {c.recommendation && (
                <p className="mt-1 flex items-start gap-1 text-[11px] text-[#B45309]">
                  <Lightbulb size={12} className="mt-0.5 shrink-0" /> {c.recommendation}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   TAB : Évolution autonome — préproduction (Partie 16)
   Visible PDG + Directeur. Le système PROPOSE, le PDG valide.
   ═══════════════════════════════════════════════════════════ */
const EVO_STATUS_LABEL: Record<string, string> = {
  brouillon: "Brouillon",
  en_test: "En test",
  a_valider: "À valider",
  approuve: "Approuvé",
  integre: "Intégré",
  rejete: "Rejeté",
};
const EVO_STATUS_COLOR: Record<string, string> = {
  brouillon: "bg-slate-100 text-slate-600",
  en_test: "bg-blue-100 text-blue-700",
  a_valider: "bg-amber-100 text-amber-700",
  approuve: "bg-emerald-100 text-emerald-700",
  integre: "bg-[#D4AF37]/20 text-[#B45309]",
  rejete: "bg-rose-100 text-rose-700",
};
const EVO_TYPE_LABEL: Record<string, string> = {
  optimisation: "Optimisation",
  correction: "Correction",
  evolution: "Évolution",
};

function EvolutionTab({ isPdg }: { isPdg: boolean }) {
  const utils = trpc.useUtils();
  const stats = trpc.smartEngine.evolutionStats.useQuery();
  const [status, setStatus] = useState<"brouillon" | "en_test" | "a_valider" | "approuve" | "integre" | "rejete" | "tous">("approuve");
  const [offset, setOffset] = useState(0);
  const pageSize = 100;
  const list = trpc.smartEngine.evolutionProposals.useQuery({ limit: pageSize, status: status === "tous" ? undefined : status, offset }, { refetchOnWindowFocus: true });
  const chooseStatus = (next: typeof status) => { setStatus(next); setOffset(0); };
  const refresh = () => {
    utils.smartEngine.evolutionStats.invalidate();
    utils.smartEngine.evolutionProposals.invalidate();
  };
  const generate = trpc.smartEngine.generateEvolution.useMutation({ onSuccess: () => { chooseStatus("brouillon"); refresh(); } });
  const [erreur, setErreur] = useState<{ id: number; message: string } | null>(null);
  const review = trpc.smartEngine.reviewEvolution.useMutation({
    onSuccess: (_data, variables) => {
      setErreur((e) => (e?.id === variables.id ? null : e));
      refresh();
    },
    onError: (err, variables) => setErreur({ id: variables.id, message: err.message }),
  });

  const items = list.data ?? [];
  const s = stats.data;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-[#111]">Évolution autonome</h2>
        {s && (
          <span className="rounded-full bg-[#111] px-2.5 py-1 text-[10px] font-bold text-[#D4AF37]">
            {s.total} proposition(s)
          </span>
        )}
      </div>
      <p className="text-[11px] text-[#6B7280]">
        Le Système Intelligent observe la plateforme (qualité faible, alertes importantes) et
        <b> dépose des propositions d'évolution en préproduction</b>. Elles ne sont
        <b> jamais appliquées seules</b> : le cycle est <i>brouillon → à valider → approuvé (PDG) →
        intégré</i>. {isPdg ? "Toi seul (PDG) approuves ou rejettes." : "Lecture seule — seul le PDG peut approuver."}
      </p>

      {s && (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {(["brouillon", "en_test", "a_valider", "approuve", "integre", "rejete"] as const).map((k) => (
            <button type="button" key={k} onClick={() => chooseStatus(k)} aria-pressed={status === k} className={`rounded-xl bg-white p-2 text-center shadow-sm ${status === k ? "ring-2 ring-[#D4AF37]" : ""}`}>
              <p className="text-lg font-black text-[#111]">{s[k]}</p>
              <p className="text-[9px] text-[#6B7280]">{EVO_STATUS_LABEL[k]}</p>
            </button>
          ))}
        </div>
      )}

      {isPdg && (
        <div className="flex items-center gap-2">
          <button
            onClick={() => generate.mutate()}
            disabled={generate.isPending}
            className="flex items-center gap-1 rounded-xl bg-[#D4AF37] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40"
          >
            <RefreshCw size={14} className={generate.isPending ? "animate-spin" : ""} /> Générer les propositions
          </button>
          {generate.data && (
            <span className="text-[11px] text-[#6B7280]">
              {generate.data.created} nouvelle(s) proposition(s)
            </span>
          )}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 text-xs">
        <button type="button" onClick={() => chooseStatus("tous")} aria-pressed={status === "tous"} className="rounded-lg border border-slate-300 bg-white px-2 py-1 font-bold">Toutes les propositions</button>
        <span>{status === "tous" ? "Tous les statuts" : EVO_STATUS_LABEL[status]} · {s ? (status === "tous" ? s.total : s[status]) : items.length} proposition(s)</span>
        <button type="button" onClick={refresh} className="rounded-lg border border-slate-300 bg-white px-2 py-1 font-bold">Actualiser</button>
      </div>
      {list.isError ? <p role="alert" className="rounded-xl bg-white p-4 text-xs text-rose-700">Impossible de charger les propositions. Actualisez pour réessayer.</p> : list.isLoading ? (
        <p className="text-xs text-[#6B7280]">Chargement…</p>
      ) : items.length === 0 ? (
        <p className="rounded-xl bg-white p-4 text-center text-xs text-[#6B7280]">
          Aucune proposition avec ce filtre pour le moment.
        </p>
      ) : (
        <div className="space-y-2">
          {items.map((it) => (
            <div key={it.id} className="rounded-xl bg-white p-3 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-600">
                      {EVO_TYPE_LABEL[it.type] ?? it.type}
                    </span>
                    <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${EVO_STATUS_COLOR[it.status] ?? "bg-slate-100 text-slate-600"}`}>
                      {EVO_STATUS_LABEL[it.status] ?? it.status}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-[#111]">{it.title}</p>
                </div>
              </div>
              {it.description && <p className="mt-1 text-[11px] text-[#374151]">{it.description}</p>}
              {it.riskNote && (
                <p className="mt-1 flex items-start gap-1 text-[11px] text-[#B45309]">
                  <AlertTriangle size={12} className="mt-0.5 shrink-0" /> {it.riskNote}
                </p>
              )}
              {it.execution ? (
                <div className={`mt-1 rounded-lg p-2 text-[11px] ${it.execution.canIntegrate ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
                  <p className="font-bold">{it.execution.verification === "manual" ? "Réalisée et vérifiée selon la déclaration humaine" : it.execution.verification === "automatic" ? "Vérification automatique enregistrée" : `Tâche : ${it.execution.status === "manuel_requis" ? "intervention humaine requise" : it.execution.status}`}</p>
                  {it.execution.detail && <p className="mt-1">{it.execution.detail}</p>}
                  <Link to={`/admin/actions?task=${it.execution.taskId}`} className="mt-1 inline-block font-bold underline">Ouvrir la tâche #{it.execution.taskId} et son historique</Link>
                </div>
              ) : it.status === "approuve" ? (
                <p className="mt-1 rounded-lg bg-amber-50 p-2 text-[11px] text-amber-800">Aucune tâche liée : aucune preuve de réalisation disponible.</p>
              ) : null}
              {erreur?.id === it.id && (
                <p className="mt-1 flex items-start gap-1 rounded-lg bg-rose-50 p-1.5 text-[11px] text-rose-700">
                  <AlertTriangle size={12} className="mt-0.5 shrink-0" /> {erreur.message}
                </p>
              )}
              {isPdg && it.status !== "integre" && it.status !== "rejete" && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {it.status !== "approuve" && (
                    <button
                      onClick={() => review.mutate({ id: it.id, status: "approuve" })}
                      disabled={review.isPending}
                      className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white disabled:opacity-40"
                    >
                      Approuver
                    </button>
                  )}
                  {it.status === "approuve" && (
                    <button
                      onClick={() => review.mutate({ id: it.id, status: "integre" })}
                      disabled={review.isPending || !it.execution?.canIntegrate}
                      title={!it.execution?.canIntegrate ? "Le travail doit être réellement terminé et vérifié dans le Centre d’Actions." : undefined}
                      className="rounded-lg bg-[#D4AF37] px-2.5 py-1 text-[11px] font-bold text-white disabled:opacity-40"
                    >
                      Marquer intégré
                    </button>
                  )}
                  <button
                    onClick={() => review.mutate({ id: it.id, status: "rejete" })}
                    disabled={review.isPending}
                    className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white disabled:opacity-40"
                  >
                    Rejeter
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      <div className="flex items-center justify-between gap-2 text-xs">
        <button type="button" disabled={offset === 0 || list.isFetching} onClick={() => setOffset(n => Math.max(0, n-pageSize))} className="rounded-lg border bg-white px-3 py-1 disabled:opacity-40">Précédent</button>
        <span>Page {Math.floor(offset / pageSize) + 1}</span>
        <button type="button" disabled={list.isFetching || (s ? (status === "tous" ? s.total : s[status]) <= offset + pageSize : items.length < pageSize)} onClick={() => setOffset(n => n+pageSize)} className="rounded-lg border bg-white px-3 py-1 disabled:opacity-40">Suivant</button>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   TAB : État plateforme — tableau de santé temps réel (Partie 9)
   ═══════════════════════════════════════════════════════════ */
/**
 * Destination réelle de chaque indicateur d'état : soit un autre onglet du
 * centre de contrôle, soit l'écran de la plateforme qui traite le sujet.
 */
const HEALTH_TARGET: Record<string, { tab?: Tab; path?: string }> = {
  boutons: { tab: "sante" },
  apis: { tab: "sante" },
  paiements: { path: "/superadmin/admin-paiements" },
  notifications: { path: "/superadmin/notification-os" },
  messages: { path: "/messagerie" },
  redirections: { path: "/superadmin/redirection-engine" },
  images: { tab: "annonces" },
  seo: { path: "/superadmin/admin-s-e-o" },
  temps_reponse: { tab: "sante" },
  erreurs: { tab: "alertes" },
  modules: { tab: "moteurs" },
};

function EtatPlateformeTab({ onNavigate }: { onNavigate: (t: Tab) => void }) {
  const navigate = useNavigate();
  const health = trpc.smartEngine.platformHealth.useQuery(undefined, {
    refetchInterval: 30000, // rafraîchissement temps réel toutes les 30s
  });

  if (health.isLoading) return <Loading />;
  if (!health.data) return <Empty msg="État indisponible" />;

  const { overall, categories, generatedAt } = health.data;
  const dot = (level: string) =>
    level === "red" ? "bg-red-500" : level === "yellow" ? "bg-yellow-400" : "bg-green-500";
  const overallLabel =
    overall === "red" ? "Attention requise" : overall === "yellow" ? "À surveiller" : "Tout va bien";

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-[#111]">État de la plateforme</h2>
        <button
          onClick={() => health.refetch()}
          disabled={health.isFetching}
          className="flex items-center gap-1 rounded-full border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#374151]"
        >
          <RefreshCw size={12} className={health.isFetching ? "animate-spin" : ""} /> Actualiser
        </button>
      </div>

      {/* Bandeau global — mène aux alertes ouvertes à traiter */}
      <button
        onClick={() => onNavigate("alertes")}
        className="flex w-full items-center gap-3 rounded-2xl bg-[#111] p-4 text-left transition hover:ring-2 hover:ring-[#D4AF37]/60"
      >
        <span className={`h-4 w-4 rounded-full ${dot(overall)} shadow-[0_0_12px] shadow-current`} />
        <div>
          <p className="text-sm font-bold text-white">{overallLabel}</p>
          <p className="text-[10px] text-white/50">
            Vue temps réel · maj {new Date(generatedAt).toLocaleTimeString("fr-FR")}
          </p>
          <p className="mt-0.5 text-[10px] font-semibold text-[#D4AF37]">Appuyez pour voir les alertes ouvertes →</p>
        </div>
      </button>

      {/* Grille des indicateurs — chaque carte mène à l'écran qui traite le sujet */}
      <div className="grid grid-cols-2 gap-2">
        {categories.map((c) => {
          const target = HEALTH_TARGET[c.key];
          const body = (
            <>
              <div className="flex items-center gap-1.5">
                <span className={`h-2.5 w-2.5 rounded-full ${dot(c.level)}`} />
                <span className="text-[11px] font-semibold text-[#374151]">{c.label}</span>
              </div>
              <p className="mt-1 text-lg font-black text-[#111]">{c.headline}</p>
              <p className="text-[10px] leading-tight text-[#9CA3AF]">{c.detail}</p>
            </>
          );
          if (!target) {
            return (
              <div key={c.key} className="rounded-xl border border-[#E5E7EB] bg-white p-3">{body}</div>
            );
          }
          return (
            <button
              key={c.key}
              onClick={() => {
                if (target.tab) onNavigate(target.tab);
                else if (target.path) navigate(target.path);
              }}
              className="rounded-xl border border-[#E5E7EB] bg-white p-3 text-left transition hover:ring-2 hover:ring-[#D4AF37]/60 active:scale-[0.98]"
            >
              {body}
            </button>
          );
        })}
      </div>

      <p className="text-[10px] text-[#9CA3AF]">
        🟢 OK · 🟡 à surveiller · 🔴 action requise. Données réelles agrégées en lecture seule
        (aucune modification de la plateforme).
      </p>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   TAB : Alertes à niveaux (Partie 10)
   Le Smart Engine détecte et lève des alertes ; le PDG les traite.
   Niveaux : 🟢 Information · 🟡 Attention · 🟠 Important · 🔴 Critique
   ═══════════════════════════════════════════════════════════ */
const ALERT_LEVELS: { key: string; label: string; dot: string; text: string }[] = [
  { key: "info", label: "🟢 Information", dot: "bg-green-500", text: "text-green-700" },
  { key: "warning", label: "🟡 Attention", dot: "bg-yellow-400", text: "text-yellow-700" },
  { key: "important", label: "🟠 Important", dot: "bg-orange-500", text: "text-orange-700" },
  { key: "critical", label: "🔴 Critique", dot: "bg-red-500", text: "text-red-700" },
];
const ALERT_LEVEL_MAP: Record<string, { label: string; dot: string; text: string }> =
  Object.fromEntries(ALERT_LEVELS.map((l) => [l.key, l]));

function AlertesTab({initialSeverity}:{initialSeverity?:"critical"}) {
  const isPdg=useAuth().user?.role==="super_admin";
  const utils = trpc.useUtils();
  const [level, setLevel] = useState<string | undefined>(initialSeverity);
  const [motifNonCorrige, setMotifNonCorrige] = useState<string | null>(null);

  const stats = trpc.smartEngine.alertLevelStats.useQuery();
  const list = trpc.smartEngine.alerts.useQuery({
    status: "open",
    severity: level as "info" | "warning" | "important" | "critical" | undefined,
    limit: 100,
  });

  const refresh = () => {
    void utils.smartEngine.alerts.invalidate();
    void utils.smartEngine.alertLevelStats.invalidate();
  };
  const scan = trpc.smartEngine.alertScan.useMutation({ onSuccess: refresh });
  // « Résolu » ne ment jamais : si la cause n'a pas pu être réellement
  // corrigée (ex: bouton toujours sans action dans le code), le serveur
  // renvoie motifNonCorrige — on l'affiche au lieu de laisser croire que
  // tout est réglé (l'alerte réapparaîtrait sinon sans explication).
  const resolve = trpc.smartEngine.resolveAlert.useMutation({
    onSuccess: (data) => { setMotifNonCorrige(data.motifNonCorrige); refresh(); },
  });

  return (
    <div className="space-y-4">
      {motifNonCorrige && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-[11px] text-amber-900">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" />
          <p className="flex-1">{motifNonCorrige}</p>
          <button onClick={() => setMotifNonCorrige(null)} className="shrink-0 font-bold">✕</button>
        </div>
      )}
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-[#111]">Alertes</h2>
        <button
          onClick={() => scan.mutate()}
          title={!isPdg?"Action réservée au PDG":undefined} disabled={!isPdg || scan.isPending}
          className="flex items-center gap-1 rounded-full bg-[#D4AF37] px-3 py-1.5 text-[11px] font-semibold text-white disabled:opacity-60"
        >
          <RefreshCw size={12} className={scan.isPending ? "animate-spin" : ""} />
          {scan.isPending ? "Analyse…" : "Analyser maintenant"}
        </button>
      </div>

      {scan.data && (
        <p className="text-[11px] text-[#374151]">
          {scan.data.created > 0
            ? `${scan.data.created} nouvelle(s) alerte(s) détectée(s).`
            : "Aucun nouveau problème détecté."}
        </p>
      )}

      {/* Si motifNonCorrige est présent, la bannière ambrée ci-dessus dit déjà
          précisément pourquoi rien n'a été corrigé : ne pas ajouter ce
          second message, générique et potentiellement contradictoire
          (« ne reviendra plus » alors que la cause persiste réellement). */}
      {resolve.data && !resolve.data.motifNonCorrige && (
        <p className="text-[11px] font-semibold text-green-700">
          Traité.
          {resolve.data.redirectionFixed && resolve.data.redirectionTarget
            ? ` Cause corrigée automatiquement : règle de redirection créée vers « ${resolve.data.redirectionTarget} » et mémorisée — ce bouton fonctionne maintenant et le défaut ne reviendra plus.`
            : resolve.data.aliasesCreated > 0
              ? ` Cause corrigée automatiquement : ${resolve.data.aliasesCreated} page(s) introuvable(s) reliée(s) à la bonne destination — recette mémorisée pour l'avenir.`
              : resolve.data.healthChecksFixed > 0
                ? ` Cause corrigée automatiquement : ${resolve.data.healthChecksFixed} contrôle(s) remis à « ok » — ce défaut ne reviendra plus.`
                : " Ce défaut ne sera plus re-signalé tant qu'il ne réapparaît pas réellement. (Aucune correction automatique sûre trouvée — configure la destination dans le Moteur de Redirection si besoin.)"}
        </p>
      )}

      {/* Compteurs par niveau (cliquables = filtre) */}
      <div className="grid grid-cols-4 gap-2">
        {ALERT_LEVELS.map((l) => {
          const count = stats.isError?"—":stats.data?.[l.key as keyof typeof stats.data] ?? "—";
          const active = level === l.key;
          return (
            <button
              key={l.key}
              onClick={() => setLevel(active ? undefined : l.key)}
              className={`rounded-xl border p-2 text-center transition ${
                active ? "border-[#D4AF37] bg-[#D4AF37]/10" : "border-[#E5E7EB] bg-white"
              }`}
            >
              <span className={`mx-auto mb-1 block h-2.5 w-2.5 rounded-full ${l.dot}`} />
              <p className="text-lg font-black text-[#111]">{count}</p>
              <p className="text-[9px] leading-tight text-[#9CA3AF]">{l.label.slice(2)}</p>
            </button>
          );
        })}
      </div>

      {level && (
        <button onClick={() => setLevel(undefined)} className="text-[11px] font-semibold text-[#D4AF37]">
          ← Voir tous les niveaux
        </button>
      )}

      {/* Liste des alertes ouvertes */}
      {list.isLoading ? (
        <Loading />
      ) : list.isError ? (
        <p role="alert" className="smart-audit-state">Liste des alertes non vérifiée. <button type="button" className="underline" onClick={()=>void list.refetch()}>Réessayer</button></p>
      ) : !list.data || list.data.length === 0 ? (
        <Empty msg="Aucune alerte ouverte dans ce périmètre" />
      ) : (
        <div className="space-y-2">
          {list.data.map((a) => {
            const lv = ALERT_LEVEL_MAP[a.severity ?? "info"] ?? ALERT_LEVEL_MAP.info;
            return (
              <div key={a.id} className="rounded-xl border border-[#E5E7EB] bg-white p-3">
                <div className="flex items-start gap-2">
                  <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${lv.dot}`} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#111]">{a.title}</p>
                    {a.description && (
                      <p className="mt-0.5 text-[11px] leading-snug text-[#6B7280]">{a.description}</p>
                    )}
                    <p className="mt-1 text-[10px] text-[#9CA3AF]">
                      <span className={`font-semibold ${lv.text}`}>{lv.label}</span> · {a.category}
                      {a.createdAt ? ` · ${new Date(a.createdAt).toLocaleString("fr-FR")}` : ""}
                    </p>
                  </div>
                </div>
                <div className="mt-2 flex gap-2">
                  {a.category === "supervision_consultative" ? <button
                    onClick={() => resolve.mutate({ id: a.id, status: "acknowledged" })}
                    title={!isPdg?"Action réservée au PDG":undefined} disabled={!isPdg || resolve.isPending}
                    className="rounded-full bg-[#111] px-3 py-1 text-[11px] font-semibold text-white disabled:opacity-60"
                  >Marquer comme examiné</button> : <button
                    onClick={() => resolve.mutate({ id: a.id, status: "resolved" })}
                    title={!isPdg?"Action réservée au PDG":undefined} disabled={!isPdg || resolve.isPending}
                    className="rounded-full bg-[#111] px-3 py-1 text-[11px] font-semibold text-white disabled:opacity-60"
                  >Résolu</button>}
                  <button
                    onClick={() => resolve.mutate({ id: a.id, status: "dismissed" })}
                    title={!isPdg?"Action réservée au PDG":undefined} disabled={!isPdg || resolve.isPending}
                    className="rounded-full border border-[#E5E7EB] px-3 py-1 text-[11px] font-semibold text-[#374151] disabled:opacity-60"
                  >
                    Ignorer
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="text-[10px] text-[#9CA3AF]">
        Le Système Intelligent surveille boutons, APIs, pages, redirections, annonces, images et
        paiements, et lève une alerte de niveau adapté dès qu'un problème est détecté.
      </p>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   TAB : Auto-optimisation (Partie 8)
   Le Smart Engine PROPOSE ; le PDG applique ou rejette.
   ═══════════════════════════════════════════════════════════ */
const OPT_CATEGORY_LABELS: Record<string, string> = {
  vitesse_recherche: "Vitesse recherche",
  classement_annonces: "Classement annonces",
  qualite_resultats: "Qualité résultats",
  mots_cles: "Mots-clés",
  filtres: "Filtres",
  suggestions: "Suggestions",
};

/* ═══════════════════════════════════════════════════════════
   TAB : Développements (Partie 11 — apprentissage des développements)
   ═══════════════════════════════════════════════════════════ */
const DEV_KIND_LABELS: Record<string, string> = {
  moteur: "Moteur",
  table: "Table",
  api: "API",
  page: "Page",
  bouton: "Bouton",
  formulaire: "Formulaire",
};
const DEV_PERMISSION_LABELS: Record<string, string> = {
  definie: "Permission définie",
  requise: "Permission à définir",
  publique: "Public",
  na: "—",
};

function DeveloppementsTab() {
  const {token,user}=useAuth();
  return <DeveloppementsContent key={`${user?.id}:${token??"guest"}`}/>;
}
function DeveloppementsContent(){
  const {user,token}=useAuth();
  const isPdg=user?.role==="super_admin";
  const authorized=isPdg||user?.role==="admin";
  const [kind, setKind] = useState<string>("");
  const [permission, setPermission] = useState<string>("");
  const [status, setStatus] = useState<string>("");
  const [page,setPage]=useState(1);
  const [selected,setSelected]=useState<number[]>([]);
  const utils=trpc.useUtils();
  const filter={
    kind:(kind||undefined) as "moteur"|"table"|"api"|"page"|"bouton"|"formulaire"|undefined,
    permission:(permission||undefined) as "definie"|"requise"|"publique"|"na"|undefined,
    status:(status||undefined) as "nouveau"|"surveille"|"ignore"|undefined,
  };
  const stats=useScopedRead(authorized,"dev-learning-stats",signal=>utils.client.smartEngine.devLearningStats.query(undefined,{signal}));
  const list=useScopedRead(authorized,JSON.stringify(filter),signal=>utils.client.smartEngine.devLearningList.query(filter,{signal}));
  const current=()=>!!token&&getToken()===token;
  const refresh=()=>{if(current()){list.refetch();stats.refetch();}};
  const scan=trpc.smartEngine.devLearningScan.useMutation({onSuccess:()=>{setSelected([]);setPage(1);refresh();}});
  const review=trpc.smartEngine.devLearningReview.useMutation({onSuccess:()=>{setSelected([]);refresh();}});
  const reviewAll=trpc.smartEngine.devLearningReviewAll.useMutation({onSuccess:()=>{setSelected([]);refresh();}});
  const batch=trpc.smartEngine.devLearningWatchSelected.useMutation({
    onSuccess:()=>{if(current()){setSelected([]);setPage(1);refresh();}},
    onError:refresh,
  });
  const busy=scan.isPending||review.isPending||reviewAll.isPending||batch.isPending;
  const items=list.data??[];
  const eligible=items.filter(d=>d.status==="nouveau");
  const eligibleIds=new Set(eligible.map(d=>d.id));
  const checked=selected.filter(id=>eligibleIds.has(id));
  const checkedSet=new Set(checked);
  const totalPages=Math.max(1,Math.ceil(items.length/DEV_WATCH_PAGE_SIZE));
  const shownPage=Math.min(page,totalPages);
  const pageItems=items.slice((shownPage-1)*DEV_WATCH_PAGE_SIZE,shownPage*DEV_WATCH_PAGE_SIZE);
  const permissionsRequises=stats.data?.permissionsRequises??0;
  const maxSelection=Math.min(eligible.length,DEV_WATCH_SELECTION_MAX);
  const selectionReady=isPdg&&!busy&&!list.isLoading&&!list.isError;
  function resetFilters(setter:(v:string)=>void,value:string){
    setter(value);setSelected([]);setPage(1);batch.reset();
  }
  function toggle(id:number, on:boolean){
    if(!selectionReady)return;
    const updated=on?[...checked,id]:checked.filter(v=>v!==id);
    setSelected([...new Set(updated)].slice(0,DEV_WATCH_SELECTION_MAX));batch.reset();
  }
  function watchSelected(){
    if(!selectionReady||!checked.length||!current())return;
    batch.mutate({ids:checked});
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-[#111]">Apprentissage des développements</h2>
        <span className="rounded-full bg-[#111] px-2.5 py-1 text-[10px] font-bold text-[#D4AF37]">
          {stats.data?.total ?? 0} élément(s)
        </span>
      </div>
      <p className="text-[11px] text-[#6B7280]">
        À chaque nouveau développement (moteur, table, API, page, bouton), le Système Intelligent
        l'<b>analyse</b>, comprend sa fonction et propose de l'<b>ajouter à la surveillance</b> ; il vérifie qu'une
        <b> permission</b> est bien définie (Permission Engine). Détection réelle : APIs du routeur
        vivant + tables de la base. Les décisions modifient uniquement le registre de surveillance ; aucun droit d’accès ni donnée métier n’est modifié.
      </p>

      <div className="grid grid-cols-3 gap-2">
        <StatCard label="APIs" value={stats.data?.parKind?.api ?? 0} color="green" icon={Cpu} />
        <StatCard label="Tables" value={stats.data?.parKind?.table ?? 0} color="orange" icon={Database} />
        <StatCard label="Perm. à définir" value={stats.data?.permissionsRequises ?? 0} color="red" icon={Shield} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => scan.mutate()}
          title={!isPdg?"Action réservée au PDG":undefined} disabled={!isPdg || busy}
          className="flex items-center gap-1 rounded-xl bg-[#D4AF37] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40"
        >
          <RefreshCw size={14} className={scan.isPending ? "animate-spin" : ""} /> Analyser les développements
        </button>
        {permissionsRequises > 0 && (
          <button
            onClick={() => reviewAll.mutate({ permission: "definie" })}
            title={!isPdg?"Action réservée au PDG":undefined} disabled={!isPdg || busy}
            className="flex items-center gap-1 rounded-xl bg-[#111] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40"
          >
            <CheckCircle2 size={14} /> Tout marquer permission définie ({permissionsRequises})
          </button>
        )}
        {scan.data && (
          <span className="text-[11px] text-[#6B7280]">
            {scan.data.scanned} détecté(s) · {scan.data.created} nouveau(x)
          </span>
        )}
        {reviewAll.data && (
          <span className="text-[11px] font-semibold text-green-700">
            {reviewAll.data.updated} permission(s) définie(s) — validé une fois pour toutes.
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {[
          { key: "", label: "Tous types" },
          { key: "api", label: "APIs" },
          { key: "table", label: "Tables" },
        ].map((s) => (
          <button
            key={s.key}
            disabled={busy} onClick={() => resetFilters(setKind,s.key)}
            className={`rounded-lg px-2.5 py-1 text-[10px] font-semibold ${kind === s.key ? "bg-[#111] text-white" : "bg-white text-[#374151] border border-[#E5E7EB]"}`}
          >
            {s.label}
          </button>
        ))}
        <span className="mx-1 self-center text-[#D1D5DB]">|</span>
        {[
          { key: "", label: "Toutes perm." },
          { key: "requise", label: "À définir" },
          { key: "definie", label: "Définies" },
          { key: "publique", label: "Publiques" },
        ].map((s) => (
          <button
            key={s.key}
            disabled={busy} onClick={() => resetFilters(setPermission,s.key)}
            className={`rounded-lg px-2.5 py-1 text-[10px] font-semibold ${permission === s.key ? "bg-[#111] text-white" : "bg-white text-[#374151] border border-[#E5E7EB]"}`}
          >
            {s.label}
          </button>
        ))}
        <span className="mx-1 self-center text-[#D1D5DB]">|</span>
        {[
          { key: "", label: "Tous états" },
          { key: "nouveau", label: `Nouveaux (${stats.data?.nouveaux ?? 0})` },
          { key: "surveille", label: `Sous surveillance (${stats.data?.surveilles ?? 0})` },
          { key: "ignore", label: "Ignorés" },
        ].map((s) => (
          <button
            key={s.key}
            disabled={busy} onClick={() => resetFilters(setStatus,s.key)}
            className={`rounded-lg px-2.5 py-1 text-[10px] font-semibold ${status === s.key ? "bg-blue-600 text-white" : "bg-white text-[#374151] border border-[#E5E7EB]"}`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {isPdg&&<section aria-label="Sélection groupée de développements" className="space-y-3 rounded-xl border border-sky-200 bg-sky-50 p-3 sm:p-4">
        <h3 className="text-sm font-bold text-slate-950">Mettre les nouveaux développements sous surveillance</h3>
        <p className="text-xs text-slate-600">Cochez les nouveaux éléments souhaités ou sélectionnez tous ceux qui correspondent aux filtres actifs, sur toutes les pages. Cette décision ne valide aucune permission et ne change aucun droit d’accès.</p>
        <div className="flex flex-wrap gap-2 items-center">
          <button type="button" disabled={!selectionReady||!eligible.length} onClick={()=>{setSelected(eligible.slice(0,DEV_WATCH_SELECTION_MAX).map(d=>d.id));batch.reset();}} className="min-h-10 rounded-lg border border-sky-300 bg-white px-3 py-2 text-xs font-bold text-sky-900 disabled:opacity-40">{eligible.length>DEV_WATCH_SELECTION_MAX?`Sélectionner un lot de ${DEV_WATCH_SELECTION_MAX} nouveaux sur ${eligible.length}`:`Sélectionner tous les nouveaux (${maxSelection})`}</button>
          <button type="button" disabled={busy||!selected.length} onClick={()=>{setSelected([]);batch.reset();}} className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold disabled:opacity-40">Tout désélectionner</button>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs"><strong aria-live="polite">{checked.length} sélectionné(s)</strong><span>· {list.isError?"Registre indisponible":list.isLoading?"Vérification en cours":`${eligible.length} nouveau(x) dans les filtres`}</span></div>
        {eligible.length>DEV_WATCH_SELECTION_MAX&&<p className="text-xs text-slate-700">Maximum {DEV_WATCH_SELECTION_MAX} éléments par décision. Après traitement du premier lot, sélectionnez à nouveau les nouveaux restants.</p>}
        <button type="button" disabled={!selectionReady||!checked.length} onClick={watchSelected} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#102334] px-3 py-2.5 text-center text-sm font-bold text-white disabled:opacity-40"><Eye size={16} className="shrink-0"/>{batch.isPending?"Enregistrement…":`Mettre la sélection sous surveillance (${checked.length})`}</button>
        {batch.data&&!batch.isPending&&<div role="status" className="rounded-lg border border-green-200 bg-white p-3 text-xs text-slate-800"><strong>{batch.data.updatedIds.length} mis sous surveillance sur {batch.data.requested} demandé(s).</strong><p>{batch.data.alreadyWatchedIds.length} déjà sous surveillance · {batch.data.ineligibleIds.length} état non éligible · {batch.data.missingIds.length} introuvable(s).</p><p className="mt-1">Les éléments ignorés ou introuvables n’ont pas été modifiés. Les permissions restent inchangées.</p></div>}
        {batch.isError&&<p role="alert" className="rounded-lg border border-red-200 bg-white p-3 text-xs text-red-800">Le serveur n’a pas confirmé le résultat. La liste est actualisée ; vérifiez les états avant de réessayer.</p>}
      </section>}
      {!isPdg&&<p className="text-xs text-slate-600">Les décisions de surveillance restent réservées au PDG.</p>}

      {review.isError && (
        <p className="text-[11px] font-semibold text-rose-600">
          Action refusée (réservée au PDG) ou erreur réseau. La décision n'a pas été enregistrée.
        </p>
      )}
      {review.isSuccess && !review.isPending && (
        <p className="text-[11px] font-semibold text-green-700">
          Décision enregistrée. Filtre « Sous surveillance » pour retrouver l'élément.
        </p>
      )}

      {list.isLoading ? (
        <Loading />
      ) : list.isError ? (
        <div role="alert" className="rounded-xl border bg-white p-3 text-sm">Registre indisponible. <button type="button" className="font-bold underline" onClick={refresh}>Réessayer</button></div>
      ) : items.length === 0 ? (
        <Empty msg="Aucun développement enregistré. Appuie sur « Analyser les développements » pour détecter les APIs et tables réelles." />
      ) : (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white p-2 text-xs text-slate-700"><span>{(shownPage-1)*DEV_WATCH_PAGE_SIZE+1}–{Math.min(shownPage*DEV_WATCH_PAGE_SIZE,items.length)} sur {items.length} éléments filtrés</span><div className="flex items-center gap-2"><button type="button" disabled={busy||shownPage<=1} onClick={()=>setPage(shownPage-1)} className="rounded border px-2 py-2 disabled:opacity-40">Précédent</button><span>Page {shownPage}/{totalPages}</span><button type="button" disabled={busy||shownPage===totalPages} onClick={()=>setPage(shownPage+1)} className="rounded border px-2 py-2 disabled:opacity-40">Suivant</button></div></div>
          {pageItems.map((d) => (
            <div key={d.id} className="rounded-xl border border-[#E5E7EB] bg-white p-3">
              {isPdg&&d.status==="nouveau"&&<label className="mb-2 flex min-h-9 items-center gap-2 text-xs font-semibold text-slate-700"><input type="checkbox" className="h-4 w-4 shrink-0" aria-label={`Sélectionner ${d.name}`} checked={checkedSet.has(d.id)} disabled={!selectionReady||(!checkedSet.has(d.id)&&checked.length>=DEV_WATCH_SELECTION_MAX)} onChange={e=>toggle(d.id,e.target.checked)}/> Sélectionner ce développement</label>}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-[#F5F3EF] px-2 py-0.5 text-[9px] font-bold uppercase text-[#6B7280]">
                      {DEV_KIND_LABELS[d.kind] ?? d.kind}
                    </span>
                    {d.subtype && (
                      <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[9px] font-bold text-gray-600">
                        {d.subtype}
                      </span>
                    )}
                    <span
                      className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
                        d.permission === "requise"
                          ? "bg-red-100 text-red-700"
                          : d.permission === "definie"
                          ? "bg-green-100 text-green-700"
                          : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {DEV_PERMISSION_LABELS[d.permission ?? "na"] ?? d.permission}
                    </span>
                    {d.status === "surveille" && (
                      <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[9px] font-bold text-blue-700">
                        Sous surveillance
                      </span>
                    )}
                    {d.status === "ignore" && (
                      <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[9px] font-bold text-gray-500">
                        Ignoré
                      </span>
                    )}
                  </div>
                  <p className="mt-1 break-all text-sm font-semibold text-[#111]">{d.name}</p>
                  {d.functionGuess && (
                    <p className="mt-0.5 text-[11px] text-[#6B7280]">{d.functionGuess}</p>
                  )}
                  {d.permissionModule && (
                    <p className="mt-0.5 text-[10px] text-[#9CA3AF]">Module : {d.permissionModule}</p>
                  )}
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {d.status !== "surveille" && (
                  <button
                    onClick={() => review.mutate({ id: d.id, status: "surveille" })}
                    title={!isPdg?"Action réservée au PDG":undefined} disabled={!isPdg || busy}
                    className="rounded-lg bg-[#111] px-2.5 py-1 text-[10px] font-bold text-white disabled:opacity-40"
                  >
                    Mettre sous surveillance
                  </button>
                )}
                {d.permission === "requise" && (
                  <button
                    onClick={() => review.mutate({ id: d.id, permission: "definie" })}
                    title={!isPdg?"Action réservée au PDG":undefined} disabled={!isPdg || busy}
                    className="rounded-lg bg-[#D4AF37] px-2.5 py-1 text-[10px] font-bold text-white disabled:opacity-40"
                  >
                    Marquer permission définie
                  </button>
                )}
                {d.status !== "ignore" && (
                  <button
                    onClick={() => review.mutate({ id: d.id, status: "ignore" })}
                    title={!isPdg?"Action réservée au PDG":undefined} disabled={!isPdg || busy}
                    className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 text-[10px] font-bold text-[#6B7280] disabled:opacity-40"
                  >
                    Ignorer
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function OptimisationTab() {
  const isPdg=useAuth().user?.role==="super_admin";
  const [status, setStatus] = useState<string>("");
  const stats = trpc.smartEngine.optimizationStats.useQuery();
  const list = trpc.smartEngine.optimizationsList.useQuery({
    status: (status || undefined) as "proposed" | "applied" | "rejected" | undefined,
    limit: 100,
  });
  const utils = trpc.useUtils();
  const refresh = () => {
    utils.smartEngine.optimizationsList.invalidate();
    utils.smartEngine.optimizationStats.invalidate();
  };
  const generate = trpc.smartEngine.optimizationsGenerate.useMutation({ onSuccess: refresh });
  const review = trpc.smartEngine.optimizationReview.useMutation({ onSuccess: refresh });

  const items = list.data ?? [];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-[#111]">Auto-optimisation</h2>
        <span className="rounded-full bg-[#111] px-2.5 py-1 text-[10px] font-bold text-[#D4AF37]">
          {stats.data?.total ?? 0} proposition(s)
        </span>
      </div>
      <p className="text-[11px] text-[#6B7280]">
        Le Système Intelligent analyse la plateforme et <b>propose</b> des optimisations (vitesse,
        classement, qualité, mots-clés, filtres, suggestions). Il ne modifie <b>jamais</b> une règle
        métier sans ton accord — toi seul appliques ou rejettes chaque proposition.
      </p>

      <div className="grid grid-cols-3 gap-2">
        <StatCard label="Proposées" value={stats.data?.proposed ?? 0} color="orange" icon={Clock} />
        <StatCard label="Appliquées" value={stats.data?.applied ?? 0} color="green" icon={CheckCircle2} />
        <StatCard label="Rejetées" value={stats.data?.rejected ?? 0} color="red" icon={XCircle} />
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={() => generate.mutate()}
          title={!isPdg?"Action réservée au PDG":undefined} disabled={!isPdg || generate.isPending}
          className="flex items-center gap-1 rounded-xl bg-[#D4AF37] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40"
        >
          <RefreshCw size={14} className={generate.isPending ? "animate-spin" : ""} /> Analyser & proposer
        </button>
        {generate.data && (
          <span className="text-[11px] text-[#6B7280]">
            {generate.data.created} nouvelle(s) proposition(s)
          </span>
        )}
      </div>

      <div className="flex gap-1.5">
        {[
          { key: "", label: "Toutes" },
          { key: "proposed", label: "Proposées" },
          { key: "applied", label: "Appliquées" },
          { key: "rejected", label: "Rejetées" },
        ].map((s) => (
          <button
            key={s.key}
            onClick={() => setStatus(s.key)}
            className={`rounded-lg px-2.5 py-1 text-[10px] font-semibold ${status === s.key ? "bg-[#111] text-white" : "bg-white text-[#374151] border border-[#E5E7EB]"}`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {list.isLoading ? (
        <Loading />
      ) : items.length === 0 ? (
        <Empty msg="Aucune proposition. Appuie sur « Analyser & proposer » pour générer des optimisations à partir des données réelles." />
      ) : (
        <div className="space-y-2">
          {items.map((o) => (
            <div key={o.id} className="rounded-xl border border-[#E5E7EB] bg-white p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-[#F5F3EF] px-2 py-0.5 text-[9px] font-bold uppercase text-[#6B7280]">
                      {OPT_CATEGORY_LABELS[o.category] ?? o.category}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
                        o.impact === "eleve"
                          ? "bg-red-100 text-red-700"
                          : o.impact === "faible"
                          ? "bg-gray-100 text-gray-600"
                          : "bg-orange-100 text-orange-700"
                      }`}
                    >
                      Impact {o.impact}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-[#111]">{o.title}</p>
                  {o.detail && <p className="mt-0.5 text-[11px] text-[#6B7280]">{o.detail}</p>}
                  {o.recommendation && (
                    <p className="mt-1 rounded-lg bg-[#F5F3EF] px-2 py-1 text-[11px] text-[#374151]">
                      💡 {o.recommendation}
                    </p>
                  )}
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold ${
                    o.status === "applied"
                      ? "bg-green-100 text-green-700"
                      : o.status === "rejected"
                      ? "bg-red-100 text-red-700"
                      : "bg-orange-100 text-orange-700"
                  }`}
                >
                  {o.status === "applied" ? "Appliquée" : o.status === "rejected" ? "Rejetée" : "Proposée"}
                </span>
              </div>
              {o.status === "proposed" && (
                <div className="mt-2 flex gap-2">
                  <button
                    onClick={() => review.mutate({ id: o.id, decision: "applied" })}
                    title={!isPdg?"Action réservée au PDG":undefined} disabled={!isPdg || review.isPending}
                    className="rounded-lg bg-green-600 px-3 py-1 text-[11px] font-bold text-white disabled:opacity-40"
                  >
                    Appliquer
                  </button>
                  <button
                    onClick={() => review.mutate({ id: o.id, decision: "rejected" })}
                    title={!isPdg?"Action réservée au PDG":undefined} disabled={!isPdg || review.isPending}
                    className="rounded-lg border border-[#E5E7EB] px-3 py-1 text-[11px] font-semibold text-[#374151] disabled:opacity-40"
                  >
                    Rejeter
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   TAB : Moteurs connectés (hub d'observation)
   ═══════════════════════════════════════════════════════════ */
const HEALTH_UI: Record<string, { label: string; dot: string; badge: string }> = {
  ok: { label: "En bonne santé", dot: "bg-green-500", badge: "bg-green-100 text-green-700" },
  degraded: { label: "Dégradé", dot: "bg-amber-500", badge: "bg-amber-100 text-amber-700" },
  down: { label: "Hors service", dot: "bg-red-500", badge: "bg-red-100 text-red-700" },
  unknown: { label: "Inconnu", dot: "bg-gray-400", badge: "bg-gray-100 text-gray-500" },
};

/** Domaines de la mémoire des moteurs (point 40). */
const MEMORY_SCOPE_LABELS: Record<string, string> = {
  etat: "État",
  anomalie: "Anomalies",
  decision: "Décisions",
  apprentissage: "Appris du terrain",
  dependance: "Dépendances",
};

function memoryCount(
  summary: { engineKey: string; total: number }[] | undefined,
  engineKey: string,
): number {
  return summary?.find((s) => s.engineKey === engineKey)?.total ?? 0;
}

/**
 * Mémoire d'un moteur : ce qu'il a réellement retenu, rangé par domaine.
 * Lecture seule — consulter une mémoire ne déclenche aucune action.
 */
function EngineMemory({ engineKey }: { engineKey: string }) {
  const memory = trpc.engineRegistry.memory.useQuery({ engine: engineKey, limit: 50 });
  if (memory.isLoading) return <p className="mt-2 text-[10px] text-[#9CA3AF]">Lecture de la mémoire…</p>;
  const rows = memory.data ?? [];
  if (rows.length === 0) {
    return (
      <p className="mt-2 rounded-lg bg-[#F9FAFB] p-2 text-[10px] text-[#6B7280]">
        Ce moteur n'a encore rien mémorisé. Rien n'est masqué : sa mémoire se
        remplit à mesure qu'il constate quelque chose.
      </p>
    );
  }
  return (
    <div className="mt-2 space-y-1">
      {rows.map((m) => (
        <div key={m.id} className="rounded-lg bg-[#F9FAFB] p-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-white px-2 py-0.5 text-[9px] font-bold text-[#374151]">
              {MEMORY_SCOPE_LABELS[m.scope] ?? m.scope}
            </span>
            <span className="font-mono text-[9px] text-[#9CA3AF]">{m.kind}</span>
            <span className="text-[9px] text-[#9CA3AF]">
              {m.observations} fois · dernière fois{" "}
              {new Date(m.lastSeenAt).toLocaleString("fr-FR")}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-[#374151]">{m.label ?? m.refKey}</p>
        </div>
      ))}
    </div>
  );
}

function MoteursTab() {
  const isPdg = useAuth().user?.role === "super_admin";
  const capabilities = trpc.engineRegistry.businessCapabilities.useQuery(undefined, { enabled: isPdg });
  const engines = trpc.smartEngine.enginesOverview.useQuery();
  const memorySummary = trpc.engineRegistry.memorySummary.useQuery();
  const [openMemory, setOpenMemory] = useState<string | null>(null);
  // Filtre piloté par les compteurs, et mise au point sur un moteur précis
  // quand on appuie sur son nom dans la liste « à surveiller ».
  const [filtre, setFiltre] = useState<"tous" | "actifs" | "inactifs" | "degrades">("tous");
  const [recherche, setRecherche] = useState("");
  const inventaire = trpc.engineRegistry.inventaire.useQuery();
  const [focus, setFocus] = useState<string | null>(null);
  const all = engines.data ?? [];
  const total = all.length;
  const actifs = all.filter((e: any) => e.state === "active").length;
  const nonActifs = all.filter((e: any) => e.state !== "active");
  const disponibles = engines.isSuccess && !engines.isError;
  const nonObserves = disponibles ? (inventaire.data?.moteurs ?? []).filter(m => !all.some(e => e.key === m.moteur)) : [];
  const normaliser = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const correspond = (texte: string) => normaliser(texte).includes(normaliser(recherche.trim()));
  const etat: Record<string,string> = {active:"Actif", read_only:"Lecture seule", maintenance:"Maintenance", staging:"En préparation", disabled:"Désactivé"};
  const degradedList = all.filter(
    (e: any) => e.health === "degraded" || e.health === "down",
  );
  const selection = focus
    ? all.filter((e: any) => e.key === focus)
    : filtre === "actifs"
      ? all.filter((e: any) => e.state === "active")
      : filtre === "degrades"
        ? degradedList
        : filtre === "inactifs"
          ? nonActifs
          : all;
  const list = selection.filter(e => correspond(`${e.name} ${e.key} ${e.description}`));
  const select = (f: "tous" | "actifs" | "inactifs" | "degrades") => {
    setFocus(null);
    setFiltre(f);
    setRecherche("");
  };

  return (
    <div className="space-y-3">
      <h2 className="text-base font-bold text-[#111]">Moteurs connectés</h2>
      <p className="text-[11px] text-[#6B7280]">
        Le Système Intelligent observe <b>tous</b> les moteurs de la plateforme (source : registre
        central). Chaque moteur installé y apparaît automatiquement, avec son état et sa santé.
      </p>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2">
          <Search size={16} className="shrink-0 text-slate-500" />
          <input aria-label="Rechercher un moteur connecté" className="min-w-0 w-full bg-transparent text-sm outline-none" placeholder="Rechercher un moteur…" value={recherche} onChange={e => { setFocus(null); setRecherche(e.target.value); }} />
        </label>
        <Link to="/admin/moteurs" className="text-sm font-bold text-blue-700 underline">Ouvrir le registre complet →</Link>
      </div>
      <p className="text-xs text-slate-600">
        {inventaire.isSuccess && !inventaire.isError ? `${inventaire.data.total} moteurs déclarés dans l’inventaire. ` : "Inventaire non vérifié. "}
        État et santé sont distincts : une santé OK ne confirme pas une mise en service métier.
      </p>
      {isPdg && capabilities.isError && <p role="alert" className="text-xs text-amber-800">Fiches de capacités indisponibles. <button onClick={() => capabilities.refetch()} className="font-bold underline">Réessayer les fiches</button></p>}
      {engines.isError && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Le registre n’a pas répondu. Les états ne sont pas vérifiés. <button onClick={() => engines.refetch()} className="font-bold underline">Réessayer</button></p>}
      {nonObserves.length > 0 && <div className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
        <p className="font-bold">{nonObserves.length} moteur(s) déclaré(s) mais non observé(s) — état non vérifié.</p>
        <ul>{nonObserves.filter(m => correspond(m.label + " " + m.moteur)).map(m => <li key={m.moteur}><Link className="underline" to={`/admin/moteurs?moteur=${encodeURIComponent(m.moteur)}`}>{m.label} · {m.moteur}</Link></li>)}</ul>
      </div>}
      {disponibles && (
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => select("tous")}
            className={`rounded-lg border px-3 py-1.5 transition ${filtre === "tous" && !focus ? "border-[#D4AF37] bg-[#FFFDF5]" : "border-[#E5E7EB] bg-white"}`}
          >
            <span className="text-[10px] text-[#6B7280]">Moteurs observés </span>
            <span className="text-sm font-black text-[#111]">{total}</span>
          </button>
          <button
            onClick={() => select("actifs")}
            className={`rounded-lg border px-3 py-1.5 transition ${filtre === "actifs" && !focus ? "border-green-400 bg-green-100" : "border-green-200 bg-green-50"}`}
          >
            <span className="text-[10px] text-green-700">Actifs </span>
            <span className="text-sm font-black text-green-800">{actifs}</span>
          </button>
          <button type="button" aria-pressed={filtre === "inactifs" && !focus} onClick={() => select("inactifs")} className={`rounded-lg border px-3 py-1.5 ${filtre === "inactifs" && !focus ? "border-amber-500 bg-amber-100" : "border-amber-200 bg-white"}`}>
            <span className="text-[10px] text-amber-800">Non actifs </span><span className="text-sm font-black text-amber-900">{nonActifs.length}</span>
          </button>
          <button
            onClick={() => select("degrades")}
            className={`rounded-lg border px-3 py-1.5 transition ${
              filtre === "degrades" && !focus
                ? "border-amber-400 bg-amber-100"
                : degradedList.length > 0
                  ? "border-amber-200 bg-amber-50"
                  : "border-[#E5E7EB] bg-white"
            }`}
          >
            <span className="text-[10px] text-amber-700">Dégradés / HS </span>
            <span className="text-sm font-black text-amber-800">{degradedList.length}</span>
          </button>
        </div>
      )}

      {disponibles && nonActifs.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <p className="font-bold">{nonActifs.length} moteur(s) non actifs — accès direct</p>
          <div className="mt-2 flex flex-wrap gap-2">{nonActifs.map(e => <button key={e.key} type="button" onClick={() => {setRecherche(""); setFocus(e.key);}} className="rounded-lg border border-amber-300 bg-white px-2 py-1 text-left break-words max-w-full">{e.name}</button>)}</div>
          <Link to="/admin/audit-activation" className="mt-2 block font-bold underline">Vérifier les preuves d’activation →</Link>
        </div>
      )}
      {disponibles && degradedList.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
          <button
            onClick={() => select("degrades")}
            className="text-[11px] font-bold text-amber-800 underline"
          >
            {degradedList.length} moteur(s) à surveiller :
          </button>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {degradedList.map((e: any) => (
              <button
                key={e.key}
                onClick={() => {setRecherche(""); setFocus(e.key);}}
                className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold transition ${
                  focus === e.key
                    ? "border-amber-500 bg-amber-200 text-amber-900"
                    : "border-amber-300 bg-white text-amber-800"
                }`}
              >
                {e.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {disponibles && (focus || filtre !== "tous" || recherche.trim()) && (
        <button
          onClick={() => select("tous")}
          className="text-[11px] font-semibold text-[#D4AF37]"
        >
          ← Voir les {total} moteurs
        </button>
      )}

      {engines.isLoading ? (
        <Loading />
      ) : disponibles ? (
        <div className="space-y-2">
          {list.length === 0 && <p className="text-sm text-slate-500">Aucun moteur observé ne correspond à ce filtre.</p>}
          {list.map((e: any) => {
            const h = HEALTH_UI[e.health] ?? HEALTH_UI.unknown;
            return (
              <div key={e.key} className="rounded-xl border border-[#E5E7EB] bg-white p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-2 break-words">
                    <Cpu size={16} className="text-[#D4AF37]" />
                    <span className="text-sm font-bold text-[#111]">{e.name}</span>
                    <span className="font-mono text-[10px] text-[#9CA3AF]">
                      {e.key} · v{e.version}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${h.badge}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${h.dot}`} />
                      {h.label}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        e.state === "active"
                          ? "bg-green-100 text-green-700"
                          : "bg-gray-100 text-gray-500"
                      }`}
                    >
                      {etat[e.state] ?? "État non vérifié"}
                    </span>
                  </div>
                </div>
                {e.description && <p className="mt-1 text-[11px] text-[#6B7280]">{e.description}</p>}
                {isPdg && capabilities.data?.filter(card => card.engine === e.key).map(card => (
                  <details key={card.engine} className="mt-3 min-w-0 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-slate-800">
                    <summary className="min-h-11 cursor-pointer break-words py-2 font-bold text-amber-900">Fiche de capacités · lecture seule</summary>
                    <div className="mt-2 space-y-2 break-words">
                      <p className="font-bold">{card.technicalStatus==="interfaces_et_sonde_ok"?"Interfaces et sonde technique OK · activation métier distincte":card.technicalStatus==="incident_technique"?"Incident technique mesuré":"Disponibilité technique à vérifier"}</p>
                      <p><b>Périmètre du code :</b> {card.scope}</p>
                      <p><b>Connexions tRPC observées :</b> {card.surfaces.map(surface => surface.namespace + (surface.mounted ? " (monté)" : " (non observé)")).join(", ")}</p>
                      {card.ci ? <p><b>Sous-capacité testée en CI historique :</b> {card.ci.scope} <span>Exécution {card.ci.run}, commit {card.ci.commit.slice(0,7)}.</span></p> : <p><b>Tests présents dans le dépôt :</b> exécution de ce périmètre non attestée par cette fiche.</p>}
                      {card.observedAt&&<p><b>Dernière sonde technique :</b> {new Date(card.observedAt).toLocaleString("fr-FR")} · version {card.observedVersion} · santé {card.observedHealth}.</p>}
                      <p><b>Fonctions existantes (avec données et droits requis) :</b> {card.availableNow}</p>
                      <p><b>Preuve de mise en service métier :</b> {card.productionProof==="verifiee"?"Vérifiée par le contrôleur serveur ; décision Direction requise.":"Non vérifiée."}</p>
                      {card.productionProof!=="verifiee"&&<p><b>Ce qui reste bloqué :</b> {card.blockedCommercial}</p>}
                      <p><b>Prérequis :</b> {card.prerequisite}</p>
                      <p>La supervision et les tests ne déclenchent pas une activation automatique de ce moteur. La décision métier reste réservée au PDG.</p>
                    </div>
                  </details>
                ))}
                {e.dependencies?.length > 0 && (
                  <p className="mt-1 text-[10px] text-[#9CA3AF]">
                    Connecté à : {e.dependencies.join(", ")}
                  </p>
                )}

                {e.metrics.length > 0 && (
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {e.metrics.map((m: any, i: number) => (
                      <div key={i} className="rounded-lg bg-[#F5F3EF] p-2">
                        <p className="text-[10px] text-[#6B7280]">{m.label}</p>
                        <p className="text-lg font-black text-[#111]">{m.value}</p>
                      </div>
                    ))}
                  </div>
                )}

                {e.controlPath && (
                  <Link
                    to={e.controlPath}
                    className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 underline"
                  >
                    Ouvrir le centre de contrôle <ExternalLink size={12} />
                  </Link>
                )}

                <Link to={`/admin/moteurs?moteur=${encodeURIComponent(e.key)}`} className="mt-2 block text-[11px] font-semibold text-blue-700 underline">Fiche dans le registre →</Link>
                {/* Mémoire du moteur (point 40) */}
                <button
                  type="button"
                  onClick={() => setOpenMemory(openMemory === e.key ? null : e.key)}
                  className="mt-2 block text-[11px] font-semibold text-[#D4AF37]"
                >
                  {openMemory === e.key ? "Masquer la mémoire" : "Mémoire du moteur"}
                  {" · "}
                  {memoryCount(memorySummary.data, e.key)} constat(s) mémorisé(s)
                </button>
                {openMemory === e.key && <EngineMemory engineKey={e.key} />}
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   TAB : Recherches
   ═══════════════════════════════════════════════════════════ */
const SEARCH_PERIODS: { key: number; label: string }[] = [
  { key: 1, label: "Aujourd'hui (24h)" },
  { key: 7, label: "Cette semaine" },
  { key: 30, label: "Ce mois" },
];

function RecherchesTab() {
  const [days, setDays] = useState<number>(1);
  const { data: stats } = trpc.smartEngine.searchStats.useQuery({ days });
  const { data: top } = trpc.smartEngine.topSearches.useQuery({ days, limit: 15 });
  const { data: failed } = trpc.smartEngine.failedSearches.useQuery({ limit: 20 });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-[#111]">Analyse des recherches</h2>
        <div className="flex gap-1.5">
          {SEARCH_PERIODS.map((p) => (
            <button
              key={p.key}
              onClick={() => setDays(p.key)}
              className={`rounded-lg px-2.5 py-1 text-[10px] font-semibold ${days === p.key ? "bg-[#111] text-white" : "bg-white text-[#374151] border border-[#E5E7EB]"}`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
      <p className="text-[11px] text-[#6B7280]">
        Mesure des recherches réellement exécutées et consenties, sans identifiant de compte — {SEARCH_PERIODS.find((p) => p.key === days)?.label.toLowerCase()}.
      </p>
      {stats && <p className="text-[11px] text-[#6B7280]">Les déclarations client ({stats.declaredTotal}) ne sont pas incluses dans les résultats observés ni dans les propositions automatiques. Utilisateurs uniques : non mesurés ; historique avant ce dispositif : {stats.historicalUniqueUsers} identifiants distincts.</p>}

      {stats && (
        <div className="grid grid-cols-2 gap-2">
          <StatCard label="Recherches consenties" value={stats.total} color="blue" icon={Search} />
          <StatCard label="Recherches historiques (hors nouvelle mesure)" value={stats.historicalTotal} color="purple" icon={Users} />
          <StatCard label="Avec résultats" value={stats.withResults} color="green" icon={CheckCircle2} />
          <StatCard label="Sans résultat" value={stats.withoutResults} color="red" icon={XCircle} />
        </div>
      )}

      {top && top.length > 0 && (
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-3">
          <h3 className="mb-2 text-sm font-bold text-[#111]">Catégories les plus recherchées (mesure consentie)</h3>
          <p className="text-[10px] text-[#6B7280]">Critère isolé, sans texte libre ni autre filtre.</p>
          {top.map((s: any, i: number) => (
            <div key={i} className="flex items-center justify-between border-b border-[#F3F4F6] py-1.5 last:border-0">
              <span className="text-xs text-[#374151]">{s.query}</span>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[#D4AF37]">{s.count}x</span>
                <span className="text-[10px] text-[#6B7280]">~{s.avgResults} résultats</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {failed && failed.length > 0 && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3">
          <h3 className="mb-2 text-sm font-bold text-red-700">Recherches sans résultat</h3>
          {failed.slice(0, 10).map((s: any) => (
            <div key={s.id} className="border-b border-red-100 py-1.5 last:border-0">
              <p className="text-xs text-red-800">{s.query?.trim() ? s.query : (Array.isArray(s.filters?.categories) && s.filters.categories.length ? `Recherche à plusieurs critères — catégories sélectionnées : ${s.filters.categories.join(", ")}` : "Recherche libre ou non catégorisée (texte non conservé)")}</p>
              <p className="text-[10px] text-red-500">{s.pays && `${s.pays} — `}{new Date(s.createdAt).toLocaleDateString("fr-FR")}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   TAB : Doublons
   ═══════════════════════════════════════════════════════════ */
function DoublonsTab() {
  const isPdg=useAuth().user?.role==="super_admin";
  const { data, isLoading } = trpc.smartEngine.unresolvedDuplicates.useQuery({ limit: 30 });
  const resolve = trpc.smartEngine.resolveDuplicate.useMutation();
  const utils = trpc.useUtils();

  if (isLoading) return <Loading />;
  if (!data || data.length === 0) return <Empty msg="Aucun doublon détecté" />;

  return (
    <div className="space-y-3">
      <h2 className="text-base font-bold text-[#111]">Doublons détectés</h2>
      {data.map((d: any) => (
        <div key={d.id} className="rounded-xl border border-orange-200 bg-white p-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-[#111]">Annonce #{d.annonceId} ↔ #{d.matchedAnnonceId}</p>
              <p className="text-[10px] text-orange-600">Type : {d.type} — Confiance : {d.confidence}%</p>
            </div>
            <button
              title={!isPdg?"Action réservée au PDG":undefined} disabled={!isPdg} onClick={() => resolve.mutate({ id: d.id }, { onSuccess: () => utils.smartEngine.unresolvedDuplicates.invalidate() })}
              className="rounded-lg bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700"
            >
              Résolu
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   TAB : Comptes suspects
   ═══════════════════════════════════════════════════════════ */
function SuspectsTab() {
  const isPdg=useAuth().user?.role==="super_admin";
  const { data, isLoading } = trpc.smartEngine.unresolvedSuspects.useQuery({ limit: 30 });
  const resolve = trpc.smartEngine.resolveSuspect.useMutation();
  const utils = trpc.useUtils();

  if (isLoading) return <Loading />;
  if (!data || data.length === 0) return <Empty msg="Aucun compte suspect détecté" />;

  return (
    <div className="space-y-3">
      <h2 className="text-base font-bold text-[#111]">Comptes suspects</h2>
      {data.map((s: any) => (
        <div key={s.id} className={`rounded-xl border p-3 ${s.severity === "critical" ? "border-red-300 bg-red-50" : "border-orange-200 bg-white"}`}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-[#111]">Utilisateur #{s.userId}</p>
              <p className="text-[10px] text-[#6B7280]">Raison : {s.reason}</p>
            </div>
            <button
              title={!isPdg?"Action réservée au PDG":undefined} disabled={!isPdg} onClick={() => resolve.mutate({ id: s.id }, { onSuccess: () => utils.smartEngine.unresolvedSuspects.invalidate() })}
              className="rounded-lg bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700"
            >
              Résolu
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   TAB : Annonces mal placées
   ═══════════════════════════════════════════════════════════ */
function AnnoncesTab() {
  const isPdg=useAuth().user?.role==="super_admin";
  const { data, isLoading } = trpc.smartEngine.misplacedAnnonces.useQuery({ limit: 30 });
  const validateUnivers = trpc.smartEngine.validateUnivers.useMutation();

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-[#111]">Annonces — vérification univers</h2>
        <button title={!isPdg?"Action réservée au PDG":undefined} disabled={!isPdg} onClick={() => validateUnivers.mutate()} className="rounded-lg bg-[#D4AF37] px-3 py-1 text-xs font-semibold text-white">
          {validateUnivers.isPending ? "Analyse..." : "Lancer l'analyse"}
        </button>
      </div>
      {isLoading ? <Loading /> : !data || data.length === 0 ? <Empty msg="Toutes les annonces sont dans le bon univers" /> : (
        data.map((a: any) => (
          <div key={a.id} className="rounded-xl border border-orange-200 bg-white p-3">
            <p className="text-xs font-bold text-[#111]">{a.title}</p>
            <p className="text-[10px] text-[#6B7280]">{a.description}</p>
          </div>
        ))
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   TAB : Badges
   ═══════════════════════════════════════════════════════════ */
function BadgesTab() {
  const isPdg=useAuth().user?.role==="super_admin";
  const { data, isLoading } = trpc.smartEngine.badgeAlerts.useQuery({ limit: 30 });
  const validateBadges = trpc.smartEngine.validateBadges.useMutation();

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-[#111]">Badges — vérification</h2>
        <button title={!isPdg?"Action réservée au PDG":undefined} disabled={!isPdg} onClick={() => validateBadges.mutate()} className="rounded-lg bg-[#D4AF37] px-3 py-1 text-xs font-semibold text-white">
          {validateBadges.isPending ? "Analyse..." : "Vérifier badges"}
        </button>
      </div>
      {isLoading ? <Loading /> : !data || data.length === 0 ? <Empty msg="Tous les badges sont valides" /> : (
        data.map((b: any) => (
          <div key={b.id} className="rounded-xl border border-orange-200 bg-white p-3">
            <p className="text-xs font-bold text-[#111]">{b.title}</p>
            <p className="text-[10px] text-[#6B7280]">{b.description}</p>
          </div>
        ))
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   TAB : Santé plateforme
   ═══════════════════════════════════════════════════════════ */
function SanteTab() {
  const { data, isLoading } = trpc.smartEngine.healthStatus.useQuery();
  const [statusFilter, setStatusFilter] = useState<"ok" | "broken" | "slow" | "unknown" | null>(null);

  if (isLoading) return <Loading />;
  if (!data) return <Empty msg="Aucune donnée de santé" />;

  const items = statusFilter ? data.items.filter((h: any) => statusFilter === "broken" ? ["broken", "missing"].includes(h.status) : statusFilter === "unknown" ? !["ok", "broken", "missing", "slow"].includes(h.status) : h.status === statusFilter) : data.items;
  const toggle = (s: "ok" | "broken" | "slow" | "unknown") => setStatusFilter((cur) => (cur === s ? null : s));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-[#111]">Santé de la plateforme</h2>
        {statusFilter && (
          <button onClick={() => setStatusFilter(null)} className="text-xs font-bold text-[#8B7500] underline">
            Voir tout
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <StatCard label="OK" value={data.ok} color="green" icon={CheckCircle2} onClick={() => toggle("ok")} active={statusFilter === "ok"} />
        <StatCard label="Cassés" value={data.broken} color="red" icon={XCircle} onClick={() => toggle("broken")} active={statusFilter === "broken"} />
        <StatCard label="Lents" value={data.slow} color="yellow" icon={Clock} onClick={() => toggle("slow")} active={statusFilter === "slow"} />
        <StatCard label="Non évalués" value={data.unknown} color="yellow" icon={Clock} onClick={() => toggle("unknown")} active={statusFilter === "unknown"} />
      </div>
      <p className="text-xs text-slate-600">{data.archived} anciens relevés archivés, exclus des compteurs. Une détection statique ne remplace pas un test du parcours.</p>
      {statusFilter && items.length === 0 && <Empty msg="Aucun élément dans cette catégorie" />}
      <div className="space-y-2">
        {items.map((h: any) => (
          <div key={h.id} className={`rounded-xl border p-3 ${h.status === "ok" ? "border-emerald-200 bg-emerald-50" : h.status === "broken" ? "border-red-300 bg-red-50" : "border-orange-200 bg-orange-50"}`}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-[#111]">{h.element}</p>
                <p className="text-[10px] text-[#6B7280]">{h.page}</p>
              </div>
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${h.status === "ok" ? "bg-emerald-100 text-emerald-700" : h.status === "broken" ? "bg-red-100 text-red-700" : "bg-orange-100 text-orange-700"}`}>
                {h.status === "unknown" ? "Non évalué" : h.status}
              </span>
            </div>
            {h.errorDetails && <p className="mt-1 text-[10px] text-red-600">{h.errorDetails}</p>}
            {h.suggestedFix && <p className="mt-1 text-[10px] text-blue-600">Correction suggérée : {h.suggestedFix}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   TAB : Journal d'activité
   ═══════════════════════════════════════════════════════════ */
function JournalTab({ pendingOnly = false, onClearFilter }: { pendingOnly?: boolean; onClearFilter?: () => void }) {
  const isPdg=useAuth().user?.role==="super_admin";
  const { data, isLoading,isError,refetch } = trpc.smartEngine.activityLog.useQuery({ limit: pendingOnly ? 100 : 50, offset: 0, needsValidationOnly: pendingOnly });
  const stats = trpc.smartEngine.activityStats.useQuery(undefined, { enabled: pendingOnly });
  const validateDecision = trpc.smartEngine.validateActivityDecision.useMutation();
  const validateAll = trpc.smartEngine.validateAllActivityDecisions.useMutation();
  const utils = trpc.useUtils();

  const refreshAfterValidation = () => {
    utils.smartEngine.activityLog.invalidate();
    utils.smartEngine.activityStats.invalidate();
    utils.smartEngine.dashboard.invalidate();
  };

  if (isLoading) return <Loading />;
  if(isError)return <p role="alert" className="smart-audit-state">Le journal ne peut pas être vérifié. <button type="button" className="underline" onClick={()=>void refetch()}>Réessayer</button></p>;
  if (!data || data.length === 0) {
    return <Empty msg={pendingOnly ? "Aucune action en attente de validation" : "Aucune activité enregistrée"} />;
  }

  const onDecision = (id: number, approved: boolean) => {
    if(!isPdg)return;
    validateDecision.mutate({ id, approved }, { onSuccess: refreshAfterValidation });
  };

  // Le total réel (activityStats.needsValidation) peut dépasser les 100
  // lignes affichées à l'écran : « Valider tout » doit purger le reliquat
  // entier côté serveur, pas seulement ce qui est visible ici.
  const totalPending = stats.data?.needsValidation ?? data.length;

  const onValidateAll = () => {
    if(!isPdg)return;
    if (!window.confirm(`Valider les ${totalPending} action(s) en attente ? Cette décision sera enregistrée comme validée par la direction, pour chacune.`)) return;
    validateAll.mutate({ approved: true }, { onSuccess: refreshAfterValidation });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-[#111]">{pendingOnly ? "Actions à valider" : "Journal d'activité du système"}</h2>
        {pendingOnly && onClearFilter && (
          <button onClick={onClearFilter} className="text-xs font-bold text-[#8B7500] underline">
            Voir tout le journal
          </button>
        )}
      </div>
      {pendingOnly && totalPending > 0 && (
        <button
          onClick={onValidateAll}
          title={!isPdg?"Action réservée au PDG":undefined} disabled={!isPdg || validateAll.isPending}
          className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white active:scale-[0.98] transition disabled:opacity-50"
        >
          {validateAll.isPending ? "Validation en cours…" : `Valider tout (${totalPending})`}
        </button>
      )}
      {data.map((a: any) => (
        <div key={a.id} className="rounded-xl border border-[#E5E7EB] bg-white p-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-[#111]">{a.action}</p>
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${a.result === "success" ? "bg-emerald-100 text-emerald-700" : a.result === "failure" ? "bg-red-100 text-red-700" : "bg-orange-100 text-orange-700"}`}>
              {a.result || "—"}
            </span>
          </div>
          {a.targetType && <p className="text-[10px] text-[#6B7280]">{a.targetType} #{a.targetId}</p>}
          {a.proposedDecision && <p className="mt-1 text-[10px] text-blue-600">{a.proposedDecision}</p>}
          {a.proposedDecision && a.humanValidation == null && (
            <div className="mt-2 flex items-center gap-2">
              <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-bold text-orange-700">À valider</span>
              <button
                onClick={() => onDecision(a.id, true)}
                title={!isPdg?"Action réservée au PDG":undefined} disabled={!isPdg || validateDecision.isPending}
                className="rounded-lg bg-emerald-100 px-2 py-1 text-[10px] font-bold text-emerald-700 disabled:opacity-50"
              >
                Valider
              </button>
              <button
                onClick={() => onDecision(a.id, false)}
                title={!isPdg?"Action réservée au PDG":undefined} disabled={!isPdg || validateDecision.isPending}
                className="rounded-lg bg-red-100 px-2 py-1 text-[10px] font-bold text-red-700 disabled:opacity-50"
              >
                Refuser
              </button>
            </div>
          )}
          {a.proposedDecision && a.humanValidation != null && (
            <p className="mt-1 text-[10px] font-bold text-[#9CA3AF]">
              {a.humanValidation ? "Validé" : "Refusé"} par la direction
            </p>
          )}
          <p className="mt-1 text-[10px] text-[#9CA3AF]">{new Date(a.createdAt).toLocaleString("fr-FR")}</p>
        </div>
      ))}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   TAB : Validations (apprentissage)
   ═══════════════════════════════════════════════════════════ */
function ValidationsTab() {
  const isPdg=useAuth().user?.role==="super_admin";
  const { data, isLoading } = trpc.smartEngine.pendingValidations.useQuery({ limit: 30 });
  const validate = trpc.smartEngine.validateLearned.useMutation();
  const utils = trpc.useUtils();

  if (isLoading) return <Loading />;
  if (!data || data.length === 0) return <Empty msg="Aucune donnée à valider" />;

  return (
    <div className="space-y-3">
      <h2 className="text-base font-bold text-[#111]">Données à valider (apprentissage)</h2>
      <p className="text-xs text-[#6B7280]">Données proposées par les utilisateurs lors du dépôt d'annonce. Validez ou refusez.</p>
      {data.map((d: any) => (
        <div key={d.id} className="rounded-xl border border-[#E5E7EB] bg-white p-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-[#111]">{d.field} : <span className="text-[#D4AF37]">{d.value}</span></p>
              <p className="text-[10px] text-[#6B7280]">{d.marque} {d.modele} — {d.confirmations} confirmation(s)</p>
            </div>
            <div className="flex gap-1">
              <button
                title={!isPdg?"Action réservée au PDG":undefined} disabled={!isPdg} onClick={() => validate.mutate({ id: d.id, approved: true }, { onSuccess: () => utils.smartEngine.pendingValidations.invalidate() })}
                className="rounded-lg bg-emerald-100 px-2 py-1 text-[10px] font-bold text-emerald-700"
              >
                Valider
              </button>
              <button
                title={!isPdg?"Action réservée au PDG":undefined} disabled={!isPdg} onClick={() => validate.mutate({ id: d.id, approved: false }, { onSuccess: () => utils.smartEngine.pendingValidations.invalidate() })}
                className="rounded-lg bg-red-100 px-2 py-1 text-[10px] font-bold text-red-700"
              >
                Refuser
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   TAB : Avis
   ═══════════════════════════════════════════════════════════ */
function AvisTab() {
  const isPdg=useAuth().user?.role==="super_admin";
  const { data, isLoading } = trpc.smartEngine.reviewAlerts.useQuery({ limit: 20 });
  const analyze = trpc.smartEngine.analyzeReviews.useMutation();

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-[#111]">Analyse des avis</h2>
        <button title={!isPdg?"Action réservée au PDG":undefined} disabled={!isPdg} onClick={() => analyze.mutate()} className="rounded-lg bg-[#D4AF37] px-3 py-1 text-xs font-semibold text-white">
          {analyze.isPending ? "Analyse..." : "Analyser les avis"}
        </button>
      </div>
      {isLoading ? <Loading /> : !data || data.length === 0 ? <Empty msg="Aucun problème détecté dans les avis" /> : (
        data.map((a: any) => (
          <div key={a.id} className={`rounded-xl border p-3 ${a.severity === "critical" ? "border-red-300 bg-red-50" : "border-orange-200 bg-orange-50"}`}>
            <p className="text-xs font-bold text-[#111]">{a.title}</p>
            <p className="text-[10px] text-[#6B7280]">{a.description}</p>
          </div>
        ))
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   Composants partagés
   ═══════════════════════════════════════════════════════════ */

function StatCard({ label, value, color, icon: Icon, onClick, active }: { label: string; value: number; color: string; icon: typeof Brain; onClick?: () => void; active?: boolean }) {
  const colorMap: Record<string, string> = {
    red: "bg-red-50 border-red-200 text-red-700",
    green: "bg-emerald-50 border-emerald-200 text-emerald-700",
    blue: "bg-blue-50 border-blue-200 text-blue-700",
    orange: "bg-orange-50 border-orange-200 text-orange-700",
    yellow: "bg-yellow-50 border-yellow-200 text-yellow-700",
    purple: "bg-purple-50 border-purple-200 text-purple-700",
    gray: "bg-slate-50 border-slate-200 text-slate-700",
  };
  const cls = colorMap[color] || colorMap.gray;
  const inner = (
    <>
      <div className="flex items-center gap-1.5">
        <Icon size={12} />
        <span className="text-[10px] font-semibold">{label}</span>
      </div>
      <p className="mt-1 text-xl font-black">{value}</p>
    </>
  );
  if (onClick) {
    return (
      <button onClick={onClick} className={`text-left rounded-xl border p-3 transition hover:ring-2 hover:ring-[#D4AF37]/60 active:scale-[0.98] ${cls} ${active ? "ring-2 ring-[#D4AF37]" : ""}`}>
        {inner}
      </button>
    );
  }
  return <div className={`rounded-xl border p-3 ${cls}`}>{inner}</div>;
}

const FILTER_LABELS: Record<string, string> = {
  type: "Type",
  categorieAnnonce: "Catégorie",
  marque: "Marque",
  modele: "Modèle",
  ville: "Ville",
  prixMin: "Prix min",
  prixMax: "Prix max",
  anneeMin: "Année min",
  anneeMax: "Année max",
  carburant: "Carburant",
  boite: "Boîte",
  categorie: "Catégorie",
};

function formatFilters(filters: unknown): string {
  if (!filters || typeof filters !== "object") return "Recherche vide (aucun critère)";
  const entries = Object.entries(filters as Record<string, unknown>).filter(
    ([, v]) => v !== null && v !== undefined && v !== "",
  );
  if (entries.length === 0) return "Recherche vide (aucun critère)";
  return entries.map(([k, v]) => `${FILTER_LABELS[k] ?? k} : ${String(v)}`).join(" · ");
}

function Loading() {
  return (
    <div className="flex items-center justify-center py-12">
      <RefreshCw size={20} className="animate-spin text-[#D4AF37]" />
    </div>
  );
}

function Empty({ msg }: { msg: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12">
      <Database size={30} className="text-slate-400" />
      <p className="mt-2 text-sm text-[#6B7280]">{msg}</p>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   TAB : Comportement (suivi utilisateurs)
   ═══════════════════════════════════════════════════════════ */
function ComportementTab() {
  const pageStats = trpc.smartEngine.pageStats.useQuery({ days: 30 });
  const activeUsers = trpc.smartEngine.activeUsers.useQuery();
  const pulse = trpc.smartEngine.platformPulse.useQuery({ days: 7 });
  const daily = trpc.smartEngine.dailyVisits.useQuery({ days: 30 });
  const sources = trpc.smartEngine.sourceBreakdown.useQuery({ days: 30 });

  if (pageStats.isLoading) return <Loading />;

  const series = daily.data?.series ?? [];
  const maxVisits = series.reduce((m, r) => Math.max(m, r.visits), 0);
  const sum = daily.data?.summary;

  return (
    <div className="space-y-4">
      <h2 className="text-base font-bold text-[#111]">Suivi comportemental — Temps réel</h2>

      {/* Utilisateurs actifs */}
      <div className="rounded-xl bg-[#111] p-4">
        <p className="text-sm font-bold text-[#D4AF37]">Utilisateurs actifs (15 dernières min)</p>
        <p className="text-3xl font-black text-white mt-1">{activeUsers.data?.length ?? 0}</p>
        {activeUsers.data && activeUsers.data.length > 0 && (
          <div className="mt-3 space-y-1 max-h-40 overflow-y-auto">
            {activeUsers.data.map((u: any, i: number) => (
              <div key={i} className="flex justify-between text-xs text-white/60">
                <span>Utilisateur #{u.userId ?? "anonyme"}</span>
                <span>{u.actionCount} actions</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pulse plateforme */}
      {pulse.data && (
      <div>
        <h3 className="text-sm font-bold text-[#111] mb-2">Pouls plateforme — 7 jours</h3>
        <div className="grid grid-cols-3 gap-2">
          <StatCard label="Actions totales" value={pulse.data.totalActions ?? 0} color="purple" icon={Activity} />
          <StatCard label="Utilisateurs uniques" value={pulse.data.uniqueUsers ?? 0} color="green" icon={Users} />
          <StatCard label="Visites pages" value={pulse.data.pageVisits ?? 0} color="blue" icon={Eye} />
          <StatCard label="Recherches" value={pulse.data.searches ?? 0} color="blue" icon={Search} />
          <StatCard label="Vues annonces" value={pulse.data.annonceViews ?? 0} color="green" icon={Eye} />
          <StatCard label="Dépôts" value={pulse.data.deposits ?? 0} color="yellow" icon={CheckCircle2} />
        </div>
      </div>
      )}

      {/* Visites par jour */}
      <div>
        <h3 className="text-sm font-bold text-[#111] mb-2 flex items-center gap-1.5">
          <CalendarDays size={15} className="text-[#D4AF37]" /> Visites par jour — 30 jours
        </h3>
        {sum && sum.totalVisits > 0 ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <StatCard label="Total visites" value={sum.totalVisits} color="blue" icon={Eye} />
              <StatCard label="Moyenne / jour" value={sum.avgPerDay} color="purple" icon={BarChart3} />
              <StatCard label="Jours actifs" value={sum.activeDays} color="green" icon={CalendarDays} />
              <div className="rounded-xl bg-white border border-[#E5E7EB] p-3">
                <p className="text-[10px] font-semibold text-[#6B7280]">Tendance 7j</p>
                {sum.trendPct === null ? (
                  <p className="text-lg font-black text-[#6B7280]">—</p>
                ) : (
                  <p className={`text-lg font-black flex items-center gap-1 ${sum.trendPct >= 0 ? "text-emerald-600" : "text-red-500"}`}>
                    {sum.trendPct >= 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
                    {sum.trendPct >= 0 ? "+" : ""}{sum.trendPct}%
                  </p>
                )}
              </div>
            </div>

            {sum.best && (
              <p className="text-[11px] text-[#6B7280]">
                Meilleur jour : <span className="font-bold text-[#111]">{new Date(sum.best.day).toLocaleDateString("fr-FR")}</span> ({sum.best.visits} visites)
              </p>
            )}

            <div className="rounded-xl bg-white border border-[#E5E7EB] p-3 space-y-1.5 max-h-72 overflow-y-auto">
              {[...series].reverse().map((r) => (
                <div key={r.day} className="flex items-center gap-2">
                  <span className="w-16 shrink-0 text-[10px] text-[#6B7280]">
                    {new Date(r.day).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" })}
                  </span>
                  <div className="flex-1 h-4 rounded bg-[#F3F4F6] overflow-hidden">
                    <div
                      className="h-full bg-[#D4AF37]"
                      style={{ width: maxVisits > 0 ? `${Math.max(3, (r.visits / maxVisits) * 100)}%` : "0%" }}
                    />
                  </div>
                  <span className="w-10 shrink-0 text-right text-xs font-bold text-[#111]">{r.visits}</span>
                  <span className="w-12 shrink-0 text-right text-[10px] text-[#6B7280]">{r.uniqueVisitors} uniq.</span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <Empty msg="Aucune visite enregistrée sur la période — le système collecte en continu" />
        )}
      </div>

      {/* D'où viennent les visiteurs */}
      <div>
        <h3 className="text-sm font-bold text-[#111] mb-2">D'où viennent vos visiteurs — 30 jours</h3>
        {sources.data && sources.data.length > 0 ? (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {sources.data.map((s: any) => {
                const meta: Record<string, { label: string; color: string; icon: typeof Globe }> = {
                  google: { label: "Recherche Google", color: "green", icon: Globe },
                  social: { label: "Réseaux sociaux", color: "blue", icon: Share2 },
                  direct: { label: "Accès direct", color: "purple", icon: Link2 },
                  other: { label: "Autre", color: "yellow", icon: ExternalLink },
                  unknown: { label: "Non mesuré (avant cette fonction)", color: "gray", icon: Clock },
                };
                const m = meta[s.source] ?? meta.other;
                return <StatCard key={s.source} label={m.label} value={s.visits} color={m.color} icon={m.icon} />;
              })}
            </div>
            <p className="mt-1.5 text-[10px] text-[#6B7280]">
              Catégorie calculée depuis le référent du navigateur à l'arrivée, jamais l'adresse complète conservée.
            </p>
          </>
        ) : (
          <Empty msg="Aucune visite mesurée sur 30 jours" />
        )}
      </div>

      {/* Pages les plus visitées */}
      <div>
        <h3 className="text-sm font-bold text-[#111] mb-2">Pages les plus visitées — 30 jours</h3>
        {pageStats.data && pageStats.data.length > 0 ? (
          <div className="space-y-1">
            {pageStats.data.map((p: any, i: number) => (
              <div key={i} className="flex items-center justify-between rounded-lg bg-white border border-[#E5E7EB] p-2.5">
                <div className="flex-1">
                  <p className="text-xs font-semibold text-[#111] truncate max-w-[200px]">{p.page}</p>
                  <p className="text-[10px] text-[#6B7280]">{p.uniqueUsers} utilisateurs uniques</p>
                </div>
                <span className="text-sm font-black text-[#D4AF37]">{p.visits}</span>
              </div>
            ))}
          </div>
        ) : (
          <Empty msg="Aucune donnée de visite encore — le système commence à collecter" />
        )}
      </div>
    </div>
  );
}

/**
 * IA — Visibilité et pilotage intelligent.
 *
 * Correction Direction (30/10) : cette section concerne UNIQUEMENT AL-HOUDOUD·M,
 * jamais la plateforme entière — le reste (SEO/indexation des annonces, Merchant
 * Center, visiteurs tous comptes…) a déjà son propre écran et n'a rien à faire ici.
 * Ce qu'on affiche : comptes réels utilisant l'IA, sessions/messages, répartition
 * par domaine d'usage (vie quotidienne/automobile/professionnel/santé/technique),
 * agent développeur (Chantier), et activité commerciale (essais, abonnements) —
 * chaque chiffre vient de in_sessions / ia_credit_wallets / subscriptions, jamais
 * estimé. Rien d'autre dans le Système Intelligent n'est touché.
 */
function IaVisibiliteTab({ onNavigate }: { onNavigate: (t: Tab) => void }) {
  const activite = trpc.intelligences.activite.useQuery({ jours: 30 });
  const commerce = trpc.iaCommerce.adminActivite.useQuery();
  const pages = trpc.smartEngine.pageStats.useQuery({ days: 30 });
  const etatIa = trpc.intelligences.etat.useQuery();

  if (activite.isLoading || commerce.isLoading) return <Loading />;

  const a = activite.data;
  const c = commerce.data;
  const visitesIa = (pages.data ?? [])
    .filter((p) => /^\/(intelligence|intelligences|ia\/|utilisateurs\/portefeuille-ia|admin\/intelligences)/.test(p.page))
    .reduce((s, p) => s + p.visits, 0);
  const echangesPublic = etatIa.data?.echanges.find((e) => e.cote === "public");

  return (
    <div className="space-y-4">
      <h2 className="text-base font-bold text-[#111]">IA — Visibilité et pilotage intelligent</h2>
      <p className="text-[11px] text-[#9CA3AF]">
        Uniquement AL-HOUDOUD·M : qui l'utilise et pour quoi — 30 derniers jours. Rien de la plateforme
        générale (déjà visible dans les autres onglets du Système Intelligent).
      </p>

      {a && (
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-3">
          <h3 className="text-sm font-bold text-[#111]">Comptes & activité</h3>
          <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-2">
            <StatCard label="Comptes connectés" value={a.comptesUniques} color="blue" icon={Users} />
            <StatCard label="Visiteurs anonymes" value={a.visiteursAnonymes} color="gray" icon={Eye} />
            <StatCard label="Sessions" value={a.sessionsTotal} color="purple" icon={Activity} />
            <StatCard label="Messages échangés" value={a.messagesTotal} color="green" icon={Search} />
          </div>
          <p className="mt-2 text-[10px] text-[#9CA3AF]">
            {pages.isLoading ? "Visites des pages IA : chargement…" : `Visites des pages IA : ${visitesIa}`}
            {echangesPublic ? ` · ${echangesPublic.total} échange(s) au total côté public (${echangesPublic.echecs} échec(s))` : ""}
          </p>
        </div>
      )}

      {a && a.parDomaine.length > 0 && (
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-3">
          <h3 className="text-sm font-bold text-[#111]">Ce qu'ils font — répartition par usage</h3>
          <div className="mt-2 space-y-1.5">
            {a.parDomaine.map((d) => (
              <div key={d.domaine} className="flex items-center justify-between rounded-lg bg-[#F5F3EF] px-2.5 py-1.5 text-[11px]">
                <span className="font-semibold text-[#374151]">{d.libelle}</span>
                <span className="font-bold text-[#111]">{d.sessions} session(s)</span>
              </div>
            ))}
            <div className="flex items-center justify-between rounded-lg bg-[#111] px-2.5 py-1.5 text-[11px]">
              <span className="flex items-center gap-1.5 font-semibold text-white"><Cpu size={12} className="text-[#D4AF37]" /> Agent développeur (Chantier)</span>
              <span className="font-bold text-[#D4AF37]">{a.agentDeveloppeurComptes} compte(s)</span>
            </div>
          </div>
        </div>
      )}

      {c && (
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-3">
          <h3 className="text-sm font-bold text-[#111]">Activité commerciale</h3>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <StatCard label="Portefeuilles IA créés" value={c.comptesAvecPortefeuille} color="blue" icon={Zap} />
            <StatCard label="Essais gratuits démarrés" value={c.essaisGratuitsDemarres} color="green" icon={CheckCircle2} />
            <StatCard label="Découvertes achetées" value={c.decouvertesAchetees} color="orange" icon={TrendingUp} />
            <StatCard label="Abonnements actifs" value={c.abonnementsActifs} color="purple" icon={Star} />
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-3 space-y-2">
        <h3 className="text-sm font-bold text-[#111]">Voir aussi</h3>
        <Link
          to="/admin/intelligences/direction"
          className="flex w-full items-center justify-between rounded-xl border border-[#E5E7EB] px-3 py-2 text-left text-xs font-semibold text-[#374151] hover:bg-[#F5F3EF]"
        >
          Centre AL-HOUDOUD·M complet (conversations, demandes, mémoire, coûts) <ExternalLink size={14} className="text-[#D4AF37]" />
        </Link>
        <Link
          to="/superadmin/tarifs-ia"
          className="flex w-full items-center justify-between rounded-xl border border-[#E5E7EB] px-3 py-2 text-left text-xs font-semibold text-[#374151] hover:bg-[#F5F3EF]"
        >
          Tarifs AL-HOUDOUD·M — grille, activation, marges réelles <ExternalLink size={14} className="text-[#D4AF37]" />
        </Link>
      </div>
    </div>
  );
}
