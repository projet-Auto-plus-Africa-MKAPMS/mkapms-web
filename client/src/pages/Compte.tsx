import { usePrivateSubscriptions } from "../lib/privateSubscriptions";
import { getPlan } from "@shared/plans";
import { planHref } from "@shared/plan-navigation";
import { useState, useRef, useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { getAnnonceUrl, getMarketplaceAnnonceUrl } from "../lib/annonceUrl";
import { Camera, CheckCircle2, Pencil, Trash2, X, RefreshCw, Clock, ChevronDown, ChevronLeft, LogOut, User as UserIcon, Bell, Grid3x3, Megaphone, FileText, Search as SearchIcon, CalendarCheck, Crown, FolderLock, HelpCircle, Plus, Car, Bike, Truck, Bus, KeyRound, Settings, Wallet, Star, Info, Download, RefreshCcw, Bot } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { trpc } from "../lib/trpc";
import { getToken, useAuth } from "../lib/auth";
import { usePrivateRewards } from "../lib/privateRewards";
import { useCurrency } from "../lib/currency";
import { isAdmin, isPro, ROLE_LABELS } from "@shared/roles";
import type { UserRole } from "@shared/roles";
import { accountHubLinks, canSeeAccountTab, canSeeHubService, matchesHubSearch, type AccountTab } from "../lib/accountHub";
import FileUpload from "../components/FileUpload";
import DocumentFileActions from "../components/DocumentFileActions";
import ConnexionsSites from "../components/ConnexionsSites";

type Tab = AccountTab;

const RAPPORT_STATUT_LABEL: Record<string, string> = { en_attente: "En attente", pret: "Pr\u00eat", echec: "Indisponible" };

const ALL_SERVICES = [
  { label: "Véhicules sur commande", to: "/vehicule-sur-commande", emoji: "🚘", desc: "Catalogue des véhicules disponibles sur commande" },
  { label: "Mes commandes de véhicules", to: "/vehicule-sur-commande/mes-commandes", emoji: "📦", desc: "Suivre mes dossiers et les étapes enregistrées" },
  { label: "Acheter un v\u00e9hicule", to: "/acheter", emoji: "\ud83d\ude97", desc: "Parcourez les annonces et trouvez votre v\u00e9hicule id\u00e9al" },
  { label: "Vendre un v\u00e9hicule", to: "/vendre", emoji: "\ud83d\udcb0", desc: "D\u00e9posez une annonce et vendez rapidement" },
  { label: "Location", to: "/louer", emoji: "\ud83d\udd11", desc: "Louez un v\u00e9hicule en toute confiance" },
  { label: "Mes candidatures location", to: "/location/mes-candidatures", emoji: "\ud83d\ude9a", desc: "Suivez vos candidatures de location flotte et r\u00e9glez l'acompte" },
  { label: "Garage & R\u00e9paration", to: "/garages", emoji: "\ud83d\udd27", desc: "Trouvez un garage et demandez un devis" },
  { label: "Atelier Pro", to: "/atelier-pro", emoji: "\ud83d\udee0\ufe0f", desc: "Gestion atelier, planning, suivi temps r\u00e9el" },
  { label: "Catalogue Technique", to: "/catalogue-technique", emoji: "\ud83d\udcd6", desc: "AutoData — couples de serrage, temps bar\u00e9m\u00e9s, pi\u00e8ces" },
  { label: "Suivi V\u00e9hicule", to: "/suivi-vehicule", emoji: "\ud83d\udccd", desc: "Suivez vos r\u00e9parations en temps r\u00e9el" },
  { label: "Favoris", to: "/favoris", emoji: "\u2764\ufe0f", desc: "Vos favoris : v\u00e9hicules, garages, locations" },
  { label: "Comparateur", to: "/comparateur", emoji: "\ud83d\udd0d", desc: "Comparez 2 \u00e0 4 v\u00e9hicules c\u00f4te \u00e0 c\u00f4te" },
  { label: "Historique Consultations", to: "/historique-consultations", emoji: "\ud83d\udd70\ufe0f", desc: "Retrouvez ce que vous avez vu r\u00e9cemment" },
  { label: "Dossier Client", to: "/dossier-client", emoji: "\ud83d\udcc1", desc: "Tout votre historique centralis\u00e9" },
  { label: "Dossier V\u00e9hicule", to: "/dossier-vehicule-numerique", emoji: "\ud83d\udcdd", desc: "Carnet num\u00e9rique entretien, CT, factures" },
  { label: "Notifications", to: "/notifications", emoji: "\ud83d\udd14", desc: "Centre de notifications unifi\u00e9" },
  { label: "Comptabilit\u00e9", to: "/comptabilite", emoji: "\ud83d\udcb9", desc: "Tableau de bord dirigeant CA, finances" },
  { label: "Investisseur", to: "/investisseurs/espace-investisseurs", emoji: "\ud83d\udcc8", desc: "Droit \u00e9conomique temporaire, versements, KYC" },
  { label: "D\u00e9pannage", to: "/depannage", emoji: "\ud83d\ude91", desc: "Assistance routi\u00e8re selon disponibilité" },
  { label: "Carte Grise", to: "/demarches/carte-grise-demarche", emoji: "\ud83d\udcc4", desc: "D\u00e9marches carte grise en ligne" },
  { label: "Livraison", to: "/livraison", emoji: "\ud83d\ude9a", desc: "Livraison selon destination et disponibilité" },
  { label: "Historique V\u00e9hicule", to: "/historique", emoji: "\ud83d\udcca", desc: "Rapport complet kilom\u00e9trage, entretien, CT" },
  { label: "Pi\u00e8ces Auto", to: "/pieces", emoji: "\u2699\ufe0f", desc: "Catalogue pi\u00e8ces d\u00e9tach\u00e9es" },
  { label: "Moto & Scooter", to: "/acheter?resultats=1&famille=moto", emoji: "\ud83c\udfcd\ufe0f", desc: "V\u00e9hicules deux roues" },
  { label: "Journal d'activit\u00e9", to: "/journal-activite", emoji: "\ud83d\udcdc", desc: "Historique de toutes vos actions" },
  { label: "Abonnements", to: "/abonnements", emoji: "\ud83c\udfe6", desc: "Abonnements et tarifs" },
  { label: "MKA.P-MS Rewards", to: "/rewards", emoji: "\u2b50", desc: "Points fidelite, niveaux, recompenses" },
  { label: "Centre de documents", to: "/documents", emoji: "📁", desc: "Retrouvez vos documents réellement rattachés au compte" },
  { label: "Démarches administratives", to: "/demarches", emoji: "📋", desc: "Choisissez votre pays et préparez une démarche" },
  { label: "Cabinets comptables", to: "/comptables", emoji: "📚", desc: "Annuaire des cabinets indépendants" },
  { label: "Support", to: "/aide", emoji: "\ud83d\udcde", desc: "Aide et assistance" },
];

const TIER_LABELS: Record<string, string> = { bronze: "Bronze", silver: "Silver", gold: "Gold", platinum: "Platinum", elite: "Elite" };

// Statuts d'une réservation (booking) — libellés + couleurs pour la fiche détaillée.
const BOOKING_STATUS: Record<string, { label: string; cls: string }> = {
  pending: { label: "En attente", cls: "bg-amber-100 text-amber-700" },
  confirmed: { label: "Confirmée", cls: "bg-emerald-100 text-emerald-700" },
  cancelled: { label: "Annulée", cls: "bg-slate-200 text-slate-600" },
  completed: { label: "Terminée", cls: "bg-sky-100 text-sky-700" },
  rejected: { label: "Refusée", cls: "bg-red-100 text-red-700" },
};
const CAUTION_STATUS: Record<string, string> = {
  none: "Aucun acompte",
  pending: "Acompte en attente de paiement",
  paid: "Acompte payé",
  refunded: "Acompte remboursé",
  forfeited: "Acompte conservé",
};
const PAYMENT_STATUS: Record<string, { label: string; cls: string }> = {
  pending: { label: "En attente", cls: "bg-amber-100 text-amber-700" },
  succeeded: { label: "Payé", cls: "bg-emerald-100 text-emerald-700" },
  paid: { label: "Payé", cls: "bg-emerald-100 text-emerald-700" },
  failed: { label: "Échoué", cls: "bg-red-100 text-red-700" },
  refunded: { label: "Remboursé", cls: "bg-slate-200 text-slate-600" },
  canceled: { label: "Annulé", cls: "bg-slate-200 text-slate-600" },
};
const DOC_CATEGORIES: { value: string; label: string }[] = [
  { value: "carte_grise", label: "Carte grise" },
  { value: "certificat_cession", label: "Certificat de cession" },
  { value: "certificat_immatriculation", label: "Certificat d'immatriculation" },
  { value: "controle_technique", label: "Contrôle technique" },
  { value: "facture", label: "Facture" },
  { value: "contrat", label: "Contrat" },
  { value: "assurance", label: "Assurance" },
  { value: "permis", label: "Permis de conduire" },
  { value: "identite", label: "Pièce d'identité" },
  { value: "photo_vehicule", label: "Photo du véhicule" },
  { value: "autre", label: "Autre" },
];
// Catégories nécessitant une plaque d'immatriculation.
const DOC_NEEDS_PLAQUE = new Set([
  "carte_grise",
  "certificat_cession",
  "certificat_immatriculation",
  "controle_technique",
]);

const TAB_LABELS: Record<Tab, string> = {
  annonces: "Mes annonces",
  "toutes-annonces": "Toutes les annonces",
  publicites: "Publicit\u00e9s",
  favoris: "Favoris",
  recherches: "Recherches",
  reservations: "R\u00e9servations",
  devis: "Devis Garage",
  abonnements: "Abonnements",
  litiges: "Litiges",
  fidelite: "Rewards",
  coffre: "Coffre-fort",
  vehicules: "Dossier V\u00e9hicules",
  rapports: "Rapports Historique",
  services: "Services",
  profil: "Profil",
  notifications: "Notifications",
  wallet: "Portefeuille",
  notes: "Noter l'application",
  version: "Version & mise à jour",
  "assistant-ia": "Assistant IA",
};

// Sections repliables (accord\u00e9on) — chaque groupe a une fl\u00e8che, s'ouvre en dessous.
// Aucune fonction retir\u00e9e : chaque onglet existant est rang\u00e9 dans sa section.
const GROUP_DEFS: { key: string; label: string; icon: LucideIcon; tabs: Tab[] }[] = [
  { key: "annonces", label: "Annonces", icon: FileText, tabs: ["annonces", "toutes-annonces", "publicites"] },
  { key: "recherche", label: "Recherches & Favoris", icon: SearchIcon, tabs: ["favoris", "recherches"] },
  { key: "transactions", label: "R\u00e9servations & Devis", icon: CalendarCheck, tabs: ["reservations", "devis", "litiges"] },
  { key: "abo", label: "Abonnements & Rewards", icon: Crown, tabs: ["abonnements", "fidelite"] },
  { key: "docs", label: "Documents & V\u00e9hicules", icon: FolderLock, tabs: ["coffre", "vehicules", "rapports"] },
  { key: "assistant-ia", label: "Assistant IA", icon: Bot, tabs: ["assistant-ia"] },
  { key: "notif", label: "Notifications", icon: Bell, tabs: ["notifications"] },
  { key: "services", label: "Services", icon: Grid3x3, tabs: ["services"] },
  { key: "profil", label: "Profil & Compte", icon: UserIcon, tabs: ["profil"] },
  { key: "wallet", label: "Portefeuille", icon: Wallet, tabs: ["wallet"] },
  { key: "notes", label: "Noter l'application", icon: Star, tabs: ["notes"] },
  { key: "version", label: "Version & mise à jour", icon: RefreshCcw, tabs: ["version"] },
];
const TAB_TO_GROUP: Record<string, string> = GROUP_DEFS.reduce((acc, g) => {
  g.tabs.forEach((t) => (acc[t] = g.key));
  return acc;
}, {} as Record<string, string>);

export default function Compte() {
  const {user,token,isSessionLoading}=useAuth();
  const utils=trpc.useUtils();
  if(isSessionLoading||token!==getToken())return <div className="container-page py-16 text-center text-slate-500" role="status">Chargement de votre espace…</div>;
  if(!user||!token)return <div className="container-page py-16 text-center"><p className="text-slate-500">Connectez-vous pour accéder à votre compte.</p><Link to="/connexion?next=%2Fcompte" className="btn-primary mt-4 inline-flex">Se connecter</Link></div>;
  return <CompteSession key={user.id} client={utils.client}/>;
}
/** Toutes les requêtes privées du hub et de ses sous-écrans ont un cache dédié
 * au compte authentifié; jamais de données de l'ancien compte dans ce hub. */
function CompteSession({client}:{client:ReturnType<typeof trpc.useUtils>["client"]}) {
  const [queryClient]=useState(()=>new QueryClient({defaultOptions:{queries:{retry:1,refetchOnWindowFocus:false}}}));
  useEffect(()=>()=>queryClient.clear(),[queryClient]);
  return <trpc.Provider client={client} queryClient={queryClient}><QueryClientProvider client={queryClient}><CompteContent/></QueryClientProvider></trpc.Provider>;
}
function CompteContent() {
  const { format: formatPrice } = useCurrency();
  const { user, isSessionLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [tab, setTab] = useState<Tab>("profil");
  const [hubQuery,setHubQuery]=useState("");
  const [serviceQuery,setServiceQuery]=useState("");
  const [showSuccess, setShowSuccess] = useState(false);
  const [deleteAnnonceId, setDeleteAnnonceId] = useState<number | null>(null);
  const [deleteReason, setDeleteReason] = useState("");
  const [reservationDetailId, setReservationDetailId] = useState<number | null>(null);
  // Barre de recherche interne à la section Recherches.
  const [searchQuery, setSearchQuery] = useState("");
  const [searchUnivers, setSearchUnivers] = useState("acheter");

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get("success") === "1" && canSeeAccountTab(user?.role,"abonnements")) {
      setTab("abonnements");
      setActiveGroup("abo");
      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 5000);
    }
    const requestedTab = params.get("tab") as Tab | null;
    if (requestedTab && Object.hasOwn(TAB_LABELS, requestedTab)) {
      const t = canSeeAccountTab(user?.role, requestedTab) ? requestedTab : "profil";
      setTab(t);
      const grp = TAB_TO_GROUP[t];
      if (grp) setActiveGroup(grp);
    }
    if ((!requestedTab||!Object.hasOwn(TAB_LABELS,requestedTab)) && !(params.get("success")==="1"&&canSeeAccountTab(user?.role,"abonnements"))) { setActiveGroup(null); setTab("profil"); }
    const status = params.get("statut");
    if (status && ["all","publiee","en_validation","brouillon","expiree","vendue"].includes(status)) setAnnonceFilter(status);
  }, [location.search, user?.role]);

  const mineAnnonces = trpc.annonces.mine.useQuery(undefined, { enabled: !!user && tab === "annonces" });
  const removeMut = trpc.annonces.remove.useMutation({ onSuccess: () => { mineAnnonces.refetch(); setDeleteAnnonceId(null); setDeleteReason(""); } });
  const prolongMut = trpc.annonces.prolong.useMutation({ onSuccess: () => mineAnnonces.refetch() });
  const favoris = trpc.favoris.mine.useQuery(undefined, { enabled: !!user && tab === "favoris" });
  const retirerFavori = trpc.favoris.set.useMutation({ onSuccess: () => favoris.refetch() });
  const reservations = trpc.reservations.mine.useQuery(undefined, { enabled: !!user && tab === "reservations" });
  const devis = trpc.devis.mine.useQuery(undefined, { enabled: !!user && tab === "devis" });
  const abos = usePrivateSubscriptions(tab === "abonnements");
  const recherches = trpc.searches.list.useQuery(undefined, { enabled: !!user && tab === "recherches" });
  const litiges = trpc.disputes.mine.useQuery(undefined, { enabled: !!user && tab === "litiges" });
  const rapports = trpc.historique.myReports.useQuery(undefined, { enabled: !!user && tab === "rapports" });
  const utils = trpc.useUtils();
  const setAlert = trpc.searches.setAlert.useMutation({ onSuccess: () => utils.searches.list.invalidate() });
  const removeSearch = trpc.searches.remove.useMutation({ onSuccess: () => utils.searches.list.invalidate() });
  const openDispute = trpc.disputes.open.useMutation({ onSuccess: () => { utils.disputes.mine.invalidate(); setLitige({ univers: "vente", category: "", description: "" }); } });
  const [litige, setLitige] = useState({ univers: "vente", category: "", description: "" });
  const fidelite = usePrivateRewards(tab === "fidelite");
  const coffre = trpc.documents.list.useQuery(undefined, { enabled: !!user && tab === "coffre" });
  const dossiers = trpc.dossiers.list.useQuery(undefined, { enabled: !!user && tab === "vehicules" });
  const addDoc = trpc.documents.add.useMutation({ onSuccess: () => { utils.documents.list.invalidate(); setDoc({ category: "carte_grise", title: "", fileUrl: "", fileName: "", plaque: "" }); } });
  const removeDoc = trpc.documents.remove.useMutation({ onSuccess: () => utils.documents.list.invalidate() });
  const createDossier = trpc.dossiers.create.useMutation({ onSuccess: () => { utils.dossiers.list.invalidate(); setDossier({ marque: "", modele: "", immatriculation: "" }); } });
  const [doc, setDoc] = useState<{ category: string; title: string; fileUrl: string; fileName: string; plaque: string }>({ category: "carte_grise", title: "", fileUrl: "", fileName: "", plaque: "" });
  const [dossier, setDossier] = useState({ marque: "", modele: "", immatriculation: "" });
  const [showDepositChooser, setShowDepositChooser] = useState(false);
  const [annonceFilter, setAnnonceFilter] = useState<string>("all");
  // activeGroup = groupe actuellement ouvert en plein écran (null = vue liste)
  const [activeGroup, setActiveGroup] = useState<string | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  function selectItem(t:Tab) {
    if(!canSeeAccountTab(user?.role,t))return;
    setTab(t);setActiveGroup(TAB_TO_GROUP[t]);
    navigate({pathname:"/compte",search:`?tab=${encodeURIComponent(t)}`});
    window.scrollTo(0,0);
  }
  function goBack() {setActiveGroup(null);navigate("/compte");window.scrollTo(0,0);}

  // Demandes d'avis ouvertes après une prestation réellement terminée (point 48)
  const demandesAvis = trpc.reputationEngine.mesDemandes.useQuery(undefined, { enabled: !!user });
  const nbDemandesAvis = demandesAvis.data?.length ?? 0;
  // Avis reçus sur les fiches professionnelles réellement détenues (point 50)
  const avisRecus = trpc.reputationEngine.avisDeMesCibles.useQuery(undefined, { enabled: !!user });
  const nbAvisSansReponse = (avisRecus.data?.avis ?? []).filter((a) => !a.responseText).length;
  // Réglages MKA.P-MS AI (fonctions/règles réellement activées ou éteintes) —
  // même registre que l'onglet "Fonctionnalités" du Centre Intelligence, pas
  // un second système : juste un résumé visible depuis le Compte.
  const iaFonctions = trpc.intelligences.fonctions.useQuery(undefined, {
    enabled: user?.role === "super_admin",
  });

  if (isSessionLoading) {
    return <div className="container-page py-16 text-center text-slate-500">Chargement...</div>;
  }
  if (!user) {
    return (
      <div className="container-page py-16 text-center">
        <p className="text-slate-500">Connectez-vous pour accéder à votre compte.</p>
        <Link to="/connexion" className="btn-primary mt-4 inline-flex">Se connecter</Link>
      </div>
    );
  }

  // Onglets réservés admin/PDG — filtrés hors des sections pour les autres rôles.
  const canSeeTab = (t: Tab) => canSeeAccountTab(user.role, t);
  // Groupes visibles = ceux qui ont au moins un onglet autorisé pour ce rôle.
  const groups = GROUP_DEFS.map((g) => ({ ...g, tabs: g.tabs.filter(canSeeTab) })).filter((g) => g.tabs.length > 0);

  const position=(user as {staffPosition?:string|null}).staffPosition;
  const metier=(user as {proCategory?:string|null}).proCategory;
  const liens=accountHubLinks({role:user.role,staffPosition:position,proCategory:metier,accountType:user.accountType});
  const roleLabel=ROLE_LABELS[user.role as UserRole]||user.role;
  const imageCompte=((user.accountType==="professionnel"||user.accountType==="pro")?(user as {logoUrl?:string|null}).logoUrl:null)||user.avatarUrl;
  const positions:Record<string,string>={pdg:"PDG / Fondateur",directeur:"Directeur",adjoint:"Adjoint de direction",sous_directeur:"Sous-directeur",comptable:"Comptable",chef_equipe:"Chef d’équipe",investisseur:"Investisseur",partenaire:"Partenaire"};
  const groupesFiltres=groups.map(g=>({...g,tabs:g.tabs.filter(t=>matchesHubSearch(hubQuery,g.label,TAB_LABELS[t]))})).filter(g=>g.tabs.length);
  const liensFiltres=liens.filter(l=>matchesHubSearch(hubQuery,l.label,l.description,l.section));
  const servicesFiltres=ALL_SERVICES.filter(s=>canSeeHubService(user.role,s.to)&&!liensFiltres.some(l=>l.to===s.to)&&matchesHubSearch(hubQuery,s.label,s.desc));
  return (
    <div className="container-page relative py-4 md:py-7" data-testid="account-hub">
      {showSuccess && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[100] w-[90%] max-w-md animate-in fade-in slide-in-from-top-4 duration-500">
          <div className="flex items-center gap-3 rounded-2xl bg-green-600 p-4 text-white shadow-2xl">
            <CheckCircle2 className="h-6 w-6 shrink-0" />
            <div>
              <p className="text-sm font-black">Retour du paiement</p>
              <p className="text-[10px] opacity-90">Vérifiez le statut enregistré dans vos abonnements.</p>
            </div>
          </div>
        </div>
      )}
      {!activeGroup && <>
      <header className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#112c44] to-[#20547b] p-4 text-white shadow-sm md:p-5" data-testid="account-profile">
        <div className="flex min-w-0 items-center gap-3">
          <button type="button" onClick={()=>selectItem("profil")} aria-label="Modifier mon profil" className="relative grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl border border-[#eaca76]/70 bg-white/10 text-xl font-black text-[#eaca76]">
            {imageCompte?<img src={imageCompte} alt="" className="h-full w-full object-cover"/>:(user.name?.charAt(0)?.toUpperCase()||"U")}
            <span className="absolute bottom-0 right-0 grid h-5 w-5 place-items-center rounded-tl-md bg-[#eaca76] text-[#173c5b]"><Pencil size={12}/></span>
          </button>
          <div className="min-w-0 flex-1"><p className="text-[11px] font-bold uppercase tracking-wider text-[#eaca76]">MKA.P-MS · Mon espace</p><h1 className="mt-1 break-words text-xl font-black md:text-2xl">{user.name||"Mon compte"}</h1>
            <p className="mt-1 text-xs text-slate-200">{roleLabel}{position&&positions[position]?` · ${positions[position]}`:""}</p>
            {user.email&&<p className="mt-1 break-all text-xs text-slate-200">{user.email}</p>}
          </div>
          <Link to="/parametres" aria-label="Paramètres du compte" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/10 text-white"><Settings size={19}/></Link>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 font-semibold ${user.emailVerified?"bg-emerald-100 text-emerald-800":"bg-amber-100 text-amber-800"}`}>{user.emailVerified?<CheckCircle2 size={12}/>:<Bell size={12}/>} {user.emailVerified?"Email vérifié":"Email à vérifier"}</span>
          {user.reference&&<span className="break-all text-slate-200">Réf. {user.reference}</span>}
        </div>
      </header>
      <div className="mt-3 flex flex-wrap gap-2">
        {canSeeTab("annonces")&&<button type="button" onClick={()=>setShowDepositChooser(true)} className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#163d61] px-3 py-2 text-xs font-bold text-white md:flex-none"><Plus size={17}/> Déposer une annonce</button>}
        <Link to="/messagerie" className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#d6e0e8] bg-white px-3 py-2 text-xs font-bold text-[#17456b] md:flex-none"><Bell size={16}/> Messagerie</Link>
        <Link to="/notifications" className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#d6e0e8] bg-white px-3 py-2 text-xs font-bold text-[#17456b] md:flex-none"><Bell size={16}/> Notifications</Link>
      </div>
      <label className="mt-4 flex min-w-0 items-center gap-2 rounded-xl border border-[#c7d7e5] bg-white px-3 py-2.5 text-[#17456b]"><SearchIcon size={20} className="shrink-0"/><input aria-label="Rechercher dans mon compte" value={hubQuery} onChange={e=>setHubQuery(e.target.value)} placeholder="Rechercher un service, un espace…" className="min-w-0 flex-1 bg-transparent text-sm outline-none"/>{hubQuery&&<button type="button" aria-label="Effacer la recherche" onClick={()=>setHubQuery("")} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-100"><X size={15}/></button>}</label>
      {(["pilotage","metier","services"] as const).map(section=>{const ls=liensFiltres.filter(l=>l.section===section);return ls.length>0&&<section key={section} className="mt-4 rounded-xl border border-[#d6e0e8] bg-white p-3" aria-label={section==="pilotage"?"Espace de pilotage":section==="metier"?"Espace professionnel":"Accès directs"}><h2 className="mb-2 text-sm font-black text-[#173c5b]">{section==="pilotage"?"Espace de pilotage":section==="metier"?"Espace professionnel":"Accès directs"}</h2><div className="grid gap-1.5 sm:grid-cols-2 md:grid-cols-3">{ls.map(l=><Link key={l.to} to={l.to} className="group flex min-h-12 min-w-0 items-center gap-2 rounded-lg border border-[#e1e9ef] bg-[#f7fafc] p-2 text-[#173c5b] hover:border-[#9bb4c9]"><span className="min-w-0 flex-1"><span className="block break-words text-xs font-bold">{l.label}</span><span className="block text-[11px] leading-snug text-slate-600">{l.description}</span></span><ChevronLeft size={15} className="shrink-0 rotate-180 text-slate-400"/></Link>)}</div></section>})}
      </>}
      {/*
       * R\u00e9glages MKA.P-MS AI \u2014 demand\u00e9 explicitement par le PDG (\u00ab quand tu
       * cliques sur le compte, il y a des param\u00e8tres, des r\u00e9glages et des
       * r\u00e8gles qui sont activ\u00e9es \u00bb). Ce n'est pas un second panneau de
       * r\u00e9glages : ce r\u00e9sum\u00e9 lit le m\u00eame registre que l'onglet
       * \u00ab Fonctionnalit\u00e9s \u00bb du Centre Intelligence (server/intelligences/
       * fonctions.ts) et y renvoie pour tout changement \u2014 rien n'est r\u00e9glable
       * depuis cette carte elle-m\u00eame, pour ne jamais avoir deux endroits qui
       * d\u00e9cident de la m\u00eame chose.
       */}
      {!activeGroup && !hubQuery && user.role === "super_admin" && (
        <div className="mt-3 rounded-xl border border-[#d6e0e8] bg-white p-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-sm font-black text-[#111]">
              <Settings className="h-4 w-4 text-[#8B7500]" /> {"AL-HUDHUD·M \u2014 R\u00e9glages & r\u00e8gles"}
            </h2>
            <Link to="/admin/intelligences" className="text-xs font-bold text-[#8B7500] hover:underline">
              {"Ouvrir \u2192"}
            </Link>
          </div>
          {iaFonctions.data ? (
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-emerald-50 p-2">
                <p className="text-lg font-black text-emerald-700">{iaFonctions.data.resume.actives}</p>
                <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-700/70">{"Activ\u00e9e(s)"}</p>
              </div>
              <div className="rounded-xl bg-black/5 p-2">
                <p className="text-lg font-black text-black/60">{iaFonctions.data.resume.eteintes}</p>
                <p className="text-[10px] font-bold uppercase tracking-wide text-black/40">{"\u00c9teinte(s)"}</p>
              </div>
              <div className="rounded-xl bg-amber-50 p-2">
                <p className="text-lg font-black text-amber-700">{iaFonctions.data.resume.impossibles}</p>
                <p className="text-[10px] font-bold uppercase tracking-wide text-amber-700/70">Impossible(s)</p>
              </div>
            </div>
          ) : (
            <p className="mt-2 text-xs text-black/40">{"Chargement de l'\u00e9tat r\u00e9el des fonctions\u2026"}</p>
          )}
          <p className="mt-3 text-[11px] text-black/50">
            {
              "Chaque fonction est \u00e9teinte par d\u00e9faut : rien ne consomme ni ne s'ex\u00e9cute tant qu'elle n'est pas activ\u00e9e ici, avec une raison. Activer, d\u00e9sactiver et lire le d\u00e9tail se fait depuis l'onglet \u00ab Fonctionnalit\u00e9s \u00bb du Centre Intelligence."
            }
          </p>
        </div>
      )}

      {!activeGroup && !hubQuery && nbDemandesAvis > 0 && (
        <Link
          to="/compte/avis"
          className="mt-4 flex items-center justify-between rounded-xl border border-[#D4AF37]/40 bg-[#FFFBEB] px-4 py-3 text-sm text-[#111]"
        >
          <span>
            {nbDemandesAvis} prestation{nbDemandesAvis > 1 ? "s" : ""} terminée{nbDemandesAvis > 1 ? "s" : ""} :
            votre avis est attendu (« ✓ Expérience vérifiée »).
          </span>
          <span className="font-semibold underline">Donner mon avis →</span>
        </Link>
      )}

      {!activeGroup && !hubQuery && nbAvisSansReponse > 0 && (
        <Link
          to="/pro/avis"
          className="mt-4 flex items-center justify-between rounded-xl border border-[#111]/15 bg-white px-4 py-3 text-sm text-[#111]"
        >
          <span>
            {nbAvisSansReponse} avis reçu{nbAvisSansReponse > 1 ? "s" : ""} sans réponse sur vos fiches
            professionnelles.
          </span>
          <span className="font-semibold underline">Répondre →</span>
        </Link>
      )}

      {!activeGroup && !hubQuery && isPro(user.role) && (
        <Link to="/compte/validation" className="mt-4 flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <span>Validez votre compte professionnel en soumettant vos documents (KBIS, RIB, identité…).</span>
          <span className="font-semibold underline">Compléter ma validation →</span>
        </Link>
      )}

      {!activeGroup&&<section className="mt-4" aria-label="Sections de mon compte">
        <h2 className="mb-3 text-base font-black text-[#173c5b]">Mes activités et services</h2>
        <div className="grid gap-2 md:grid-cols-2">
          {groupesFiltres.map(g=>{const Icon=g.icon;return <article key={g.key} className="min-w-0 rounded-xl border border-[#d6e0e8] bg-white p-3 shadow-sm">
            <button type="button" onClick={()=>selectItem(g.tabs[0])} className="flex w-full min-w-0 items-center gap-2 text-left"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#edf4f8] text-[#17456b]"><Icon size={18}/></span><span className="min-w-0 flex-1 break-words text-sm font-bold text-[#173c5b]">{g.label}</span><ChevronLeft size={15} className="shrink-0 rotate-180 text-slate-400"/></button>
            <div className="mt-2 flex flex-wrap gap-1.5">{g.tabs.map(t=><button type="button" key={t} onClick={()=>selectItem(t)} className="min-h-9 rounded-lg border border-[#e1e9ef] bg-[#f7fafc] px-2.5 py-1.5 text-left text-xs font-semibold text-[#17456b] hover:border-[#9bb4c9]">{TAB_LABELS[t]}</button>)}</div>
          </article>})}
        </div>
        {hubQuery&&servicesFiltres.length>0&&<div className="mt-3 rounded-xl border border-[#d6e0e8] bg-white p-3"><h2 className="font-bold text-sm">Services correspondants</h2><div className="mt-2 grid gap-1.5 md:grid-cols-2">{servicesFiltres.map(l=><Link key={l.to} to={l.to} className="flex min-h-11 items-center gap-2 rounded-lg border border-[#e1e9ef] p-2 text-xs font-bold text-[#17456b]"><span className="shrink-0">{l.emoji}</span><span className="min-w-0 flex-1 break-words">{l.label}</span><ChevronLeft size={15} className="shrink-0 rotate-180"/></Link>)}</div></div>}
        {hubQuery&&!groupesFiltres.length&&!liensFiltres.length&&!servicesFiltres.length&&<p role="status" className="rounded-xl border border-[#d6e0e8] bg-white p-4 text-sm text-slate-600">Aucun accès correspondant. Essayez un autre terme.</p>}
      </section>}

      {/* ── Vue sous-page plein écran (groupe actif) ── */}
      {activeGroup && (
      <div
        ref={contentRef}
        className="min-w-0 rounded-xl border border-[#d6e0e8] bg-white shadow-sm"
      >
        {/* En-tête : bouton Retour + titre du groupe + sous-onglets si plusieurs */}
        <div className="rounded-t-xl border-b border-[#e1e9ef] bg-[#f7fafc] p-3">
          <div className="flex items-center gap-3">
            <button
              onClick={goBack}
              className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 active:scale-95 hover:bg-slate-50"
            >
              <ChevronLeft size={16} /> Retour
            </button>
            <span className="min-w-0 break-words font-bold text-slate-900 text-base">{groups.find((g) => g.key === activeGroup)?.label}</span>
          </div>
          {/* Sous-onglets si le groupe a plusieurs tabs */}
          {(groups.find((g) => g.key === activeGroup)?.tabs.length ?? 0) > 1 && (
            <div className="mt-2 flex gap-2 overflow-x-auto pb-1 scrollbar-none">
              {groups.find((g) => g.key === activeGroup)?.tabs.map((t) => (
                <button
                  key={t}
                  onClick={() => selectItem(t)}
                  className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    tab === t ? "border-[#D4AF37] bg-[#FFFBEB] text-[#111]" : "border-slate-200 text-slate-500 hover:bg-slate-50"
                  }`}
                >
                  {TAB_LABELS[t]}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="min-w-0 p-3 md:p-4">
        {/* ← DEBUT CONTENU (le bloc if/else des onglets suit ici) */}
        {/* En-tête plein écran (mobile) : titre + retour pour refermer. */}
        <div className="mb-4 flex items-center gap-2 hidden">
          <button
            onClick={goBack}
            className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 active:scale-95"
          >
            <ChevronLeft size={16} /> Retour
          </button>
          <span className="font-bold text-slate-900">{TAB_LABELS[tab]}</span>
        </div>
        {tab === "annonces" && (
          <div className="space-y-3">
            <button onClick={() => setShowDepositChooser(true)} className="btn-primary inline-flex">+ Déposer une annonce</button>
            {/* Filtre par statut */}
            <div className="flex flex-wrap gap-2">
              {[
                { k: "all", label: "Toutes" },
                { k: "publiee", label: "En ligne" },
                { k: "en_validation", label: "En validation" },
                { k: "brouillon", label: "Brouillons" },
                { k: "expiree", label: "Expirées" },
                { k: "vendue", label: "Vendues" },
              ].map((f) => (
                <button
                  key={f.k}
                  onClick={() => setAnnonceFilter(f.k)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${annonceFilter === f.k ? "border-[#D4AF37] bg-[#FFFBEB] text-[#111]" : "border-slate-200 text-slate-500 hover:bg-slate-50"}`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            {mineAnnonces.data
              ?.filter((a) => annonceFilter === "all" || a.status === annonceFilter)
              .map((a) => (
              <div key={a.id} className="card overflow-hidden">
                <Link to={getAnnonceUrl(a.id, (a as any).categorieAnnonce, (a as any).vendeurType)} className="flex items-center justify-between p-4 hover:bg-slate-50 transition cursor-pointer">
                  <div>
                    <p className="font-semibold text-slate-800">{a.titre}</p>
                    <p className="text-xs text-slate-400">
                      {(a as { reference?: string | null }).reference ? `${(a as { reference?: string | null }).reference} · ` : ""}
                      {a.status === "expiree" ? "Expirée" : a.status} · {formatPrice(Number(a.prix))}
                    </p>
                    {(a as any).expiresAt && (
                      <p className="flex items-center gap-1 text-[10px] text-slate-400 mt-0.5">
                        <Clock size={10} />
                        {new Date((a as any).expiresAt) > new Date()
                          ? `Expire le ${new Date((a as any).expiresAt).toLocaleDateString("fr-FR")}`
                          : "Expirée"}
                      </p>
                    )}
                  </div>
                  <span className="text-xs text-slate-400">→</span>
                </Link>
                <div className="flex border-t border-slate-100">
                  <button onClick={() => navigate(`/vendre?edit=${a.id}`)} className="flex flex-1 items-center justify-center gap-1.5 py-2.5 text-xs font-semibold text-[#D4AF37] hover:bg-amber-50 transition">
                    <Pencil size={14} /> Modifier
                  </button>
                  <button onClick={() => prolongMut.mutate({ id: a.id })} disabled={prolongMut.isPending} className="flex flex-1 items-center justify-center gap-1.5 py-2.5 text-xs font-semibold text-emerald-600 hover:bg-emerald-50 transition border-l border-slate-100">
                    <RefreshCw size={14} /> Prolonger
                  </button>
                  <button onClick={() => setDeleteAnnonceId(a.id)} className="flex flex-1 items-center justify-center gap-1.5 py-2.5 text-xs font-semibold text-red-600 hover:bg-red-50 transition border-l border-slate-100">
                    <Trash2 size={14} /> Supprimer
                  </button>
                </div>
              </div>
            ))}
            {mineAnnonces.data?.length === 0 && <p className="text-sm text-slate-500">Aucune annonce.</p>}
          </div>
        )}

        {/* TOUTES LES ANNONCES — admin/PDG uniquement */}
        {tab === "toutes-annonces" && canSeeTab("toutes-annonces") && (
          <section className="space-y-3">
            <h2 className="text-lg font-bold">Gestion des annonces de la plateforme</h2>
            <p className="text-sm text-slate-500">Le back-office affiche les annonces réelles, avec leurs statuts et les actions réservées à votre rôle.</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <Link to="/admin#gestion-annonces" className="card p-4 font-bold text-sm">Toutes les annonces de la plateforme →</Link>
              <Link to="/superadmin/admin-moderation-annonces" className="card p-4 font-bold text-sm">Annonces à modérer →</Link>
            </div>
          </section>
        )}

        {tab === "publicites" && canSeeTab("publicites") && (
          <section className="space-y-3">
            <h2 className="text-lg font-bold">Demandes et espaces publicitaires</h2>
            <p className="text-sm text-slate-500">Ouvrez les demandes réellement enregistrées dans la gestion publicitaire. Les emplacements et engagements doivent être confirmés avant activation.</p>
            <Link to="/admin#demandes-publicitaires" className="card block p-4 font-bold text-sm">Consulter les demandes publicitaires →</Link>
            <Link to="/marketing/espaces-publicitaires" className="card block p-4 font-bold text-sm">Présentation des espaces publicitaires →</Link>
          </section>
        )}

        {tab === "favoris" && (
          <div className="grid gap-3 md:grid-cols-2">
            {favoris.isError && <p role="alert" className="text-sm text-red-700">Favoris indisponibles. <button onClick={()=>favoris.refetch()} className="underline">Réessayer</button></p>}
            {retirerFavori.isError && <p role="alert" className="text-sm text-red-700">Retrait non confirmé.</p>}
            {favoris.data?.map(({annonce}) => (
              <div key={annonce.id} className="card p-4">
                {annonce.status === "publiee" ? <Link to={getMarketplaceAnnonceUrl(annonce)}><p className="font-semibold text-slate-800">{annonce.titre}</p><p className="text-sm text-gold-dark">{Number(annonce.prix).toLocaleString("fr-FR")} {annonce.devise}</p></Link> : <p className="font-semibold text-slate-600">Annonce indisponible</p>}
                <button type="button" className="mt-2 text-sm text-red-700 underline" disabled={retirerFavori.isPending} onClick={()=>retirerFavori.mutate({annonceId:annonce.id,favori:false})}>Retirer des favoris</button>
              </div>
            ))}
            {favoris.data?.length === 0 && <p className="text-sm text-slate-500">Aucun favori.</p>}
          </div>
        )}
        {tab === "recherches" && (
          <div className="space-y-3">
            {/* Barre de recherche réelle + filtres — lance la recherche dans l'univers choisi. */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const dest: Record<string, string> = {
                  acheter: "/acheter",
                  louer: "/louer",
                  garages: "/garages",
                  pieces: "/pieces",
                };
                const base = dest[searchUnivers] ?? "/acheter";
                const q = searchQuery.trim();
                navigate(q ? `${base}?q=${encodeURIComponent(q)}` : base);
              }}
              className="card flex flex-col gap-2 p-3 sm:flex-row sm:items-center"
            >
              <div className="flex flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3">
                <SearchIcon size={16} className="text-slate-400" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Rechercher un véhicule, un garage, une pièce…"
                  className="h-10 flex-1 bg-transparent text-sm outline-none"
                />
              </div>
              <select
                value={searchUnivers}
                onChange={(e) => setSearchUnivers(e.target.value)}
                className="input h-10 sm:max-w-[160px]"
              >
                <option value="acheter">Véhicules</option>
                <option value="louer">Location</option>
                <option value="garages">Garages</option>
                <option value="pieces">Pièces</option>
              </select>
              <button type="submit" className="btn-gold h-10 shrink-0 px-4 text-sm font-bold">
                Rechercher
              </button>
            </form>
            <p className="text-sm text-slate-500">
              Vos recherches enregistrées. Activez l'alerte pour être notifié dès qu'une
              nouvelle annonce correspond.
            </p>
            {recherches.data?.map((s) => (
              <div key={s.id} className="card flex items-center justify-between gap-3 p-4">
                <div>
                  <p className="font-semibold text-slate-800">{s.label}</p>
                  <p className="text-xs text-slate-400">
                    {s.univers} · {s.alertEnabled ? "Alerte active" : "Alerte en pause"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    className="btn-outline text-xs"
                    onClick={() => setAlert.mutate({ id: s.id, alertEnabled: !s.alertEnabled })}
                  >
                    {s.alertEnabled ? "Mettre en pause" : "Réactiver"}
                  </button>
                  <button
                    className="text-xs text-red-500 hover:underline"
                    onClick={() => removeSearch.mutate({ id: s.id })}
                  >
                    Supprimer
                  </button>
                </div>
              </div>
            ))}
            {recherches.data?.length === 0 && (
              <p className="text-sm text-slate-500">
                Aucune recherche enregistrée. Depuis « Acheter », cliquez sur « Enregistrer la recherche ».
              </p>
            )}
          </div>
        )}
        {tab === "reservations" && (
          <div className="space-y-3">
            {reservations.data?.map((r) => {
              const st = BOOKING_STATUS[r.status] ?? { label: r.status, cls: "bg-slate-100 text-slate-600" };
              return (
                <button
                  key={r.id}
                  onClick={() => setReservationDetailId(r.id)}
                  className="card w-full p-4 text-left text-sm cursor-pointer hover:border-[#D4AF37] hover:shadow-md transition"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-800">Réservation #{r.id}</p>
                      <p className="mt-0.5 text-slate-500">
                        Acompte {r.cautionAmount ? formatPrice(Number(r.cautionAmount)) : "—"} ·{" "}
                        {CAUTION_STATUS[r.cautionStatus] ?? r.cautionStatus}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {new Date(r.createdAt).toLocaleString("fr-FR")}
                      </p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${st.cls}`}>{st.label}</span>
                  </div>
                  <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#D4AF37]">
                    <Info size={12} /> Voir le détail
                  </span>
                </button>
              );
            })}
            {reservations.data?.length === 0 && <p className="text-sm text-slate-500">Aucune réservation.</p>}
          </div>
        )}
        {tab === "devis" && (
          <div className="space-y-3">
            {devis.data?.map((d) => (
              <div key={d.id} onClick={() => navigate("/reparer")} className="card p-4 text-sm cursor-pointer hover:border-[#D4AF37] hover:shadow-md transition">
                <p className="font-semibold text-slate-800">{d.typeIntervention}</p>
                <p className="text-slate-500">{d.vehiculeMarque} {d.vehiculeModele} · {d.status}</p>
              </div>
            ))}
            {devis.data?.length === 0 && <p className="text-sm text-slate-500">Aucune demande de devis.</p>}
          </div>
        )}
        {tab === "abonnements" && (
          <div className="space-y-3">
            <Link to="/abonnements" className="btn-outline inline-flex">Voir les offres</Link>
            <Link to="/utilisateurs/abonnements-utilisateur" className="block text-sm underline font-bold text-sky-800">Gérer mes abonnements</Link>
            {abos.isLoading&&<p>Chargement…</p>}{abos.isError&&<p role="alert">Impossible de charger vos abonnements.</p>}
            {abos.data?.map((s) => (
              <Link key={s.id} to={getPlan(s.planCode)?planHref(getPlan(s.planCode)!.category,s.planCode):"/utilisateurs/abonnements-utilisateur"} className="block card p-4 text-sm hover:border-[#D4AF37] hover:shadow-md transition">
                <p className="font-semibold text-slate-800">{getPlan(s.planCode)?.label??s.planCode}</p>
                <p className="text-slate-500">{({active:"Actif",pending:"En attente",cancelled:"Annulé",past_due:"Paiement en retard",expired:"Expiré"} as Record<string,string>)[s.status]??s.status} {s.amount ? `· ${s.amount} ${s.currency}` : ""}</p>
              </Link>
            ))}
            {abos.data?.length === 0 && <p className="text-sm text-slate-500">Aucun abonnement enregistré.</p>}


          </div>
        )}
        {tab === "litiges" && (
          <div className="space-y-4">
            <form
              className="card space-y-2 p-4"
              onSubmit={(e) => { e.preventDefault(); if (litige.category && litige.description) openDispute.mutate({ univers: litige.univers as "vente", category: litige.category, description: litige.description }); }}
            >
              <p className="font-semibold text-slate-800">Ouvrir un litige</p>
              <div className="flex flex-wrap gap-2">
                <select className="input max-w-[180px]" value={litige.univers} onChange={(e) => setLitige({ ...litige, univers: e.target.value })}>
                  <option value="vente">Vente</option>
                  <option value="location">Location</option>
                  <option value="livraison">Livraison</option>
                  <option value="pieces">Pièces Auto</option>
                  <option value="garage">Garage</option>
                  <option value="autre">Autre</option>
                </select>
                <input className="input max-w-xs" placeholder="Motif (ex. véhicule non conforme)" value={litige.category} onChange={(e) => setLitige({ ...litige, category: e.target.value })} />
              </div>
              <textarea className="input" rows={3} placeholder="Décrivez le problème…" value={litige.description} onChange={(e) => setLitige({ ...litige, description: e.target.value })} />
              <button className="btn-primary !text-sm">Envoyer le litige</button>
              {openDispute.isSuccess && <p className="text-sm text-green-600">Litige ouvert. Notre équipe va l'analyser.</p>}
            </form>
            {litiges.data?.map((d) => (
              <div key={d.id} className="card p-4 text-sm">
                <div className="flex items-center justify-between">
                  <p className="font-semibold text-slate-800">{d.reference ?? `#${d.id}`} · {d.univers} · {d.category}</p>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{d.status}</span>
                </div>
                <p className="mt-1 text-slate-500">{d.description}</p>
                {d.resolution && <p className="mt-1 text-xs text-gold-dark">Réponse : {d.resolution}</p>}
              </div>
            ))}
            {litiges.data?.length === 0 && <p className="text-sm text-slate-500">Aucun litige.</p>}
          </div>
        )}
        {tab === "fidelite" && (
          <div className="space-y-4">
            <div className="card p-5">
              <p className="text-sm text-slate-500">Niveau de fidélité MKA</p>
              {fidelite.data ? <><p className="text-3xl font-extrabold text-gold-dark">{TIER_LABELS[fidelite.data.tier]}</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{fidelite.data.points.toLocaleString("fr-FR")} <span className="text-sm font-normal text-slate-500">points MKA</span></p></> : fidelite.isLoading ? <p role="status" className="mt-2 text-sm text-slate-600">Chargement du solde…</p> : <p role="status" className="mt-2 text-sm text-slate-600">Solde indisponible. <button type="button" className="font-bold underline" onClick={fidelite.refetch}>Réessayer</button></p>}
              {fidelite.data?.nextTier && (
                <p className="mt-2 text-xs text-slate-500">Encore <strong>{fidelite.data.pointsToNext.toLocaleString("fr-FR")}</strong> points pour passer {TIER_LABELS[fidelite.data.nextTier]}.</p>
              )}
              <p className="mt-3 text-xs text-slate-400">Les points et avantages dépendent des opérations réellement enregistrées et des conditions du programme. <Link to="/rewards" className="font-semibold underline">Consultez le détail du programme Rewards.</Link></p>
            </div>
            <div className="space-y-2">
              {fidelite.data?.transactions.map((t) => (
                <div key={t.id} className="card flex items-center justify-between p-3 text-sm">
                  <span className="text-slate-600">{t.reason}</span>
                  <span className={t.points >= 0 ? "font-semibold text-green-600" : "font-semibold text-red-500"}>{t.points >= 0 ? "+" : ""}{t.points}</span>
                </div>
              ))}
              {fidelite.data?.transactions.length === 0 && <p className="text-sm text-slate-500">Aucun point pour le moment.</p>}
            </div>
          </div>
        )}
        {tab === "coffre" && (
          <div className="space-y-4">
            <form
              className="card space-y-2 p-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (doc.title && doc.fileUrl)
                  addDoc.mutate({
                    category: doc.category as "carte_grise",
                    title: doc.title,
                    fileUrl: doc.fileUrl,
                    fileName: doc.fileName || undefined,
                    plaque: doc.plaque || undefined,
                  });
              }}
            >
              <p className="font-semibold text-slate-800">Ajouter un document</p>
              <p className="text-xs text-slate-500">Cartes grises, certificats de cession/immatriculation, contrôles techniques, factures, contrats, assurances, permis — stockés dans votre espace sécurisé.</p>
              <div className="flex flex-wrap gap-2">
                <select className="input max-w-[220px]" value={doc.category} onChange={(e) => setDoc({ ...doc, category: e.target.value })}>
                  {DOC_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
                <input className="input max-w-xs" placeholder="Titre" value={doc.title} onChange={(e) => setDoc({ ...doc, title: e.target.value })} />
              </div>
              {DOC_NEEDS_PLAQUE.has(doc.category) && (
                <input
                  className="input max-w-[220px] uppercase"
                  placeholder="Plaque d'immatriculation (ex. AB-123-CD)"
                  value={doc.plaque}
                  onChange={(e) => setDoc({ ...doc, plaque: e.target.value })}
                />
              )}
              <FileUpload
                label="Ajouter le fichier (photo, PDF)"
                maxFileSizeMB={10}
                accept="image/*,.pdf,.doc,.docx"
                multiple={false}
                maxFiles={1}
                onUploaded={(files) => {
                  if (files.length > 0) setDoc(d => ({ ...d, fileUrl: files[0].url, fileName: files[0].originalName }));
                }}
                iaAnalysis
              />
              {doc.fileUrl && <p className="text-xs text-green-600">Fichier ajouté</p>}
              <button className="btn-primary !text-sm" disabled={addDoc.isPending || !doc.title || !doc.fileUrl}>Enregistrer</button>
              {addDoc.isError && <p role="alert" className="text-xs text-red-600">{addDoc.error.message}</p>}
            </form>
            {coffre.isLoading && <p role="status">Chargement des documents…</p>}
            {coffre.isError && <p role="alert" className="text-xs text-red-600">Coffre indisponible. <button type="button" className="underline" onClick={()=>coffre.refetch()}>Réessayer</button></p>}
            {coffre.data?.map((d) => (
              <div key={d.id} className="card flex items-center justify-between p-3 text-sm">
                <div>
                  <p className="font-semibold text-slate-800">{d.title}</p>
                  <p className="text-xs text-slate-500">{d.category}</p><DocumentFileActions url={d.fileUrl} name={d.fileName || d.title} />
                </div>
                <button className="text-xs text-red-500 hover:underline" onClick={() => removeDoc.mutate({ id: d.id })}>Supprimer</button>
              </div>
            ))}
            {coffre.data?.length === 0 && <p className="text-sm text-slate-500">Coffre-fort vide.</p>}
          </div>
        )}
        {tab === "assistant-ia" && <ConnexionsSites />}
        {tab === "vehicules" && (
          <div className="space-y-4">
            <form
              className="card flex flex-wrap items-end gap-2 p-4"
              onSubmit={(e) => { e.preventDefault(); if (dossier.marque || dossier.immatriculation) createDossier.mutate(dossier); }}
            >
              <div className="flex-1">
                <p className="font-semibold text-slate-800">Ajouter un véhicule à mon carnet</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <input className="input max-w-[140px]" placeholder="Marque" value={dossier.marque} onChange={(e) => setDossier({ ...dossier, marque: e.target.value })} />
                  <input className="input max-w-[140px]" placeholder="Modèle" value={dossier.modele} onChange={(e) => setDossier({ ...dossier, modele: e.target.value })} />
                  <input className="input max-w-[140px]" placeholder="Immatriculation" value={dossier.immatriculation} onChange={(e) => setDossier({ ...dossier, immatriculation: e.target.value })} />
                </div>
              </div>
              <button className="btn-primary !text-sm">Créer le dossier</button>
            </form>
            {dossiers.data?.map((d) => (
              <div key={d.id} className="card p-3 text-sm">
                <p className="font-semibold text-slate-800">{[d.marque, d.modele].filter(Boolean).join(" ") || "Véhicule"} {d.immatriculation ? `· ${d.immatriculation}` : ""}</p>
                <p className="text-xs text-slate-500">Carnet de santé numérique : achat, entretien, réparations, contrôle technique, photos, ventes.</p>
              </div>
            ))}
            {dossiers.data?.length === 0 && <p className="text-sm text-slate-500">Aucun véhicule dans votre carnet.</p>}
          </div>
        )}
        {tab === "notifications" && (
          <div className="space-y-4">
            <h2 className="text-xl font-black text-[#111] flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-[#D4AF37]" /> Notifications
            </h2>
            <NotifPrefs />
            <div className="rounded-2xl bg-white border border-[#E5E7EB] p-6 text-center">
              <p className="text-sm font-bold text-[#111] mb-4">Accédez à votre centre de notifications complet.</p>
              <Link to="/notifications" className="inline-block rounded-xl bg-[#D4AF37] px-6 py-3 text-xs font-bold text-white">Ouvrir les notifications</Link>
            </div>
          </div>
        )}
        {tab === "rapports" && (
          <div>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Mes rapports historiques</h2>
                <p className="mt-1 text-sm text-slate-500">Tous vos rapports véhicule achetés</p>
              </div>
              <Link to="/historique" className="rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-bold text-white hover:bg-[#C5A028]">
                Acheter un rapport
              </Link>
            </div>
            <div className="mt-4 space-y-3">
              {rapports.isLoading && <p className="text-xs text-slate-400">Chargement…</p>}
              {(rapports.data ?? []).map((r) => (
                <div key={r.id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4">
                  <div>
                    <p className="text-sm font-bold text-[#111]">{r.searchType === "plate" ? "Plaque" : "VIN"} : {r.searchValue}</p>
                    <p className="text-[10px] text-slate-500">{new Date(r.createdAt).toLocaleDateString("fr-FR")}</p>
                  </div>
                  <span className={`rounded px-2 py-0.5 text-[9px] font-bold ${r.status === "pret" ? "bg-green-50 text-green-700" : r.status === "echec" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"}`}>
                    {RAPPORT_STATUT_LABEL[r.status] ?? r.status}
                  </span>
                </div>
              ))}
              {!rapports.isLoading && (rapports.data ?? []).length === 0 && (
                <p className="text-xs text-slate-400">Aucun rapport demandé pour le moment.</p>
              )}
            </div>
            <p className="mt-4 text-[10px] text-slate-400 italic">Vos rapports sont aussi disponibles dans : Messagerie interne, Centre documents {'>'} Véhicules {'>'} Historiques.</p>
          </div>
        )}
        {tab === "services" && (
          <div>
            <h2 className="text-lg font-bold text-slate-900">Tous les services MKA.P-MS</h2>
            <p className="mt-1 text-sm text-slate-500">Accédez directement aux services disponibles pour votre compte.</p><label className="mt-3 flex items-center gap-2 rounded-xl border border-slate-200 p-2"><SearchIcon size={16}/><input aria-label="Rechercher un service" value={serviceQuery} onChange={e=>setServiceQuery(e.target.value)} placeholder="Rechercher un service…" className="min-w-0 flex-1 text-sm outline-none"/></label>
            <div className="mt-3 grid gap-2 md:grid-cols-2 lg:grid-cols-3">
              {ALL_SERVICES.filter(s=>canSeeHubService(user.role,s.to)&&matchesHubSearch(serviceQuery,s.label,s.desc)).map((s) => (
                <Link key={s.to} to={s.to} className="group flex min-w-0 items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 text-left transition hover:border-[#D4AF37]">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[#edf4f8] text-lg">{s.emoji}</span><span className="min-w-0 flex-1"><h3 className="break-words text-xs font-bold text-[#111]">{s.label}</h3><p className="mt-1 text-[11px] text-slate-500 leading-tight">{s.desc}</p></span><ChevronLeft size={15} className="shrink-0 rotate-180"/>
                </Link>
              ))}
              {/* Bloc Publicités — dans la grille comme les autres */}
              {canSeeTab("publicites") && (
                <button onClick={() => { setActiveGroup("annonces"); selectItem("publicites"); }} className="group flex flex-col items-center gap-2 rounded-xl border-2 border-[#D4AF37]/40 bg-[#FFFDF5] p-4 text-center transition hover:border-[#D4AF37] hover:shadow-md">
                  <span className="text-3xl">📢</span>
                  <h3 className="text-xs font-bold text-[#111]">Publicités</h3>
                  <p className="text-[10px] text-slate-500 leading-tight">Emplacements & tarifs pub</p>
                </button>
              )}
            </div>
          </div>
        )}
        {tab === "profil" && <ProfilForm />}
        {tab === "wallet" && <WalletTab />}
        {tab === "notes" && <AppFeedbackSection />}
        {tab === "version" && <VersionSection />}
        </div>
      </div>
      )}

      {/* ── Modal Supprimer annonce (avec questionnaire) ── */}
      {deleteAnnonceId && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50" onClick={() => setDeleteAnnonceId(null)}>
          <div className="w-full max-w-md rounded-t-2xl sm:rounded-2xl bg-white p-5 max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-[#111]">Supprimer l'annonce</h2>
              <button onClick={() => setDeleteAnnonceId(null)} className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center"><X size={16} /></button>
            </div>
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 mb-4">
              <p className="text-xs text-amber-700">Supprimer l'annonce entraine la fin de sa publication sur MKA.P-MS et ses partenaires.</p>
            </div>
            <p className="text-sm font-semibold text-slate-700 mb-3">Pourquoi souhaitez-vous supprimer votre annonce ?</p>
            <div className="space-y-2">
              {[
                { value: "vendu_mkapms", label: "J'ai vendu mon véhicule sur MKA.P-MS" },
                { value: "vendu_ailleurs", label: "J'ai vendu mon véhicule sur un autre site" },
                { value: "plus_disponible", label: "Le véhicule n'est plus disponible" },
                { value: "autre", label: "Autre raison" },
              ].map((opt) => (
                <label key={opt.value} className="flex items-center gap-3 p-2.5 rounded-lg cursor-pointer hover:bg-slate-50 transition">
                  <input type="radio" name="delete-reason" value={opt.value} checked={deleteReason === opt.value} onChange={() => setDeleteReason(opt.value)} className="accent-red-600" />
                  <span className="text-sm text-slate-700">{opt.label}</span>
                </label>
              ))}
            </div>
            <div className="flex gap-2 mt-5">
              <button onClick={() => setDeleteAnnonceId(null)} className="flex-1 rounded-xl border border-slate-200 py-3 text-sm font-semibold text-slate-600 active:scale-[0.98] transition">
                Annuler
              </button>
              <button onClick={() => removeMut.mutate({ id: deleteAnnonceId, reason: deleteReason || undefined })} disabled={removeMut.isPending} className="flex-1 rounded-xl bg-red-600 py-3 text-sm font-bold text-white active:scale-[0.98] transition disabled:opacity-50">
                {removeMut.isPending ? "Suppression..." : "Supprimer"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal : choix du type de véhicule avant le dépôt d'annonce ── */}
      {showDepositChooser && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50" onClick={() => setShowDepositChooser(false)}>
          <div className="w-full max-w-md rounded-t-2xl sm:rounded-2xl bg-white p-5 max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-lg font-bold text-[#111]">Que voulez-vous déposer ?</h2>
              <button onClick={() => setShowDepositChooser(false)} className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center"><X size={16} /></button>
            </div>
            <p className="text-xs text-slate-500 mb-4">Choisissez d'abord le type de véhicule.</p>
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: "Voiture", icon: Car, to: "/vendre?depot=1&famille=auto" },
                { label: "Moto / Scooter", icon: Bike, to: "/vendre?depot=1&famille=moto" },
                { label: "Utilitaire", icon: Bus, to: "/vendre?depot=1&famille=auto&categorie=utilitaires" },
                { label: "Camion", icon: Truck, to: "/vendre?depot=1&famille=auto&categorie=camions" },
              ].map((v) => (
                <button
                  key={v.label}
                  onClick={() => { setShowDepositChooser(false); navigate(v.to); }}
                  className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 bg-white p-4 text-center transition hover:border-[#D4AF37] hover:shadow-md active:scale-95"
                >
                  <span className="grid h-11 w-11 place-items-center rounded-full bg-[#D4AF37]/10 text-[#D4AF37]"><v.icon size={22} /></span>
                  <span className="text-sm font-bold text-[#111]">{v.label}</span>
                </button>
              ))}
            </div>

            {/* Location — un particulier ne peut PAS déposer une annonce de location, mais peut louer */}
            <div className="mt-4 border-t border-slate-100 pt-4">
              <p className="text-xs font-semibold text-slate-500 mb-2">Location</p>
              {isPro(user.role) || isAdmin(user.role) ? (
                <button
                  onClick={() => { setShowDepositChooser(false); navigate("/vendre?depot=1&type=location"); }}
                  className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-left transition hover:border-[#D4AF37] hover:shadow-md active:scale-[0.99]"
                >
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-[#D4AF37]/10 text-[#D4AF37]"><KeyRound size={20} /></span>
                  <span className="flex-1"><span className="block text-sm font-bold text-[#111]">Mettre un véhicule en location</span><span className="block text-[11px] text-slate-500">Réservé aux comptes professionnels</span></span>
                </button>
              ) : (
                <button
                  onClick={() => { setShowDepositChooser(false); navigate("/louer"); }}
                  className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-left transition hover:border-[#D4AF37] hover:shadow-md active:scale-[0.99]"
                >
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-[#D4AF37]/10 text-[#D4AF37]"><KeyRound size={20} /></span>
                  <span className="flex-1"><span className="block text-sm font-bold text-[#111]">Louer un véhicule</span><span className="block text-[11px] text-slate-500">Le dépôt en location est réservé aux pros — vous pouvez louer un véhicule.</span></span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {reservationDetailId !== null && (
        <ReservationDetailModal id={reservationDetailId} onClose={() => setReservationDetailId(null)} />
      )}
    </div>
  );
}

// ─── Fiche détaillée d'une réservation ────────────────────────────────────────
function ReservationDetailModal({ id, onClose }: { id: number; onClose: () => void }) {
  const { format: formatPrice } = useCurrency();
  const navigate = useNavigate();
  const detail = trpc.reservations.detail.useQuery({ id });
  const d = detail.data;
  const booking = d?.booking;
  const annonce = d?.annonce;
  const payments = d?.payments ?? [];
  const st = booking ? BOOKING_STATUS[booking.status] ?? { label: booking.status, cls: "bg-slate-100 text-slate-600" } : null;
  const [erreurAcompte, setErreurAcompte] = useState<string | null>(null);
  /**
   * « Régler l'acompte » ouvrait le portefeuille professionnel, qui n'encaisse
   * aucune carte. Le bouton reprend désormais CETTE réservation et ouvre son
   * paiement réel (page carte du prestataire, ou parcours de repli).
   */
  const payCaution = trpc.reservations.payCaution.useMutation({
    onSuccess: (r) => {
      if (!r.url) return;
      if (r.url.startsWith("http")) window.location.href = r.url;
      else { onClose(); navigate(r.url); }
    },
    onError: (e) => setErreurAcompte(e.message),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50" onClick={onClose}>
      <div className="w-full max-w-lg rounded-t-2xl sm:rounded-2xl bg-white p-5 max-h-[88vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#111]">Réservation #{id}</h2>
          <button onClick={onClose} className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center"><X size={16} /></button>
        </div>

        {detail.isLoading && <p className="py-8 text-center text-sm text-slate-400">Chargement…</p>}
        {detail.isError && <p className="py-8 text-center text-sm text-red-500">Réservation introuvable.</p>}

        {booking && (
          <div className="mt-3 space-y-4">
            {st && (
              <span className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${st.cls}`}>{st.label}</span>
            )}

            {/* Véhicule / produit réservé */}
            <div className="rounded-xl border border-slate-200 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Véhicule réservé</p>
              {annonce ? (
                <>
                  <p className="mt-1 font-bold text-slate-900">{annonce.titre}</p>
                  <p className="text-sm text-gold-dark">{annonce.prix ? formatPrice(Number(annonce.prix)) : "—"}</p>
                  <button
                    onClick={() => { onClose(); navigate(getAnnonceUrl(annonce.id, (annonce as any).categorieAnnonce, (annonce as any).vendeurType)); }}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#D4AF37] hover:underline"
                  >
                    <Info size={12} /> Ouvrir la fiche du véhicule
                  </button>
                </>
              ) : (
                <p className="mt-1 text-sm text-slate-500">Véhicule #{booking.vehicleId} (annonce indisponible)</p>
              )}
            </div>

            {/* Acompte / caution */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-200 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Acompte</p>
                <p className="mt-1 font-bold text-slate-900">
                  {booking.cautionAmount ? formatPrice(Number(booking.cautionAmount)) : "—"}
                </p>
                <p className="text-[11px] text-slate-500">{CAUTION_STATUS[booking.cautionStatus] ?? booking.cautionStatus}</p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Type</p>
                <p className="mt-1 font-bold capitalize text-slate-900">{booking.type}</p>
                <p className="text-[11px] text-slate-500">{new Date(booking.createdAt).toLocaleDateString("fr-FR")}</p>
              </div>
            </div>

            {booking.message && (
              <div className="rounded-xl border border-slate-200 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Message</p>
                <p className="mt-1 text-sm text-slate-700">{booking.message}</p>
              </div>
            )}
            {booking.rejectionReason && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-red-500">Motif de refus</p>
                <p className="mt-1 text-sm text-red-700">{booking.rejectionReason}</p>
              </div>
            )}

            {/* Paiements associés */}
            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Paiements liés</p>
              {payments.length === 0 && <p className="text-sm text-slate-500">Aucun paiement enregistré.</p>}
              <div className="space-y-2">
                {payments.map((p) => {
                  const ps = PAYMENT_STATUS[p.status] ?? { label: p.status, cls: "bg-slate-100 text-slate-600" };
                  return (
                    <div key={p.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-sm">
                      <div>
                        <p className="font-semibold text-slate-800 capitalize">{p.type}</p>
                        <p className="text-[11px] text-slate-400">{new Date(p.createdAt).toLocaleString("fr-FR")}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-slate-900">{formatPrice(Number(p.amount))} {p.currency}</p>
                        <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${ps.cls}`}>{ps.label}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Actions selon l'état */}
            <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
              {booking.cautionStatus === "pending" && (
                <button
                  onClick={() => payCaution.mutate({ bookingId: id })}
                  disabled={payCaution.isPending}
                  className="btn-gold flex-1 !text-sm disabled:opacity-50"
                >
                  {payCaution.isPending ? "Ouverture du paiement…" : "Régler l'acompte"}
                </button>
              )}
              <button onClick={() => { onClose(); navigate("/aide"); }} className="btn-outline flex-1 !text-sm">
                Contacter le support
              </button>
            </div>
            {erreurAcompte && <p className="text-xs font-semibold text-red-600">{erreurAcompte}</p>}
          </div>
        )}
      </div>
    </div>
  );
}

function ProfilForm() {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();
  const u = user as Record<string, unknown> | null;
  const isProfessionnel = user?.accountType === "professionnel" || (user as any)?.accountType === "pro";
  const [form, setForm] = useState({
    firstName: (u?.firstName as string) || (user?.name?.split(" ")[0] ?? ""),
    lastName: (u?.lastName as string) || (user?.name?.split(" ").slice(1).join(" ") ?? ""),
    name: user?.name || "",
    phone: (u?.phone as string) || "",
    addressLine: (u?.addressLine as string) || "",
    postalCode: (u?.postalCode as string) || "",
    city: (u?.city as string) || "",
    country: (u?.country as string) || "",
    companyName: user?.companyName || "",
    companySiret: (u?.companySiret as string) || "",
    companySiren: (u?.companySiren as string) || "",
    hasVat: !!(u?.hasVat as boolean),
    vatNumber: (u?.vatNumber as string) || "",
    avatarUrl: (u?.avatarUrl as string) || "",
    logoUrl: (u?.logoUrl as string) || "",
  });
  const update = trpc.auth.updateProfile.useMutation({ onSuccess: (u2) => setUser(u2 as any) });

  function save() {
    const fullName = [form.firstName, form.lastName].filter(Boolean).join(" ").trim();
    update.mutate({
      firstName: form.firstName,
      lastName: form.lastName,
      name: fullName || form.name,
      phone: form.phone,
      addressLine: form.addressLine,
      postalCode: form.postalCode,
      city: form.city,
      country: form.country,
      companyName: form.companyName,
      companySiret: form.companySiret,
      companySiren: form.companySiren,
      hasVat: form.hasVat,
      vatNumber: form.hasVat ? form.vatNumber : "",
      avatarUrl: !isProfessionnel ? form.avatarUrl : undefined,
      logoUrl: isProfessionnel ? form.logoUrl : undefined,
    } as any);
  }

  return (
    <div className="card w-full max-w-2xl space-y-4 p-3 md:p-5">
      {/* ── Photo de profil / Logo ── */}
      {!isProfessionnel ? (
        <div>
          <p className="label mb-2">Photo de profil</p>
          <FileUpload
            label="Changer la photo de profil"
            accept="image/*"
            multiple={false}
            maxFiles={1}
            onUploaded={(files) => {
              if (files.length > 0) setForm((f) => ({ ...f, avatarUrl: files[0].url }));
            }}
          />
          {form.avatarUrl && (
            <div className="mt-2 flex items-center gap-3">
              <img src={form.avatarUrl} alt="Photo profil" className="h-14 w-14 rounded-full object-cover border-2 border-[#D4AF37]" />
              <button onClick={() => setForm((f) => ({ ...f, avatarUrl: "" }))} className="text-xs text-red-500 hover:underline">Supprimer</button>
            </div>
          )}
        </div>
      ) : (
        <div>
          <p className="label mb-2">Logo de l'entreprise</p>
          <FileUpload
            label="Uploader le logo (PNG, JPG)"
            accept="image/*"
            multiple={false}
            maxFiles={1}
            onUploaded={(files) => {
              if (files.length > 0) setForm((f) => ({ ...f, logoUrl: files[0].url }));
            }}
          />
          {form.logoUrl && (
            <div className="mt-2 flex items-center gap-3">
              <img src={form.logoUrl} alt="Logo entreprise" className="h-14 w-14 rounded-xl object-contain border border-slate-200 bg-white p-1" />
              <button onClick={() => setForm((f) => ({ ...f, logoUrl: "" }))} className="text-xs text-red-500 hover:underline">Supprimer</button>
            </div>
          )}
        </div>
      )}

      {/* ── Identité ── */}
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label">Prénom</label><input className="input" value={form.firstName} onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))} /></div>
        <div><label className="label">Nom</label><input className="input" value={form.lastName} onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))} /></div>
      </div>
      <div><label className="label">Téléphone</label><input className="input" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} /></div>

      {/* ── Adresse ── */}
      <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4 space-y-3">
        <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Adresse</p>
        <div><label className="label">Rue / Numéro</label><input className="input" value={form.addressLine} onChange={(e) => setForm((f) => ({ ...f, addressLine: e.target.value }))} placeholder="12 rue de la Paix" /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Code postal</label><input className="input" value={form.postalCode} onChange={(e) => setForm((f) => ({ ...f, postalCode: e.target.value }))} placeholder="75001" /></div>
          <div><label className="label">Ville</label><input className="input" value={form.city} onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))} /></div>
        </div>
        <div><label className="label">Pays</label><input className="input" value={form.country} onChange={(e) => setForm((f) => ({ ...f, country: e.target.value }))} placeholder="France" /></div>
      </div>

      {/* ── Informations pro ── */}
      {isProfessionnel && (
        <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4 space-y-3">
          <p className="text-xs font-bold text-indigo-500 uppercase tracking-wider">Informations professionnelles</p>
          <div><label className="label">Raison sociale</label><input className="input" value={form.companyName} onChange={(e) => setForm((f) => ({ ...f, companyName: e.target.value }))} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">SIREN</label><input className="input" value={form.companySiren} onChange={(e) => setForm((f) => ({ ...f, companySiren: e.target.value }))} placeholder="123 456 789" maxLength={9} /></div>
            <div><label className="label">SIRET</label><input className="input" value={form.companySiret} onChange={(e) => setForm((f) => ({ ...f, companySiret: e.target.value }))} placeholder="123 456 789 00012" maxLength={14} /></div>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="hasVat"
              checked={form.hasVat}
              onChange={(e) => setForm((f) => ({ ...f, hasVat: e.target.checked }))}
              className="h-4 w-4 rounded border-slate-300 accent-indigo-600"
            />
            <label htmlFor="hasVat" className="text-sm font-medium text-slate-700 cursor-pointer">Assujetti à la TVA</label>
          </div>
          {form.hasVat && (
            <div>
              <label className="label">Numéro de TVA intracommunautaire</label>
              <input className="input" value={form.vatNumber} onChange={(e) => setForm((f) => ({ ...f, vatNumber: e.target.value }))} placeholder="FR12 123456789" />
            </div>
          )}
        </div>
      )}

      {/* ── Email (lecture seule) ── */}
      <div>
        <label className="label">Email</label>
        <input className="input bg-slate-50 text-slate-500" value={user?.email || ""} readOnly disabled />
        <p className="mt-1 text-[11px] text-slate-400">Pour modifier votre email, contactez le support.</p>
      </div>

      {/* ── Actions ── */}
      <button className="btn-primary w-full" disabled={update.isPending} onClick={save}>
        {update.isPending ? "Enregistrement…" : "Modifier mes informations"}
      </button>
      {update.isSuccess && <p className="text-sm text-green-600">Profil mis à jour avec succès.</p>}
      {update.isError && <p className="text-sm text-red-500">{(update.error as any)?.message || "Erreur lors de la mise à jour."}</p>}

      <div className="border-t border-slate-100 pt-4 space-y-2">
        <Link
          to="/parametres"
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
        >
          <Settings size={15} /> Paramètres du compte
        </Link>
        <button
          onClick={() => { logout(); navigate("/"); }}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 py-3 text-sm font-bold text-red-600 transition hover:bg-red-100 active:scale-[0.99]"
        >
          <LogOut size={16} /> Déconnexion
        </button>
      </div>
    </div>
  );
}

function NotifPrefs() {
  const prefs = trpc.notificationOs.preferences.me.useQuery();
  const utils = trpc.useUtils();
  const update = trpc.notificationOs.preferences.update.useMutation({
    onSuccess: () => utils.notificationOs.preferences.me.invalidate(),
  });
  const p = prefs.data;
  const rows: { key: "emailEnabled" | "smsEnabled" | "pushEnabled" | "inappEnabled"; label: string; desc: string }[] = [
    { key: "inappEnabled", label: "Sur la plateforme", desc: "Notifications dans votre centre de notifications" },
    { key: "pushEnabled", label: "Notifications push", desc: "Sur l'écran d'accueil, même sans ouvrir l'application" },
    { key: "emailEnabled", label: "Par email", desc: "Recevoir un email pour les événements importants" },
    { key: "smsEnabled", label: "Par SMS", desc: "Recevoir un SMS (selon disponibilité)" },
  ];
  return (
    <div className="rounded-2xl bg-white border border-[#E5E7EB] p-5">
      <p className="text-sm font-bold text-[#111]">Préférences de notification</p>
      <p className="mt-0.5 text-xs text-slate-500">Choisissez comment vous souhaitez être prévenu.</p>
      {prefs.isLoading && <p className="mt-3 text-sm text-slate-400">Chargement…</p>}
      {p && (
        <div className="mt-3 divide-y divide-slate-100">
          {rows.map((r) => {
            const checked = Boolean((p as Record<string, unknown>)[r.key]);
            return (
              <label key={r.key} className="flex cursor-pointer items-center gap-3 py-3">
                <div className="flex-1">
                  <p className="text-sm font-semibold text-slate-800">{r.label}</p>
                  <p className="text-[11px] text-slate-500">{r.desc}</p>
                </div>
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={update.isPending}
                  onChange={(e) => update.mutate({ [r.key]: e.target.checked } as Record<string, boolean>)}
                  className="h-5 w-5 accent-[#D4AF37]"
                />
              </label>
            );
          })}

          {/* Résumé (digest) : regrouper les notifications */}
          <label className="flex cursor-pointer items-center gap-3 py-3">
            <div className="flex-1">
              <p className="text-sm font-semibold text-slate-800">Résumé groupé</p>
              <p className="text-[11px] text-slate-500">Recevoir un récapitulatif plutôt que chaque notification</p>
            </div>
            <input
              type="checkbox"
              checked={Boolean(p.digestEnabled)}
              disabled={update.isPending}
              onChange={(e) => update.mutate({ digestEnabled: e.target.checked })}
              className="h-5 w-5 accent-[#D4AF37]"
            />
          </label>
          {p.digestEnabled && (
            <div className="flex items-center justify-between gap-3 py-3">
              <p className="text-sm font-semibold text-slate-800">Fréquence du résumé</p>
              <select
                value={p.digestFrequency ?? "daily"}
                disabled={update.isPending}
                onChange={(e) => update.mutate({ digestFrequency: e.target.value as "realtime" | "daily" | "weekly" })}
                className="input h-9 w-40"
              >
                <option value="realtime">Temps réel</option>
                <option value="daily">Quotidien</option>
                <option value="weekly">Hebdomadaire</option>
              </select>
            </div>
          )}

          {/* Heures silencieuses : pas de notification pendant cette plage */}
          <div className="flex items-center justify-between gap-3 py-3">
            <div className="flex-1">
              <p className="text-sm font-semibold text-slate-800">Heures silencieuses</p>
              <p className="text-[11px] text-slate-500">Aucune notification poussée pendant cette plage</p>
            </div>
            <div className="flex items-center gap-1">
              <select
                value={p.quietHoursFrom ?? ""}
                disabled={update.isPending}
                onChange={(e) => update.mutate({ quietHoursFrom: e.target.value === "" ? null : Number(e.target.value) })}
                className="input h-9 w-20"
              >
                <option value="">—</option>
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h}>{String(h).padStart(2, "0")}h</option>
                ))}
              </select>
              <span className="text-slate-400">à</span>
              <select
                value={p.quietHoursTo ?? ""}
                disabled={update.isPending}
                onChange={(e) => update.mutate({ quietHoursTo: e.target.value === "" ? null : Number(e.target.value) })}
                className="input h-9 w-20"
              >
                <option value="">—</option>
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h}>{String(h).padStart(2, "0")}h</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Noter l'application / un service / un client ─────────────────────────────
type FeedbackTargetType = "application" | "service" | "client";

const FEEDBACK_TARGETS: { value: FeedbackTargetType; label: string; hint: string }[] = [
  { value: "application", label: "L'application", hint: "Notez la plateforme et ses fonctionnalités." },
  { value: "service", label: "Un service", hint: "Notez un service que vous avez utilisé." },
  { value: "client", label: "Un client / vendeur", hint: "Notez une personne avec qui vous avez échangé." },
];

// Critères de qualité proposés selon la cible (stockés dans targetRef, sans nouvelle table).
const FEEDBACK_ASPECTS: Record<FeedbackTargetType, string[]> = {
  application: [
    "Expérience générale",
    "Facilité d'utilisation",
    "Rapidité",
    "Design & clarté",
    "Fiabilité",
    "Recherche & filtres",
    "Messagerie",
    "Notifications",
    "Paiement",
    "Support / aide",
  ],
  service: [
    "Achat de véhicule",
    "Location",
    "Garage / entretien",
    "Carrosserie",
    "Pièces détachées",
    "Contrôle technique",
    "Démarches administratives",
    "Dépannage / remorquage",
    "Livraison / transport",
    "Import / export",
  ],
  client: [
    "Sérieux",
    "Communication",
    "Ponctualité",
    "Honnêteté",
    "Respect des engagements",
    "Qualité du véhicule / bien",
    "Paiement",
  ],
};

function AppFeedbackSection() {
  const utils = trpc.useUtils();
  const mine = trpc.appFeedback.mine.useQuery(undefined);
  const create = trpc.appFeedback.create.useMutation({
    onSuccess: () => {
      utils.appFeedback.mine.invalidate();
      setForm((f) => ({ ...f, aspect: "", targetLabel: "", rating: 5, comment: "" }));
    },
  });
  const [form, setForm] = useState<{
    targetType: FeedbackTargetType;
    aspect: string;
    targetLabel: string;
    rating: number;
    comment: string;
  }>({ targetType: "application", aspect: "", targetLabel: "", rating: 5, comment: "" });

  const activeTarget = FEEDBACK_TARGETS.find((t) => t.value === form.targetType);
  const aspects = FEEDBACK_ASPECTS[form.targetType];

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <p className="text-sm font-bold text-[#111] flex items-center gap-2">
        <Star size={16} className="text-[#D4AF37]" /> Noter l'application &amp; nos services
      </p>
      <p className="text-xs text-slate-500 mt-0.5">
        Donnez votre avis sur l'application, un service utilisé ou un client / vendeur. Choisissez un critère puis mettez une note.
      </p>

      <div className="mt-3 space-y-3">
        <div className="flex flex-wrap gap-2">
          {FEEDBACK_TARGETS.map((t) => (
            <button
              key={t.value}
              onClick={() => setForm((f) => ({ ...f, targetType: t.value, aspect: "", targetLabel: "" }))}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${form.targetType === t.value ? "bg-[#D4AF37] text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        {activeTarget && <p className="text-[11px] text-slate-400 -mt-1">{activeTarget.hint}</p>}

        {/* Critères de qualité — plusieurs choix possibles selon la cible */}
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-1.5">Critère à noter</p>
          <div className="flex flex-wrap gap-2">
            {aspects.map((a) => (
              <button
                key={a}
                onClick={() => setForm((f) => ({ ...f, aspect: f.aspect === a ? "" : a }))}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${form.aspect === a ? "border-[#D4AF37] bg-[#FFFBEB] text-[#111]" : "border-slate-200 text-slate-500 hover:bg-slate-50"}`}
              >
                {a}
              </button>
            ))}
          </div>
        </div>

        {form.targetType !== "application" && (
          <input
            className="input"
            placeholder={form.targetType === "service" ? "Précisez (ex. nom du garage, société…)" : "Nom du client / vendeur"}
            value={form.targetLabel}
            onChange={(e) => setForm((f) => ({ ...f, targetLabel: e.target.value }))}
          />
        )}

        <div className="flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} onClick={() => setForm((f) => ({ ...f, rating: n }))} aria-label={`${n} étoile(s)`}>
              <Star size={26} className={n <= form.rating ? "fill-[#D4AF37] text-[#D4AF37]" : "text-slate-300"} />
            </button>
          ))}
        </div>

        <textarea
          className="input"
          rows={2}
          placeholder="Votre commentaire (facultatif)…"
          value={form.comment}
          onChange={(e) => setForm((f) => ({ ...f, comment: e.target.value }))}
        />

        <button
          onClick={() =>
            create.mutate({
              targetType: form.targetType,
              targetRef: form.aspect || undefined,
              targetLabel: form.targetLabel || undefined,
              rating: form.rating,
              comment: form.comment || undefined,
            })
          }
          disabled={create.isPending}
          className="btn-primary !text-sm"
        >
          {create.isPending ? "Envoi…" : "Envoyer ma note"}
        </button>
        {create.isSuccess && <p className="text-xs text-green-600">Merci ! Votre note a bien été enregistrée. Vous pouvez en ajouter d'autres.</p>}
        {create.isError && <p className="text-xs text-red-500">Impossible d'enregistrer la note. Réessayez.</p>}
      </div>

      {(mine.data?.length ?? 0) > 0 && (
        <div className="mt-4 border-t border-slate-100 pt-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-2">Mes notes</p>
          <div className="space-y-2">
            {mine.data?.slice(0, 8).map((f) => (
              <div key={f.id} className="flex items-start justify-between gap-2 text-sm">
                <div>
                  <p className="font-semibold text-slate-800">
                    {FEEDBACK_TARGETS.find((t) => t.value === f.targetType)?.label ?? f.targetType}
                    {f.targetRef ? ` · ${f.targetRef}` : ""}
                    {f.targetLabel ? ` · ${f.targetLabel}` : ""}
                  </p>
                  {f.comment && <p className="text-xs text-slate-500">{f.comment}</p>}
                </div>
                <div className="flex shrink-0">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star key={n} size={13} className={n <= f.rating ? "fill-[#D4AF37] text-[#D4AF37]" : "text-slate-200"} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Version de l'application ─────────────────────────────────────────────────
// Version réelle injectée au build (voir vite.config.ts) : version du package,
// numéro de build (nombre de commits) et empreinte du commit déployé.
const APP_BUILD_DATE = new Date(__APP_BUILD_TIME__).toLocaleDateString("fr-FR", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

async function forceReload() {
  // Nettoie les service workers + caches pour garantir la dernière version.
  try {
    if ("serviceWorker" in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {
    /* best-effort */
  }
  window.location.reload();
}

function VersionSection() {
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<"idle" | "uptodate" | "update">("idle");
  const [serverCommit, setServerCommit] = useState<string | null>(null);

  async function checkUpdate() {
    setChecking(true);
    setResult("idle");
    try {
      const res = await fetch("/api/version", { cache: "no-store" });
      const data: { version?: string; commit?: string } = await res.json();
      setServerCommit(data.commit ?? null);
      // Mise à jour disponible si le serveur tourne un commit différent du build chargé.
      const outdated = !!data.commit && !!__APP_COMMIT__ && data.commit !== __APP_COMMIT__;
      setResult(outdated ? "update" : "uptodate");
    } catch {
      setResult("idle");
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <p className="text-sm font-bold text-[#111] flex items-center gap-2">
        <RefreshCcw size={16} className="text-[#D4AF37]" /> Version & mise à jour
      </p>
      <div className="mt-2 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs text-slate-500">Version installée</p>
          <p className="text-lg font-black text-slate-900">MKA.P-MS v{__APP_VERSION__}</p>
          <p className="text-[11px] text-slate-400">
            Build {__APP_BUILD__ || "—"} · {__APP_COMMIT__ || "local"} · {APP_BUILD_DATE}
          </p>
        </div>
        <button onClick={checkUpdate} disabled={checking} className="btn-outline !text-sm inline-flex items-center gap-1.5 shrink-0">
          <RefreshCcw size={14} className={checking ? "animate-spin" : ""} />
          {checking ? "Vérification…" : "Vérifier"}
        </button>
      </div>
      {result === "uptodate" && (
        <p className="mt-2 text-xs text-green-600 flex items-center gap-1">
          <CheckCircle2 size={13} /> Votre application est à jour
          {serverCommit ? ` (${serverCommit})` : ""}.
        </p>
      )}
      {result === "update" && (
        <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 p-3">
          <p className="text-xs font-semibold text-amber-800">
            Une nouvelle version est disponible{serverCommit ? ` (${serverCommit})` : ""}.
          </p>
          <button onClick={forceReload} className="mt-2 btn-primary !text-sm">
            Mettre à jour maintenant
          </button>
        </div>
      )}
      <button
        onClick={forceReload}
        className="mt-2 block text-[11px] font-semibold text-[#D4AF37] hover:underline"
      >
        Recharger l'application maintenant
      </button>
    </div>
  );
}

// ─── Composant Wallet ─────────────────────────────────────────────────────────
function WalletTab() {
  const { user } = useAuth();
  const wallet = trpc.wallet.me.useQuery(undefined, { enabled: !!user });
  const transactions = trpc.wallet.transactions.useQuery(undefined, { enabled: !!user });
  const payoutsList = trpc.wallet.payouts.useQuery(undefined, { enabled: !!user });
  const bankAccountsList = trpc.wallet.bankAccounts.useQuery(undefined, { enabled: !!user });
  const requestPayout = trpc.wallet.requestPayout.useMutation({ onSuccess: () => { wallet.refetch(); payoutsList.refetch(); transactions.refetch(); } });
  const setFreq = trpc.wallet.setPayoutFrequency.useMutation({ onSuccess: () => wallet.refetch() });
  const addBank = trpc.wallet.addBankAccount.useMutation({ onSuccess: () => bankAccountsList.refetch() });
  const deleteBank = trpc.wallet.deleteBankAccount.useMutation({ onSuccess: () => bankAccountsList.refetch() });
  const setDefaultBank = trpc.wallet.setDefaultBankAccount.useMutation({ onSuccess: () => bankAccountsList.refetch() });

  const [view, setView] = useState<"dashboard" | "transactions" | "virements" | "banque" | "parametres">("dashboard");
  const [payoutAmount, setPayoutAmount] = useState("");
  const [bankForm, setBankForm] = useState({ titulaire: "", iban: "", bic: "", banque: "", isDefault: false });

  const w = wallet.data;
  const solde = Number(w?.soldeDisponible ?? 0);
  const attente = Number(w?.soldeAttente ?? 0);
  const bloque = Number(w?.soldeBloque ?? 0);

  const statusColors: Record<string, string> = {
    demande: "bg-amber-50 text-amber-700 border-amber-200",
    en_cours: "bg-blue-50 text-blue-700 border-blue-200",
    paye: "bg-green-50 text-green-700 border-green-200",
    echoue: "bg-red-50 text-red-700 border-red-200",
    annule: "bg-slate-50 text-slate-500 border-slate-200",
  };
  const statusLabels: Record<string, string> = {
    demande: "En attente", en_cours: "En cours", paye: "Payé", echoue: "Échoué", annule: "Annulé",
  };
  const txTypeLabels: Record<string, string> = {
    credit: "Crédit", debit: "Débit", retrait: "Virement", commission: "Commission",
    remboursement: "Remboursement", blocage: "Blocage", deblocage: "Déblocage",
  };

  if (wallet.isLoading) return <div className="py-8 text-center text-slate-400">Chargement du portefeuille…</div>;

  return (
    <div className="space-y-4">
      {/* ── En-tête ── */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black text-[#111] flex items-center gap-2">
            <Wallet size={20} className="text-[#D4AF37]" /> Portefeuille
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">Gérez vos revenus, virements et comptes bancaires</p>
        </div>
      </div>

      {/* ── Cartes solde ── */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl bg-gradient-to-br from-[#D4AF37] to-[#B8960C] p-4 text-white">
          <p className="text-[10px] font-bold uppercase opacity-80">Disponible</p>
          <p className="text-2xl font-black mt-1">{solde.toFixed(2)} €</p>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <p className="text-[10px] font-bold uppercase text-slate-500">En attente</p>
          <p className="text-xl font-black text-slate-700 mt-1">{attente.toFixed(2)} €</p>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <p className="text-[10px] font-bold uppercase text-slate-500">Bloqué</p>
          <p className="text-xl font-black text-slate-700 mt-1">{bloque.toFixed(2)} €</p>
        </div>
      </div>

      {/* ── Navigation ── */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {([
          { key: "dashboard", label: "Accueil" },
          { key: "transactions", label: "Transactions" },
          { key: "virements", label: "Virements" },
          { key: "banque", label: "Comptes bancaires" },
          { key: "parametres", label: "Paramètres" },
        ] as const).map((v) => (
          <button
            key={v.key}
            onClick={() => setView(v.key)}
            className={`shrink-0 rounded-xl px-4 py-2 text-xs font-bold transition ${view === v.key ? "bg-[#D4AF37] text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
          >
            {v.label}
          </button>
        ))}
      </div>

      {/* ── Vue Dashboard ── */}
      {view === "dashboard" && (
        <div className="space-y-4">
          {/* Virement rapide */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-sm font-bold text-[#111] mb-3">Virement rapide</p>
            <div className="flex gap-2">
              <input
                type="number"
                min="1"
                max={solde}
                step="0.01"
                placeholder="Montant (€)"
                value={payoutAmount}
                onChange={(e) => setPayoutAmount(e.target.value)}
                className="input flex-1"
              />
              <button
                onClick={() => {
                  const m = parseFloat(payoutAmount);
                  if (!m || m <= 0 || m > solde) return;
                  const defaultAccount = bankAccountsList.data?.find((b) => b.isDefault);
                  requestPayout.mutate({ montant: m, bankAccountId: defaultAccount?.id });
                  setPayoutAmount("");
                }}
                disabled={requestPayout.isPending || !payoutAmount || parseFloat(payoutAmount) > solde}
                className="btn-primary !text-sm"
              >
                {requestPayout.isPending ? "…" : "Virer"}
              </button>
            </div>
            {parseFloat(payoutAmount) > solde && <p className="text-xs text-red-500 mt-1">Solde insuffisant</p>}
          </div>

          {/* Dernières transactions */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-sm font-bold text-[#111] mb-3">Dernières transactions</p>
            {transactions.data?.slice(0, 5).map((t) => (
              <div key={t.id} className="flex items-center justify-between py-2 border-b border-slate-50 last:border-0">
                <div>
                  <p className="text-xs font-semibold text-slate-800">{txTypeLabels[t.type] || t.type}</p>
                  <p className="text-[10px] text-slate-400">{t.description || "—"}</p>
                </div>
                <p className={`text-sm font-black ${Number(t.montant) >= 0 ? "text-green-600" : "text-red-500"}`}>
                  {Number(t.montant) >= 0 ? "+" : ""}{Number(t.montant).toFixed(2)} €
                </p>
              </div>
            ))}
            {!transactions.data?.length && <p className="text-xs text-slate-400">Aucune transaction</p>}
            {(transactions.data?.length ?? 0) > 5 && (
              <button onClick={() => setView("transactions")} className="mt-2 text-xs text-[#D4AF37] font-bold hover:underline">Voir tout</button>
            )}
          </div>
        </div>
      )}

      {/* ── Vue Transactions ── */}
      {view === "transactions" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm font-bold text-[#111] mb-3">Historique des transactions</p>
          <div className="space-y-0 divide-y divide-slate-100">
            {transactions.data?.map((t) => (
              <div key={t.id} className="flex items-center justify-between py-3">
                <div>
                  <p className="text-xs font-semibold text-slate-800">{txTypeLabels[t.type] || t.type}</p>
                  <p className="text-[10px] text-slate-400">{t.description || "—"} · {new Date(t.createdAt).toLocaleDateString("fr-FR")}</p>
                  {t.reference && <p className="text-[9px] text-slate-300 font-mono">{t.reference}</p>}
                </div>
                <p className={`text-sm font-black ${Number(t.montant) >= 0 ? "text-green-600" : "text-red-500"}`}>
                  {Number(t.montant) >= 0 ? "+" : ""}{Number(t.montant).toFixed(2)} €
                </p>
              </div>
            ))}
            {!transactions.data?.length && <p className="text-xs text-slate-400 py-4 text-center">Aucune transaction</p>}
          </div>
        </div>
      )}

      {/* ── Vue Virements ── */}
      {view === "virements" && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-sm font-bold text-[#111] mb-3">Demander un virement</p>
            <div className="flex gap-2">
              <input
                type="number"
                min="1"
                max={solde}
                step="0.01"
                placeholder={`Montant max : ${solde.toFixed(2)} €`}
                value={payoutAmount}
                onChange={(e) => setPayoutAmount(e.target.value)}
                className="input flex-1"
              />
              <button
                onClick={() => {
                  const m = parseFloat(payoutAmount);
                  if (!m || m <= 0 || m > solde) return;
                  const defaultAccount = bankAccountsList.data?.find((b) => b.isDefault);
                  requestPayout.mutate({ montant: m, bankAccountId: defaultAccount?.id });
                  setPayoutAmount("");
                }}
                disabled={requestPayout.isPending || !payoutAmount || parseFloat(payoutAmount) > solde}
                className="btn-primary !text-sm"
              >
                {requestPayout.isPending ? "Envoi…" : "Virer"}
              </button>
            </div>
            {bankAccountsList.data?.find((b) => b.isDefault) ? (
              <p className="text-[10px] text-slate-400 mt-1">Vers : {bankAccountsList.data?.find((b) => b.isDefault)?.iban}</p>
            ) : (
              <p className="text-[10px] text-amber-600 mt-1">Ajoutez un compte bancaire pour recevoir vos virements</p>
            )}
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-sm font-bold text-[#111] mb-3">Historique des virements</p>
            <div className="space-y-0 divide-y divide-slate-100">
              {payoutsList.data?.map((p) => (
                <div key={p.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-800">{Number(p.montant).toFixed(2)} €</p>
                    <p className="text-[10px] text-slate-400">{new Date(p.createdAt).toLocaleDateString("fr-FR")}</p>
                  </div>
                  <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${statusColors[p.status] || "bg-slate-50 text-slate-500"}`}>
                    {statusLabels[p.status] || p.status}
                  </span>
                </div>
              ))}
              {!payoutsList.data?.length && <p className="text-xs text-slate-400 py-4 text-center">Aucun virement</p>}
            </div>
          </div>
        </div>
      )}

      {/* ── Vue Comptes bancaires ── */}
      {view === "banque" && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-sm font-bold text-[#111] mb-3">Mes comptes bancaires</p>
            <div className="space-y-2">
              {bankAccountsList.data?.map((b) => (
                <div key={b.id} className={`flex items-center justify-between rounded-xl border p-3 ${b.isDefault ? "border-[#D4AF37] bg-[#FFFDF5]" : "border-slate-200"}`}>
                  <div>
                    <p className="text-xs font-bold text-slate-800">{b.titulaire}</p>
                    <p className="text-[10px] text-slate-500 font-mono">{b.iban}</p>
                    {b.banque && <p className="text-[10px] text-slate-400">{b.banque}</p>}
                    {b.isDefault && <span className="text-[9px] font-bold text-[#D4AF37]">Compte par défaut</span>}
                  </div>
                  <div className="flex gap-2">
                    {!b.isDefault && (
                      <button onClick={() => setDefaultBank.mutate({ id: b.id })} className="text-[10px] text-[#D4AF37] font-bold hover:underline">Défaut</button>
                    )}
                    <button onClick={() => deleteBank.mutate({ id: b.id })} className="text-[10px] text-red-500 font-bold hover:underline">Suppr.</button>
                  </div>
                </div>
              ))}
              {!bankAccountsList.data?.length && <p className="text-xs text-slate-400">Aucun compte bancaire enregistré</p>}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-sm font-bold text-[#111] mb-3">Ajouter un compte bancaire</p>
            <div className="space-y-3">
              <div><label className="label">Titulaire du compte</label><input className="input" value={bankForm.titulaire} onChange={(e) => setBankForm((f) => ({ ...f, titulaire: e.target.value }))} placeholder="Prénom Nom ou Raison sociale" /></div>
              <div><label className="label">IBAN</label><input className="input font-mono" value={bankForm.iban} onChange={(e) => setBankForm((f) => ({ ...f, iban: e.target.value }))} placeholder="FR76 3000 1007 9412 3456 7890 185" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label">BIC / SWIFT</label><input className="input" value={bankForm.bic} onChange={(e) => setBankForm((f) => ({ ...f, bic: e.target.value }))} placeholder="BNPAFRPP" /></div>
                <div><label className="label">Banque</label><input className="input" value={bankForm.banque} onChange={(e) => setBankForm((f) => ({ ...f, banque: e.target.value }))} placeholder="BNP Paribas" /></div>
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={bankForm.isDefault} onChange={(e) => setBankForm((f) => ({ ...f, isDefault: e.target.checked }))} className="h-4 w-4 accent-[#D4AF37]" />
                <span className="text-sm text-slate-700">Définir comme compte par défaut</span>
              </label>
              <button
                onClick={() => {
                  if (!bankForm.titulaire || !bankForm.iban) return;
                  addBank.mutate(bankForm);
                  setBankForm({ titulaire: "", iban: "", bic: "", banque: "", isDefault: false });
                }}
                disabled={addBank.isPending || !bankForm.titulaire || !bankForm.iban}
                className="btn-primary w-full"
              >
                {addBank.isPending ? "Ajout…" : "Ajouter ce compte"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Vue Paramètres virement ── */}
      {view === "parametres" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
          <p className="text-sm font-bold text-[#111]">Fréquence de virement automatique</p>
          <p className="text-xs text-slate-500">Choisissez quand vos revenus disponibles sont virés automatiquement sur votre compte bancaire.</p>
          <div className="grid grid-cols-3 gap-3">
            {(["manuel", "hebdomadaire", "mensuel"] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFreq.mutate({ frequency: f })}
                className={`rounded-xl border p-3 text-xs font-bold transition ${w?.payoutFrequency === f ? "border-[#D4AF37] bg-[#FFFDF5] text-[#D4AF37]" : "border-slate-200 text-slate-600 hover:border-[#D4AF37]"}`}
              >
                {f === "manuel" ? "Manuel" : f === "hebdomadaire" ? "Hebdomadaire" : "Mensuel"}
              </button>
            ))}
          </div>
          {w?.payoutFrequency !== "manuel" && w?.nextPayoutDate && (
            <p className="text-xs text-slate-500">Prochain virement : <span className="font-bold text-slate-700">{new Date(w.nextPayoutDate).toLocaleDateString("fr-FR")}</span></p>
          )}
          <div className="rounded-xl bg-slate-50 border border-slate-100 p-4 space-y-2">
            <p className="text-xs font-bold text-slate-600">Récapitulatif</p>
            <div className="flex justify-between text-xs text-slate-500"><span>Total encaissé</span><span className="font-bold text-slate-800">{Number(w?.totalEncaisse ?? 0).toFixed(2)} €</span></div>
            <div className="flex justify-between text-xs text-slate-500"><span>Total viré</span><span className="font-bold text-slate-800">{Number(w?.totalVire ?? 0).toFixed(2)} €</span></div>
            <div className="flex justify-between text-xs text-slate-500 border-t border-slate-200 pt-2"><span>Solde disponible</span><span className="font-black text-[#D4AF37]">{solde.toFixed(2)} €</span></div>
          </div>
        </div>
      )}
    </div>
  );
}
