import StandaloneMobileTabs from "../../components/StandaloneMobileTabs";
import { PersonalAssistant } from "./modules/PersonalAssistant";
import StandaloneGreeting from "../../components/StandaloneGreeting";
import NativeSessionStatus from "../../components/NativeSessionStatus";
import { isDedicatedVariant, isIntelligenceInstalledPresentation } from "../../lib/appVariant";
import { NativeAssistantConversation } from "../../components/AssistantFlottant";
import RegionalLocaleButton from "../../components/RegionalLocaleButton";
import {useScopedRead} from "../../lib/useScopedRead";
import NativeIaNotifications,{nativeIaRefresh} from "../../components/NativeIaNotifications";
/**
 * AL-HUDHUD·M — espace IA de la plateforme principale.
 * Façade mobile/desktop approuvée : Accueil, Menu, Conversation, Paramètres.
 * Les moteurs, permissions, conversations et données existants sont conservés.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  BarChart3, Bot, ChevronLeft, ChevronRight, Code2, Download, FileCheck2, FileText,
  FolderKanban, Gauge, History, Home, Image as ImageIcon, Menu, MessageCircle,
  Mic, Plug, Search, Settings, ShieldCheck, Sparkles, Wrench, Brain as BrainIcon,
  Workflow, Database, ShoppingCart, Cloud, SlidersHorizontal, Library, Clock3,
  Laptop, Grid2X2, ClipboardCheck, KeyRound, X, Lock, UserRound, Crown, Wallet, Bell
} from "lucide-react";
import { getToken, useAuth } from "../../lib/auth";
import { retirerBrouillonMetier, effacerBrouillonMetier, type BrouillonMetier } from "../../lib/iaMetiersDraft";
import { trpc } from "../../lib/trpc";
import { useInstallPrompt } from "../../lib/useInstallPrompt";
import { niveauDepuis, NIVEAUX_INTELLIGENCE, type NiveauIntelligence } from "./niveaux";
import { Conversation } from "./modules/Conversation";
import { VoixTempsReel } from "./modules/VoixTempsReel";
import { Images } from "./modules/Images";
import { FichiersDocuments } from "./modules/FichiersDocuments";
import { Recherche } from "./modules/Recherche";
import { Memoire, MemoireUtilisateur } from "./modules/Memoire";
import { Projets } from "./modules/Projets";
import { Agents } from "./modules/Agents";
import { Outils } from "./modules/Outils";
import { CodeDeveloppement } from "./modules/CodeDeveloppement";
import { Automatisations } from "./modules/Automatisations";
import { IntegrationsApi } from "./modules/IntegrationsApi";
import { Parametres } from "./modules/Parametres";
import { PersonalSettings, PersonalPlugins } from "./modules/PersonalSettings";
import { PersonalExplorer } from "./modules/PersonalExplorer";
import { PersonalReminders } from "./modules/PersonalReminders";
import "./personal-tools.css";
import { Permissions } from "./modules/Permissions";
import { UsageCouts } from "./modules/UsageCouts";
import { Historique } from "./modules/Historique";
import { Coffre } from "./modules/Coffre";
import "./workspace.css";

type CleModule =
  | "accueil" | "conversation" | "developpeur" | "voix" | "images" | "documents" | "recherche"
  | "memoire" | "projets" | "agents" | "outils" | "code" | "automatisations"
  | "integrations" | "parametres" | "permissions" | "usage" | "historique" | "coffre" | "explorer" | "plugins" | "personnaliser" | "compte-ia" | "rappels-personnels" | "voix-personnelle" | "notifications-personnelles" | "notifications-feed" | "assistant-personnel";

const MODULES: { cle: Exclude<CleModule,"accueil">; label: string; icone: typeof MessageCircle; Composant: () => JSX.Element | null }[] = [
  { cle: "conversation", label: "Conversation", icone: MessageCircle, Composant: Conversation },
  { cle: "voix", label: "Voix & temps réel", icone: Mic, Composant: VoixTempsReel },
  { cle: "images", label: "Images", icone: ImageIcon, Composant: Images },
  { cle: "documents", label: "Fichiers & documents", icone: FileText, Composant: FichiersDocuments },
  { cle: "recherche", label: "Recherche", icone: Search, Composant: Recherche },
  { cle: "memoire", label: "Mémoire IA", icone: BrainIcon, Composant: Memoire },
  { cle: "projets", label: "Projets", icone: FolderKanban, Composant: Projets },
  { cle: "agents", label: "Agents", icone: Bot, Composant: Agents },
  { cle: "outils", label: "Outils", icone: Wrench, Composant: Outils },
  { cle: "code", label: "Code & développement", icone: Code2, Composant: CodeDeveloppement },
  { cle: "automatisations", label: "Planifié", icone: Workflow, Composant: Automatisations },
  { cle: "integrations", label: "Plugins & API", icone: Plug, Composant: IntegrationsApi },
  { cle: "usage", label: "Usage & coûts", icone: Gauge, Composant: UsageCouts },
  { cle: "historique", label: "Historique", icone: History, Composant: Historique },
  { cle: "permissions", label: "Sécurité & permissions", icone: ShieldCheck, Composant: Permissions },
  { cle: "coffre", label: "Coffre secret", icone: KeyRound, Composant: Coffre },
  { cle: "parametres", label: "Paramètres", icone: Settings, Composant: Parametres },
];

const LABEL_NIVEAU: Record<NiveauIntelligence, string> = Object.fromEntries(
  NIVEAUX_INTELLIGENCE.map((n) => [n.niveau, n.label]),
) as Record<NiveauIntelligence, string>;

type Indicateur = { niveau: "ok" | "attention" | "ko" | "inconnu"; libelle: string; detail: string };
const PUCE: Record<Indicateur["niveau"], string> = { ok: "●", attention: "▲", ko: "■", inconnu: "○" };

function Etat({ ind, chargement }: { ind: Indicateur | undefined; chargement: boolean }) {
  if (chargement) return <span className="alhud-etat-inconnu" title="Vérification en cours">…</span>;
  if (!ind) return <span className="alhud-etat-inconnu" title="État non vérifié : le serveur n'a pas répondu">○ Non vérifié</span>;
  return <span className={`alhud-etat-${ind.niveau}`} title={ind.detail}>{PUCE[ind.niveau]} {ind.libelle}</span>;
}

function Dashboard({ onOpen, boutique, niveauComplet }: { onOpen: (key: CleModule) => void; boutique: BoutiqueAcces; niveauComplet: boolean }) {
  const client=trpc.useUtils().client;
  const etats=useScopedRead(niveauComplet,"ia-dashboard",signal=>client.intelligences.indicateursAccueil.query(undefined,{signal}));
  useEffect(()=>{if(!niveauComplet)return;const id=window.setInterval(etats.refetch,60_000);return()=>window.clearInterval(id);},[niveauComplet]);
  if (!niveauComplet) {
    return <section className="alhud-home" aria-label="Accueil AL-HUDHUD·M">
      <div className="alhud-home-title"><StandaloneGreeting/></div>
      <button type="button" className="alhud-project-card" onClick={() => onOpen("conversation")}>
        <span className="alhud-project-icon"><MessageCircle /></span>
        <span><strong>Commencer une conversation</strong><small>Apprendre, rédiger, expliquer, traduire et préparer vos idées</small></span>
        <ChevronRight />
      </button>
      <div className="alhud-work-heading"><h2>Votre espace</h2></div>
      <div className="alhud-work-grid">
        {([
          ["Documents", FileText, "Vos fichiers et recherches", "documents"],
          ["Paramètres", Settings, "Votre compte, vos préférences", "parametres"],
        ] as const).map(([label, Icon, desc, key]) =>
          <button type="button" key={label} onClick={() => onOpen(key)}><span className="alhud-work-icon"><Icon/></span><span><strong>{label}</strong><small>{desc}</small></span><ChevronRight/></button>
        )}
      </div>
    </section>;
  }
  const d = etats.data;
  const ia = d?.ia;
  const work = [
    ["Accueil", Home, "Vue d’ensemble", "accueil"],
    ["Menu", Menu, "Navigation et accès", "conversation"],
    ["Paramètres", Settings, "Configuration et préférences", "parametres"],
    ["Documents", FileText, "Fichiers, ressources et contrôles", "documents"],
    ["Contrôle IA", BrainIcon, "Tests et performances", "outils"],
    ["Audit", BarChart3, "Suivi, rapports et conformité", "historique"],
  ] as const;
  return <section className="alhud-home" aria-label="Accueil AL-HUDHUD·M">
    <div className="alhud-home-title">
      <h1>AL-HUDHUD·M</h1>
      <p>Plateforme principale · espace IA privé</p>
    </div>
    <button type="button" className="alhud-project-card" onClick={() => onOpen("conversation")}>
      <span className="alhud-project-icon"><Laptop /></span>
      <span><strong>Suivi du chantier MKA.P-MS</strong><small>Analyse · Organisation · Déploiement</small></span>
      <ChevronRight />
    </button>
    <div className="alhud-platform-grid">
      <article className="alhud-platform-card">
        <div className="alhud-platform-heading"><span className="alhud-square blue"><Database /></span><span><strong>Plateforme principale</strong><small>Infrastructure & opérations</small></span></div>
        <button
          type="button"
          className={`alhud-status-ok alhud-status-${etats.isLoading ? "inconnu" : ia?.niveau ?? "inconnu"}`}
          onClick={() => onOpen(ia?.niveau === "ok" ? "conversation" : "integrations")}
          title={ia?.detail ?? "État de la connexion IA non vérifié"}
        >
          <span>{etats.isLoading ? "…" : PUCE[ia?.niveau ?? "inconnu"]}</span> IA {etats.isLoading ? "vérification…" : ia ? ia.libelle.toLocaleLowerCase() : "non vérifiée"} <ChevronRight />
        </button>
        <div className="alhud-status-list">
          <button type="button" onClick={() => onOpen("documents")}><FileText/>Documents <Etat ind={d?.documents} chargement={etats.isLoading}/></button>
          <button type="button" onClick={() => onOpen("outils")}><Settings/>Moteurs <Etat ind={d?.moteurs} chargement={etats.isLoading}/></button>
          <button type="button" onClick={() => onOpen("permissions")}><ShieldCheck/>Sécurité <Etat ind={d?.securite} chargement={etats.isLoading}/></button>
          <button type="button" onClick={() => onOpen("historique")}><Cloud/>Déploiement <span>Suivi</span></button>
        </div>
        {etats.isError ? <p className="alhud-etat-erreur" role="status">États non vérifiés. <button type="button" className="underline" onClick={etats.refetch}>Réessayer</button></p> : null}
      </article>
      {boutique.url ? (
        <a className="alhud-platform-card alhud-platform-link" href={boutique.url} target="_blank" rel="noopener noreferrer" aria-label="Ouvrir la Boutique (nouvel onglet)">
          <div className="alhud-platform-heading"><span className="alhud-square violet"><ShoppingCart /></span><span><strong>Boutique</strong><small>Espace Fondateur SHOP · connexion séparée</small></span></div>
          <div className="alhud-status-ok"><span>●</span> Ouvrir la Boutique <ChevronRight /></div>
        </a>
      ) : (
        <article className="alhud-platform-card alhud-platform-disabled" aria-label="Boutique : adresse non configurée">
          <div className="alhud-platform-heading"><span className="alhud-square violet"><ShoppingCart /></span><span><strong>Boutique</strong><small>Adresse SHOP_PUBLIC_URL absente</small></span></div>
          <div className="alhud-status-wait">{boutique.chargement ? "Vérification…" : "Non reliée · adresse à configurer côté serveur"}</div>
        </article>
      )}
    </div>
    <div className="alhud-work-heading"><h2>Notre travail aujourd’hui</h2><button type="button" onClick={() => onOpen("conversation")}>Tout voir <ChevronRight/></button></div>
    <div className="alhud-work-grid">{work.map(([label,Icon,desc,key]) =>
      <button type="button" key={label} onClick={() => onOpen(key)}><span className="alhud-work-icon"><Icon/></span><span><strong>{label}</strong><small>{desc}</small></span><ChevronRight/></button>
    )}</div>
  </section>;
}

type BoutiqueAcces = { url: string | null; chargement: boolean };

let workspaceScope = 0;
export default function MKAPMSIntelligence() {
  const {user,token}=useAuth();
  // Never reuse a previous credential's drafts, drawer, selected module or attached files.
  // An opaque React key carries no credential and changes on role transitions too.
  const key=useMemo(()=>++workspaceScope,[token,user?.id,user?.role]);
  return <IntelligenceWorkspace key={key}/>;
}

function IntelligenceWorkspace() {
  const { user,token,isSessionLoading } = useAuth();
  const location=useLocation(),navigate=useNavigate();
  const [brouillonMetier,setBrouillonMetier]=useState<BrouillonMetier|null>(null);
  const [module, setModule] = useState<CleModule>(()=>{const params=new URLSearchParams(location.search);return isIntelligenceInstalledPresentation()&&user?.role!=="super_admin"&&params.get("assistant")==="1"?"assistant-personnel":isIntelligenceInstalledPresentation()&&user?.role!=="super_admin"&&params.get("outils")==="1"?"explorer":params.get("connecteurs")==="1"?(user?.role==="super_admin"?"parametres":"plugins"):params.get("rappels")==="1"&&user?.role!=="super_admin"?"rappels-personnels":isIntelligenceInstalledPresentation()&&params.get("notifications")==="1"&&user?.role!=="super_admin"?"notifications-personnelles":isDedicatedVariant("intelligence")&&user?.role!=="super_admin"&&params.get("compte")==="1"?"compte-ia":isDedicatedVariant("intelligence")&&user?.role!=="super_admin"&&params.get("parametres")==="1"?"parametres":"conversation";});
  useEffect(()=>{const params=new URLSearchParams(location.search);if(isIntelligenceInstalledPresentation()&&user?.role!=="super_admin"&&params.get("assistant")==="1"){setModule("assistant-personnel");setWorkMode(false)}else if(isIntelligenceInstalledPresentation()&&user?.role!=="super_admin"&&params.get("outils")==="1"){setModule("explorer");setWorkMode(false)}else if(params.get("connecteurs")==="1"){setModule(user?.role==="super_admin"?"parametres":"plugins");setWorkMode(false)}else if(params.get("rappels")==="1"&&user?.role!=="super_admin"){setModule("rappels-personnels");setWorkMode(false)}else if(isIntelligenceInstalledPresentation()&&params.get("notifications")==="1"&&user?.role!=="super_admin"){setModule("notifications-personnelles");setWorkMode(false)}else if(isDedicatedVariant("intelligence")&&user?.role!=="super_admin"&&params.get("compte")==="1"){setModule("compte-ia");setWorkMode(false)}else if(isDedicatedVariant("intelligence")&&user?.role!=="super_admin"&&params.get("parametres")==="1"){setModule("parametres");setWorkMode(false)}},[location.search,user?.role]);
  const [workMode, setWorkMode] = useState(false);
  const [moduleSearch, setModuleSearch] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const menuTrigger=useRef<HTMLButtonElement>(null),menuClose=useRef<HTMLButtonElement>(null),menuPanel=useRef<HTMLElement>(null);
  const closePersonalMenu=()=>{setMenuOpen(false);setModuleSearch("");requestAnimationFrame(()=>menuTrigger.current?.focus({preventScroll:true}));};
  const [historySlot, setHistorySlot] = useState<HTMLDivElement | null>(null);
  const [headerChatSlot,setHeaderChatSlot]=useState<HTMLSpanElement|null>(null);
  const [showInstallGuide, setShowInstallGuide] = useState(false);
  useEffect(()=>{
    const id=(location.state as {brouillonMetier?:unknown}|null)?.brouillonMetier;
    if(typeof id!=="string"||isSessionLoading)return;
    if(user&&token&&getToken()===token){
      const draft=retirerBrouillonMetier(id,user.id);
      if(draft){setBrouillonMetier(draft);setWorkMode(false);setModule("conversation");}
    }else effacerBrouillonMetier();
    // L'historique ne conserve même pas l'identifiant de passage après usage.
    navigate(location.pathname,{replace:true,state:null});
  },[location.key,user?.id,token,isSessionLoading]);

  const installPrompt = useInstallPrompt();
  const niveau = useMemo(() => niveauDepuis({ role: user?.role ?? null }), [user?.role]);
  // Correction de portail (demande PDG, 30/10) : même portail pour tout compte
  // authentifié — seul le PDG (niveau "pdg", rôle réel super_admin, le même
  // que pdgProcedure exige déjà pour chaque module ci-dessous) garde le menu
  // complet ; les autres niveaux voient un menu réduit à ce qui leur est
  // réellement ouvert (server/intelligences/index.ts, service.ts). Jamais un
  // module affiché que son compte ne peut pas réellement atteindre.
  const estDirection = niveau === "pdg";
  useEffect(()=>{
    if(!menuOpen||estDirection)return;
    // Same focus containment as the established account menu, personal scope only.
    const event=(e:KeyboardEvent)=>{
      // The regional selector uses a native top-layer dialog; keep its own keyboard controls.
      if(document.querySelector("dialog[open]"))return;
      if(e.key==="Escape"&&e.target instanceof Element&&!e.target.closest("input:not([type=search])")){e.preventDefault();e.stopPropagation();closePersonalMenu();return;}
      if(e.key!=="Tab"||!menuPanel.current)return;
      const items=[...menuPanel.current.querySelectorAll<HTMLElement>("button:not([disabled]),a[href],input:not([disabled])")].filter(el=>el.getClientRects().length>0);
      const first=items[0],last=items.at(-1),active=document.activeElement;
      if(e.shiftKey&&last&&(active===first||!menuPanel.current.contains(active))){e.preventDefault();last.focus();}
      else if(!e.shiftKey&&first&&(active===last||!menuPanel.current.contains(active))){e.preventDefault();first.focus();}
    };
    document.addEventListener("keydown",event,true);
    const frame=requestAnimationFrame(()=>menuClose.current?.focus({preventScroll:true}));
    return()=>{cancelAnimationFrame(frame);document.removeEventListener("keydown",event,true);};
  },[menuOpen,estDirection]);
  const credentialValid=!!user&&!!token&&token===getToken()&&!isSessionLoading;
  const nativePersonal=credentialValid&&!estDirection&&isDedicatedVariant("intelligence");
  const installedPersonal=credentialValid&&!estDirection&&isIntelligenceInstalledPresentation();
  const unreadIA=trpc.notifications.unreadCount.useQuery({sessionUserId:user?.id,scope:"intelligence"},{...nativeIaRefresh,enabled:installedPersonal});
  const unreadIACount=installedPersonal&&!unreadIA.isError&&unreadIA.isFetchedAfterMount&&typeof unreadIA.data==="number"?unreadIA.data:0;
  const shellRef=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const shell=shellRef.current;
    if(!installedPersonal||!shell)return;
    const viewport=window.visualViewport;
    const mesurer=()=>{
      // A WebView keyboard can reduce the visual viewport without changing
      // 100dvh. Anchor the personal workspace to the actual visible rectangle.
      const hauteur=viewport?.height??window.innerHeight;
      shell.style.setProperty("--alhud-visible-height",`${hauteur}px`);
      shell.style.setProperty("--alhud-visible-width",`${viewport?.width??window.innerWidth}px`);
      shell.style.setProperty("--alhud-visible-top",`${window.innerHeight-hauteur>110?Math.max(0,viewport?.offsetTop??0):0}px`);
      shell.style.setProperty("--alhud-visible-left",`${viewport?.offsetLeft??0}px`);
      shell.toggleAttribute("data-native-short",hauteur<=420);
      shell.toggleAttribute("data-alhud-keyboard",window.innerHeight-hauteur>110);
      shell.toggleAttribute("data-native-very-short",hauteur<=280);
    };
    mesurer();
    window.addEventListener("resize",mesurer);
    viewport?.addEventListener("resize",mesurer);
    viewport?.addEventListener("scroll",mesurer);
    return()=>{
      window.removeEventListener("resize",mesurer);
      viewport?.removeEventListener("resize",mesurer);
      viewport?.removeEventListener("scroll",mesurer);
      for(const nom of ["height","width","top","left"])shell.style.removeProperty(`--alhud-visible-${nom}`);
      shell.removeAttribute("data-native-short");shell.removeAttribute("data-alhud-keyboard");
      shell.removeAttribute("data-native-very-short");
    };
  },[installedPersonal]);

  const accesTravail=trpc.intelligences.accesTravail.useQuery({sessionUserId:Number(user?.id ?? 0)},{enabled:credentialValid&&!estDirection,staleTime:0,gcTime:0,refetchOnWindowFocus:true,refetchInterval:30_000});
  const travailAutorise=credentialValid&&(estDirection||(!accesTravail.isError&&accesTravail.isFetchedAfterMount&&accesTravail.data?.disponible===true));
  const modeTravail=workMode&&travailAutorise;
  const coffreAutorise=credentialValid&&(estDirection||(!accesTravail.isError&&accesTravail.isFetchedAfterMount&&accesTravail.data?.coffreAutorise===true));
  const client=trpc.useUtils().client;
  const acces = useScopedRead(credentialValid&&estDirection,"ia-workspace-home",signal=>client.intelligences.indicateursAccueil.query(undefined,{signal}));
  const boutique: BoutiqueAcces = { url: acces.data?.boutique ?? null, chargement: acces.isLoading };

  // AL-HUDHUD·M autonome : le même vrai chat généraliste que l'application,
  // sur le Web comme dans l'APK. Ne pas confondre avec l'assistant intégré
  // automobile/professionnel de /intelligences ni une session incertaine.
  if (location.pathname.toLowerCase().replace(/\/+$/,"")==="/intelligence") {
    if (isSessionLoading || token !== getToken() || (token && !user)) return <NativeSessionStatus loading={isSessionLoading || token !== getToken()} />;
    if (!token && !user) return <NativeAssistantConversation forceStandalone />;
  }
  if (!credentialValid) {
    return <div className="mx-auto max-w-xl p-6 text-center">
      <ShieldCheck className="mx-auto h-8 w-8 text-black/30" />
      <h1 className="mt-3 text-lg font-black text-[#111]">Connexion requise</h1>
      <p className="mt-2 text-sm text-black/60">AL-HUDHUD·M garde vos conversations, vos documents et votre mémoire privés à votre compte. Connectez-vous pour y accéder.</p>
      <Link to="/intelligence" className="mt-4 inline-block text-sm font-bold text-[#8B7500]">Ouvrir l'assistant public, sans connexion</Link>
    </div>;
  }

  const normalise = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase();
  const moduleAutorise=(key:CleModule)=>estDirection||["accueil","conversation","documents","recherche","parametres","memoire","explorer","plugins","projets","personnaliser","compte-ia","rappels-personnels","voix-personnelle","notifications-personnelles"].includes(key)||((key==="notifications-feed"||key==="assistant-personnel")&&installedPersonal)||(key==="developpeur"&&travailAutorise)||(key==="coffre"&&coffreAutorise);
  const moduleVisible=moduleAutorise(module)?module:"conversation";
  const actifDef = MODULES.find((m) => m.cle === moduleVisible);
  const Actif = actifDef?.Composant ?? Conversation;
  const choose = (key: CleModule) => {
    if(!moduleAutorise(key))return;
    if (key === "developpeur") { setWorkMode(true); setModule("conversation"); }
    else { const target=installedPersonal&&key==="accueil"?"conversation":key; if (target === "conversation") setWorkMode(false); setModule(target); }
    setMenuOpen(false);
    if(!estDirection)setModuleSearch("");
  };
  // Un module listé ici doit être réellement atteignable par ce niveau côté
  // serveur (pdgProcedure = rôle réel super_admin, jamais "affiché mais
  // cassé au clic") — voir le commentaire sur estDirection ci-dessus.
  const topItems = estDirection ? [
    ["Bibliothèque", Library, "documents"], ["Projets", FolderKanban, "projets"],
    ["Plugins", Plug, "integrations"], ["Planifié", Clock3, "automatisations"],
    ["À distance", Laptop, "developpeur"], ["Explorer", Grid2X2, "recherche"],
  ] as const : [
    ...(installedPersonal?[["Mon assistant", Bot, "assistant-personnel"] as const]:[]),
    ["Bibliothèque", Library, "documents"], ["Explorer", Grid2X2, "explorer"],
    ["Projets", FolderKanban, "projets"], ["Mémoire", BrainIcon, "memoire"],
    ["Rappels personnels", Clock3, "rappels-personnels"], ["Connecteurs personnels", Plug, "plugins"],
    ...(travailAutorise ? [["Code & développement", Code2, "developpeur"] as const] : []),
  ] as const;
  const workItems = estDirection ? [
    ["Accueil", Home, "accueil"], ["Suivi du chantier", BarChart3, "developpeur"],
    ["Documents", FileText, "documents"], ["Vérification IA", FileCheck2, "outils"],
    ["Audit", ClipboardCheck, "historique"], ["Coffre secret", KeyRound, "coffre"], ["Paramètres", Settings, "parametres"],
  ] as const : [
    ["Accueil", Home, "accueil"], ["Documents", FileText, "documents"], ["Paramètres", Settings, "parametres"],
    ["Personnaliser", SlidersHorizontal, "personnaliser"], ["Réglages de voix", Mic, "voix-personnelle"], ["Recherche dans mes données", Search, "recherche"],
  ] as const;
  // Demande PDG (30/10) : ne pas juste cacher ce qui n'est pas ouvert à ce
  // niveau — le signaler comme "fonction disponible [dans d'autres comptes]",
  // pour que le compte sache que ça existe. Seulement les vraies fonctions
  // client (Coffre secret : coffre chiffré par PIN, déjà partageable à des
  // employés ; Plugins & API : accès API déjà vendu dans les abonnements Pro
  // Elite+, shared/plans.ts). Les outils de gouvernance interne (Agent
  // autonome, Automatisations/missions sur le code, Chantier, Usage & coûts —
  // sa propre description dit "vue direction, pas une surface publique")
  // restent strictement invisibles : ce ne sont pas des fonctions à vendre.
  const fonctionsTeasees = estDirection ? [] : [
    ...(!travailAutorise?[{ label: "Plugins & API", Icon: Plug, detail: "Lecture de dépôts personnels avec un abonnement développeur éligible. Connexion et autorisations à vérifier dans les paramètres." }]:[]),
  ];

  const matchMenu=(label:string)=>normalise(label).includes(normalise(moduleSearch.trim()));
  const visibleTop=topItems.filter(([label])=>estDirection?normalise(label).includes(normalise(moduleSearch)):matchMenu(label));
  const visibleWork=workItems.filter(([label])=>(!nativePersonal||label!=="Documents"&&label!=="Accueil")&&(estDirection||matchMenu(label)));
  const visiblePersonal=["Abonnements","Mon portefeuille IA","Notifications de mon compte","Mes connexions chiffrées",...(nativePersonal?["Aide et assistance","Confidentialité"]:[])].filter(matchMenu);
  const coffreVisible=coffreAutorise&&matchMenu("Coffre de la plateforme autorisé");
  const visibleTeasers=fonctionsTeasees.filter(({label,detail})=>matchMenu(label+" "+detail));
  const renderNav = (withHistory: boolean) => <div className="alhud-approved-menu">
    <div className="alhud-menu-brand">{nativePersonal&&<img src="/icon-intelligence-vitrine-v2-192.png" alt="" className="alhud-independent-mark rounded-md object-contain"/>}<strong>AL-HUDHUD·M</strong><Search/></div>
    <button type="button" className="alhud-menu-account" onClick={()=>{choose(estDirection?"parametres":"compte-ia");}}>
      <UserRound/><span><strong>{user.name || "Mon compte"}</strong><small>{LABEL_NIVEAU[niveau]}</small></span><ChevronRight/>
    </button>
    <label className="alhud-search"><input type="search" value={moduleSearch} onChange={e=>setModuleSearch(e.target.value)} placeholder="Rechercher…" aria-label="Rechercher"/></label>
    {nativePersonal&&(matchMenu("Chat")||matchMenu("Accueil"))&&<button type="button" className="alhud-chat-cta" onClick={()=>choose("conversation")}><MessageCircle/> Chat</button>}
    {nativePersonal&&withHistory?<div ref={setHistorySlot} className="alhud-menu-history" aria-label="Conversations"/>:null}
    {nativePersonal&&visibleTop.length>0&&<h3>Mon espace</h3>}
    <nav>{visibleTop.map(([label,Icon,key])=><button key={label} type="button" onClick={()=>choose(key)}><Icon/><span>{label}</span><ChevronRight/></button>)}</nav>
    {withHistory&&!nativePersonal ? <div ref={setHistorySlot} className="alhud-menu-history" aria-label="Conversations"/> : null}
    {estDirection ? (<>
    <h3>Espaces IA</h3>
    <button type="button" className="selected" onClick={()=>choose("accueil")}><Database/><span>Plateforme principale</span><ChevronRight/></button>
    {boutique.url
      ? <a href={boutique.url} target="_blank" rel="noopener noreferrer" onClick={()=>setMenuOpen(false)} aria-label="Ouvrir la Boutique (nouvel onglet)"><ShoppingCart/><span>Boutique</span><ChevronRight/></a>
      : <div role="status" className="alhud-menu-item-disabled" aria-label="Boutique non reliée"><ShoppingCart/><span>Boutique</span><small>{boutique.chargement ? "…" : "non reliée"}</small></div>}
    </>) : null}
    {visibleWork.length>0&&<><h3>{nativePersonal?"Réglages et recherche":"Notre travail"}</h3>
    <nav>{visibleWork.map(([label,Icon,key])=><button key={label} type="button" onClick={()=>choose(key)}><Icon/><span>{label}</span><ChevronRight/></button>)}</nav></>}
    {!estDirection&&(visiblePersonal.length>0||coffreVisible) ? <>{nativePersonal&&<h3>Compte et assistance</h3>}<nav aria-label="Abonnements personnels">
      {matchMenu("Abonnements")&&<Link to="/ia/abonnements" onClick={()=>setMenuOpen(false)}><Crown/><span>Abonnements</span><ChevronRight/></Link>}
      {matchMenu("Mon portefeuille IA")&&<Link to="/utilisateurs/portefeuille-ia" onClick={()=>setMenuOpen(false)}><Wallet/><span>Mon portefeuille IA</span><ChevronRight/></Link>}
      {matchMenu("Notifications de mon compte")&&<Link to="/notifications" aria-label="Notifications de mon compte" onClick={()=>setMenuOpen(false)}>{nativePersonal?<Bell/>:<MessageCircle/>}<span>Notifications de mon compte{unreadIACount>0&&<small className="block text-blue-700">{unreadIACount} non lue(s)</small>}</span><ChevronRight/></Link>}
      {matchMenu("Mes connexions chiffrées")&&<Link to="/compte?tab=assistant-ia" onClick={()=>setMenuOpen(false)}><KeyRound/><span>Mes connexions chiffrées</span><ChevronRight/></Link>}
      {nativePersonal&&matchMenu("Aide et assistance")&&<Link to="/aide" onClick={()=>setMenuOpen(false)}><ShieldCheck/><span>Aide et assistance</span><ChevronRight/></Link>}
      {nativePersonal&&matchMenu("Confidentialité")&&<Link to="/confidentialite" onClick={()=>setMenuOpen(false)}><ShieldCheck/><span>Confidentialité</span><ChevronRight/></Link>}
      {coffreVisible?<button type="button" onClick={()=>choose("coffre")}><KeyRound/><span>Coffre de la plateforme autorisé</span><ChevronRight/></button>:null}
    </nav></> : null}

    {!nativePersonal&&!installPrompt.isStandalone&&(estDirection||matchMenu("Installer AL-HUDHUD·M Application")) ? (<>
      <h3>Application</h3>
      <nav>
        <button
          type="button"
          onClick={() => { if (installPrompt.canPrompt) void installPrompt.install(); else setShowInstallGuide((v) => !v); }}
        >
          <Download/><span>Installer AL-HUDHUD·M</span><ChevronRight/>
        </button>
      </nav>
      {showInstallGuide ? (
        <div className="mx-1 mb-2 rounded-xl border border-[#D4AF37]/30 bg-[#FFFBEA] p-3 text-xs text-[#0f172a]">
          <p className="mb-2 text-[#0f172a]/70">Ajoutez AL-HUDHUD·M à votre écran d'accueil, avec son propre lien et sa propre icône — une app à part, séparée de MKA.P-MS.</p>
          {installPrompt.isIOS ? (
            <ol className="space-y-1.5 text-[#0f172a]/70">
              <li>1. Appuyez sur le bouton <strong>Partager</strong> (carré avec flèche)</li>
              <li>2. Faites défiler et appuyez sur <strong>Sur l'écran d'accueil</strong></li>
              <li>3. Confirmez en appuyant sur <strong>Ajouter</strong></li>
            </ol>
          ) : (
            <ol className="space-y-1.5 text-[#0f172a]/70">
              <li>1. Cliquez sur les <strong>3 points</strong> (⋮) en haut à droite du navigateur</li>
              <li>2. Sélectionnez <strong>Installer l'application</strong> ou <strong>Ajouter à l'écran d'accueil</strong></li>
              <li>3. Confirmez l'installation</li>
            </ol>
          )}
        </div>
      ) : null}
    </>) : null}
    {visibleTeasers.length > 0 ? (<>
      <h3>Fonctions disponibles dans d’autres comptes</h3>
      <nav>{visibleTeasers.map(({label,Icon,detail})=>
        <Link key={label} to="/ia/abonnements?audience=developpeur" onClick={()=>setMenuOpen(false)} className="alhud-menu-teaser" title={detail}>
          <Icon/><span>{label}</span><Lock className="h-4 w-4"/>
        </Link>
      )}</nav>
    </>) : null}
    {!estDirection&&moduleSearch.trim()&&!visibleTop.length&&!visibleWork.length&&!visiblePersonal.length&&!coffreVisible&&!visibleTeasers.length&&!(matchMenu("Chat")||(nativePersonal&&matchMenu("Accueil"))||(!nativePersonal&&!installPrompt.isStandalone&&matchMenu("Installer AL-HUDHUD·M Application")))&&<p role="status" className="px-2 text-sm text-slate-600">Aucune rubrique correspondante. Les conversations se recherchent dans Récents.</p>}
    {!nativePersonal&&(estDirection||matchMenu("Chat"))&&<button type="button" className="alhud-chat-cta" onClick={()=>choose("conversation")}><MessageCircle/> Chat</button>}
  </div>;
  const nav = renderNav(false);

  return <div ref={shellRef} data-alhud-installed={installedPersonal||undefined} data-native-chat={installedPersonal&&moduleVisible==="conversation"?true:undefined} className={`alhud-approved-shell${nativePersonal?" alhud-compact-shell alhud-compact-personal":installedPersonal?" alhud-compact-personal":""}`}>
    <header className="alhud-approved-header" data-alhud-personal={!estDirection||undefined}>
      <button ref={menuTrigger} type="button" className={installedPersonal?"alhud-round-button relative":"alhud-round-button"} onClick={()=>setMenuOpen(true)} aria-label="Ouvrir le menu" aria-haspopup={!estDirection?"dialog":undefined} aria-expanded={!estDirection?menuOpen:undefined} title={unreadIACount>0?unreadIACount+" notifications non lues":undefined}><Menu/>{unreadIACount>0&&<span aria-hidden="true" className="absolute -right-1 -top-1 grid min-h-5 min-w-5 place-items-center rounded-full bg-[#1670be] px-1 text-[10px] font-bold text-white">{unreadIACount>99?"99+":unreadIACount}</span>}</button>
      {travailAutorise ? (
      <div className="alhud-platform-switch" aria-label="Mode de travail">
        <button type="button" className={!modeTravail&&(!installedPersonal||moduleVisible==="conversation") ? "active" : ""} aria-pressed={installedPersonal?!modeTravail&&moduleVisible==="conversation":undefined} onClick={()=>choose("conversation")}>Chat</button>
        <button type="button" className={modeTravail&&(!installedPersonal||moduleVisible==="conversation") ? "active" : ""} aria-pressed={installedPersonal?modeTravail&&moduleVisible==="conversation":undefined} onClick={()=>choose("developpeur")}>Travail</button>
      </div>
      ) : !estDirection&&isDedicatedVariant("intelligence")?<span className="alhud-compact-title">AL-HUDHUD·M</span>:null}
      <div className="alhud-header-actions">
        <button type="button" className="alhud-round-button" onClick={()=>choose("recherche")} aria-label="Recherche"><Search/></button>
        {!estDirection&&moduleVisible==="conversation"&&!modeTravail?<span className="alhud-header-chat-slot" ref={setHeaderChatSlot}/>: <button type="button" className="alhud-round-button" onClick={()=>choose("conversation")} aria-label="Conversation"><MessageCircle/></button>}
      </div>
    </header>
    {menuOpen ? <div className="alhud-menu-backdrop" onClick={()=>estDirection?setMenuOpen(false):closePersonalMenu()}><aside ref={menuPanel} role={!estDirection?"dialog":undefined} aria-modal={!estDirection?true:undefined} aria-label={!estDirection?"Menu personnel AL-HUDHUD·M":undefined} onClick={e=>e.stopPropagation()}><button ref={menuClose} type="button" className="alhud-menu-close" onClick={()=>estDirection?setMenuOpen(false):closePersonalMenu()}><X/> Fermer</button><div className="px-3 py-2"><RegionalLocaleButton className="text-slate-700"/></div>{renderNav(true)}</aside></div> : null}
    <main className="alhud-approved-main">
      {moduleVisible === "accueil" ? <Dashboard onOpen={choose} boutique={boutique} niveauComplet={estDirection}/> : null}
      <div hidden={moduleVisible === "accueil"} className="alhud-conversation-slot">
        <Conversation
          key={`${String(user?.id ?? "anonymous")}-${modeTravail ? "travail" : "chat"}`}
          navigation={nav}
          active={moduleVisible === "conversation"}
          mode={modeTravail ? "travail" : "chat"}
          onActivate={()=>setModule("conversation")}
          iaUnreadCount={unreadIACount}
          onOpenIaNotifications={()=>choose("notifications-feed")}
          onChooseModule={(key)=>choose(key as CleModule)}
          searchQuery={moduleSearch}
          historySlot={menuOpen ? historySlot : null}
          headerChatSlot={!estDirection&&moduleVisible==="conversation"&&!modeTravail?headerChatSlot:null}
          onHistoryAction={()=>{setMenuOpen(false);if(!estDirection)setModuleSearch("");}}
          dicteeServeur={estDirection}
          travailAutorise={travailAutorise}
          coffreAutorise={coffreAutorise}
          brouillonMetier={brouillonMetier?.ownerId===user?.id&&token===getToken()?brouillonMetier:null}
          onBrouillonMetierLu={()=>setBrouillonMetier(null)}
        >{moduleVisible === "parametres"
          ? (estDirection ? <Parametres onChooseModule={(key) => choose(key as CleModule)} niveauComplet={true} /> : <PersonalSettings onChooseModule={(key)=>choose(key as CleModule)} travailAutorise={travailAutorise} />)
          : (moduleVisible === "personnaliser" || moduleVisible === "compte-ia" || moduleVisible === "voix-personnelle" || moduleVisible === "notifications-personnelles") && !estDirection ? <PersonalSettings key={moduleVisible} initialSection={moduleVisible==="personnaliser"?"personal":moduleVisible==="voix-personnelle"?"voice":moduleVisible==="notifications-personnelles"?"notifications":"account"} onChooseModule={key=>choose(key as CleModule)} travailAutorise={travailAutorise} />
          : moduleVisible === "notifications-feed" && installedPersonal ? <NativeIaNotifications key={user.id} sessionUserId={user.id} isSessionLoading={isSessionLoading}/>
          : moduleVisible === "assistant-personnel" && installedPersonal ? <PersonalAssistant onChoose={key=>choose(key as CleModule)} unread={unreadIACount}/>
          : moduleVisible === "explorer" && !estDirection ? <PersonalExplorer onChooseModule={key=>choose(key as CleModule)} travailAutorise={travailAutorise} />
          : moduleVisible === "plugins" && !estDirection ? <PersonalPlugins />
          : moduleVisible === "rappels-personnels" && !estDirection ? <PersonalReminders />
          : moduleVisible === "memoire" && !estDirection ? <MemoireUtilisateur />
          : moduleVisible !== "conversation" && moduleVisible !== "accueil" && moduleVisible !== "developpeur"
            ? <Actif />
            : null}</Conversation>
      </div>
    </main>
    {installedPersonal&&<StandaloneMobileTabs active={moduleVisible==="conversation"?"home":(["assistant-personnel","rappels-personnels","notifications-feed","memoire"].includes(moduleVisible)?"assistant":"tools")} unread={unreadIACount} onChoose={tab=>choose(tab==="home"?"conversation":tab==="assistant"?"assistant-personnel":"explorer")}/>}
    {estDirection ? <footer className="alhud-approved-footer">Niveau d'accès : {LABEL_NIVEAU[niveau]} · Plateforme principale</footer> : null}
  </div>;
}
