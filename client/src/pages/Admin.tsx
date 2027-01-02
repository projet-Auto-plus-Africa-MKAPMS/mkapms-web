import NativeSessionStatus from "../components/NativeSessionStatus";
import NativeAppLogout from "../components/NativeAppLogout";
import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ADMIN_KPI_LINKS } from "@shared/admin-kpi";
import AdminKpiRegister from "../components/admin/AdminKpiRegister";
import { getAnnonceUrl } from "../lib/annonceUrl";
import { trpc } from "../lib/trpc";
import { getToken, useAuth } from "../lib/auth";
import { isCommandPresentation, commandAuthLink } from "../lib/appVariant";
import { useScopedRead } from "../lib/useScopedRead";
import { isAdmin, isDirection, isPositionExterne, POSITIONS_ATTRIBUABLES, STAFF_LABELS, ROLE_LABELS, type PositionAttribuable, type StaffPosition } from "@shared/roles";
import { Eye, Pencil, Trash2, Pause, Play, ChevronDown, ChevronUp, X, Facebook, Instagram, Youtube, Linkedin, Users, Car, Wrench, FileText, Wallet, CreditCard, CalendarDays, BadgeCheck, Shield, CircleAlert } from "lucide-react";
import { DashboardHero, DashboardTabs, DashboardMetricsHeader, DashboardSectionNavigation, useAdminSectionItems, MetricTile, type AdminDashboardTab, type DashboardTone } from "../components/admin/AdminDashboardUI";
import CommandDemo from "./CommandDemo";
import HomeAdAdministration from "../components/HomeAdAdministration";
import RepriseQueue from "../components/admin/RepriseQueue";
import ReviewProvisioning from "../components/admin/ReviewProvisioning";
import { HOME_AD_PLACEMENTS, matchesHomeAdPlacement, safeBannerUrl } from "@shared/home-ad-placements";

/* Icône TikTok (absente de lucide-react) — même tracé que client/src/pages/Home.tsx::TikTokIcon. */
function TikTokIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M16.5 3c.3 2 1.5 3.6 3.5 3.9v2.6c-1.2.1-2.4-.2-3.5-.8v5.9c0 3.2-2.6 5.4-5.5 5.4S5.5 17.8 5.5 14.9 8 9.6 10.9 9.9v2.7c-.4-.1-.8-.2-1.2-.1-1.2.1-2.1 1.1-2 2.3.1 1.2 1.1 2.1 2.3 2 1.2-.1 2-1 2-2.2V3h2.5z" />
    </svg>
  );
}

/** Icône par famille de canal social configurée côté PDG (même mapping que Home.tsx — aucune marque codée en dur ailleurs). */
const ICONE_RESEAU_ADMIN: Record<string, React.ElementType> = {
  video_court: TikTokIcon,
  video_long: Youtube,
  photo: Instagram,
  general: Facebook,
  pro: Linkedin,
};

/** Adresse publique du compte (pied de page du site). Vide = icône masquée côté public, jamais un lien mort. */
function ChampCompteReseau({ valeur, desactive, onEnregistrer }: { valeur: string; desactive: boolean; onEnregistrer: (url: string) => void }) {
  const [saisie, setSaisie] = useState(valeur);
  return (
    <div className="mt-2 flex gap-1.5">
      <input
        value={saisie}
        onChange={(e) => setSaisie(e.target.value)}
        placeholder="https://…"
        className="input flex-1 !text-xs"
      />
      <button
        disabled={desactive || saisie === valeur}
        onClick={() => onEnregistrer(saisie.trim())}
        className="btn-primary !text-xs !px-3"
      >
        Enregistrer
      </button>
    </div>
  );
}

const SECTION_TABS: Record<string, AdminDashboardTab> = {
  'admin-centre-de-commandement-pdg': 'direction',
  'admin-vo-interne-mka-p-ms': 'direction',
  'admin-al-hudhudm': 'direction',
  'admin-commandes-agent-developpeur': 'direction',
  'admin-moteurs-mka-p-ms': 'direction',
  'admin-demandes-de-suppression': 'direction',
  'admin-reputation-avis': 'direction',
  'admin-centre-d-actions': 'direction',
  'admin-memoire-automobile': 'direction',
  'admin-regles-par-pays': 'direction',
  'admin-resilience-garde-fous': 'direction',
  'admin-fournisseurs-couts-supervision': 'direction',
  'admin-audit-d-activation-general': 'direction',
  'admin-indexation-visibilite-google': 'direction',
  'admin-produits-google-merchant': 'direction',
  'admin-bus-d-evenements': 'direction',
  'admin-controle-continu': 'direction',
  'admin-auto-branchement': 'direction',
  'admin-completion-center': 'direction',
  'admin-memoire-technique-du-code': 'direction',
  'admin-systeme-intelligent-audit-activation': 'direction',
  'admin-laboratoire-r-d-automobile': 'direction',
  'admin-systeme-intelligent-mka-p-ms': 'direction',
  'admin-centre-cyber-electrique-mka-p-ms': 'direction',
  'admin-moteur-de-permissions-mka-p-ms': 'direction',
  'admin-moteur-de-redirection-mka-p-ms': 'direction',
  'admin-modules-services': 'direction',
  'admin-centre-de-performance': 'direction',
  'admin-centre-de-litiges': 'backoffice',
  'admin-annonces-a-valider': 'backoffice',
  'gestion-annonces': 'backoffice',
  'garages-a-valider': 'backoffice',
  'admin-registre-garages': 'backoffice',
  'admin-registre-devis': 'backoffice',
  'admin-registre-reservations': 'backoffice',
  'admin-documents-a-verifier-siret-kbis-rib-identite': 'backoffice',
  'admin-candidatures-de-location-flotte': 'backoffice',
  'admin-candidatures-payees-creer-le-contrat': 'backoffice',
  'admin-comptes': 'backoffice',
  'admin-derniers-paiements': 'backoffice',
  'admin-dernieres-reservations': 'backoffice',
  'admin-messages-support': 'backoffice',
  'admin-demandes-de-suppression-de-compte': 'direction',
  'admin-equipe-interne': 'direction',
  'admin-revue-google-play-compte-de-demonstration-command': 'direction',
  'admin-codes-promotionnels': 'direction',
  'admin-tracabilite-journal-des-actions': 'direction',
  'admin-systeme-intelligent-acces-rapide': 'superadmin',
  'admin-centre-de-controle-des-modules': 'superadmin',
  'admin-partenaires': 'superadmin',
  'admin-entrepots': 'superadmin',
  'admin-international-pays-du-monde': 'superadmin',
  'admin-stats-par-pays': 'superadmin',
  'admin-gouvernance-filiales': 'superadmin',
  'admin-gouvernance-sites-locaux': 'superadmin',
  'admin-franchises': 'superadmin',
  'admin-assurances': 'superadmin',
  'admin-continuite-securite': 'superadmin',
  'admin-mka-p-ms-lab': 'superadmin',
  'admin-achat-approvisionnement': 'superadmin',
  'admin-centre-rh': 'superadmin',
  'centre-qualite': 'superadmin',
  'admin-mode-investisseurs': 'superadmin',
  'admin-centre-medias': 'superadmin',
  'admin-api-partenaires': 'superadmin',
  'admin-karting': 'superadmin',
  'admin-lavage-auto': 'superadmin',
  'admin-formation': 'superadmin',
  'admin-carte-plateforme': 'superadmin',
  'admin-certifier-un-vehicule-selection-mka-p-ms': 'superadmin',
  'admin-gestion-publicites': 'superadmin',
  'demandes-publicitaires': 'superadmin',
  'admin-devis-kpi': 'direction',
};

const RECENT_SECTION_IDS=new Set(["admin-comptes","admin-derniers-paiements","admin-dernieres-reservations","admin-messages-support"]);
const PDG_SECTION_IDS=new Set(["admin-al-hudhudm","admin-auto-branchement","admin-centre-cyber-electrique-mka-p-ms","admin-moteur-de-permissions-mka-p-ms","admin-moteur-de-redirection-mka-p-ms","admin-revue-google-play-compte-de-demonstration-command","admin-systeme-intelligent-acces-rapide","admin-systeme-intelligent-mka-p-ms","admin-systeme-intelligent-audit-activation","admin-centre-d-actions"]);
const SECTION_PARENTS:Record<string,string>={"admin-devis-kpi":"admin-centre-de-performance","demandes-publicitaires":"admin-gestion-publicites"};
const SECTION_DEFAULTS:Record<AdminDashboardTab,string|null>={backoffice:null,direction:"admin-centre-de-commandement-pdg",superadmin:"admin-centre-de-controle-des-modules"};
function canOpenAdminSection(id:string,direction:boolean,pdg:boolean){
  const tab=SECTION_TABS[id];
  return !!tab&&(tab==="backoffice"||direction)&&(id!=="admin-derniers-paiements"||direction)&&(!PDG_SECTION_IDS.has(id)||pdg);
}

type RecentRead={data?:readonly unknown[];isLoading:boolean;isError:boolean;refetch:()=>void};
const PAYMENT_TYPE_LABELS:Record<string,string>={rental_caution:"Acompte location",society_acompte:"Acompte / réservation",pro_subscription:"Abonnement professionnel",franchise_subscription:"Abonnement franchise",vehicle_boost:"Prestation / mise en avant",vehicle_purchase:"Achat véhicule"};
const PAYMENT_STATUS_LABELS:Record<string,string>={pending:"En attente",paid:"Payé (registre)",failed:"Échoué",refunded:"Remboursé (registre)",cancelled:"Annulé"};
const RESERVATION_TYPE_LABELS:Record<string,string>={purchase_visit:"Visite d’achat",test_drive:"Essai véhicule",rental:"Location"};
const RESERVATION_STATUS_LABELS:Record<string,string>={pending:"En attente",accepted:"Acceptée",rejected:"Refusée",cancelled:"Annulée",completed:"Terminée"};
const TICKET_STATUS_LABELS:Record<string,string>={ouvert:"Ouvert",en_cours:"En cours",resolu:"Résolu",ferme:"Clôturé"};
const translated=(labels:Record<string,string>,value:string)=>labels[value]??value;

/** The badge measures only the corresponding stored/listed records, never an
 * inferred unread count or a total above the server's list limit. */
function BackofficeDisclosure({id,title,description,read,count,unit,warning=false,hash,navigationKey,children}:{
  id:string;title:string;description:string;read:RecentRead;count?:number;unit:string;warning?:boolean;hash:string;navigationKey:string;children:ReactNode;
}){
  const [open,setOpen]=useState(hash==="#"+id);
  useEffect(()=>{if(hash==="#"+id)setOpen(true)},[hash,navigationKey,id]);
  const ready=!read.isLoading&&!read.isError&&Array.isArray(read.data);
  const number=ready?(count??read.data!.length):undefined;
  const badge=read.isLoading?"…":read.isError?"!":number===undefined?"—":number.toLocaleString("fr-FR");
  const status=read.isLoading?"Chargement":read.isError?"Indisponible":number===undefined?"Non vérifié":number.toLocaleString("fr-FR")+" "+unit;
  return <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
    <h2 className="m-0"><button type="button" data-admin-disclosure-toggle aria-expanded={open} aria-controls={id+"-liste"} onClick={()=>setOpen(v=>!v)} className="w-full flex items-center gap-3 p-3 md:p-4 text-left hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-sky-700">
      <span className="min-w-0 flex-1"><span className="block font-bold text-sm md:text-base text-slate-900">{title}</span><span className="block text-xs font-normal text-slate-500 mt-1">{description}</span></span>
      <span className="flex flex-col items-center shrink-0" aria-label={status}><span data-admin-count className={"inline-flex min-w-8 h-8 items-center justify-center rounded-full px-2 text-sm font-bold "+(number!==undefined?(warning&&number>0?"bg-amber-100 text-amber-900":"bg-slate-900 text-white"):"bg-slate-100 text-slate-600")}>{badge}</span><span className="text-[10px] font-medium text-slate-500 mt-1">{ready?unit:status}</span></span>
      <ChevronDown size={19} aria-hidden="true" className={"shrink-0 text-slate-600 transition-transform "+(open?"rotate-180":"")}/>
    </button></h2>
    <div id={id+"-liste"} hidden={!open} className="border-t border-slate-200 p-3 md:p-4">
      {open&&(read.isLoading?<p role="status" className="text-sm text-slate-500">Chargement…</p>:read.isError?<p role="alert" className="text-sm text-red-700">Cette liste est momentanément indisponible. <button type="button" className="font-bold underline" onClick={read.refetch}>Réessayer</button></p>:!ready?<p className="text-sm text-slate-500">Liste non vérifiée.</p>:children)}
    </div>
  </div>;
}

export default function Admin() {
  const { user, token, isSessionLoading, logout } = useAuth();
  const navigate = useNavigate();
  if (isCommandPresentation()) {
    if (isSessionLoading || token !== getToken() || (token && !user)) return <NativeSessionStatus loading={isSessionLoading || token !== getToken()} />;
    if (!token || !user || (!isAdmin(user.role) && !user.isReviewDemoAccount)) {
      return <main className="grid min-h-dvh place-items-center bg-[#102334] p-4 text-white"><section className="w-full max-w-sm rounded-3xl border border-white/20 bg-white/10 p-6 text-center"><Shield size={44} className="mx-auto text-[#ecca76]"/><h1 className="mt-4 text-2xl font-black">MKA.P-MS COMMAND</h1><p className="mt-3 text-sm leading-relaxed text-slate-200">{user ? "Ce compte ne dispose pas de l’accès autorisé à cet espace." : "Espace sécurisé réservé aux comptes autorisés."}</p>{user ? <button type="button" onClick={()=>{logout();navigate(commandAuthLink(),{replace:true});}} className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-[#ecca76] px-5 font-bold text-[#102334]">Changer de compte</button> : <Link to={commandAuthLink()} className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-[#ecca76] px-5 font-bold text-[#102334]">Connexion</Link>}</section></main>;
    }
  }
  return <AdminSession />;
}

function AdminSession() {
  const { user, token } = useAuth();
  const enabled = !!user && isAdmin(user.role);
  const direction = !!user && isDirection(user.role);
  const pdg = user?.role === "super_admin";
  const { hash, search:locationSearch, key: navigationKey } = useLocation();
  const query=new URLSearchParams(locationSearch),soldOnly=query.get("annonces")==="vendue",openOnly=query.get("litiges")==="ouverts";

  const readUtils=trpc.useUtils();
  const stats=useScopedRead(enabled,"admin-global-stats:"+user?.role,signal=>readUtils.client.admin.stats.query(undefined,{signal}));
  const dashboard=useScopedRead(direction,"admin-finance-dashboard",signal=>readUtils.client.admin.dashboard.query(undefined,{signal}));
  const disputesList = trpc.disputes.listAll.useQuery(openOnly?{openOnly:true}:undefined,{enabled});
  const partnersList = trpc.partners.list.useQuery(undefined, { enabled: direction });
  const warehousesList = trpc.warehouses.list.useQuery(undefined, { enabled: direction });
  const countriesList = trpc.countries.listAll.useQuery(undefined, { enabled: direction });
  const annoncesPending = trpc.admin.annoncesPending.useQuery(undefined, { enabled });
  const [annoncesFilter, setAnnoncesFilter] = useState<"vente" | "location" | undefined>(undefined);
  const [annoncesPage,setAnnoncesPage]=useState(0);
  useEffect(()=>{setAnnoncesPage(0);setAnnoncesFilter(undefined)},[locationSearch]);
  useEffect(()=>setAnnoncesPage(0),[annoncesFilter]);
  const annoncesAll=trpc.admin.annoncesAll.useQuery({limit:50,offset:annoncesPage*50,type:annoncesFilter,status:soldOnly?"vendue":undefined},{enabled});
  const canNextAnnonces=!!annoncesAll.data&&(annoncesPage+1)*50<annoncesAll.data.total;
  const garagesPending = trpc.admin.garagesPending.useQuery(undefined, { enabled });
  const kycPending = trpc.admin.kycPending.useQuery(undefined, { enabled });
  const payments=useScopedRead(direction,"admin-payments",signal=>readUtils.client.admin.paymentsList.query({limit:20},{signal}));
  const reservations=useScopedRead(enabled,"admin-recent-reservations",signal=>readUtils.client.admin.reservationsList.query({limit:20},{signal}));
  const staffList = trpc.admin.staffList.useQuery(undefined, { enabled: direction });
  const promoList = trpc.admin.promoList.useQuery(undefined, { enabled });
  const usersList=useScopedRead(enabled,"admin-recent-users",signal=>readUtils.client.admin.usersList.query({limit:30,offset:0},{signal}));
  const deletionRequests = trpc.admin.deletionRequests.useQuery(undefined, { enabled });
  const auditLog = trpc.admin.auditLog.useQuery({ limit: 50 }, { enabled: direction });
  const modulesList = trpc.modules.list.useQuery(undefined, { enabled: direction });

  const utils = trpc.useUtils();
  const moderate = trpc.admin.moderateAnnonce.useMutation({ onSuccess: () => { utils.admin.annoncesPending.invalidate(); utils.admin.annoncesAll.invalidate(); } });
  const deleteAnnonce = trpc.admin.deleteAnnonce.useMutation({ onSuccess: () => { utils.admin.annoncesPending.invalidate(); utils.admin.annoncesAll.invalidate(); } });
  const pubRequestsQ = trpc.admin.pubRequestsList.useQuery(undefined, { enabled });
  const activeBannersQ = trpc.marketing.homeBannerActiveList.useQuery(undefined, { enabled: direction, staleTime: 60_000 });
  const decidePub = trpc.admin.decidePubRequest.useMutation({ onSuccess: () => utils.admin.pubRequestsList.invalidate() });
  const deletePub = trpc.admin.deletePubRequest.useMutation({ onSuccess: () => utils.admin.pubRequestsList.invalidate() });
  const rentalAppsQ = trpc.rentalApplications.list.useQuery({ status: "submitted" }, { enabled });
  const decideRentalApp = trpc.rentalApplications.decide.useMutation({ onSuccess: () => utils.rentalApplications.list.invalidate() });
  const rentalAppsPaidQ = trpc.rentalApplications.list.useQuery({ status: "paid" }, { enabled });
  const createRentalContract = trpc.rentalContracts.createContract.useMutation({
    onSuccess: () => { utils.rentalApplications.list.invalidate(); },
  });
  const validateGarage = trpc.admin.validateGarage.useMutation({ onSuccess: () => utils.admin.garagesPending.invalidate() });
  const createStaff = trpc.admin.createStaff.useMutation({
    onSuccess: () => { utils.admin.staffList.invalidate(); setStaff({ email: "", name: "", password: "", role: "employee" }); },
  });
  const deleteUser = trpc.admin.deleteUser.useMutation({ onSuccess: () => { utils.admin.staffList.invalidate(); usersList.refetch(); stats.refetch(); } });
  const createPromo = trpc.admin.createPromo.useMutation({
    onSuccess: () => { utils.admin.promoList.invalidate(); setPromo({ code: "", type: "pourcentage", value: 10 }); },
  });
  const updatePromo = trpc.admin.updatePromo.useMutation({ onSuccess: () => utils.admin.promoList.invalidate() });
  const deletePromo = trpc.admin.deletePromo.useMutation({ onSuccess: () => utils.admin.promoList.invalidate() });
  const certify = trpc.admin.certifyVehicle.useMutation({ onSuccess: () => utils.admin.annoncesPending.invalidate() });
  const requestDeletion = trpc.admin.requestUserDeletion.useMutation({ onSuccess: () => utils.admin.deletionRequests.invalidate() });
  const decideDeletion = trpc.admin.decideDeletion.useMutation({
    onSuccess: () => { utils.admin.deletionRequests.invalidate(); utils.admin.usersList.invalidate(); usersList.refetch(); stats.refetch(); },
  });
  const setModuleStatus = trpc.modules.setStatus.useMutation({ onSuccess: () => utils.modules.list.invalidate() });
  const updateModule = trpc.modules.update.useMutation({ onSuccess: () => utils.modules.list.invalidate() });
  const decideDispute = trpc.disputes.decide.useMutation({ onSuccess: () => { utils.disputes.listAll.invalidate(); utils.admin.dashboard.invalidate(); } });
  const createPartner = trpc.partners.create.useMutation({ onSuccess: () => { utils.partners.list.invalidate(); setPartner({ name: "", type: "autre", country: "" }); } });
  const setPartnerActive = trpc.partners.setActive.useMutation({ onSuccess: () => utils.partners.list.invalidate() });
  const deletePartner = trpc.partners.remove.useMutation({ onSuccess: () => utils.partners.list.invalidate() });
  const createWarehouse = trpc.warehouses.create.useMutation({ onSuccess: () => { utils.warehouses.list.invalidate(); setWarehouse({ nom: "", countryCode: "FR", ville: "", type: "mixte" }); } });
  const upsertCountry = trpc.countries.upsert.useMutation({ onSuccess: () => utils.countries.listAll.invalidate() });

  // Parties 19-23
  const kpis = trpc.admin.kpis.useQuery(undefined, { enabled });
  const countryStats = trpc.countries.stats.useQuery(undefined, { enabled });
  const subsidiariesList = trpc.governance.listSubsidiaries.useQuery(undefined, { enabled: direction });
  const sitesList = trpc.governance.listSites.useQuery(undefined, { enabled: direction });
  const franchisesList = trpc.governance.listFranchises.useQuery(undefined, { enabled: direction });
  const platformStatus = trpc.platform.status.useQuery(undefined, { enabled });
  const monitoring = trpc.platform.monitoring.useQuery(undefined, { enabled });
  const backups = trpc.platform.backups.useQuery(undefined, { enabled });
  const insuranceList = trpc.insurance.list.useQuery(undefined, { enabled });
  const labList = trpc.lab.list.useQuery(undefined, { enabled });
  // Parties 24-29
  const procOrders = trpc.procurement.listOrders.useQuery(undefined, { enabled });
  const hrRecords = useScopedRead(direction,"rh-records",signal=>readUtils.client.hr.records.query(undefined,{signal}));
  const hrLeaves = useScopedRead(direction,"rh-leaves",signal=>readUtils.client.hr.leaves.query(undefined,{signal}));
  const qualityList = trpc.quality.list.useQuery(undefined, { enabled });
  const investor = trpc.investor.overview.useQuery(undefined, { enabled });
  // The investor projection is a separately versioned financial read.
  // An old or malformed response must not crash the entire back-office or
  // be silently interpreted as zero paid amounts.
  const investorCount = (value: unknown) => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
  const investorRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value);
  const investorPaidRows = (value: unknown) => Array.isArray(value) && value.every(row =>
    investorRecord(row) && (row.currency === null || typeof row.currency === "string") &&
    typeof row.amount === "string" && /^-?\d+(?:\.\d+)?$/.test(row.amount) && investorCount(row.count));
  const investorProjectionValid = investorRecord(investor.data) &&
    investorCount(investor.data.utilisateurs) && investorCount(investor.data.annonces) &&
    investorPaidRows(investor.data.paiementsParDevise) && Array.isArray(investor.data.croissance) &&
    investor.data.croissance.every(row => investorRecord(row) &&
      typeof row.mois === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(row.mois) &&
      investorCount(row.nouveauxComptes) && investorPaidRows(row.paiementsParDevise));
  const investorProjection = investorProjectionValid ? investor.data : null;
  const mediaList = trpc.media.list.useQuery(undefined, { enabled });
  const apiKeys = trpc.partnerApi.list.useQuery(undefined, { enabled });
  // Messagerie support / contact plateforme
  const ticketsListQ=useScopedRead(enabled,"admin-support-tickets",signal=>readUtils.client.admin.ticketsList.query(undefined,{signal}));
  // Lavage / Karting / Formation (masqués au public) + carte plateforme
  const lavageStationsQ = trpc.lavage.listStations.useQuery(undefined, { enabled });
  const kartingCentersQ = trpc.karting.listCenters.useQuery(undefined, { enabled });
  const kartingFleetQ = trpc.karting.listFleet.useQuery(undefined, { enabled });
  const kartingEventsQ = trpc.karting.listEvents.useQuery(undefined, { enabled });
  const formationsQ = trpc.formation.list.useQuery(undefined, { enabled });
  const platformMapQ = trpc.platformMap.full.useQuery(undefined, { enabled });

  const setCountryActive = trpc.countries.setActive.useMutation({ onSuccess: () => { utils.countries.listAll.invalidate(); utils.countries.stats.invalidate(); } });
  const createSubsidiary = trpc.governance.createSubsidiary.useMutation({ onSuccess: () => { utils.governance.listSubsidiaries.invalidate(); setSubsidiary({ name: "", countryCode: "FR", city: "" }); } });
  const createSite = trpc.governance.createSite.useMutation({ onSuccess: () => { utils.governance.listSites.invalidate(); setSite({ name: "", type: "agence", countryCode: "FR", city: "" }); } });
  const createFranchise = trpc.governance.createFranchise.useMutation({ onSuccess: () => { utils.governance.listFranchises.invalidate(); setFranchise({ name: "", type: "garage", countryCode: "FR", zone: "" }); } });
  const setFranchiseStatus = trpc.governance.setFranchiseStatus.useMutation({ onSuccess: () => utils.governance.listFranchises.invalidate() });
  const setMaintenance = trpc.platform.setMaintenance.useMutation({ onSuccess: () => utils.platform.status.invalidate() });
  const resolveEvent = trpc.platform.resolveEvent.useMutation({ onSuccess: () => utils.platform.monitoring.invalidate() });
  const createInsurance = trpc.insurance.create.useMutation({ onSuccess: () => { utils.insurance.list.invalidate(); setInsurance({ type: "location", compagnie: "", numeroPolice: "" }); } });
  const createLab = trpc.lab.create.useMutation({ onSuccess: () => { utils.lab.list.invalidate(); setLab({ key: "", name: "", category: "autre" }); } });
  const setLabStatus = trpc.lab.setStatus.useMutation({ onSuccess: () => utils.lab.list.invalidate() });
  // Parties 24-29
  const createOrder = trpc.procurement.createOrder.useMutation({ onSuccess: () => { utils.procurement.listOrders.invalidate(); setOrder({ category: "vehicule", total: 0, notes: "" }); } });
  const setOrderStatus = trpc.procurement.setOrderStatus.useMutation({ onSuccess: () => utils.procurement.listOrders.invalidate() });
  const createLeave = trpc.hr.createLeave.useMutation({ onSuccess: () => { hrLeaves.refetch();utils.hr.leaves.invalidate(); setLeave({ userId: "", type: "conge", reason: "" }); } });
  const upsertHr = trpc.hr.upsertRecord.useMutation({ onSuccess: () => { hrRecords.refetch();utils.hr.records.invalidate(); setHr({ userId: "", poste: "", contractType: "cdi", salaire: 0 }); } });
  const rateQuality = trpc.quality.rate.useMutation({ onSuccess: () => { utils.quality.list.invalidate(); setQuality({ targetType: "garage", targetId: "", grade: "B", note: "" }); } });
  const addMedia = trpc.media.add.useMutation({ onSuccess: () => { utils.media.list.invalidate(); setMedia({ type: "photo", title: "", url: "", channel: "" }); } });
  const removeMedia = trpc.media.remove.useMutation({ onSuccess: () => utils.media.list.invalidate() });
  // Réseaux sociaux du pied de page public — distinct de "Tous les médias" ci-dessus,
  // qui n'alimente aucune page publique. Ce sont ces 5 canaux (visibilityOs, kind="social")
  // qui pilotent réellement les icônes du footer (desktop et mobile).
  const isPdg = !!user && user.role === "super_admin";
  const socialChannels = trpc.visibilityOs.channels.useQuery(undefined, { enabled: direction });
  const setSocialChannel = trpc.visibilityOs.setChannel.useMutation({ onSuccess: () => { utils.visibilityOs.channels.invalidate(); utils.visibilityOs.reseauxPublics.invalidate(); } });
  const setSocialProfile = trpc.visibilityOs.setChannelProfile.useMutation({ onSuccess: () => { utils.visibilityOs.channels.invalidate(); utils.visibilityOs.reseauxPublics.invalidate(); } });
  const createApiKey = trpc.partnerApi.create.useMutation({ onSuccess: (d) => { utils.partnerApi.list.invalidate(); setNewApiKey(d.apiKey); setApiForm({ name: "", scopes: "" }); } });
  const setApiKeyActive = trpc.partnerApi.setActive.useMutation({ onSuccess: () => utils.partnerApi.list.invalidate() });
  // Lavage / Karting / Formation
  const createLavage = trpc.lavage.createStation.useMutation({ onSuccess: () => { utils.lavage.listStations.invalidate(); utils.platformMap.full.invalidate(); setLavage({ nom: "", countryCode: "FR", lat: "", lng: "", active: true }); } });
  const setLavageActive = trpc.lavage.setStationActive.useMutation({ onSuccess: () => { utils.lavage.listStations.invalidate(); utils.platformMap.full.invalidate(); } });
  const createKartingCenter = trpc.karting.createCenter.useMutation({ onSuccess: () => { utils.karting.listCenters.invalidate(); utils.platformMap.full.invalidate(); setKartingCenter({ nom: "", countryCode: "FR", ville: "", lat: "", lng: "", active: true }); } });
  const setKartingActive = trpc.karting.setCenterActive.useMutation({ onSuccess: () => { utils.karting.listCenters.invalidate(); utils.platformMap.full.invalidate(); } });
  const addKart = trpc.karting.addKart.useMutation({ onSuccess: () => { utils.karting.listFleet.invalidate(); setKart({ modele: "", marque: "MKA.P-MS", fabricationMaison: true, puissance: "", statut: "operationnel" }); } });
  const setKartStatus = trpc.karting.setKartStatus.useMutation({ onSuccess: () => utils.karting.listFleet.invalidate() });
  const createKartingEvent = trpc.karting.createEvent.useMutation({ onSuccess: () => { utils.karting.listEvents.invalidate(); setKartingEvent({ titre: "", type: "evenement", dateEvent: "" }); } });
  const createFormation = trpc.formation.create.useMutation({ onSuccess: () => { utils.formation.list.invalidate(); setFormation({ titre: "", categorie: "garage", certifiante: false, active: false }); } });
  const setFormationActive = trpc.formation.setActive.useMutation({ onSuccess: () => utils.formation.list.invalidate() });
  const respondTicket = trpc.support.respond.useMutation({ onSuccess: () => { utils.admin.ticketsList.invalidate(); ticketsListQ.refetch(); setTicketReply({}); } });
  const setTicketStatus = trpc.support.setStatus.useMutation({ onSuccess: () => { utils.admin.ticketsList.invalidate(); ticketsListQ.refetch(); } });

  const [staff, setStaff] = useState<{ email: string; name: string; password: string; role: "employee" | "admin"; staffPosition?: PositionAttribuable }>({ email: "", name: "", password: "", role: "employee" });
  const [libelleDemoCommand, setLibelleDemoCommand] = useState("Revue Google Play — COMMAND");
  const [identifiantsDemoCommand, setIdentifiantsDemoCommand] = useState<{ email: string; motDePasse: string } | null>(null);
  useEffect(()=>setIdentifiantsDemoCommand(null),[token]);
  const comptesDemoCommand = trpc.admin.comptesDemoCommand.useQuery(undefined, { enabled: direction });
  const creerCompteDemoCommand = trpc.admin.creerCompteDemoCommand.useMutation({
    onSuccess: (r) => { setIdentifiantsDemoCommand({ email: r.email, motDePasse: r.motDePasse }); utils.admin.comptesDemoCommand.invalidate(); },
  });
  const revoquerCompteDemoCommand = trpc.admin.revoquerCompteDemoCommand.useMutation({ onSuccess: () => utils.admin.comptesDemoCommand.invalidate() });
  const [promo, setPromo] = useState({ code: "", type: "pourcentage" as "pourcentage" | "montant", value: 10 });
  const [certifyId, setCertifyId] = useState("");
  const [partner, setPartner] = useState({ name: "", type: "autre", country: "" });
  const [warehouse, setWarehouse] = useState({ nom: "", countryCode: "FR", ville: "", type: "mixte" });
  const [subsidiary, setSubsidiary] = useState({ name: "", countryCode: "FR", city: "" });
  const [site, setSite] = useState({ name: "", type: "agence", countryCode: "FR", city: "" });
  const [franchise, setFranchise] = useState({ name: "", type: "garage", countryCode: "FR", zone: "" });
  const [insurance, setInsurance] = useState({ type: "location", compagnie: "", numeroPolice: "" });
  const [lab, setLab] = useState({ key: "", name: "", category: "autre" });
  const [order, setOrder] = useState({ category: "vehicule", total: 0, notes: "" });
  const [leave, setLeave] = useState({ userId: "", type: "conge", reason: "" });
  const [hr, setHr] = useState({ userId: "", poste: "", contractType: "cdi", salaire: 0 });
  const [quality, setQuality] = useState({ targetType: "garage", targetId: "", grade: "B", note: "" });
  const [media, setMedia] = useState({ type: "photo", title: "", url: "", channel: "" });
  const [apiForm, setApiForm] = useState({ name: "", scopes: "" });
  const [newApiKey, setNewApiKey] = useState<string | null>(null);
  const [lavage, setLavage] = useState({ nom: "", countryCode: "FR", lat: "", lng: "", active: true });
  const [kartingCenter, setKartingCenter] = useState({ nom: "", countryCode: "FR", ville: "", lat: "", lng: "", active: true });
  const [kart, setKart] = useState({ modele: "", marque: "MKA.P-MS", fabricationMaison: true, puissance: "", statut: "operationnel" });
  const [kartingEvent, setKartingEvent] = useState({ titre: "", type: "evenement", dateEvent: "" });
  const [formation, setFormation] = useState({ titre: "", categorie: "garage", certifiante: false, active: false });
  const [ticketReply, setTicketReply] = useState<Record<number, string>>({});
  useEffect(() => { setTicketReply({}); }, [token]);
  const [selectedAnnonce, setSelectedAnnonce] = useState<any>(null);
  const [editingAnnonce, setEditingAnnonce] = useState<any>(null);
  const [selectedPubRequest, setSelectedPubRequest] = useState<any>(null);
  const [refusalReason, setRefusalReason] = useState("");
  const [adminTab, setAdminTab] = useState<AdminDashboardTab>("backoffice");
  const [menuOpen,setMenuOpen]=useState(false);
  const activeTab=direction?adminTab:"backoffice";
  const anchor=hash.slice(1);
  const canOpen=canOpenAdminSection(anchor,direction,pdg);
  const selectedAnchor=canOpen&&SECTION_TABS[anchor]===activeTab?anchor:null;
  const selectedSection=selectedAnchor?(SECTION_PARENTS[selectedAnchor]??selectedAnchor):SECTION_DEFAULTS[activeTab];
  const overview=selectedAnchor===null;
  const recentVisible=activeTab==="backoffice"&&(selectedSection===null||RECENT_SECTION_IDS.has(selectedSection));
  const sectionVisible=(id:string)=>selectedSection===id||(selectedSection===null&&RECENT_SECTION_IDS.has(id));
  const scope=activeTab+":"+user?.id+":"+user?.role;
  const sections=useAdminSectionItems(scope);
  const navigate=useNavigate();
  useEffect(()=>{
    if(canOpen)setAdminTab(SECTION_TABS[anchor]);
  },[canOpen,anchor]);
  useEffect(()=>{
    if(!enabled||!selectedAnchor)return;
    const frame=requestAnimationFrame(()=>{
      const target=document.getElementById(selectedAnchor)??document.getElementById(selectedSection!);
      target?.scrollIntoView({block:"start"});
      target?.focus({preventScroll:true});
    });
    return ()=>cancelAnimationFrame(frame);
  },[activeTab,enabled,selectedAnchor,selectedSection,navigationKey]);
  useEffect(()=>{setMenuOpen(false)},[scope,token]);
  function selectTab(tab:AdminDashboardTab){
    if(tab!=="backoffice"&&!direction)return;
    setMenuOpen(false);
    setAdminTab(tab);
    navigate("/admin",{replace:true});
    requestAnimationFrame(()=>document.getElementById("admin-dashboard-top")?.scrollIntoView({block:"start"}));
  }
  function selectSection(id:string){
    if(id&&!canOpenAdminSection(id,direction,pdg))return;
    setMenuOpen(false);
    if(!id){navigate("/admin",{replace:true});requestAnimationFrame(()=>document.getElementById("admin-dashboard-top")?.scrollIntoView({block:"start"}));return;}
    navigate("/admin#"+id);
  }
  function closeSectionMenu(){
    setMenuOpen(false);
    requestAnimationFrame(()=>document.getElementById("admin-section-menu-toggle")?.focus());
  }

  // Compte de démonstration pour une revue Google Play (COMMAND) : écran
  // statique, jamais le vrai back-office. Testé AVANT !enabled — ce compte
  // reste role="user" (!enabled serait de toute façon vrai pour lui), mais
  // la priorité explicite documente que c'est un aiguillage voulu, pas un
  // repli accidentel sur le message d'accès réservé.
  if (user?.isReviewDemoAccount) {
    return <CommandDemo />;
  }

  if (!enabled) {
    return (
      <div className="container-page py-16 text-center">
        <p className="text-slate-500">Accès réservé au back-office.</p>
        <Link to="/" className="btn-primary mt-4 inline-flex">Retour</Link>
      </div>
    );
  }

  const cards = [
    { l: "Utilisateurs", v: stats.data?.users, icon: Users, tone:"blue", to:ADMIN_KPI_LINKS.users },
    { l: "Annonces", v: stats.data?.annonces, icon: Car, tone:"green", to:ADMIN_KPI_LINKS.annonces },
    { l: "Garages", v: stats.data?.garages, icon: Wrench, tone:"gold", to:ADMIN_KPI_LINKS.garages },
    { l: "Abonnements", v: stats.data?.subscriptions, icon: BadgeCheck, tone:"purple", to:ADMIN_KPI_LINKS.subscriptions,directionOnly:true },
    { l: "Paiements", v: stats.data?.payments, icon: CreditCard, tone:"teal", to:ADMIN_KPI_LINKS.payments,directionOnly:true },
    { l: "Demandes de devis", v: stats.data?.devis, icon: FileText, tone:"rose", to:ADMIN_KPI_LINKS.devis },
  ].filter(c=>direction||!c.directionOnly);

  return (
    <div className="mka-admin-dashboard">
      <DashboardHero title="Back-office" description="Pilotage opérationnel · Auto Plus Africa" role={pdg?"Direction / PDG":direction?"Administration / Direction":"Équipe back-office"}>
        {direction&&<button type="button" className="admin-console-role" onClick={()=>selectTab("direction")} title="Aller à l’onglet Administrateur / Directeur">Espace direction <span aria-hidden="true">→</span></button>}
        <NativeAppLogout variant="command" className="border-white/30 text-white"/>
      </DashboardHero>
      <DashboardTabs active={activeTab} direction={direction} onSelect={selectTab} scope={scope} sections={sections} onSectionSelect={selectSection} menuOpen={menuOpen} onMenuToggle={()=>menuOpen?closeSectionMenu():setMenuOpen(true)}/>
      <div className="admin-workspace-layout">
        <DashboardSectionNavigation scope={scope} items={sections} activeId={selectedAnchor??""} open={menuOpen} onClose={closeSectionMenu} onSelect={selectSection}/>
        <div className="admin-workspace-main">
          {anchor&&SECTION_TABS[anchor]&&!canOpen&&<p role="status" className="admin-workspace-notice">Cette rubrique n’est pas accessible à votre compte.</p>}
          <div hidden={!overview} className="admin-workspace-overview">
            <DashboardMetricsHeader title="Vue d’ensemble" description="Totaux enregistrés sur la plateforme. Utilisateurs : comptes réels, hors démonstration et comptes supprimés." onRefresh={stats.refetch} loading={stats.isLoading} error={stats.isError}/>
            <div className="admin-metric-grid">{cards.map(c=><MetricTile key={c.l} label={c.l} value={c.v} icon={c.icon} tone={c.tone as DashboardTone} to={c.to} loading={stats.isLoading} error={stats.isError}/>)}</div>
          </div>
          <div id="admin-dashboard-content">
      {/* ═══════ ONGLET DIRECTION / PDG ═══════ */}
      {activeTab === "direction" && direction && (<>
      {/* Centre de commandement PDG (Parties 13 & 16) — tout en un écran */}
      <section className="mt-8" id="admin-centre-de-commandement-pdg" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-centre-de-commandement-pdg")}>
        <DashboardMetricsHeader title="Centre de commandement" description="Indicateurs enregistrés, paiements en EUR et dossiers à traiter." onRefresh={dashboard.refetch} loading={dashboard.isLoading} error={dashboard.isError}/>
        {(() => {
          const eur = (v?: number) => (dashboard.data && v != null ? `${v.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} €` : "—");
          return (
        <div className="admin-metric-grid admin-metric-grid-finance">
          {[
            { l: "Paiements EUR du jour", icon:CreditCard, tone:"blue", to:ADMIN_KPI_LINKS.paidDay, v: eur(dashboard.data?.caJour) },
            { l: "Paiements EUR semaine", icon:CreditCard, tone:"blue", to:ADMIN_KPI_LINKS.paidWeek, v: eur(dashboard.data?.caSemaine) },
            { l: "Paiements EUR du mois", icon:CreditCard, tone:"teal", to:ADMIN_KPI_LINKS.paidMonth, v: eur(dashboard.data?.caMois) },
            { l: "Paiements EUR de l’année", icon:CreditCard, tone:"teal", to:ADMIN_KPI_LINKS.paidYear, v: eur(dashboard.data?.caAnnee) },
            { l: "Abonnements payés EUR (mois)", icon:BadgeCheck, tone:"purple", to:ADMIN_KPI_LINKS.paidSubscriptions, v: eur(dashboard.data?.commissionsMois) },
            { l: "Remboursements EUR (mois)", icon:Wallet, tone:"rose", to:ADMIN_KPI_LINKS.refunds, v: eur(dashboard.data?.remboursementsMois) },
            { l: "Abonnements actifs", icon:BadgeCheck, tone:"purple", to:ADMIN_KPI_LINKS.activeSubscriptions, v: dashboard.data?.abonnementsActifs },
            { l: "Nouveaux comptes réels (mois)", icon:Users, tone:"blue", to:ADMIN_KPI_LINKS.newUsers, v: dashboard.data?.nouveauxComptes },
            { l: "dont particuliers / pros", icon:Users, tone:"blue", to:ADMIN_KPI_LINKS.newByType, v: dashboard.data ? `${dashboard.data.nouveauxParticuliers} / ${dashboard.data.nouveauxPros}` : "—" },
            { l: "Véhicules vendus", icon:Car, tone:"green", to:ADMIN_KPI_LINKS.sold, v: dashboard.data?.vehiculesVendus },
            { l: "Réservations", icon:CalendarDays, tone:"gold", to:ADMIN_KPI_LINKS.reservations, v: dashboard.data?.reservations },
            { l: "Paiements en attente", icon:CreditCard, tone:"gold", to:ADMIN_KPI_LINKS.pending, v: dashboard.data?.paiementsEnAttente },
            { l: "Paiements échoués", icon:CircleAlert, tone:"rose", to:ADMIN_KPI_LINKS.failed, v: dashboard.data?.paiementsEchoues, alert: !!dashboard.data?.paiementsEchoues },
            { l: "Litiges ouverts", icon:Shield, tone:"rose", to:ADMIN_KPI_LINKS.disputes, v: dashboard.data?.litigesOuverts, alert: !!dashboard.data?.litigesOuverts },
            { l: "KYC à vérifier", icon:FileText, tone:"gold", to:ADMIN_KPI_LINKS.kyc, v: dashboard.data?.kycEnAttente, alert: !!dashboard.data?.kycEnAttente },
            { l: "Annonces à valider", icon:Car, tone:"gold", to:ADMIN_KPI_LINKS.pendingAds, v: dashboard.data?.annoncesEnAttente, alert: !!dashboard.data?.annoncesEnAttente },
          ].map((c) => (
            <MetricTile key={c.l} label={c.l} value={c.v} icon={c.icon} tone={c.tone as DashboardTone} to={c.to} alert={c.alert} loading={dashboard.isLoading} error={dashboard.isError}/>
          ))}
        </div>
          );
        })()}
      </section>

      {/* VO Interne MKA.P-MS — accès équipe (PDG, Directeur/Admin, Employés) */}
      {isAdmin(user?.role) && (
      <section className="mt-10" id="admin-vo-interne-mka-p-ms" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-vo-interne-mka-p-ms")}>
        <h2 className="text-lg font-bold text-slate-800">VO Interne MKA.P-MS</h2>
        <p className="text-xs text-slate-500">Gestion compl&egrave;te des v&eacute;hicules d'occasion de l'entreprise (16 &eacute;tapes) &mdash; acc&egrave;s r&eacute;serv&eacute; &agrave; l'&eacute;quipe.</p>
        <Link to="/vo" className="mt-3 flex items-center gap-4 rounded-xl border-2 border-[#D4AF37] bg-gradient-to-r from-[#111] to-[#1a1a1a] p-5 shadow-lg hover:shadow-xl transition group">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#D4AF37]/20">
            <span className="text-2xl">&#x1F697;</span>
          </div>
          <div className="flex-1">
            <p className="text-base font-bold text-[#D4AF37]">Ouvrir le VO Interne</p>
            <p className="text-xs text-white/60">Achat &rarr; Transport &rarr; Diagnostic &rarr; R&eacute;paration &rarr; Photos &rarr; Mise en vente &rarr; Comptabilit&eacute;</p>
          </div>
          <ChevronDown size={18} className="text-[#D4AF37] -rotate-90" />
        </Link>
        <RepriseQueue />
      </section>
      )}

      {/*
       * Retour du PDG : « MKA.P-MS AI » et « Commandes & agent développeur »
       * étaient trop bas dans la page (après une dizaine d'autres sections) —
       * remontés juste sous le VO Interne, qu'il consulte en même temps.
       */}
      {/* MKA.P-MS AI — côté direction, PDG uniquement */}
      {user?.role === "super_admin" && (
      <section className="mt-10" id="admin-al-hudhudm" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-al-hudhudm")}>
        <h2 className="text-lg font-bold text-slate-800">AL-HUDHUD·M</h2>
        <p className="text-xs text-slate-500">Vue compl&egrave;te des moteurs, commandes, r&egrave;gles, consommation et &eacute;criture de code &mdash; c&ocirc;t&eacute; direction r&eacute;serv&eacute; au PDG</p>
        <Link to="/admin/intelligences" className="mt-3 flex items-center gap-4 rounded-xl border-2 border-[#D4AF37] bg-gradient-to-r from-[#111] to-[#1a1a1a] p-5 shadow-lg hover:shadow-xl transition group">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#D4AF37]/20">
            <span className="text-2xl">&#x2728;</span>
          </div>
          <div className="flex-1">
            <p className="text-base font-bold text-[#D4AF37]">Parler au syst&egrave;me et lui donner des ordres</p>
            <p className="text-xs text-white/60">Aucun code n&apos;est appliqu&eacute; sans ta validation &mdash; un appel impossible affiche son motif</p>
          </div>
          <ChevronDown size={18} className="text-[#D4AF37] -rotate-90" />
        </Link>
        <Link to="/intelligences" className="mt-2 inline-block text-xs font-bold text-slate-600 hover:text-slate-900">
          Voir le c&ocirc;t&eacute; utilisateurs (assistant automobile public) &rarr;
        </Link>
      </section>
      )}

      {/* Centre de Commandes — PDG + Directeur (points 71-72-75) */}
      {(user?.role === "super_admin" || user?.role === "admin") && (
      <section className="mt-10" id="admin-commandes-agent-developpeur" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-commandes-agent-developpeur")}>
        <h2 className="text-lg font-bold text-slate-800">Commandes &amp; agent d&eacute;veloppeur</h2>
        <p className="text-xs text-slate-500">Demandes en langage naturel, commandes vocales PDG, dossiers de d&eacute;veloppement</p>
        <Link to="/admin/commandes" className="mt-3 flex items-center gap-4 rounded-xl border-2 border-[#D4AF37] bg-gradient-to-r from-[#111] to-[#1a1a1a] p-5 shadow-lg hover:shadow-xl transition group">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#D4AF37]/20">
            <span className="text-2xl">&#x1F5E3;&#xFE0F;</span>
          </div>
          <div className="flex-1">
            <p className="text-base font-bold text-[#D4AF37]">Centre de Commandes</p>
            <p className="text-xs text-white/60">Une phrase devient une action trac&eacute;e &mdash; jamais une op&eacute;ration critique sans confirmation</p>
          </div>
          <ChevronDown size={18} className="text-[#D4AF37] -rotate-90" />
        </Link>
      </section>
      )}

      {/* Registre & Contrôle des Moteurs — PDG + Directeur */}
      {(user?.role === "super_admin" || user?.role === "admin") && (
      <section className="mt-10" id="admin-moteurs-mka-p-ms" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-moteurs-mka-p-ms")}>
        <h2 className="text-lg font-bold text-slate-800">Moteurs MKA.P-MS</h2>
        <p className="text-xs text-slate-500">Registre central &mdash; tous les moteurs connect&eacute;s au moteur principal, rang&eacute;s par importance</p>
        <Link to="/admin/moteurs" className="mt-3 flex items-center gap-4 rounded-xl border-2 border-[#D4AF37] bg-gradient-to-r from-[#111] to-[#1a1a1a] p-5 shadow-lg hover:shadow-xl transition group">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#D4AF37]/20">
            <span className="text-2xl">&#x2699;&#xFE0F;</span>
          </div>
          <div className="flex-1">
            <p className="text-base font-bold text-[#D4AF37]">Registre &amp; Contr&ocirc;le des Moteurs</p>
            <p className="text-xs text-white/60">&Eacute;tat, sant&eacute;, version, d&eacute;pendances de chaque moteur &mdash; contr&ocirc;le PDG</p>
          </div>
          <ChevronDown size={18} className="text-[#D4AF37] -rotate-90" />
        </Link>
      </section>
      )}

      {/* Demandes de suppression de compte — PDG + Directeur */}
      {(user?.role === "super_admin" || user?.role === "admin") && (
      <section className="mt-10" id="admin-demandes-de-suppression" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-demandes-de-suppression")}>
        <h2 className="text-lg font-bold text-slate-800">Demandes de suppression</h2>
        <p className="text-xs text-slate-500">Demandes re&ccedil;ues du formulaire public &mdash; identit&eacute; &agrave; v&eacute;rifier avant toute suppression</p>
        <Link to="/admin/demandes-suppression" className="mt-3 flex items-center gap-4 rounded-xl border-2 border-[#D4AF37] bg-gradient-to-r from-[#111] to-[#1a1a1a] p-5 shadow-lg hover:shadow-xl transition group">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#D4AF37]/20">
            <span className="text-2xl">&#x1F5D1;</span>
          </div>
          <div className="flex-1">
            <p className="text-base font-bold text-[#D4AF37]">Suppression de compte</p>
            <p className="text-xs text-white/60">Chaque demande et chaque d&eacute;cision sont datées et attribu&eacute;es</p>
          </div>
          <ChevronDown size={18} className="text-[#D4AF37] -rotate-90" />
        </Link>
      </section>
      )}

      {/* Réputation & Avis — PDG + Directeur (point 55) */}
      {(user?.role === "super_admin" || user?.role === "admin") && (
      <section className="mt-10" id="admin-reputation-avis" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-reputation-avis")}>
        <h2 className="text-lg font-bold text-slate-800">R&eacute;putation &amp; Avis</h2>
        <p className="text-xs text-slate-500">Global, pays, services, professionnels, avis MKA.P-MS et Google s&eacute;par&eacute;s, signalements, tendances</p>
        <Link to="/admin/reputation" className="mt-3 flex items-center gap-4 rounded-xl border-2 border-[#D4AF37] bg-gradient-to-r from-[#111] to-[#1a1a1a] p-5 shadow-lg hover:shadow-xl transition group">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#D4AF37]/20">
            <span className="text-2xl">&#x2B50;</span>
          </div>
          <div className="flex-1">
            <p className="text-base font-bold text-[#D4AF37]">Centre R&eacute;putation</p>
            <p className="text-xs text-white/60">R&eacute;putation r&eacute;elle sans m&eacute;langer les professionnels ni les sources</p>
          </div>
          <ChevronDown size={18} className="text-[#D4AF37] -rotate-90" />
        </Link>
      </section>
      )}

      {/* Centre d'Actions — PDG uniquement (point 70) */}
      {user?.role === "super_admin" && (
      <section className="mt-10" id="admin-centre-d-actions" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-centre-d-actions")}>
        <h2 className="text-lg font-bold text-slate-800">Centre d&apos;Actions</h2>
        <p className="text-xs text-slate-500">&Agrave; valider, en cours, termin&eacute;, &eacute;checs, suggestions Intelligence, connaissances, opportunit&eacute;s, alertes</p>
        <Link to="/admin/actions" className="mt-3 flex items-center gap-4 rounded-xl border-2 border-[#D4AF37] bg-gradient-to-r from-[#111] to-[#1a1a1a] p-5 shadow-lg hover:shadow-xl transition group">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#D4AF37]/20">
            <span className="text-2xl">&#x2705;</span>
          </div>
          <div className="flex-1">
            <p className="text-base font-bold text-[#D4AF37]">Centre d&apos;Actions PDG</p>
            <p className="text-xs text-white/60">Une validation produit une action trac&eacute;e, un r&eacute;sultat v&eacute;rifi&eacute; ou un &eacute;chec expliqu&eacute;</p>
          </div>
          <ChevronDown size={18} className="text-[#D4AF37] -rotate-90" />
        </Link>
      </section>
      )}

      {/* Mémoire automobile — PDG + Directeur (points 60-63, 83, 87) */}
      {(user?.role === "super_admin" || user?.role === "admin") && (
      <section className="mt-10" id="admin-memoire-automobile" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-memoire-automobile")}>
        <h2 className="text-lg font-bold text-slate-800">M&eacute;moire automobile</h2>
        <p className="text-xs text-slate-500">Connaissances reli&eacute;es, sources autoris&eacute;es, d&eacute;couvertes en attente de d&eacute;cision, couverture par domaine</p>
        <Link to="/admin/connaissance" className="mt-3 flex items-center gap-4 rounded-xl border-2 border-[#D4AF37] bg-gradient-to-r from-[#111] to-[#1a1a1a] p-5 shadow-lg hover:shadow-xl transition group">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#D4AF37]/20">
            <span className="text-2xl">&#x1F4DA;</span>
          </div>
          <div className="flex-1">
            <p className="text-base font-bold text-[#D4AF37]">M&eacute;moire automobile MKA.P-MS</p>
            <p className="text-xs text-white/60">Ce que la plateforme sait, d&apos;o&ugrave; elle le tient et depuis quand &mdash; apprendre n&apos;est pas publier</p>
          </div>
          <ChevronDown size={18} className="text-[#D4AF37] -rotate-90" />
        </Link>
      </section>
      )}

      {/* Règles par pays — PDG + Directeur (point 66) */}
      {(user?.role === "super_admin" || user?.role === "admin") && (
      <section className="mt-10" id="admin-regles-par-pays" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-regles-par-pays")}>
        <h2 className="text-lg font-bold text-slate-800">R&egrave;gles par pays</h2>
        <p className="text-xs text-slate-500">Couverture r&eacute;glementaire par juridiction, r&egrave;gles confirm&eacute;es, actions bloqu&eacute;es</p>
        <Link to="/admin/regles-pays" className="mt-3 flex items-center gap-4 rounded-xl border-2 border-[#D4AF37] bg-gradient-to-r from-[#111] to-[#1a1a1a] p-5 shadow-lg hover:shadow-xl transition group">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#D4AF37]/20">
            <span className="text-2xl">&#x2696;&#xFE0F;</span>
          </div>
          <div className="flex-1">
            <p className="text-base font-bold text-[#D4AF37]">Country Policy Engine</p>
            <p className="text-xs text-white/60">Une r&egrave;gle non confirm&eacute;e arr&ecirc;te l&apos;action &mdash; aucune autorisation n&apos;est suppos&eacute;e</p>
          </div>
          <ChevronDown size={18} className="text-[#D4AF37] -rotate-90" />
        </Link>
      </section>
      )}

      {/* Centre de Résilience — PDG + Directeur (points 73-74-76-77-78) */}
      {(user?.role === "super_admin" || user?.role === "admin") && (
      <section className="mt-10" id="admin-resilience-garde-fous" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-resilience-garde-fous")}>
        <h2 className="text-lg font-bold text-slate-800">R&eacute;silience &amp; garde-fous</h2>
        <p className="text-xs text-slate-500">Ouverture au public, actions critiques, passage avant production, auto-r&eacute;paration, le&ccedil;ons</p>
        <Link to="/admin/resilience" className="mt-3 flex items-center gap-4 rounded-xl border-2 border-[#D4AF37] bg-gradient-to-r from-[#111] to-[#1a1a1a] p-5 shadow-lg hover:shadow-xl transition group">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#D4AF37]/20">
            <span className="text-2xl">&#x1F6DF;</span>
          </div>
          <div className="flex-1">
            <p className="text-base font-bold text-[#D4AF37]">Centre de R&eacute;silience</p>
            <p className="text-xs text-white/60">Fermer au public sans rien d&eacute;truire &mdash; et ne jamais ex&eacute;cuter une action critique sur un clic</p>
          </div>
          <ChevronDown size={18} className="text-[#D4AF37] -rotate-90" />
        </Link>
      </section>
      )}

      {/* Fournisseurs, coûts & supervision — PDG + Directeur (points 84-90) */}
      {(user?.role === "super_admin" || user?.role === "admin") && (
      <section className="mt-10" id="admin-fournisseurs-couts-supervision" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-fournisseurs-couts-supervision")}>
        <h2 className="text-lg font-bold text-slate-800">Fournisseurs, co&ucirc;ts &amp; supervision</h2>
        <p className="text-xs text-slate-500">Changer de fournisseur sans reconstruire, co&ucirc;t r&eacute;el de chaque automatisation, sauvegarde de la m&eacute;moire, &eacute;tat de tous les moteurs</p>
        <Link to="/admin/ia-couts" className="mt-3 flex items-center gap-4 rounded-xl border-2 border-[#D4AF37] bg-gradient-to-r from-[#111] to-[#1a1a1a] p-5 shadow-lg hover:shadow-xl transition group">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#D4AF37]/20">
            <span className="text-2xl">&#x1F517;</span>
          </div>
          <div className="flex-1">
            <p className="text-base font-bold text-[#D4AF37]">Centre Intelligence, co&ucirc;ts &amp; supervision</p>
            <p className="text-xs text-white/60">Aucun fournisseur affich&eacute; actif sans preuve, aucune &eacute;conomie invent&eacute;e</p>
          </div>
          <ChevronDown size={18} className="text-[#D4AF37] -rotate-90" />
        </Link>
      </section>
      )}

      {/* Audit d'activation général — PDG + Directeur (point 91) */}
      {(user?.role === "super_admin" || user?.role === "admin") && (
      <section className="mt-10" id="admin-audit-d-activation-general" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-audit-d-activation-general")}>
        <h2 className="text-lg font-bold text-slate-800">Audit d&apos;activation g&eacute;n&eacute;ral</h2>
        <p className="text-xs text-slate-500">Domaine par domaine : existe, connect&eacute;, activ&eacute;, accessible, test&eacute;, utilis&eacute; r&eacute;ellement &mdash; avec le motif exact de chaque manque</p>
        <Link to="/admin/audit-activation" className="mt-3 flex items-center gap-4 rounded-xl border-2 border-[#D4AF37] bg-gradient-to-r from-[#111] to-[#1a1a1a] p-5 shadow-lg hover:shadow-xl transition group">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#D4AF37]/20">
            <span className="text-2xl">&#x1F4CB;</span>
          </div>
          <div className="flex-1">
            <p className="text-base font-bold text-[#D4AF37]">Audit d&apos;activation</p>
            <p className="text-xs text-white/60">Aucune fonction d&eacute;clar&eacute;e termin&eacute;e parce que son code existe</p>
          </div>
          <ChevronDown size={18} className="text-[#D4AF37] -rotate-90" />
        </Link>
      </section>
      )}

      {/* Indexation & visibilité Google — PDG + Directeur (points 92 à 101) */}
      {(user?.role === "super_admin" || user?.role === "admin") && (
      <section className="mt-10" id="admin-indexation-visibilite-google" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-indexation-visibilite-google")}>
        <h2 className="text-lg font-bold text-slate-800">Indexation &amp; visibilit&eacute; Google</h2>
        <p className="text-xs text-slate-500">URL par URL : statut HTTP, robots, canonique, sitemap, contenu, donn&eacute;es structur&eacute;es &mdash; et la cause exacte de chaque page non index&eacute;e</p>
        <Link to="/admin/indexation" className="mt-3 flex items-center gap-4 rounded-xl border-2 border-[#D4AF37] bg-gradient-to-r from-[#111] to-[#1a1a1a] p-5 shadow-lg hover:shadow-xl transition group">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#D4AF37]/20">
            <span className="text-2xl">&#x1F50D;</span>
          </div>
          <div className="flex-1">
            <p className="text-base font-bold text-[#D4AF37]">Moniteur d&apos;indexation</p>
            <p className="text-xs text-white/60">Une soumission n&apos;est jamais une indexation</p>
          </div>
          <ChevronDown size={18} className="text-[#D4AF37] -rotate-90" />
        </Link>
      </section>
      )}

      {/* Produits Google & Merchant — PDG + Directeur (points 94 à 97) */}
      {(user?.role === "super_admin" || user?.role === "admin") && (
      <section className="mt-10" id="admin-produits-google-merchant" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-produits-google-merchant")}>
        <h2 className="text-lg font-bold text-slate-800">Produits Google &amp; Merchant</h2>
        <p className="text-xs text-slate-500">Deux tuyaux s&eacute;par&eacute;s : les pi&egrave;ces se vendent comme des produits, les v&eacute;hicules s&apos;annoncent &mdash; envoy&eacute; &ne; approuv&eacute; &ne; visible</p>
        <Link to="/admin/produits-google" className="mt-3 flex items-center gap-4 rounded-xl border-2 border-[#D4AF37] bg-gradient-to-r from-[#111] to-[#1a1a1a] p-5 shadow-lg hover:shadow-xl transition group">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#D4AF37]/20">
            <span className="text-2xl">&#x1F4E6;</span>
          </div>
          <div className="flex-1">
            <p className="text-base font-bold text-[#D4AF37]">Google Product Engine</p>
            <p className="text-xs text-white/60">Un v&eacute;hicule n&apos;est pas un produit de catalogue</p>
          </div>
          <ChevronDown size={18} className="text-[#D4AF37] -rotate-90" />
        </Link>
      </section>
      )}

      {/* Bus d'événements central — PDG + Directeur (points 104-107) */}
      {(user?.role === "super_admin" || user?.role === "admin") && (
      <section className="mt-10" id="admin-bus-d-evenements" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-bus-d-evenements")}>
        <h2 className="text-lg font-bold text-slate-800">Bus d&apos;&eacute;v&eacute;nements</h2>
        <p className="text-xs text-slate-500">Ce qui circule entre les moteurs &mdash; publi&eacute; n&apos;est pas remis</p>
        <Link to="/admin/bus-evenements" className="mt-3 flex items-center gap-4 rounded-xl border-2 border-[#D4AF37] bg-gradient-to-r from-[#111] to-[#1a1a1a] p-5 shadow-lg hover:shadow-xl transition group">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#D4AF37]/20">
            <span className="text-2xl">&#x1F4E1;</span>
          </div>
          <div className="flex-1">
            <p className="text-base font-bold text-[#D4AF37]">Event Bus central</p>
            <p className="text-xs text-white/60">Un &eacute;v&eacute;nement que personne n&apos;&eacute;coute est affich&eacute; comme orphelin</p>
          </div>
          <ChevronDown size={18} className="text-[#D4AF37] -rotate-90" />
        </Link>
      </section>
      )}

      {/* Contrôle continu (points 108-113) */}
      {(user?.role === "super_admin" || user?.role === "admin") && (
      <section className="mt-10" id="admin-controle-continu" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-controle-continu")}>
        <h2 className="text-lg font-bold text-slate-800">Contr&ocirc;le continu</h2>
        <p className="text-xs text-slate-500">Ce qui est r&eacute;ellement v&eacute;rifi&eacute; &mdash; un pr&eacute;requis manquant n&apos;est jamais un test r&eacute;ussi</p>
        <Link to="/admin/controle-continu" className="mt-3 flex items-center gap-4 rounded-xl border-2 border-[#D4AF37] bg-gradient-to-r from-[#111] to-[#1a1a1a] p-5 shadow-lg hover:shadow-xl transition group">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#D4AF37]/20">
            <span className="text-2xl">&#x1F9EA;</span>
          </div>
          <div className="flex-1">
            <p className="text-base font-bold text-[#D4AF37]">Continuous Test Engine</p>
            <p className="text-xs text-white/60">Attendu / observ&eacute; pour chaque contr&ocirc;le, r&eacute;gressions nomm&eacute;es</p>
          </div>
          <ChevronDown size={18} className="text-[#D4AF37] -rotate-90" />
        </Link>
      </section>
      )}

      {/* Auto-branchement des cliquables */}
      {user?.role === "super_admin" && (
      <section className="mt-10" id="admin-auto-branchement" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-auto-branchement")}>
        <h2 className="text-lg font-bold text-slate-800">Auto-branchement</h2>
        <p className="text-xs text-slate-500">Tous les cliquables de tous les &eacute;crans &mdash; sans action, destinations inexistantes, propositions</p>
        <Link to="/admin/auto-branchement" className="mt-3 flex items-center gap-4 rounded-xl border-2 border-[#D4AF37] bg-gradient-to-r from-[#111] to-[#1a1a1a] p-5 shadow-lg hover:shadow-xl transition group">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#D4AF37]/20">
            <span className="text-2xl">&#x1F5B1;</span>
          </div>
          <div className="flex-1">
            <p className="text-base font-bold text-[#D4AF37]">Centre d&apos;auto-branchement</p>
            <p className="text-xs text-white/60">Chaque bouton rendu &agrave; son moteur, chaque destination v&eacute;rifi&eacute;e</p>
          </div>
          <ChevronDown size={18} className="text-[#D4AF37] -rotate-90" />
        </Link>
      </section>
      )}

      {/* Completion Center (points 119-121) */}
      {(user?.role === "super_admin" || user?.role === "admin") && (
      <section className="mt-10" id="admin-completion-center" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-completion-center")}>
        <h2 className="text-lg font-bold text-slate-800">Completion Center</h2>
        <p className="text-xs text-slate-500">Qu&apos;est-ce qui reste &agrave; faire ? Domaine par domaine, sur preuve et jamais sur estimation</p>
        <Link to="/admin/completion" className="mt-3 flex items-center gap-4 rounded-xl border-2 border-[#D4AF37] bg-gradient-to-r from-[#111] to-[#1a1a1a] p-5 shadow-lg hover:shadow-xl transition group">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#D4AF37]/20">
            <span className="text-2xl">&#x1F3AF;</span>
          </div>
          <div className="flex-1">
            <p className="text-base font-bold text-[#D4AF37]">MKA.P-MS COMPLETION CENTER</p>
            <p className="text-xs text-white/60">R&egrave;gle TERMIN&Eacute; calcul&eacute;e, rapports obligatoires, ordre d&apos;ex&eacute;cution</p>
          </div>
          <ChevronDown size={18} className="text-[#D4AF37] -rotate-90" />
        </Link>
      </section>
      )}

      {/* Mémoire technique du code (points 116-118) */}
      {(user?.role === "super_admin" || user?.role === "admin") && (
      <section className="mt-10" id="admin-memoire-technique-du-code" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-memoire-technique-du-code")}>
        <h2 className="text-lg font-bold text-slate-800">M&eacute;moire technique du code</h2>
        <p className="text-xs text-slate-500">Ce qu&apos;un changement met en jeu, les angles morts, et les anomalies d&eacute;j&agrave; rencontr&eacute;es</p>
        <Link to="/admin/memoire-technique" className="mt-3 flex items-center gap-4 rounded-xl border-2 border-[#D4AF37] bg-gradient-to-r from-[#111] to-[#1a1a1a] p-5 shadow-lg hover:shadow-xl transition group">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#D4AF37]/20">
            <span className="text-2xl">&#x1F9E0;</span>
          </div>
          <div className="flex-1">
            <p className="text-base font-bold text-[#D4AF37]">Code Knowledge Graph</p>
            <p className="text-xs text-white/60">Service &rarr; moteur &rarr; fichiers &rarr; API &rarr; tables &rarr; &eacute;v&eacute;nements &rarr; tests</p>
          </div>
          <ChevronDown size={18} className="text-[#D4AF37] -rotate-90" />
        </Link>
      </section>
      )}

      {/* Système Intelligent — audit et activation réelle (points 102-103) */}
      {user?.role === "super_admin" && (
      <section className="mt-10" id="admin-systeme-intelligent-audit-activation" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-systeme-intelligent-audit-activation")}>
        <h2 className="text-lg font-bold text-slate-800">Syst&egrave;me Intelligent &mdash; audit &amp; activation</h2>
        <p className="text-xs text-slate-500">Les 16 capacit&eacute;s attest&eacute;es par l&apos;usage r&eacute;el, du simple fait d&apos;observer jusqu&apos;au retour arri&egrave;re</p>
        <Link to="/admin/systeme-intelligent" className="mt-3 flex items-center gap-4 rounded-xl border-2 border-[#D4AF37] bg-gradient-to-r from-[#111] to-[#1a1a1a] p-5 shadow-lg hover:shadow-xl transition group">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#D4AF37]/20">
            <span className="text-2xl">&#x1F9E0;</span>
          </div>
          <div className="flex-1">
            <p className="text-base font-bold text-[#D4AF37]">Ce que le syst&egrave;me sait r&eacute;ellement faire</p>
            <p className="text-xs text-white/60">Du code qui existe n&apos;est pas une capacit&eacute; active</p>
          </div>
          <ChevronDown size={18} className="text-[#D4AF37] -rotate-90" />
        </Link>
      </section>
      )}

      {/* Laboratoire R&D automobile — PDG + Directeur (points 79-80-81-82) */}
      {(user?.role === "super_admin" || user?.role === "admin") && (
      <section className="mt-10" id="admin-laboratoire-r-d-automobile" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-laboratoire-r-d-automobile")}>
        <h2 className="text-lg font-bold text-slate-800">Laboratoire R&amp;D automobile</h2>
        <p className="text-xs text-slate-500">Projets industriels, cha&icirc;ne besoin &rarr; tests, navigation embarqu&eacute;e, calculateurs et droits d&apos;usage</p>
        <Link to="/admin/labo-rd" className="mt-3 flex items-center gap-4 rounded-xl border-2 border-[#D4AF37] bg-gradient-to-r from-[#111] to-[#1a1a1a] p-5 shadow-lg hover:shadow-xl transition group">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#D4AF37]/20">
            <span className="text-2xl">&#x1F9EA;</span>
          </div>
          <div className="flex-1">
            <p className="text-base font-bold text-[#D4AF37]">Automotive R&amp;D Lab</p>
            <p className="text-xs text-white/60">S&eacute;par&eacute; des services vendus &mdash; rien n&apos;est publi&eacute;, rien n&apos;est absorb&eacute; sans droit d&apos;usage</p>
          </div>
          <ChevronDown size={18} className="text-[#D4AF37] -rotate-90" />
        </Link>
      </section>
      )}

      {/* Système Intelligent MKA.P-MS — visible PDG uniquement */}
      {user?.role === "super_admin" && (
      <section className="mt-10" id="admin-systeme-intelligent-mka-p-ms" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-systeme-intelligent-mka-p-ms")}>
        <h2 className="text-lg font-bold text-slate-800">Syst&egrave;me Intelligent MKA.P-MS</h2>
        <p className="text-xs text-slate-500">Centre de contr&ocirc;le — 14 fonctionnalit&eacute;s actives en temps r&eacute;el</p>
        <Link to="/superadmin/smart-engine" className="mt-3 flex items-center gap-4 rounded-xl border-2 border-[#D4AF37] bg-gradient-to-r from-[#111] to-[#1a1a1a] p-5 shadow-lg hover:shadow-xl transition group">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#D4AF37]/20">
            <span className="text-2xl">&#x1F9E0;</span>
          </div>
          <div className="flex-1">
            <p className="text-base font-bold text-[#D4AF37]">Centre de Contr&ocirc;le Intelligent</p>
            <p className="text-xs text-white/60">Recherches, doublons, fraude, sant&eacute;, apprentissage, m&eacute;moire utilisateur</p>
          </div>
          <ChevronDown size={18} className="text-[#D4AF37] -rotate-90" />
        </Link>
      </section>
      )}

      {/* Centre Cyber-Électrique / Frontier OS — portail PDG, sous le Système Intelligent. Le câble de la Boutique y est relié. */}
      {user?.role === "super_admin" && (
      <section className="mt-6" id="admin-centre-cyber-electrique-mka-p-ms" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-centre-cyber-electrique-mka-p-ms")}>
        <h2 className="text-lg font-bold text-slate-800">Centre Cyber-&Eacute;lectrique MKA.P-MS</h2>
        <p className="text-xs text-slate-500">Frontier OS &mdash; contr&ocirc;le, s&eacute;curit&eacute;, r&eacute;paration et pilotage entre plateformes (simulation, acc&egrave;s PDG)</p>
        <Link to="/admin/centre-cyber-electrique" className="mt-3 flex items-center gap-4 rounded-xl border-2 border-[#D4AF37] bg-gradient-to-r from-[#111] to-[#1a1a1a] p-5 shadow-lg hover:shadow-xl transition group">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#D4AF37]/20">
            <span className="text-2xl">&#x26A1;</span>
          </div>
          <div className="flex-1">
            <p className="text-base font-bold text-[#D4AF37]">Portail Frontier OS</p>
            <p className="text-xs text-white/60">Lignes, interrupteurs, grand pointage rouge, moteurs interm&eacute;diaires, atelier de r&eacute;paration, m&eacute;moire, audit</p>
          </div>
          <ChevronDown size={18} className="text-[#D4AF37] -rotate-90" />
        </Link>
      </section>
      )}

      {/* Moteur de Permissions MKA.P-MS — accès PDG uniquement */}
      {user?.role === "super_admin" && (
      <section className="mt-6" id="admin-moteur-de-permissions-mka-p-ms" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-moteur-de-permissions-mka-p-ms")}>
        <h2 className="text-lg font-bold text-slate-800">Moteur de Permissions MKA.P-MS</h2>
        <p className="text-xs text-slate-500">Centre de contr&ocirc;le — journal de s&eacute;curit&eacute;, acc&egrave;s refus&eacute;s, acc&egrave;s temporaires</p>
        <Link to="/superadmin/permission-engine" className="mt-3 flex items-center gap-4 rounded-xl border-2 border-[#D4AF37] bg-gradient-to-r from-[#111] to-[#1a1a1a] p-5 shadow-lg hover:shadow-xl transition group">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#D4AF37]/20">
            <span className="text-2xl">&#x1F6E1;&#xFE0F;</span>
          </div>
          <div className="flex-1">
            <p className="text-base font-bold text-[#D4AF37]">Centre de Contr&ocirc;le des Permissions</p>
            <p className="text-xs text-white/60">Chaque tentative d'acc&egrave;s (autoris&eacute;e ou refus&eacute;e), accès temporaires 24h/7j</p>
          </div>
          <ChevronDown size={18} className="text-[#D4AF37] -rotate-90" />
        </Link>
      </section>
      )}

      {/* Moteur de Redirection MKA.P-MS — accès PDG uniquement */}
      {user?.role === "super_admin" && (
      <section className="mt-6" id="admin-moteur-de-redirection-mka-p-ms" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-moteur-de-redirection-mka-p-ms")}>
        <h2 className="text-lg font-bold text-slate-800">Moteur de Redirection MKA.P-MS</h2>
        <p className="text-xs text-slate-500">Centre de contr&ocirc;le — redirections centralis&eacute;es (boutons, services, routes)</p>
        <Link to="/superadmin/redirection-engine" className="mt-3 flex items-center gap-4 rounded-xl border-2 border-[#D4AF37] bg-gradient-to-r from-[#111] to-[#1a1a1a] p-5 shadow-lg hover:shadow-xl transition group">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#D4AF37]/20">
            <span className="text-2xl">&#x1F500;</span>
          </div>
          <div className="flex-1">
            <p className="text-base font-bold text-[#D4AF37]">Centre de Contr&ocirc;le des Redirections</p>
            <p className="text-xs text-white/60">R&egrave;gles cl&eacute; &rarr; destination, cl&eacute;s sans r&egrave;gle, journal des r&eacute;solutions</p>
          </div>
          <ChevronDown size={18} className="text-[#D4AF37] -rotate-90" />
        </Link>
      </section>
      )}

      {/* Modules & Services — accès rapide */}
      <section className="mt-10" id="admin-modules-services" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-modules-services")}>
        <h2 className="text-lg font-bold text-slate-800">Modules & Services</h2>
        <p className="text-xs text-slate-500">Acc&egrave;s rapide aux modules de la plateforme</p>
        <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-5">
          {[
            { label: "VO Interne", to: "/vo", emoji: "\ud83d\ude97", desc: "Gestion v\u00e9hicules d'occasion (confidentiel)" },
            { label: "Atelier Pro", to: "/atelier-pro", emoji: "\ud83d\udee0\ufe0f", desc: "Planning, suivi, employ\u00e9s, stock" },
            { label: "Catalogue Technique", to: "/catalogue-technique", emoji: "\ud83d\udcd6", desc: "AutoData \u2014 sch\u00e9mas, couples, temps" },
            { label: "Comptabilit\u00e9", to: "/compta-dirigeant", emoji: "\ud83d\udcb9", desc: "CA, finances, employ\u00e9s, alertes" },
            { label: "Suivi V\u00e9hicule", to: "/suivi-vehicule", emoji: "\ud83d\udccd", desc: "Suivi r\u00e9paration temps r\u00e9el" },
            { label: "Ench\u00e8res Pro", to: "/acheter/encheres", emoji: "\ud83d\udd28", desc: "Espace ench\u00e8res professionnel" },
            { label: "Favoris", to: "/favoris", emoji: "\u2764\ufe0f", desc: "V\u00e9hicules, garages, locations" },
            { label: "Comparateur", to: "/comparateur", emoji: "\ud83d\udd0d", desc: "Comparer 2-4 v\u00e9hicules" },
            { label: "Dossier Client", to: "/dossier-client", emoji: "\ud83d\udcc1", desc: "Historique client centralis\u00e9" },
            { label: "Dossier V\u00e9hicule", to: "/dossier-vehicule-numerique", emoji: "\ud83d\udcdd", desc: "Carnet entretien num\u00e9rique" },
            { label: "Notifications", to: "/notifications", emoji: "\ud83d\udd14", desc: "Centre de notifications" },
            { label: "Historique", to: "/historique-consultations", emoji: "\ud83d\udd70\ufe0f", desc: "Derni\u00e8res consultations" },
            { label: "Abonnements", to: "/abonnements", emoji: "\ud83d\udcb3", desc: "Gestion des abonnements" },
            { label: "Journal d'activit\u00e9", to: "/journal-activite", emoji: "\ud83d\udcdc", desc: "Qui a fait quoi et quand" },
          ].map((s) => (
            <Link key={s.to} to={s.to} className="group flex flex-col items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-4 text-center transition hover:border-[#D4AF37] hover:shadow-md">
              <span className="text-2xl">{s.emoji}</span>
              <span className="text-xs font-bold text-[#111]">{s.label}</span>
              <span className="text-[10px] text-slate-500 leading-tight">{s.desc}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Partie 22 — Centre de performance (KPI par univers) */}
      <section className="mt-10" id="admin-centre-de-performance" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-centre-de-performance")}>
        <h2 className="text-lg font-bold text-slate-800">Centre de performance <span className="text-xs font-normal text-gold-dark">(KPI par univers)</span></h2>
        <p className="text-xs text-slate-500">Tout mesurer en un écran : vente, garage, location, pièces, livraison, Afrique.</p>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
            {kpis.data&&
            <div className="card p-3">
              <div className="text-sm font-bold text-slate-800">Vente</div>
              <div className="mt-1 text-xs text-slate-600">Vendus : <b>{kpis.data.vente.vendus}</b> / {kpis.data.vente.total}</div>
              <div className="text-xs text-slate-600">Part d’annonces vendues : <b>{kpis.data.vente.tauxConversion}%</b></div>
              <div className="text-xs text-slate-600">Prix moyen affiché EUR : <b>{kpis.data.vente.panierMoyen} €</b></div>
              
            </div>}
            <div id="admin-devis-kpi" data-admin-menu-alias data-admin-label="Indicateurs devis" tabIndex={-1} className="card p-3 scroll-mt-48">
              <div className="text-sm font-bold text-slate-800">Garage</div>
              {kpis.data?<><div className="mt-1 text-xs text-slate-600">Devis créés : <b>{kpis.data.garage.devisCrees}</b></div>
              <div className="text-xs text-slate-600">Acceptés : <b>{kpis.data.garage.devisAcceptes}</b></div>
              <div className="text-xs text-slate-600">Taux acceptation : <b>{kpis.data.garage.tauxAcceptation}%</b></div></>:<p className="text-sm text-slate-500">{kpis.isLoading?"Chargement des indicateurs…":kpis.isError?"Indicateurs momentanément indisponibles.":"Indicateurs non vérifiés."}</p>}
            </div>
            {kpis.data&&<><div className="card p-3">
              <div className="text-sm font-bold text-slate-800">Location</div>
              <div className="mt-1 text-xs text-slate-600">Réservations : <b>{kpis.data.location.reservations}</b></div>
            </div>
            <div className="card p-3">
              <div className="text-sm font-bold text-slate-800">Pièces Auto</div>
              <div className="mt-1 text-xs text-slate-600">Commandes : <b>{kpis.data.pieces.commandes}</b></div>
              <div className="text-xs text-slate-600">Boutiques : <b>{kpis.data.pieces.boutiques}</b></div>
              <div className="text-xs text-slate-600">Produits : <b>{kpis.data.pieces.produits}</b></div>
            </div>
            <div className="card p-3">
              <div className="text-sm font-bold text-slate-800">Livraison</div>
              <div className="mt-1 text-xs text-slate-600">Missions : <b>{kpis.data.livraison.missions}</b></div>
              {direction && <Link to="/livraison#livraison-direction" className="mt-2 inline-flex rounded-lg bg-[#0f4057] px-3 py-2 text-xs font-bold text-white">Traiter les demandes de livraison</Link>}
            </div>
            <div className="card p-3">
              <div className="text-sm font-bold text-slate-800">Import Africa+</div>
              <div className="mt-1 text-xs text-slate-600">Importations : <b>{kpis.data.afrique.importations}</b></div>
              <div className="text-xs text-slate-600">Top pays : {kpis.data.afrique.paysActifs.map((p) => `${p.pays} (${p.c})`).join(", ") || "—"}</div>
            </div></>}
          </div>
      </section>

      </>)}

      {/* ═══════ ONGLET BACK-OFFICE ═══════ */}
      {activeTab === "backoffice" && (<>
      {/* Centre de litiges (Partie 8) */}
      <section className="mt-10" id="admin-centre-de-litiges" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-centre-de-litiges")}>
        <h2 className="text-lg font-bold text-slate-800">Centre de litiges</h2>
        <p className="mt-2 text-sm">{openOnly?"Filtre actif : litiges ouverts / en analyse":"Tous les litiges"} · <Link className="underline" to={openOnly?"/admin#admin-centre-de-litiges":ADMIN_KPI_LINKS.disputes}>{openOnly?"Afficher tous les litiges":"Afficher les litiges ouverts"}</Link></p>
        <p className="text-xs text-slate-500">Ouverture → preuves → analyse → décision (remboursement ou clôture).</p>
        <div className="mt-3 space-y-2">
          {disputesList.data?.map((d) => (
            <div key={d.id} className="card p-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800">{d.reference ?? `#${d.id}`} · {d.univers} · {d.category}</span>
                <span className={`rounded-full px-2 py-0.5 text-xs ${d.status === "ouvert" || d.status === "en_analyse" ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-600"}`}>{d.status}</span>
              </div>
              <p className="mt-1 text-xs text-slate-500">{d.openerEmail} — {d.description}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button className="btn-outline !py-1 !text-xs" onClick={() => decideDispute.mutate({ id: d.id, status: "en_analyse" })}>En analyse</button>
                <button className="btn-outline !py-1 !text-xs" onClick={() => decideDispute.mutate({ id: d.id, status: "resolu", resolution: "Résolu" })}>Résolu</button>
                <button className="btn-outline !py-1 !text-xs" onClick={() => { const m = prompt("Montant remboursé (€) :", "0"); if (m != null) decideDispute.mutate({ id: d.id, status: "rembourse", amountRefunded: Number(m), resolution: "Remboursement" }); }}>Rembourser</button>
                <button className="btn-outline !py-1 !text-xs" onClick={() => decideDispute.mutate({ id: d.id, status: "clos" })}>Clore</button>
              </div>
            </div>
          ))}
          {disputesList.data?.length === 0 && <p className="text-sm text-slate-500">Aucun litige.</p>}
        </div>
      </section>

      {/* Annonces à valider */}
      <section className="mt-10" id="admin-annonces-a-valider" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-annonces-a-valider")}>
        <h2 className="text-lg font-bold text-slate-800">Annonces à valider</h2>
        <div className="mt-3 space-y-2">
          {annoncesPending.data?.map((a) => (
            <div key={a.id} className="card flex items-center justify-between p-3">
              <span className="text-sm font-medium text-slate-700">{a.titre}</span>
              <div className="flex gap-2">
                <button className="btn-primary !py-1.5 !text-xs" onClick={() => moderate.mutate({ id: a.id, action: "publiee" })}>Publier</button>
                <button className="btn-outline !py-1.5 !text-xs" onClick={() => moderate.mutate({ id: a.id, action: "refusee" })}>Refuser</button>
                {direction && (
                  <button className="btn-outline !py-1.5 !text-xs" onClick={() => certify.mutate({ annonceId: a.id, certified: true })}>Certifier</button>
                )}
              </div>
            </div>
          ))}
          {annoncesPending.data?.length === 0 && <p className="text-sm text-slate-500">Aucune annonce en attente.</p>}
        </div>
      </section>

      {/* ── Gestion complète des annonces ── */}
      <section id="gestion-annonces" className="mt-10 scroll-mt-24" data-admin-section tabIndex={-1} hidden={!sectionVisible("gestion-annonces")}>
        <h2 className="text-lg font-bold text-slate-800">Gestion des annonces <span className="text-xs font-normal text-gold-dark">({annoncesAll.data?.total ?? 0} annonces)</span></h2>
        <p className="mt-2 text-sm">{soldOnly?"Filtre actif : statut vendue":"Tous les statuts"} · <Link className="underline" to={soldOnly?ADMIN_KPI_LINKS.annonces:ADMIN_KPI_LINKS.sold}>{soldOnly?"Tous les statuts":"Vendues"}</Link></p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button onClick={() => setAnnoncesFilter(undefined)} className={`rounded-full px-3 py-1 text-xs font-semibold transition ${!annoncesFilter ? "bg-[#111] text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>Toutes</button>
          <button onClick={() => setAnnoncesFilter("vente")} className={`rounded-full px-3 py-1 text-xs font-semibold transition ${annoncesFilter === "vente" ? "bg-[#111] text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>Vente</button>
          <button onClick={() => setAnnoncesFilter("location")} className={`rounded-full px-3 py-1 text-xs font-semibold transition ${annoncesFilter === "location" ? "bg-[#111] text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>Location</button>
        </div>
        <div className="mt-3 space-y-2">
          {annoncesAll.data?.items.map((a: any) => (
            <div key={a.id} className="card overflow-hidden">
              <div className="flex items-center gap-3 p-3 cursor-pointer hover:bg-slate-50 transition" onClick={() => setSelectedAnnonce(selectedAnnonce?.id === a.id ? null : a)}>
                {a.photoPrincipale && <img src={a.photoPrincipale} alt="" className="h-12 w-16 rounded-lg object-cover flex-shrink-0" />}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-800 truncate">{a.titre}</p>
                  <p className="text-xs text-slate-500">{a.marque} {a.modele} · {a.type === "location" ? "Location" : "Vente"} · {a.ville || "N/A"}</p>
                </div>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold flex-shrink-0 ${a.status === "publiee" ? "bg-green-100 text-green-700" : a.status === "en_validation" ? "bg-amber-100 text-amber-700" : a.status === "archivee" ? "bg-slate-100 text-slate-500" : a.status === "refusee" ? "bg-red-100 text-red-600" : a.status === "pause" ? "bg-blue-100 text-blue-600" : "bg-slate-100 text-slate-600"}`}>{a.status}</span>
                {selectedAnnonce?.id === a.id ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
              </div>
              {selectedAnnonce?.id === a.id && (
                <div className="border-t border-slate-100 bg-slate-50 p-4">
                  <div className="grid grid-cols-2 gap-2 text-xs text-slate-600">
                    <div><span className="font-semibold">Réf :</span> {a.reference || `#${a.id}`}</div>
                    <div><span className="font-semibold">Prix :</span> {a.type === "location" && a.prixJour ? `${a.prixJour}€/j` : `${Number(a.prix).toLocaleString("fr-FR")}€`}</div>
                    <div><span className="font-semibold">Année :</span> {a.annee || "N/A"}</div>
                    <div><span className="font-semibold">Km :</span> {a.kilometrage ? `${a.kilometrage.toLocaleString("fr-FR")} km` : "N/A"}</div>
                    <div><span className="font-semibold">Carburant :</span> {a.carburant || "N/A"}</div>
                    <div><span className="font-semibold">Boîte :</span> {a.boite || "N/A"}</div>
                    <div><span className="font-semibold">Vendeur :</span> {a.vendeurType || "N/A"}</div>
                    <div><span className="font-semibold">Créé :</span> {a.createdAt ? new Date(a.createdAt).toLocaleDateString("fr-FR") : "N/A"}</div>
                  </div>
                  {a.description && <p className="mt-2 text-xs text-slate-500 line-clamp-3">{a.description}</p>}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button className="inline-flex items-center gap-1 rounded-lg bg-[#111] px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800" onClick={() => navigate(getAnnonceUrl(a.id, (a as any).categorieAnnonce, (a as any).vendeurType))}><Eye size={13} /> Voir</button>
                    {a.status === "publiee" && (
                      <button className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700" onClick={() => moderate.mutate({ id: a.id, action: "archivee" })}><Pause size={13} /> Mettre en pause</button>
                    )}
                    {(a.status === "archivee" || a.status === "refusee") && (
                      <button className="inline-flex items-center gap-1 rounded-lg bg-green-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-green-700" onClick={() => moderate.mutate({ id: a.id, action: "publiee" })}><Play size={13} /> Republier</button>
                    )}
                    <button className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700" onClick={() => { if(confirm("Supprimer cette annonce définitivement ?")) deleteAnnonce.mutate({ id: a.id }); }}><Trash2 size={13} /> Supprimer</button>
                  </div>
                </div>
              )}
            </div>
          ))}
          {annoncesAll.data?.items.length === 0 && <p className="text-sm text-slate-500">Aucune annonce trouvée.</p>}
        </div>
        <div className="mt-3 flex flex-wrap gap-2"><button className="btn-outline" disabled={annoncesPage===0} onClick={()=>setAnnoncesPage(v=>Math.max(0,v-1))}>Précédent</button><button className="btn-outline" disabled={!canNextAnnonces} onClick={()=>setAnnoncesPage(v=>v+1)}>Suivant</button></div>
      </section>
      <section id="admin-registre-garages" className="mt-10" data-admin-section data-admin-label="Registre des garages" tabIndex={-1} hidden={!sectionVisible("admin-registre-garages")}>{sectionVisible("admin-registre-garages")&&<AdminKpiRegister dataset="garages"/>}</section>
      <section id="admin-registre-devis" className="mt-10" data-admin-section data-admin-label="Registre des demandes de devis" tabIndex={-1} hidden={!sectionVisible("admin-registre-devis")}>{sectionVisible("admin-registre-devis")&&<AdminKpiRegister dataset="devis"/>}</section>
      <section id="admin-registre-reservations" className="mt-10" data-admin-section data-admin-label="Registre des réservations" tabIndex={-1} hidden={!sectionVisible("admin-registre-reservations")}>{sectionVisible("admin-registre-reservations")&&<AdminKpiRegister dataset="reservations"/>}</section>

      {/* Garages à valider */}
      <section id="garages-a-valider" className="mt-10" data-admin-section tabIndex={-1} hidden={!sectionVisible("garages-a-valider")}>
        <h2 className="text-lg font-bold text-slate-800">Garages à valider</h2>
        <div className="mt-3 space-y-2">
          {garagesPending.data?.map((g) => (
            <div key={g.id} className="card flex flex-wrap items-center justify-between gap-2 p-3">
              <span className="min-w-0 break-words text-sm font-medium text-slate-700">{g.name} — {g.city}</span>{direction&&<Link className="min-h-11 inline-flex items-center text-sm font-bold text-sky-800 underline" to={`/superadmin/garages/${g.id}`}>Ouvrir le dossier du garage #{g.id}</Link>}
              <div className="flex gap-2">
                <button className="btn-primary !py-1.5 !text-xs" onClick={() => validateGarage.mutate({ id: g.id, action: "valide" })}>Valider</button>
                <button className="btn-outline !py-1.5 !text-xs" onClick={() => validateGarage.mutate({ id: g.id, action: "refuse" })}>Refuser</button>
              </div>
            </div>
          ))}
          {garagesPending.data?.length === 0 && <p className="text-sm text-slate-500">Aucun garage en attente.</p>}
        </div>
      </section>

      {/* Documents à vérifier (KYC) */}
      <section className="mt-10" id="admin-documents-a-verifier-siret-kbis-rib-identite" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-documents-a-verifier-siret-kbis-rib-identite")}>
        <h2 className="text-lg font-bold text-slate-800">Documents à vérifier (SIRET / KBIS / RIB / identité)</h2>
        <p className="mt-2 text-sm text-slate-600">Consultez les justificatifs, demandez des compléments ou prenez une décision motivée dans chaque dossier.</p>
        <div className="mt-3 space-y-2">
          {kycPending.data?.map((k) => (
            <Link key={k.id} className="card block min-h-11 break-words p-3 hover:border-sky-600 focus-visible:outline focus-visible:outline-sky-700" to={`/superadmin/admin-validation-docs?dossier=${k.id}`}>
              <span className="block text-sm font-medium text-slate-700">
                {k.userName ?? k.userEmail} <span className="text-xs text-slate-500">({k.accountType})</span>
              </span>
              <span className="mt-1 block text-xs text-slate-600">{k.status==="en_cours"?"En cours / compléments":"En attente de décision"}</span>
              <span className="mt-1 inline-block text-sm font-bold text-sky-800 underline">Ouvrir le dossier de vérification #{k.id}</span>
            </Link>
          ))}
          {kycPending.data?.length === 0 && <p className="text-sm text-slate-500">Aucun dossier en attente.</p>}
        </div>
      </section>

      {/* Candidatures de location flotte (server/routers/rentalApplications.ts) —
          une candidature soumise ne devient jamais une réservation confirmée
          sans cette décision explicite : approuver fixe un acompte réel (jamais
          un défaut inventé), refuser peut préciser un motif. */}
      <section className="mt-10" id="admin-candidatures-de-location-flotte" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-candidatures-de-location-flotte")}>
        <h2 className="text-lg font-bold text-slate-800">Candidatures de location flotte</h2>
        <div className="mt-3 space-y-2">
          {rentalAppsQ.data?.map((a: any) => (
            <div key={a.id} className="card p-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-700">Candidature #{a.id} — {a.applicantType}</span>
                <span className="text-xs text-slate-400">{a.createdAt ? new Date(a.createdAt).toLocaleDateString("fr-FR") : "—"}</span>
              </div>
              <div className="mt-2 flex gap-2">
                <button
                  className="btn-primary !py-1.5 !text-xs"
                  onClick={() => {
                    const montant = prompt("Montant de l'acompte à fixer (EUR) :", "");
                    if (montant == null) return;
                    const n = Number(montant);
                    if (!(n > 0)) return;
                    decideRentalApp.mutate({ id: a.id, decision: "approved", depositAmount: n, depositCurrency: "EUR" });
                  }}
                >
                  Approuver
                </button>
                <button
                  className="btn-outline !py-1.5 !text-xs"
                  onClick={() => {
                    const raison = prompt("Motif du refus (optionnel) :", "") ?? undefined;
                    decideRentalApp.mutate({ id: a.id, decision: "rejected", rejectionReason: raison || undefined });
                  }}
                >
                  Refuser
                </button>
              </div>
            </div>
          ))}
          {rentalAppsQ.data?.length === 0 && <p className="text-sm text-slate-500">Aucune candidature en attente.</p>}
        </div>
      </section>

      {/* Candidatures payées — créer le contrat de location (server/routers/rentalContracts.ts) :
          véhicule et dates réels fixés explicitement par l'agent à cet instant,
          jamais devinés ni calculés côté client. */}
      <section className="mt-10" id="admin-candidatures-payees-creer-le-contrat" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-candidatures-payees-creer-le-contrat")}>
        <h2 className="text-lg font-bold text-slate-800">Candidatures payées — créer le contrat</h2>
        <div className="mt-3 space-y-2">
          {rentalAppsPaidQ.data?.map((a: any) => (
            <div key={a.id} className="card p-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-700">Candidature #{a.id} — {a.applicantType} — acompte réglé</span>
                <span className="text-xs text-slate-400">{a.createdAt ? new Date(a.createdAt).toLocaleDateString("fr-FR") : "—"}</span>
              </div>
              <div className="mt-2">
                <button
                  className="btn-primary !py-1.5 !text-xs"
                  onClick={() => {
                    const vehicleIdStr = prompt("Id de l'annonce (véhicule) à attribuer :", "");
                    if (vehicleIdStr == null) return;
                    const vehicleId = Number(vehicleIdStr);
                    if (!(vehicleId > 0)) return;
                    const startDate = prompt("Date de début (AAAA-MM-JJ) :", new Date().toISOString().slice(0, 10));
                    if (startDate == null) return;
                    const endDate = prompt("Date de fin (AAAA-MM-JJ, laisser vide si indéterminée) :", "") || undefined;
                    createRentalContract.mutate({ applicationId: a.id, vehicleId, startDate, endDate });
                  }}
                >
                  Créer le contrat
                </button>
                {createRentalContract.isError && <p className="mt-1 text-xs font-semibold text-red-600">{createRentalContract.error.message}</p>}
              </div>
            </div>
          ))}
          {rentalAppsPaidQ.data?.length === 0 && <p className="text-sm text-slate-500">Aucune candidature payée en attente de contrat.</p>}
        </div>
      </section>

      {/* Accès compacts — les listes restent les mêmes, consultables à la demande. */}
      <div className="admin-recent-disclosures grid gap-3" hidden={!recentVisible}>
        <section id="admin-comptes" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-comptes")} data-admin-label="Comptes">
          <BackofficeDisclosure id="admin-comptes" title="Comptes" description="Jusqu’à 30 comptes récents" read={usersList} unit="affichés" hash={hash} navigationKey={navigationKey} key={user?.id+":"+user?.role}>
            <div className="mt-3 space-y-1">
          {usersList.data?.map((u) => (
            <div key={u.id} className="card flex flex-wrap items-center justify-between gap-2 p-2 text-sm">
              <span className="min-w-0 flex-1 break-words text-slate-700"><strong>{u.name}</strong><span className="block break-all text-xs text-slate-600">{u.email}</span><span className="text-xs text-slate-500">{ROLE_LABELS[u.role]??u.role}</span></span>
              {u.role !== "super_admin" && (direction ? (
                <button className="btn-outline !py-1 !text-xs" onClick={() => { if (confirm(`Supprimer ${u.email} ?`)) deleteUser.mutate({ userId: u.id }); }}>Supprimer</button>
              ) : (
                <button className="btn-outline !py-1 !text-xs" onClick={() => requestDeletion.mutate({ userId: u.id })}>Demander suppression</button>
              ))}
            </div>
          ))}
        </div>
        {usersList.data?.length===0&&<p className="text-sm text-slate-500">Aucun compte dans cette liste.</p>}
        {!direction && requestDeletion.isSuccess && <p className="mt-2 text-sm text-green-600">Demande envoyée à la Direction pour approbation.</p>}

          </BackofficeDisclosure>
        </section>
        {direction&&<section id="admin-derniers-paiements" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-derniers-paiements")} data-admin-label="Derniers paiements">
          <BackofficeDisclosure id="admin-derniers-paiements" title="Derniers paiements" description="Jusqu’à 20 paiements du registre" read={payments} unit="affichés" hash={hash} navigationKey={navigationKey} key={user?.id+":"+user?.role}>
            <div className="mt-3 space-y-1">
            {payments.data?.map((p) => (
              <div key={p.id} className="card flex flex-wrap items-center justify-between gap-2 p-2 text-sm">
                <span className="min-w-0 flex-1 break-words text-slate-600">#{p.id} · {translated(PAYMENT_TYPE_LABELS,p.type)}</span>
                <span className="font-semibold">{p.amount} {p.currency}</span>
                <span className="text-xs text-slate-400">{translated(PAYMENT_STATUS_LABELS,p.status)}</span>
                <Link className="inline-flex min-h-11 items-center font-bold text-sky-800 underline" to={`/superadmin/admin-paiements?paiement=${p.id}`}>Ouvrir le dossier paiement #{p.id}</Link>
              </div>
            ))}
            {payments.data?.length === 0 && <p className="text-sm text-slate-500">Aucun paiement.</p>}
          </div>

          </BackofficeDisclosure>
        </section>}
        <section id="admin-dernieres-reservations" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-dernieres-reservations")} data-admin-label="Dernières réservations">
          <BackofficeDisclosure id="admin-dernieres-reservations" title="Dernières réservations" description="Jusqu’à 20 réservations récentes" read={reservations} unit="affichées" hash={hash} navigationKey={navigationKey} key={user?.id+":"+user?.role}>
            <div className="mt-3 space-y-1">
            {reservations.data?.map((r) => (
              <div key={r.id} className="card flex flex-wrap items-center justify-between gap-2 p-2 text-sm">
                <span className="min-w-0 flex-1 break-words text-slate-600">#{r.id} · {translated(RESERVATION_TYPE_LABELS,r.type)}</span>
                <span className="text-xs text-slate-400">{translated(RESERVATION_STATUS_LABELS,r.status)}</span>
              </div>
            ))}
            {reservations.data?.length === 0 && <p className="text-sm text-slate-500">Aucune réservation.</p>}
          </div>

          </BackofficeDisclosure>
        </section>
        <section id="admin-messages-support" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-messages-support")} data-admin-label="Messages & support">
          <BackofficeDisclosure id="admin-messages-support" title="Messages & support" description="Tickets au statut ouvert, tous les messages accessibles" read={ticketsListQ} count={ticketsListQ.data?.filter(t=>t.status==="ouvert").length} unit="ouverts" warning hash={hash} navigationKey={navigationKey} key={user?.id+":"+user?.role}>
            <p className="text-xs text-slate-500">Messages envoyés par les clients via le bouton « Contacter MKA.P-MS ». Répondez ici — le client est notifié.</p>
        <div className="mt-3 space-y-2">
          {ticketsListQ.data?.map((t) => (
            <div key={t.id} className="card p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 break-words">
                  <Link className="font-semibold text-slate-800 underline-offset-4 hover:underline" to={`/admin/support/${t.id}`}>{t.sujet}</Link>
                  <span className="block break-all text-xs text-slate-500">{t.contactNom} · {t.contactEmail}</span>
                </div>
                <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${t.status === "ouvert" ? "bg-amber-100 text-amber-700" : t.status === "resolu" ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-600"}`}>
                  {translated(TICKET_STATUS_LABELS,t.status)}
                </span>
              </div>
              <Link to={`/admin/support/${t.id}`} className="mt-2 inline-flex min-h-11 items-center text-sm font-bold text-sky-800 underline">Ouvrir le dossier complet →</Link><p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-600">{t.message}</p>
              {t.response && (
                <div className="mt-2 rounded-lg border-l-2 border-gold bg-gold-soft p-2">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-gold-dark">Réponse envoyée</p>
                  <p className="mt-0.5 whitespace-pre-wrap break-words text-sm text-slate-700">{t.response}</p>
                </div>
              )}
              <form
                className="mt-2 flex flex-col gap-2 sm:flex-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  const txt = ticketReply[t.id]?.trim();
                  if (txt) respondTicket.mutate({ id: t.id, response: txt, status: "resolu" });
                }}
              >
                <input
                  className="input min-w-0 flex-1"
                  placeholder={t.response ? "Ajouter une réponse…" : "Votre réponse au client…"}
                  value={ticketReply[t.id] ?? ""}
                  onChange={(e) => setTicketReply((s) => ({ ...s, [t.id]: e.target.value }))}
                />
                <button className="btn-primary !text-sm" disabled={respondTicket.isPending}>Répondre</button>
                {t.status !== "ferme" && (
                  <button type="button" className="btn-outline !text-sm" onClick={() => setTicketStatus.mutate({ id: t.id, status: "ferme" })}>Clôturer</button>
                )}
              </form>
            </div>
          ))}
          {ticketsListQ.data?.length === 0 && <p className="text-sm text-slate-500">Aucun message pour le moment.</p>}
        </div>

          </BackofficeDisclosure>
        </section>
      </div>

      </>)}

      {/* ═══════ ONGLET ADMINISTRATEUR / DIRECTEUR ═══════ */}
      {activeTab === "direction" && direction && (
        <>
          {/* Demandes de suppression à approuver */}
          <section className="mt-12 border-t border-slate-200 pt-8" id="admin-demandes-de-suppression-de-compte" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-demandes-de-suppression-de-compte")}>
            <h2 className="text-lg font-bold text-slate-800">Demandes de suppression de compte <span className="text-xs font-normal text-gold-dark">(Direction)</span></h2>
            <div className="mt-3 space-y-1">
              {deletionRequests.data?.filter((r) => r.status === "en_attente").map((r) => (
                <div key={r.id} className="card flex items-center justify-between p-2 text-sm">
                  <span className="text-slate-700">{r.targetName ?? r.targetEmail} <span className="text-xs text-slate-400">demandé par #{r.requestedBy}</span></span>
                  <div className="flex gap-2">
                    <button className="btn-primary !py-1 !text-xs" onClick={() => decideDeletion.mutate({ requestId: r.id, approve: true })}>Approuver</button>
                    <button className="btn-outline !py-1 !text-xs" onClick={() => decideDeletion.mutate({ requestId: r.id, approve: false })}>Refuser</button>
                  </div>
                </div>
              ))}
              {deletionRequests.data?.filter((r) => r.status === "en_attente").length === 0 && <p className="text-sm text-slate-500">Aucune demande en attente.</p>}
            </div>
          </section>
          {/* Équipe interne */}
          <section className="mt-12 border-t border-slate-200 pt-8" id="admin-equipe-interne" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-equipe-interne")}>
            <h2 className="text-lg font-bold text-slate-800">Équipe interne <span className="text-xs font-normal text-gold-dark">(Direction)</span></h2>
            <form
              className="mt-3 grid gap-2 md:grid-cols-6"
              onSubmit={(e) => { e.preventDefault(); createStaff.mutate(staff); }}
            >
              <input className="input" placeholder="Nom" value={staff.name} onChange={(e) => setStaff({ ...staff, name: e.target.value })} required />
              <input className="input" type="email" placeholder="Email" value={staff.email} onChange={(e) => setStaff({ ...staff, email: e.target.value })} required />
              <input className="input" type="password" placeholder="Mot de passe (8+)" value={staff.password} onChange={(e) => setStaff({ ...staff, password: e.target.value })} required minLength={8} />
              <select className="input" aria-label="Rôle" value={staff.role} disabled={isPositionExterne(staff.staffPosition)} onChange={(e) => setStaff({ ...staff, role: e.target.value as "employee" | "admin" })}>
                <option value="employee">Employé</option>
                {user?.role === "super_admin" && <option value="admin">Administration</option>}
              </select>
              <select className="input" aria-label="Poste" value={staff.staffPosition ?? ""} onChange={(e) => setStaff({ ...staff, staffPosition: (e.target.value || undefined) as PositionAttribuable | undefined })}>
                <option value="">Poste non renseigné</option>
                {POSITIONS_ATTRIBUABLES.map((k) => <option key={k} value={k}>{STAFF_LABELS[k]}</option>)}
              </select>
              <button className="btn-primary !text-sm" disabled={createStaff.isPending}>Créer le compte</button>
            </form>
            {createStaff.error && <p className="mt-2 text-sm text-red-600">{createStaff.error.message}</p>}
            <div className="mt-4 space-y-1">
              {staffList.data?.map((s) => (
                <div key={s.id} className="card flex flex-wrap items-center justify-between gap-2 p-2 text-sm">
                  <div className="min-w-0 flex-1 break-words">
                    <span className="text-slate-700 font-medium">{s.name}</span>
                    <span className="text-slate-400"> — {s.email}</span>
                    <span className="ml-2 inline-flex items-center gap-1">
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${s.role === "super_admin" ? "bg-[#D4AF37]/20 text-[#D4AF37]" : s.role === "admin" ? "bg-blue-100 text-blue-700" : "bg-slate-100 text-slate-600"}`}>{s.role === "super_admin" ? "PDG" : s.role === "admin" ? "Admin" : s.role === "employee" ? "Employ\u00e9" : "Externe"}</span>
                      {s.staffPosition && <span className="px-1.5 py-0.5 rounded bg-slate-50 text-[9px] text-slate-500">{STAFF_LABELS[s.staffPosition as StaffPosition] ?? s.staffPosition}</span>}
                    </span>
                  </div>
                  {direction&&["employee","admin","super_admin"].includes(s.role)&&<Link className="inline-flex min-h-11 items-center text-sm font-bold text-sky-800 underline" to={`/superadmin/admin-employes?employe=${s.id}`}>Ouvrir la fiche employé #{s.id}</Link>}
                  {s.role !== "super_admin" && (
                    <button className="btn-outline !py-1 !text-xs" onClick={() => { if (confirm(`Supprimer ${s.email} ?`)) deleteUser.mutate({ userId: s.id }); }}>Supprimer</button>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* Compte de démonstration COMMAND (revue Google Play Console) */}
          {pdg && (
            <section className="mt-12 border-t border-slate-200 pt-8" id="admin-revue-google-play-compte-de-demonstration-command" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-revue-google-play-compte-de-demonstration-command")}>
              <h2 className="text-lg font-bold text-slate-800">Revue Google Play — compte de démonstration COMMAND <span className="text-xs font-normal text-gold-dark">(PDG)</span></h2>
              <p className="mt-1 text-xs text-slate-500">
                Crée un compte sans droit d'administration réel (rôle « Particulier »), qui voit à la place du vrai
                back-office un écran statique avec des données d'exemple. Aucun dossier, paiement ni compte réel n'y
                est jamais accessible.
              </p>
              <form
                className="mt-3 flex flex-wrap gap-2"
                onSubmit={(e) => { e.preventDefault(); creerCompteDemoCommand.mutate({ libelle: libelleDemoCommand }); }}
              >
                <input className="input flex-1 min-w-[220px]" placeholder="Libellé du compte" value={libelleDemoCommand} onChange={(e) => setLibelleDemoCommand(e.target.value)} />
                <button className="btn-primary !text-sm" disabled={creerCompteDemoCommand.isPending}>
                  {creerCompteDemoCommand.isPending ? "Création…" : "Créer un compte de démonstration"}
                </button>
              </form>
              {creerCompteDemoCommand.error && <p className="mt-2 text-sm text-red-600">{creerCompteDemoCommand.error.message}</p>}
              {identifiantsDemoCommand && (
                <div className="mt-3 rounded-xl border border-green-200 bg-green-50 p-3 text-sm">
                  <p className="font-bold text-green-800">Compte créé — copie ces identifiants maintenant, ils ne seront plus jamais affichés :</p>
                  <p className="mt-1 font-mono text-xs text-green-900">Email : {identifiantsDemoCommand.email}</p>
                  <p className="font-mono text-xs text-green-900">Mot de passe : {identifiantsDemoCommand.motDePasse}</p>
                </div>
              )}
              <div className="mt-4 space-y-1">
                {comptesDemoCommand.data?.map((c) => (
                  <div key={c.id} className="card flex items-center justify-between p-2 text-sm">
                    <div>
                      <span className="text-slate-700 font-medium">{c.name}</span>
                      <span className="text-slate-400"> — {c.email}</span>
                      <span className="ml-2 inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-100 text-amber-700">Démo COMMAND</span>
                    </div>
                    <button className="btn-outline !py-1 !text-xs" onClick={() => { if (confirm(`Révoquer l'accès de démonstration ${c.email} ?`)) revoquerCompteDemoCommand.mutate({ userId: c.id }); }}>Révoquer</button>
                  </div>
                ))}
                {comptesDemoCommand.data?.length === 0 && <p className="text-sm text-slate-500">Aucun compte de démonstration actif.</p>}
              </div>
              <ReviewProvisioning />
            </section>
          )}

          {/* Codes promo */}
          <section className="mt-10" id="admin-codes-promotionnels" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-codes-promotionnels")}>
            <h2 className="text-lg font-bold text-slate-800">Codes promotionnels <span className="text-xs font-normal text-gold-dark">(Direction)</span></h2>
            <form
              className="mt-3 grid gap-2 md:grid-cols-4"
              onSubmit={(e) => { e.preventDefault(); createPromo.mutate({ ...promo, value: Number(promo.value) }); }}
            >
              <input className="input" placeholder="CODE" value={promo.code} onChange={(e) => setPromo({ ...promo, code: e.target.value })} required />
              <select className="input" value={promo.type} onChange={(e) => setPromo({ ...promo, type: e.target.value as "pourcentage" | "montant" })}>
                <option value="pourcentage">Pourcentage (%)</option>
                <option value="montant">Montant (centimes)</option>
              </select>
              <input className="input" type="number" placeholder="Valeur" value={promo.value} onChange={(e) => setPromo({ ...promo, value: Number(e.target.value) })} required />
              <button className="btn-primary !text-sm" disabled={createPromo.isPending}>Créer le code</button>
            </form>
            <div className="mt-4 space-y-1">
              {promoList.data?.map((p) => (
                <div key={p.id} className="card flex items-center justify-between p-2 text-sm">
                  <span className="text-slate-700">
                    <span className="font-semibold">{p.code}</span> — {p.value}{p.type === "pourcentage" ? "%" : " ct"} · utilisé {p.usedCount}×
                    {!p.active && <span className="ml-2 text-xs text-red-500">(inactif)</span>}
                  </span>
                  <div className="flex gap-2">
                    <button className="btn-outline !py-1 !text-xs" onClick={() => updatePromo.mutate({ id: p.id, active: !p.active })}>{p.active ? "Désactiver" : "Activer"}</button>
                    <button className="btn-outline !py-1 !text-xs" onClick={() => { if (confirm(`Supprimer ${p.code} ?`)) deletePromo.mutate({ id: p.id }); }}>Supprimer</button>
                  </div>
                </div>
              ))}
              {promoList.data?.length === 0 && <p className="text-sm text-slate-500">Aucun code promo.</p>}
            </div>
          </section>

          {/* Traçabilité — radar Direction */}
          <section className="mt-10" id="admin-tracabilite-journal-des-actions" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-tracabilite-journal-des-actions")}>
            <h2 className="text-lg font-bold text-slate-800">Traçabilité — journal des actions <span className="text-xs font-normal text-gold-dark">(Direction)</span></h2>
            <p className="text-xs text-slate-500">Toutes les actions des employés et de la Direction sont enregistrées.</p>
            <div className="mt-3 max-h-80 space-y-1 overflow-y-auto">
              {auditLog.data?.map((l) => (
                <div key={l.id} className="card flex flex-wrap items-center justify-between gap-2 p-2 text-xs">
                  <span className="font-mono text-slate-700">{l.action}{l.entityType ? ` · ${l.entityType}#${l.entityId ?? ""}` : ""}</span>
                  <span className="text-slate-400">{l.actorEmail ?? `#${l.actorId}`}{l.ipAddress ? ` · ${l.ipAddress}` : ""} · {new Date(l.createdAt).toLocaleString("fr-FR")}</span>
                </div>
              ))}
              {auditLog.data?.length === 0 && <p className="text-sm text-slate-500">Aucune action enregistrée pour l'instant.</p>}
            </div>
          </section>

        </>
      )}

      {/* ═══════ ONGLET SUPER ADMIN ═══════ */}
      {activeTab === "superadmin" && direction && (
        <>
          {/* Système Intelligent — accès rapide (PDG uniquement) */}
          {user?.role === "super_admin" && (
          <section className="mt-10" id="admin-systeme-intelligent-acces-rapide" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-systeme-intelligent-acces-rapide")} data-admin-label="Système Intelligent — accès rapide">
            <Link to="/superadmin/smart-engine" className="flex items-center gap-4 rounded-xl border-2 border-[#D4AF37] bg-gradient-to-r from-[#111] to-[#1a1a1a] p-5 shadow-lg hover:shadow-xl transition">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#D4AF37]/20"><span className="text-2xl">&#x1F9E0;</span></div>
              <div className="flex-1">
                <p className="text-base font-bold text-[#D4AF37]">Syst&egrave;me Intelligent MKA.P-MS</p>
                <p className="text-xs text-white/60">Centre de contr&ocirc;le — recherches, doublons, fraude, sant&eacute;, apprentissage</p>
              </div>
              <ChevronDown size={18} className="text-[#D4AF37] -rotate-90" />
            </Link>
          </section>
          )}
          {/* Centre de contrôle des modules (Partie 6 §7) */}
          <section className="mt-10" id="admin-centre-de-controle-des-modules" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-centre-de-controle-des-modules")}>
            <h2 className="text-lg font-bold text-slate-800">Centre de contrôle des modules <span className="text-xs font-normal text-gold-dark">(Super Admin)</span></h2>
            <p className="text-xs text-slate-500">Activez, masquez ou mettez en maintenance chaque univers — sans casser les autres.</p>
            <div className="mt-3 overflow-x-auto">
              <table className="admin-responsive-register w-full text-sm" aria-label="Centre de contrôle des modules">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                    <th className="py-2">Module</th>
                    <th className="py-2">État</th>
                    <th className="py-2">Visible public</th>
                  </tr>
                </thead>
                <tbody>
                  {modulesList.data?.map((m) => (
                    <tr key={m.code} className="border-b border-slate-50">
                      <td data-label="Module" className="py-2">
                        <p className="font-semibold text-slate-800">{m.nom}</p>
                        <p className="text-xs text-slate-400">{m.code}</p>
                      </td>
                      <td data-label="État" className="py-2">
                        <select
                          aria-label={"État du module "+m.nom} className="input !py-1 !text-xs"
                          value={m.status}
                          onChange={(e) => setModuleStatus.mutate({ code: m.code, status: e.target.value as "active" | "masque" | "maintenance" | "desactive" })}
                        >
                          <option value="active">Actif</option>
                          <option value="masque">Masqué</option>
                          <option value="maintenance">Maintenance</option>
                          <option value="desactive">Désactivé</option>
                        </select>
                      </td>
                      <td data-label="Visible public" className="py-2">
                        <button
                          aria-label={"Visibilité publique du module "+m.nom+" : "+(m.visiblePublic?"Oui":"Non")} className="btn-outline !py-1 !text-xs"
                          onClick={() => updateModule.mutate({ code: m.code, visiblePublic: !m.visiblePublic })}
                        >
                          {m.visiblePublic ? "Oui" : "Non"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {modulesList.data?.length === 0 && <p className="text-sm text-slate-500">Aucun module.</p>}
            </div>
          </section>

          {/* Partenaires (Partie 15) */}
          <section className="mt-10" id="admin-partenaires" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-partenaires")}>
            <h2 className="text-lg font-bold text-slate-800">Partenaires <span className="text-xs font-normal text-gold-dark">(Direction)</span></h2>
            <form
              className="mt-3 flex flex-wrap gap-2"
              onSubmit={(e) => { e.preventDefault(); if (partner.name) createPartner.mutate({ name: partner.name, type: partner.type as "autre", country: partner.country || undefined }); }}
            >
              <input className="input max-w-xs" placeholder="Nom du partenaire" value={partner.name} onChange={(e) => setPartner({ ...partner, name: e.target.value })} />
              <select className="input max-w-[200px]" value={partner.type} onChange={(e) => setPartner({ ...partner, type: e.target.value })}>
                <option value="fournisseur_vehicules">Fournisseur véhicules</option>
                <option value="fournisseur_pieces">Fournisseur pièces</option>
                <option value="transporteur">Transporteur</option>
                <option value="garage">Garage partenaire</option>
                <option value="vtc">Société VTC & Taxi</option>
                <option value="depanneur">Dépanneur</option>
                <option value="lavage">Lavage auto</option>
                <option value="karting">Karting</option>
                <option value="autre">Autre</option>
              </select>
              <input className="input max-w-[120px]" placeholder="Pays (FR)" value={partner.country} onChange={(e) => setPartner({ ...partner, country: e.target.value })} />
              <button className="btn-primary !text-sm">Ajouter</button>
            </form>
            <div className="mt-3 space-y-1">
              {partnersList.data?.map((p) => (
                <div key={p.id} className="card flex flex-wrap items-center justify-between gap-2 p-2 text-sm">
                  <span className="min-w-0 break-words text-slate-700">{p.name} <span className="text-xs text-slate-400">({p.type}{p.country ? ` · ${p.country}` : ""})</span></span>
                  <Link className="inline-flex min-h-11 items-center font-bold text-sky-800 underline" to={`/superadmin/partenaires/reseau/${p.id}`}>Ouvrir le dossier partenaire #{p.id}</Link>
                  <div className="flex flex-wrap gap-2">
                    <button className="btn-outline !py-1 !text-xs" onClick={() => setPartnerActive.mutate({ id: p.id, active: !p.active })}>{p.active ? "Actif" : "Inactif"}</button>
                    <button className="btn-outline !py-1 !text-xs" onClick={() => { if (confirm(`Supprimer ${p.name} ?`)) deletePartner.mutate({ id: p.id }); }}>Supprimer</button>
                  </div>
                </div>
              ))}
              {partnersList.data?.length === 0 && <p className="text-sm text-slate-500">Aucun partenaire.</p>}
            </div>
          </section>

          {/* Multi-entrepôts (Partie 10) */}
          <section className="mt-10" id="admin-entrepots" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-entrepots")}>
            <h2 className="text-lg font-bold text-slate-800">Entrepôts <span className="text-xs font-normal text-gold-dark">(Direction)</span></h2>
            <form
              className="mt-3 flex flex-wrap gap-2"
              onSubmit={(e) => { e.preventDefault(); if (warehouse.nom) createWarehouse.mutate({ nom: warehouse.nom, countryCode: warehouse.countryCode, ville: warehouse.ville || undefined, type: warehouse.type as "mixte" }); }}
            >
              <input className="input max-w-xs" placeholder="Nom (Entrepôt Conakry)" value={warehouse.nom} onChange={(e) => setWarehouse({ ...warehouse, nom: e.target.value })} />
              <input className="input max-w-[120px]" placeholder="Pays (GN)" value={warehouse.countryCode} onChange={(e) => setWarehouse({ ...warehouse, countryCode: e.target.value })} />
              <input className="input max-w-[160px]" placeholder="Ville" value={warehouse.ville} onChange={(e) => setWarehouse({ ...warehouse, ville: e.target.value })} />
              <select className="input max-w-[160px]" value={warehouse.type} onChange={(e) => setWarehouse({ ...warehouse, type: e.target.value })}>
                <option value="mixte">Mixte</option>
                <option value="vehicules">Véhicules</option>
                <option value="pieces">Pièces</option>
              </select>
              <button className="btn-primary !text-sm">Ajouter</button>
            </form>
            <div className="mt-3 space-y-1">
              {warehousesList.data?.map((w) => (
                <div key={w.id} className="card flex items-center justify-between p-2 text-sm">
                  <span className="text-slate-700">{w.nom} <span className="text-xs text-slate-400">({w.countryCode}{w.ville ? ` · ${w.ville}` : ""} · {w.type})</span></span>
                  <span className={`text-xs ${w.active ? "text-green-600" : "text-slate-400"}`}>{w.active ? "Actif" : "Inactif"}</span>
                </div>
              ))}
              {warehousesList.data?.length === 0 && <p className="text-sm text-slate-500">Aucun entrepôt.</p>}
            </div>
          </section>

          {/* International — catalogue mondial des pays (Parties 14 & 19) */}
          <section className="mt-10" id="admin-international-pays-du-monde" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-international-pays-du-monde")}>
            <h2 className="text-lg font-bold text-slate-800">International — pays du monde <span className="text-xs font-normal text-gold-dark">(Direction)</span></h2>
            <p className="text-xs text-slate-500">Tous les pays du monde (Europe comprise). Activez progressivement les marchés en un clic (devise + règles import/douane).</p>
            <p className="mt-1 text-xs text-slate-400">{countriesList.data?.length ?? 0} pays au catalogue · {countriesList.data?.filter((c) => c.active).length ?? 0} actifs</p>
            <div className="mt-3 grid max-h-96 gap-2 overflow-y-auto md:grid-cols-3">
              {countriesList.data?.map((c) => (
                <div key={c.id} className="card flex items-center justify-between p-2 text-sm">
                  <span className="text-slate-700">{c.name} <span className="text-xs text-slate-400">({c.code} · {c.currency})</span></span>
                  <button className={`btn-outline !py-1 !text-xs ${c.active ? "!border-green-500 !text-green-600" : ""}`} onClick={() => setCountryActive.mutate({ code: c.code, active: !c.active })}>{c.active ? "Actif" : "Inactif"}</button>
                </div>
              ))}
              {countriesList.data?.length === 0 && <p className="text-sm text-slate-500">Aucun pays configuré.</p>}
            </div>
          </section>

          {/* Partie 19 §4 — Objectifs / stats par pays */}
          <section className="mt-10" id="admin-stats-par-pays" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-stats-par-pays")}>
            <h2 className="text-lg font-bold text-slate-800">Stats par pays <span className="text-xs font-normal text-gold-dark">(Direction)</span></h2>
            <p className="text-xs text-slate-500">Utilisateurs et annonces par pays — suivi de l'expansion.</p>
            <div className="mt-3 overflow-x-auto">
              <table className="admin-responsive-register w-full text-sm" aria-label="Statistiques par pays">
                <thead><tr className="text-left text-xs text-slate-500"><th className="py-1">Pays</th><th>Statut</th><th>Utilisateurs</th><th>Annonces</th></tr></thead>
                <tbody>
                  {countryStats.data?.filter((c) => c.active || c.users > 0 || c.annonces > 0).map((c) => (
                    <tr key={c.code} className="border-t border-slate-100">
                      <td data-label="Pays" className="py-1 text-slate-700">{c.name} <span className="text-xs text-slate-400">({c.code})</span></td>
                      <td data-label="Statut" className={c.active ? "text-green-600" : "text-slate-400"}>{c.active ? "Actif" : "Inactif"}</td>
                      <td data-label="Utilisateurs" className="font-semibold">{c.users}</td>
                      <td data-label="Annonces" className="font-semibold">{c.annonces}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Partie 19 — Gouvernance : filiales, sites, franchises */}
          <section className="mt-10" id="admin-gouvernance-filiales" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-gouvernance-filiales")}>
            <h2 className="text-lg font-bold text-slate-800">Gouvernance — filiales <span className="text-xs font-normal text-gold-dark">(Direction)</span></h2>
            <p className="text-xs text-slate-500">Niveau Pays. Chaque filiale gère ses équipes/véhicules sans accéder aux autres pays.</p>
            <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (subsidiary.name) createSubsidiary.mutate({ name: subsidiary.name, countryCode: subsidiary.countryCode, city: subsidiary.city || undefined }); }}>
              <input className="input max-w-xs" placeholder="Nom (MKA Guinée)" value={subsidiary.name} onChange={(e) => setSubsidiary({ ...subsidiary, name: e.target.value })} />
              <input className="input max-w-[120px]" placeholder="Pays (GN)" value={subsidiary.countryCode} onChange={(e) => setSubsidiary({ ...subsidiary, countryCode: e.target.value })} />
              <input className="input max-w-[160px]" placeholder="Ville" value={subsidiary.city} onChange={(e) => setSubsidiary({ ...subsidiary, city: e.target.value })} />
              <button className="btn-primary !text-sm">Ajouter</button>
            </form>
            <div className="mt-3 space-y-1">
              {subsidiariesList.data?.map((s) => (
                <div key={s.id} className="card flex items-center justify-between p-2 text-sm"><span className="text-slate-700">{s.name} <span className="text-xs text-slate-400">({s.countryCode}{s.city ? ` · ${s.city}` : ""})</span></span><span className={`text-xs ${s.active ? "text-green-600" : "text-slate-400"}`}>{s.active ? "Active" : "Inactive"}</span></div>
              ))}
              {subsidiariesList.data?.length === 0 && <p className="text-sm text-slate-500">Aucune filiale.</p>}
            </div>
          </section>

          <section className="mt-10" id="admin-gouvernance-sites-locaux" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-gouvernance-sites-locaux")}>
            <h2 className="text-lg font-bold text-slate-800">Gouvernance — sites locaux <span className="text-xs font-normal text-gold-dark">(Direction)</span></h2>
            <p className="text-xs text-slate-500">Niveau Ville : agence, entrepôt, garage, karting, lavage (apparaissent sur la carte mondiale si géolocalisés).</p>
            <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (site.name) createSite.mutate({ name: site.name, type: site.type as "agence", countryCode: site.countryCode, city: site.city || undefined }); }}>
              <input className="input max-w-xs" placeholder="Nom (Agence Dakar)" value={site.name} onChange={(e) => setSite({ ...site, name: e.target.value })} />
              <select className="input max-w-[150px]" value={site.type} onChange={(e) => setSite({ ...site, type: e.target.value })}>
                <option value="agence">Agence</option><option value="entrepot">Entrepôt</option><option value="garage">Garage</option><option value="karting">Karting</option><option value="lavage">Lavage</option><option value="autre">Autre</option>
              </select>
              <input className="input max-w-[120px]" placeholder="Pays (SN)" value={site.countryCode} onChange={(e) => setSite({ ...site, countryCode: e.target.value })} />
              <input className="input max-w-[160px]" placeholder="Ville" value={site.city} onChange={(e) => setSite({ ...site, city: e.target.value })} />
              <button className="btn-primary !text-sm">Ajouter</button>
            </form>
            <div className="mt-3 space-y-1">
              {sitesList.data?.map((s) => (
                <div key={s.id} className="card flex items-center justify-between p-2 text-sm"><span className="text-slate-700">{s.name} <span className="text-xs text-slate-400">({s.type} · {s.countryCode}{s.city ? ` · ${s.city}` : ""})</span></span></div>
              ))}
              {sitesList.data?.length === 0 && <p className="text-sm text-slate-500">Aucun site.</p>}
            </div>
          </section>

          <section className="mt-10" id="admin-franchises" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-franchises")}>
            <h2 className="text-lg font-bold text-slate-800">Franchises <span className="text-xs font-normal text-gold-dark">(Direction)</span></h2>
            <p className="text-xs text-slate-500">Garage / lavage / karting en franchise : contrat, zone, redevance, statut.</p>
            <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (franchise.name) createFranchise.mutate({ name: franchise.name, type: franchise.type as "garage", countryCode: franchise.countryCode, zone: franchise.zone || undefined }); }}>
              <input className="input max-w-xs" placeholder="Nom" value={franchise.name} onChange={(e) => setFranchise({ ...franchise, name: e.target.value })} />
              <select className="input max-w-[150px]" value={franchise.type} onChange={(e) => setFranchise({ ...franchise, type: e.target.value })}>
                <option value="garage">Garage</option><option value="lavage">Lavage</option><option value="karting">Karting</option><option value="agence">Agence</option><option value="autre">Autre</option>
              </select>
              <input className="input max-w-[120px]" placeholder="Pays (CI)" value={franchise.countryCode} onChange={(e) => setFranchise({ ...franchise, countryCode: e.target.value })} />
              <input className="input max-w-[160px]" placeholder="Zone (Abidjan)" value={franchise.zone} onChange={(e) => setFranchise({ ...franchise, zone: e.target.value })} />
              <button className="btn-primary !text-sm">Ajouter</button>
            </form>
            <div className="mt-3 space-y-1">
              {franchisesList.data?.map((f) => (
                <div key={f.id} className="card flex items-center justify-between p-2 text-sm">
                  <span className="text-slate-700">{f.name} <span className="text-xs text-slate-400">({f.type} · {f.countryCode}{f.zone ? ` · ${f.zone}` : ""})</span></span>
                  <select className="input !py-1 !text-xs max-w-[140px]" value={f.status} onChange={(e) => setFranchiseStatus.mutate({ id: f.id, status: e.target.value as "active" })}>
                    <option value="prospect">Prospect</option><option value="active">Active</option><option value="suspendue">Suspendue</option><option value="resiliee">Résiliée</option>
                  </select>
                </div>
              ))}
              {franchisesList.data?.length === 0 && <p className="text-sm text-slate-500">Aucune franchise.</p>}
            </div>
          </section>

          {/* Partie 21 — Assurances (polices par univers) */}
          <section className="mt-10" id="admin-assurances" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-assurances")}>
            <h2 className="text-lg font-bold text-slate-800">Assurances <span className="text-xs font-normal text-gold-dark">(Direction)</span></h2>
            <p className="text-xs text-slate-500">Polices par univers : location, transport, garage, VTC, livraison. (Contrats & archivage légal gérés par le moteur de contrats.)</p>
            <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (insurance.compagnie) createInsurance.mutate({ type: insurance.type as "location", compagnie: insurance.compagnie, numeroPolice: insurance.numeroPolice || undefined }); }}>
              <select className="input max-w-[150px]" value={insurance.type} onChange={(e) => setInsurance({ ...insurance, type: e.target.value })}>
                <option value="location">Location</option><option value="transport">Transport</option><option value="garage">Garage</option><option value="vtc">VTC & Taxi</option><option value="livraison">Livraison</option><option value="autre">Autre</option>
              </select>
              <input className="input max-w-xs" placeholder="Compagnie" value={insurance.compagnie} onChange={(e) => setInsurance({ ...insurance, compagnie: e.target.value })} />
              <input className="input max-w-[160px]" placeholder="N° police" value={insurance.numeroPolice} onChange={(e) => setInsurance({ ...insurance, numeroPolice: e.target.value })} />
              <button className="btn-primary !text-sm">Ajouter</button>
            </form>
            <div className="mt-3 space-y-1">
              {insuranceList.data?.map((p) => (
                <div key={p.id} className="card flex items-center justify-between p-2 text-sm"><span className="text-slate-700">{p.compagnie} <span className="text-xs text-slate-400">({p.type}{p.numeroPolice ? ` · ${p.numeroPolice}` : ""})</span></span><span className={`text-xs ${p.status === "active" ? "text-green-600" : "text-slate-400"}`}>{p.status}</span></div>
              ))}
              {insuranceList.data?.length === 0 && <p className="text-sm text-slate-500">Aucune police.</p>}
            </div>
          </section>

          {/* Partie 20 — Continuité & sécurité */}
          <section className="mt-10" id="admin-continuite-securite" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-continuite-securite")}>
            <h2 className="text-lg font-bold text-slate-800">Continuité & sécurité <span className="text-xs font-normal text-gold-dark">(Super Admin)</span></h2>
            <div className="mt-3 card flex items-center justify-between p-3 text-sm">
              <div>
                <div className="font-bold text-slate-800">Mode maintenance</div>
                <div className="text-xs text-slate-500">{platformStatus.data?.maintenance ? "Plateforme EN MAINTENANCE" : "Plateforme en service normal"}</div>
              </div>
              <button className={`btn-outline !text-sm ${platformStatus.data?.maintenance ? "!border-amber-500 !text-amber-600" : ""}`} onClick={() => setMaintenance.mutate({ on: !platformStatus.data?.maintenance })}>{platformStatus.data?.maintenance ? "Désactiver" : "Activer"}</button>
            </div>
            <div className="mt-4">
              <div className="text-sm font-bold text-slate-800">Surveillance {monitoring.data && monitoring.data.criticalOpen > 0 && <span className="text-xs font-normal text-red-600">({monitoring.data.criticalOpen} critique(s))</span>}</div>
              <div className="mt-2 space-y-1">
                {monitoring.data?.events.slice(0, 8).map((ev) => (
                  <div key={ev.id} className="card flex items-center justify-between p-2 text-xs">
                    <span className="text-slate-700"><b className={ev.severity === "critical" || ev.severity === "error" ? "text-red-600" : "text-slate-500"}>[{ev.severity}]</b> {ev.source} — {ev.message}</span>
                    {!ev.resolved && <button className="btn-outline !py-0.5 !text-xs" onClick={() => resolveEvent.mutate({ id: ev.id })}>Résolu</button>}
                  </div>
                ))}
                {monitoring.data?.events.length === 0 && <p className="text-sm text-slate-500">Aucun événement enregistré.</p>}
              </div>
            </div>
            <div className="mt-4">
              <div className="text-sm font-bold text-slate-800">Historique des sauvegardes</div>
              <p className="text-xs text-slate-500">Les sauvegardes managées PostgreSQL sont assurées par Railway. Journal applicatif :</p>
              <div className="mt-2 space-y-1">
                {backups.data?.slice(0, 6).map((b) => (
                  <div key={b.id} className="card flex items-center justify-between p-2 text-xs"><span className="text-slate-700">{b.type} · {new Date(b.createdAt).toLocaleString("fr-FR")}</span><span className={b.status === "success" ? "text-green-600" : "text-red-600"}>{b.status}</span></div>
                ))}
                {backups.data?.length === 0 && <p className="text-sm text-slate-500">Aucune sauvegarde journalisée.</p>}
              </div>
            </div>
          </section>

          {/* Partie 23 — MKA.P-MS Lab */}
          <section className="mt-10" id="admin-mka-p-ms-lab" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-mka-p-ms-lab")}>
            <h2 className="text-lg font-bold text-slate-800">MKA.P-MS Lab <span className="text-xs font-normal text-gold-dark">(Super Admin)</span></h2>
            <p className="text-xs text-slate-500">Tester de nouvelles idées (offre, page, service, paiement, Intelligence) sans casser le système principal : brouillon → test → actif → désactivé.</p>
            <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (lab.key && lab.name) createLab.mutate({ key: lab.key, name: lab.name, category: lab.category as "autre" }); }}>
              <input className="input max-w-[180px]" placeholder="clé (ex: offre_test)" value={lab.key} onChange={(e) => setLab({ ...lab, key: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "_") })} />
              <input className="input max-w-xs" placeholder="Nom de l'expérience" value={lab.name} onChange={(e) => setLab({ ...lab, name: e.target.value })} />
              <select className="input max-w-[140px]" value={lab.category} onChange={(e) => setLab({ ...lab, category: e.target.value })}>
                <option value="offre">Offre</option><option value="page">Page</option><option value="service">Service</option><option value="paiement">Paiement</option><option value="ia">Intelligence</option><option value="autre">Autre</option>
              </select>
              <button className="btn-primary !text-sm">Créer</button>
            </form>
            {createLab.error && <p className="mt-2 text-xs text-red-600">{createLab.error.message}</p>}
            <div className="mt-3 space-y-1">
              {labList.data?.map((x) => (
                <div key={x.id} className="card flex items-center justify-between p-2 text-sm">
                  <span className="text-slate-700">{x.name} <span className="text-xs text-slate-400">({x.key}{x.category ? ` · ${x.category}` : ""})</span></span>
                  <select className="input !py-1 !text-xs max-w-[130px]" value={x.status} onChange={(e) => setLabStatus.mutate({ id: x.id, status: e.target.value as "actif" })}>
                    <option value="brouillon">Brouillon</option><option value="test">Test</option><option value="actif">Actif</option><option value="desactive">Désactivé</option>
                  </select>
                </div>
              ))}
              {labList.data?.length === 0 && <p className="text-sm text-slate-500">Aucune expérience.</p>}
            </div>
          </section>

          {/* Partie 24 — Centre Achat / Approvisionnement */}
          <section className="mt-10" id="admin-achat-approvisionnement" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-achat-approvisionnement")}>
            <h2 className="text-lg font-bold text-slate-800">Achat / Approvisionnement <span className="text-xs font-normal text-gold-dark">(Direction)</span></h2>
            <p className="text-xs text-slate-500">Bons de commande fournisseurs (Auto1, Europe, Chine…), réception + contrôle qualité.</p>
            <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); createOrder.mutate({ category: order.category as "vehicule", total: Number(order.total) || 0, notes: order.notes || undefined }); }}>
              <select className="input max-w-[150px]" value={order.category} onChange={(e) => setOrder({ ...order, category: e.target.value })}>
                <option value="vehicule">Véhicules</option><option value="piece">Pièces</option><option value="materiel">Matériel</option><option value="autre">Autre</option>
              </select>
              <input className="input max-w-[140px]" type="number" placeholder="Total" value={order.total || ""} onChange={(e) => setOrder({ ...order, total: Number(e.target.value) })} />
              <input className="input max-w-xs" placeholder="Notes / fournisseur" value={order.notes} onChange={(e) => setOrder({ ...order, notes: e.target.value })} />
              <button className="btn-primary !text-sm">Créer le bon</button>
            </form>
            <div className="mt-3 space-y-1">
              {procOrders.data?.map((o) => (
                <div key={o.id} className="card flex items-center justify-between p-2 text-sm">
                  <span className="text-slate-700">{o.reference ?? `#${o.id}`} <span className="text-xs text-slate-400">({o.category} · {o.total} {o.currency})</span></span>
                  <select className="input !py-1 !text-xs max-w-[150px]" value={o.status} onChange={(e) => setOrderStatus.mutate({ id: o.id, status: e.target.value as "envoye" })}>
                    <option value="brouillon">Brouillon</option><option value="envoye">Envoyé</option><option value="confirme">Confirmé</option><option value="recu_partiel">Reçu partiel</option><option value="recu">Reçu</option><option value="annule">Annulé</option>
                  </select>
                </div>
              ))}
              {procOrders.data?.length === 0 && <p className="text-sm text-slate-500">Aucun bon de commande.</p>}
            </div>
          </section>

          {/* Partie 25 — Centre RH */}
          <section className="mt-10" id="admin-centre-rh" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-centre-rh")}>
            <h2 className="text-lg font-bold text-slate-800">Centre RH <span className="text-xs font-normal text-gold-dark">(Direction)</span></h2>
            <p className="text-xs text-slate-500">Fiches employé (contrat, poste, salaire), congés/absences, évaluations — relié à Finance+.</p>
            <Link to="/superadmin/centre-r-h" className="mt-3 inline-flex min-h-11 items-center underline font-bold text-sky-800">Consulter mes demandes RH / dossiers</Link>
            {direction&&<>
            <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (hr.userId) upsertHr.mutate({ userId: Number(hr.userId), poste: hr.poste || undefined, contractType: hr.contractType as "cdi", salaire: Number(hr.salaire) || undefined }); }}>
              <input className="input max-w-[110px]" type="number" placeholder="ID user" value={hr.userId} onChange={(e) => setHr({ ...hr, userId: e.target.value })} />
              <input className="input max-w-[160px]" placeholder="Poste" value={hr.poste} onChange={(e) => setHr({ ...hr, poste: e.target.value })} />
              <select className="input max-w-[120px]" value={hr.contractType} onChange={(e) => setHr({ ...hr, contractType: e.target.value })}>
                <option value="cdi">CDI</option><option value="cdd">CDD</option><option value="stage">Stage</option><option value="freelance">Freelance</option><option value="autre">Autre</option>
              </select>
              <input className="input max-w-[120px]" type="number" placeholder="Salaire" value={hr.salaire || ""} onChange={(e) => setHr({ ...hr, salaire: Number(e.target.value) })} />
              <button className="btn-primary !text-sm">Enregistrer fiche</button>
            </form>
            <div className="mt-2 space-y-1">
              {hrRecords.data?.map((r) => (
                <Link to={"/superadmin/admin-employes?employe="+r.userId} key={r.userId} className="block card p-2 text-xs text-slate-700 underline">User #{r.userId} — {r.poste ?? "—"} · {r.contractType}{r.salaire ? ` · ${r.salaire} ${r.currency}` : ""}</Link>
              ))}
            </div>
            <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (leave.userId) createLeave.mutate({ userId: Number(leave.userId), type: leave.type as "conge", reason: leave.reason || undefined }); }}>
              <input className="input max-w-[110px]" type="number" placeholder="ID user" value={leave.userId} onChange={(e) => setLeave({ ...leave, userId: e.target.value })} />
              <select className="input max-w-[140px]" value={leave.type} onChange={(e) => setLeave({ ...leave, type: e.target.value })}>
                <option value="conge">Congé</option><option value="absence">Absence</option><option value="maladie">Maladie</option><option value="formation">Formation</option>
              </select>
              <input className="input max-w-xs" placeholder="Motif" value={leave.reason} onChange={(e) => setLeave({ ...leave, reason: e.target.value })} />
              <button className="btn-outline !text-sm">Demander congé/absence</button>
            </form>
            <div className="mt-2 space-y-1">
              {hrLeaves.data?.map((l) => (
                <div key={l.id} className="card flex flex-wrap items-center justify-between gap-2 p-2 text-xs">
                  <Link to={"/superadmin/centre-r-h?demande="+l.id} className="text-slate-700 underline">User #{l.userId} · {l.type} <span className={l.status === "approuve" ? "text-green-600" : l.status === "refuse" ? "text-red-600" : "text-slate-400"}>({l.status})</span></Link>
                  {l.status === "demande" && <Link className="min-h-11 inline-flex items-center text-sm font-bold text-sky-800 underline" to={"/superadmin/centre-r-h?demande="+l.id}>Traiter la demande #{l.id}</Link>}
                </div>
              ))}
              {hrLeaves.data?.length === 0 && <p className="text-sm text-slate-500">Aucune demande.</p>}
            </div>
            </>}
          </section>

          {/* Partie 26 — Centre Qualité */}
          <section id="centre-qualite" className="mt-10 scroll-mt-24" data-admin-section tabIndex={-1} hidden={!sectionVisible("centre-qualite")}>
            <h2 className="text-lg font-bold text-slate-800">Centre Qualité <span className="text-xs font-normal text-gold-dark">(Direction)</span></h2>
            <p className="text-xs text-slate-500">Notation interne A+→D (invisible au public) : garages, vendeurs, livreurs, VTC, partenaires.</p>
            <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (quality.targetId) rateQuality.mutate({ targetType: quality.targetType as "garage", targetId: Number(quality.targetId), grade: quality.grade as "B", note: quality.note || undefined }); }}>
              <select className="input max-w-[140px]" value={quality.targetType} onChange={(e) => setQuality({ ...quality, targetType: e.target.value })}>
                <option value="garage">Garage</option><option value="vendeur">Vendeur</option><option value="livreur">Livreur</option><option value="vtc">VTC & Taxi</option><option value="partenaire">Partenaire</option>
              </select>
              <input className="input max-w-[110px]" type="number" placeholder="ID cible" value={quality.targetId} onChange={(e) => setQuality({ ...quality, targetId: e.target.value })} />
              <select className="input max-w-[90px]" value={quality.grade} onChange={(e) => setQuality({ ...quality, grade: e.target.value })}>
                <option value="A+">A+</option><option value="A">A</option><option value="B">B</option><option value="C">C</option><option value="D">D</option>
              </select>
              <input className="input max-w-xs" placeholder="Note interne" value={quality.note} onChange={(e) => setQuality({ ...quality, note: e.target.value })} />
              <button className="btn-primary !text-sm">Noter</button>
            </form>
            <div className="mt-2 space-y-1">
              {qualityList.data?.map((q) => (
                <div key={q.id} className="card flex items-center justify-between p-2 text-sm"><span className="text-slate-700">{q.targetType} #{q.targetId}{q.note ? ` — ${q.note}` : ""}</span><span className={`font-bold ${q.grade.startsWith("A") ? "text-green-600" : q.grade === "B" ? "text-amber-600" : "text-red-600"}`}>{q.grade}</span></div>
              ))}
              {qualityList.data?.length === 0 && <p className="text-sm text-slate-500">Aucune notation.</p>}
            </div>
          </section>

          {/* Partie 27 — Mode Investisseurs */}
          <section className="mt-10" id="admin-mode-investisseurs" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-mode-investisseurs")}>
            <h2 className="text-lg font-bold text-slate-800">Mode Investisseurs <span className="text-xs font-normal text-gold-dark">(lecture seule)</span></h2>
            <p className="text-xs text-slate-500">Indicateurs internes de comptes, annonces et paiements du registre, par devise. Pas une valorisation financière.</p>
            {direction&&<Link to="/comptabilite/investissement" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-lg border border-sky-800 bg-white px-3 py-2 text-xs font-bold text-sky-900">Registre des candidatures et contrats économiques <FileText size={16}/></Link>}
            {investorProjection ? (
              <div className="mt-3">
                <div className="grid gap-3 md:grid-cols-4">
                  <div className="card p-3"><div className="text-xs text-slate-500">Utilisateurs</div><div className="text-xl font-extrabold text-slate-900">{investorProjection.utilisateurs}</div></div>
                  <div className="card p-3"><div className="text-xs text-slate-500">Annonces enregistrées (tous statuts)</div><div className="text-xl font-extrabold text-slate-900">{investorProjection.annonces}</div></div>
                  <div className="card p-3 md:col-span-2"><div className="text-xs text-slate-500">Paiements enregistrés comme payés, par devise</div>
                    {investorProjection.paiementsParDevise.length ? investorProjection.paiementsParDevise.map(row => (
                      <div key={row.currency} className="mt-1 text-sm font-bold text-slate-900">{row.amount} {row.currency || "devise non renseignée"} <span className="font-normal text-slate-500">· {row.count} paiement(s)</span></div>
                    )) : <p className="mt-1 text-sm text-slate-500">Aucun paiement enregistré comme payé.</p>}
                  </div>
                </div>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="text-left text-xs text-slate-500"><th className="py-1">Mois</th><th>Montants par devise</th><th>Nouveaux comptes réels</th></tr></thead>
                    <tbody>
                      {investorProjection.croissance.map((m) => (
                        <tr key={m.mois} className="border-t border-slate-100"><td className="py-1 text-slate-700">{m.mois}</td><td className="font-semibold">{m.paiementsParDevise.length ? m.paiementsParDevise.map(row => <div key={row.currency}>{row.amount} {row.currency || "devise non renseignée"}</div>) : "Aucun paiement"}</td><td className="font-semibold">{m.nouveauxComptes}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">Mois de création du paiement (UTC), statut actuel « payé ». Montants conservés dans leur devise enregistrée ; aucun taux de change, total consolidé, chiffre d’affaires net ou valorisation n’est déduit. Les comptes de revue identifiés sont exclus.</p>
              </div>
            ) : investor.isLoading ? (
              <p role="status" className="mt-3 text-sm text-slate-500">Chargement de la projection financière…</p>
            ) : (
              <p role="status" className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Projection financière indisponible : les données du registre ne sont pas confirmées. Aucun montant ni total ne peut être affiché.</p>
            )}
          </section>

          {/* Partie 28 — Centre Médias */}
          <section className="mt-10" id="admin-centre-medias" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-centre-medias")}>
            <h2 className="text-lg font-bold text-slate-800">Centre Médias <span className="text-xs font-normal text-gold-dark">(Direction)</span></h2>
            <p className="text-xs text-slate-500">Vidéos, photos, réseaux sociaux, influenceurs/ambassadeurs.</p>

            {/* ── Sous-section : Vidéos Page d'Accueil ── */}
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
              <h3 className="text-sm font-bold text-amber-800 mb-1">Vidéos Page d'Accueil <span className="ml-2 rounded bg-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-900">HOMEPAGE</span></h3>
              <p className="text-xs text-amber-700 mb-3">Ces vidéos apparaissent dans le carousel de la page d'accueil (section "Nos univers"). Canal = <code className="bg-amber-100 px-1 rounded">homepage</code>. Ajoutez une URL de vidéo (chemin /videos/home/xxx.mp4 ou URL externe).</p>
              <div className="space-y-1 mb-3">
                {mediaList.data?.filter((m) => m.channel === "homepage").map((m) => (
                  <div key={m.id} className="flex items-center justify-between rounded-lg bg-white border border-amber-200 px-3 py-2 text-sm">
                    <div>
                      <span className="font-semibold text-slate-800">{m.title}</span>
                      {m.url && <span className="ml-2 text-[10px] text-slate-400 font-mono truncate max-w-[200px] inline-block align-middle">{m.url}</span>}
                    </div>
                    <button className="btn-outline !py-0.5 !text-xs !border-red-400 !text-red-500" onClick={() => removeMedia.mutate({ id: m.id })}>Suppr.</button>
                  </div>
                ))}
                {(mediaList.data?.filter((m) => m.channel === "homepage").length === 0) && (
                  <p className="text-xs text-amber-600">Aucune vidéo homepage enregistrée. Les vidéos intégrées par défaut (/videos/home/*.mp4) sont actives.</p>
                )}
              </div>
              <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (media.title) addMedia.mutate({ type: "video", title: media.title, url: media.url || undefined, channel: "homepage" }); }}>
                <input className="input max-w-xs" placeholder="Titre (ex: Acheter)" value={media.title} onChange={(e) => setMedia({ ...media, title: e.target.value })} />
                <input className="input max-w-[260px]" placeholder="URL vidéo (/videos/home/xxx.mp4)" value={media.url} onChange={(e) => setMedia({ ...media, url: e.target.value })} />
                <button className="btn-primary !text-sm">Ajouter vidéo homepage</button>
              </form>
            </div>

            {/* ── Sous-section : Réseaux sociaux (pied de page public) ── */}
            <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50 p-4">
              <h3 className="text-sm font-bold text-blue-800 mb-1">Réseaux sociaux <span className="ml-2 rounded bg-blue-200 px-2 py-0.5 text-[10px] font-bold text-blue-900">PIED DE PAGE PUBLIC</span></h3>
              <p className="text-xs text-blue-700 mb-3">
                Ce sont ces 5 emplacements — et uniquement ceux-ci — qui alimentent les icônes cliquables du pied de page du site (desktop et mobile).
                La liste « Tous les médias » ci-dessous n'est pas connectée au site public, elle sert d'autres usages (photos, vidéos, campagnes).
                Un canal sans adresse enregistrée n'affiche aucune icône plutôt qu'un lien mort.
              </p>
              <div className="space-y-2">
                {(socialChannels.data ?? []).filter((c) => c.kind === "social").map((c) => {
                  const cfg = (c.config ?? {}) as Record<string, unknown>;
                  const connector = typeof cfg.connector === "string" ? cfg.connector : "";
                  const profileUrl = typeof cfg.profileUrl === "string" ? cfg.profileUrl : "";
                  const Ic = ICONE_RESEAU_ADMIN[connector];
                  return (
                    <div key={c.channelKey} className="rounded-lg bg-white border border-blue-200 p-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          {Ic && <Ic size={16} />}
                          <span className="text-xs font-semibold text-slate-800">{c.label}</span>
                        </div>
                        <button
                          disabled={!isPdg || setSocialChannel.isPending}
                          onClick={() => setSocialChannel.mutate({ channelKey: c.channelKey, enabled: !c.enabled })}
                          className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${c.enabled ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"} disabled:opacity-50`}
                        >
                          {c.enabled ? "Actif" : "Inactif"}
                        </button>
                      </div>
                      <ChampCompteReseau
                        valeur={profileUrl}
                        desactive={!isPdg || setSocialProfile.isPending}
                        onEnregistrer={(url) => setSocialProfile.mutate({ channelKey: c.channelKey, profileUrl: url })}
                      />
                    </div>
                  );
                })}
                {socialChannels.data?.filter((c) => c.kind === "social").length === 0 && (
                  <p className="text-xs text-blue-600">Aucun canal social.</p>
                )}
              </div>
              {!isPdg && <p className="mt-2 text-[10px] text-blue-600">Réservé au Fondateur (super_admin).</p>}
            </div>

            {/* ── Tous les médias ── */}
            <h3 className="mt-5 text-sm font-bold text-slate-700">Tous les médias</h3>
            <form className="mt-2 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (media.title) addMedia.mutate({ type: media.type as "photo", title: media.title, url: media.url || undefined, channel: media.channel || undefined }); }}>
              <select className="input max-w-[120px]" value={media.type} onChange={(e) => setMedia({ ...media, type: e.target.value })}>
                <option value="photo">Photo</option><option value="video">Vidéo</option><option value="social">Réseau social</option><option value="campagne">Campagne</option><option value="autre">Autre</option>
              </select>
              <input className="input max-w-xs" placeholder="Titre" value={media.title} onChange={(e) => setMedia({ ...media, title: e.target.value })} />
              <input className="input max-w-[200px]" placeholder="URL (https://…)" value={media.url} onChange={(e) => setMedia({ ...media, url: e.target.value })} />
              <input className="input max-w-[150px]" placeholder="Canal (instagram…)" value={media.channel} onChange={(e) => setMedia({ ...media, channel: e.target.value })} />
              <button className="btn-primary !text-sm">Ajouter</button>
            </form>
            {addMedia.error && <p className="mt-2 text-xs text-red-600">{addMedia.error.message}</p>}
            <div className="mt-2 space-y-1">
              {mediaList.data?.map((m) => (
                <div key={m.id} className="card flex items-center justify-between p-2 text-sm"><span className="text-slate-700">{m.title} <span className="text-xs text-slate-400">({m.type}{m.channel ? ` · ${m.channel}` : ""})</span></span><button className="btn-outline !py-0.5 !text-xs !border-red-400 !text-red-500" onClick={() => removeMedia.mutate({ id: m.id })}>Suppr.</button></div>
              ))}
              {mediaList.data?.length === 0 && <p className="text-sm text-slate-500">Aucun média.</p>}
            </div>
          </section>

          {/* Partie 29 — API Partenaires */}
          <section className="mt-10" id="admin-api-partenaires" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-api-partenaires")}>
            <h2 className="text-lg font-bold text-slate-800">API Partenaires <span className="text-xs font-normal text-gold-dark">(Direction)</span></h2>
            <p className="text-xs text-slate-500">Clés API + portée pour brancher Auto1, historiques, assurances, paiements, transporteurs (sans refaire le système).</p>
            <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (apiForm.name) createApiKey.mutate({ name: apiForm.name, scopes: apiForm.scopes || undefined }); }}>
              <input className="input max-w-xs" placeholder="Nom (ex: Auto1)" value={apiForm.name} onChange={(e) => setApiForm({ ...apiForm, name: e.target.value })} />
              <input className="input max-w-[260px]" placeholder="Portée (vehicules,historique,paiements)" value={apiForm.scopes} onChange={(e) => setApiForm({ ...apiForm, scopes: e.target.value })} />
              <button className="btn-primary !text-sm">Générer une clé</button>
            </form>
            {newApiKey && (
              <div className="mt-2 card border-amber-300 bg-amber-50 p-2 text-xs">
                <b>Clé générée (copiez-la maintenant, elle ne sera plus affichée) :</b>
                <div className="mt-1 break-all font-mono text-slate-800">{newApiKey}</div>
                <button className="btn-outline mt-1 !py-0.5 !text-xs" onClick={() => setNewApiKey(null)}>J'ai copié</button>
              </div>
            )}
            <div className="mt-2 space-y-1">
              {apiKeys.data?.map((k) => (
                <div key={k.id} className="card flex items-center justify-between p-2 text-sm">
                  <span className="text-slate-700">{k.name} <span className="text-xs text-slate-400 font-mono">({k.keyPrefix}…{k.scopes ? ` · ${k.scopes}` : ""})</span></span>
                  <button className={`btn-outline !py-1 !text-xs ${k.active ? "!border-green-500 !text-green-600" : "!border-slate-300"}`} onClick={() => setApiKeyActive.mutate({ id: k.id, active: !k.active })}>{k.active ? "Active" : "Inactive"}</button>
                </div>
              ))}
              {apiKeys.data?.length === 0 && <p className="text-sm text-slate-500">Aucune clé.</p>}
            </div>
          </section>

          {/* Karting (featuring — prioritaire) — masqué au public */}
          <section className="mt-10" id="admin-karting" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-karting")}>
            <h2 className="text-lg font-bold text-slate-800">Karting <span className="rounded bg-gold-soft px-1.5 py-0.5 text-xs font-bold text-gold-dark">FEATURING</span> <span className="text-xs font-normal text-slate-400">(masqué au public)</span></h2>
            <p className="text-xs text-slate-500">Levier de marque MKA.P-MS : centres référencés sur la carte plateforme + flotte de karts (dont fabrication maison). Invisible aux clients tant que le module n'est pas activé.</p>

            <h3 className="mt-3 text-sm font-bold text-slate-700">Centres karting</h3>
            <form className="mt-2 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (kartingCenter.nom) createKartingCenter.mutate({ nom: kartingCenter.nom, countryCode: kartingCenter.countryCode, ville: kartingCenter.ville || undefined, lat: kartingCenter.lat ? Number(kartingCenter.lat) : undefined, lng: kartingCenter.lng ? Number(kartingCenter.lng) : undefined, active: kartingCenter.active }); }}>
              <input className="input max-w-xs" placeholder="Nom (Karting MKA Conakry)" value={kartingCenter.nom} onChange={(e) => setKartingCenter({ ...kartingCenter, nom: e.target.value })} />
              <input className="input max-w-[100px]" placeholder="Pays" value={kartingCenter.countryCode} onChange={(e) => setKartingCenter({ ...kartingCenter, countryCode: e.target.value })} />
              <input className="input max-w-[140px]" placeholder="Ville" value={kartingCenter.ville} onChange={(e) => setKartingCenter({ ...kartingCenter, ville: e.target.value })} />
              <input className="input max-w-[110px]" placeholder="Lat" value={kartingCenter.lat} onChange={(e) => setKartingCenter({ ...kartingCenter, lat: e.target.value })} />
              <input className="input max-w-[110px]" placeholder="Lng" value={kartingCenter.lng} onChange={(e) => setKartingCenter({ ...kartingCenter, lng: e.target.value })} />
              <button className="btn-primary !text-sm">Ajouter centre</button>
            </form>
            <div className="mt-2 space-y-1">
              {kartingCentersQ.data?.map((c) => (
                <div key={c.id} className="card flex items-center justify-between p-2 text-sm">
                  <span className="text-slate-700">{c.nom} <span className="text-xs text-slate-400">({c.countryCode ?? "—"}{c.ville ? ` · ${c.ville}` : ""}{c.lat != null && c.lng != null ? " · géolocalisé" : " · sans GPS"})</span></span>
                  <button className={`btn-outline !py-1 !text-xs ${c.active ? "!border-green-500 !text-green-600" : ""}`} onClick={() => setKartingActive.mutate({ id: c.id, active: !c.active })}>{c.active ? "Actif" : "Inactif"}</button>
                </div>
              ))}
              {kartingCentersQ.data?.length === 0 && <p className="text-sm text-slate-500">Aucun centre.</p>}
            </div>

            <h3 className="mt-4 text-sm font-bold text-slate-700">Flotte de karts MKA.P-MS (vitrine marque + fabrication maison)</h3>
            <form className="mt-2 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (kart.modele) addKart.mutate({ modele: kart.modele, marque: kart.marque || "MKA.P-MS", fabricationMaison: kart.fabricationMaison, puissance: kart.puissance || undefined, statut: kart.statut as "operationnel" }); }}>
              <input className="input max-w-xs" placeholder="Modèle (MKA-Kart X1)" value={kart.modele} onChange={(e) => setKart({ ...kart, modele: e.target.value })} />
              <input className="input max-w-[140px]" placeholder="Marque" value={kart.marque} onChange={(e) => setKart({ ...kart, marque: e.target.value })} />
              <input className="input max-w-[150px]" placeholder="Puissance (9 CV…)" value={kart.puissance} onChange={(e) => setKart({ ...kart, puissance: e.target.value })} />
              <select className="input max-w-[150px]" value={kart.statut} onChange={(e) => setKart({ ...kart, statut: e.target.value })}>
                <option value="operationnel">Opérationnel</option><option value="maintenance">Maintenance</option><option value="vitrine">Vitrine</option><option value="prototype">Prototype</option>
              </select>
              <label className="flex items-center gap-1 text-xs text-slate-600"><input type="checkbox" checked={kart.fabricationMaison} onChange={(e) => setKart({ ...kart, fabricationMaison: e.target.checked })} /> Fabrication maison</label>
              <button className="btn-primary !text-sm">Ajouter kart</button>
            </form>
            <div className="mt-2 space-y-1">
              {kartingFleetQ.data?.map((k) => (
                <div key={k.id} className="card flex items-center justify-between p-2 text-sm">
                  <span className="text-slate-700">{k.modele} <span className="text-xs text-slate-400">({k.marque}{k.puissance ? ` · ${k.puissance}` : ""}{k.fabricationMaison ? " · 🏭 maison" : ""})</span></span>
                  <select className="input !py-1 !text-xs max-w-[140px]" value={k.statut} onChange={(e) => setKartStatus.mutate({ id: k.id, statut: e.target.value as "operationnel" })}>
                    <option value="operationnel">Opérationnel</option><option value="maintenance">Maintenance</option><option value="vitrine">Vitrine</option><option value="prototype">Prototype</option>
                  </select>
                </div>
              ))}
              {kartingFleetQ.data?.length === 0 && <p className="text-sm text-slate-500">Aucun kart enregistré.</p>}
            </div>

            <h3 className="mt-4 text-sm font-bold text-slate-700">Événements / compétitions</h3>
            <form className="mt-2 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (kartingEvent.titre) createKartingEvent.mutate({ titre: kartingEvent.titre, type: kartingEvent.type || undefined, dateEvent: kartingEvent.dateEvent || undefined }); }}>
              <input className="input max-w-xs" placeholder="Titre (Grand Prix MKA)" value={kartingEvent.titre} onChange={(e) => setKartingEvent({ ...kartingEvent, titre: e.target.value })} />
              <select className="input max-w-[150px]" value={kartingEvent.type} onChange={(e) => setKartingEvent({ ...kartingEvent, type: e.target.value })}>
                <option value="evenement">Événement</option><option value="competition">Compétition</option>
              </select>
              <input className="input max-w-[150px]" type="date" value={kartingEvent.dateEvent} onChange={(e) => setKartingEvent({ ...kartingEvent, dateEvent: e.target.value })} />
              <button className="btn-outline !text-sm">Ajouter</button>
            </form>
            <div className="mt-2 space-y-1">
              {kartingEventsQ.data?.map((ev) => (
                <div key={ev.id} className="card p-2 text-xs text-slate-700">{ev.titre} <span className="text-slate-400">({ev.type ?? "—"}{ev.dateEvent ? ` · ${ev.dateEvent}` : ""})</span></div>
              ))}
              {kartingEventsQ.data?.length === 0 && <p className="text-sm text-slate-500">Aucun événement.</p>}
            </div>
          </section>

          {/* Lavage Auto — masqué au public */}
          <section className="mt-10" id="admin-lavage-auto" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-lavage-auto")}>
            <h2 className="text-lg font-bold text-slate-800">Lavage Auto <span className="text-xs font-normal text-slate-400">(masqué au public)</span></h2>
            <p className="text-xs text-slate-500">Stations (propres ou partenaires) référencées sur la carte plateforme. Invisible aux clients pour le moment.</p>
            <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (lavage.nom) createLavage.mutate({ nom: lavage.nom, countryCode: lavage.countryCode, lat: lavage.lat ? Number(lavage.lat) : undefined, lng: lavage.lng ? Number(lavage.lng) : undefined, active: lavage.active }); }}>
              <input className="input max-w-xs" placeholder="Nom (Lavage MKA Dakar)" value={lavage.nom} onChange={(e) => setLavage({ ...lavage, nom: e.target.value })} />
              <input className="input max-w-[100px]" placeholder="Pays" value={lavage.countryCode} onChange={(e) => setLavage({ ...lavage, countryCode: e.target.value })} />
              <input className="input max-w-[110px]" placeholder="Lat" value={lavage.lat} onChange={(e) => setLavage({ ...lavage, lat: e.target.value })} />
              <input className="input max-w-[110px]" placeholder="Lng" value={lavage.lng} onChange={(e) => setLavage({ ...lavage, lng: e.target.value })} />
              <button className="btn-primary !text-sm">Ajouter station</button>
            </form>
            <div className="mt-3 space-y-1">
              {lavageStationsQ.data?.map((s) => (
                <div key={s.id} className="card flex items-center justify-between p-2 text-sm">
                  <span className="text-slate-700">{s.nom} <span className="text-xs text-slate-400">({s.countryCode ?? "—"}{s.lat != null && s.lng != null ? " · géolocalisé" : " · sans GPS"})</span></span>
                  <button className={`btn-outline !py-1 !text-xs ${s.active ? "!border-green-500 !text-green-600" : ""}`} onClick={() => setLavageActive.mutate({ id: s.id, active: !s.active })}>{s.active ? "Active" : "Inactive"}</button>
                </div>
              ))}
              {lavageStationsQ.data?.length === 0 && <p className="text-sm text-slate-500">Aucune station.</p>}
            </div>
          </section>

          {/* Formation — masqué au public */}
          <section className="mt-10" id="admin-formation" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-formation")}>
            <h2 className="text-lg font-bold text-slate-800">Formation <span className="text-xs font-normal text-slate-400">(masqué au public)</span></h2>
            <p className="text-xs text-slate-500">Catalogue de formations (vidéos, certifiantes) pour garages, vendeurs, transporteurs.</p>
            <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (formation.titre) createFormation.mutate({ titre: formation.titre, categorie: formation.categorie || undefined, certifiante: formation.certifiante, active: formation.active }); }}>
              <input className="input max-w-xs" placeholder="Titre" value={formation.titre} onChange={(e) => setFormation({ ...formation, titre: e.target.value })} />
              <input className="input max-w-[150px]" placeholder="Catégorie" value={formation.categorie} onChange={(e) => setFormation({ ...formation, categorie: e.target.value })} />
              <label className="flex items-center gap-1 text-xs text-slate-600"><input type="checkbox" checked={formation.certifiante} onChange={(e) => setFormation({ ...formation, certifiante: e.target.checked })} /> Certifiante</label>
              <button className="btn-primary !text-sm">Ajouter</button>
            </form>
            <div className="mt-3 space-y-1">
              {formationsQ.data?.map((f) => (
                <div key={f.id} className="card flex items-center justify-between p-2 text-sm">
                  <span className="text-slate-700">{f.titre} <span className="text-xs text-slate-400">({f.categorie ?? "—"}{f.certifiante ? " · certifiante" : ""})</span></span>
                  <button className={`btn-outline !py-1 !text-xs ${f.active ? "!border-green-500 !text-green-600" : ""}`} onClick={() => setFormationActive.mutate({ id: f.id, active: !f.active })}>{f.active ? "Active" : "Inactive"}</button>
                </div>
              ))}
              {formationsQ.data?.length === 0 && <p className="text-sm text-slate-500">Aucune formation.</p>}
            </div>
          </section>

          {/* Carte plateforme (Direction) — inclut karting & lavage non visibles aux clients */}
          <section className="mt-10" id="admin-carte-plateforme" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-carte-plateforme")}>
            <h2 className="text-lg font-bold text-slate-800">Carte plateforme <span className="text-xs font-normal text-gold-dark">(Direction)</span></h2>
            <p className="text-xs text-slate-500">Tous les points référencés (sites, karting, lavage…). Les points <b>non visibles aux clients</b> sont signalés.</p>
            <div className="mt-3 space-y-1">
              {platformMapQ.data?.map((p) => (
                <div key={`${p.category}-${p.id}`} className="card flex items-center justify-between p-2 text-sm">
                  <span className="text-slate-700"><span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-bold text-slate-600">{p.category}</span> {p.name} <span className="text-xs text-slate-400">({p.countryCode ?? "—"}{p.city ? ` · ${p.city}` : ""} · {p.lat.toFixed(3)}, {p.lng.toFixed(3)})</span></span>
                  {!p.publicVisible && <span className="text-xs font-semibold text-amber-600">non visible client</span>}
                </div>
              ))}
              {platformMapQ.data?.length === 0 && <p className="text-sm text-slate-500">Aucun point géolocalisé. Ajoutez des coordonnées (lat/lng) aux centres karting, stations lavage ou sites.</p>}
            </div>
          </section>

          {/* Certification par ID */}
          <section className="mt-10" id="admin-certifier-un-vehicule-selection-mka-p-ms" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-certifier-un-vehicule-selection-mka-p-ms")}>
            <h2 className="text-lg font-bold text-slate-800">Certifier un véhicule « Sélection MKA.P-MS » <span className="text-xs font-normal text-gold-dark">(Direction)</span></h2>
            <form
              className="mt-3 flex gap-2"
              onSubmit={(e) => { e.preventDefault(); if (certifyId) { certify.mutate({ annonceId: Number(certifyId), certified: true }); setCertifyId(""); } }}
            >
              <input className="input max-w-xs" type="number" placeholder="ID de l'annonce" value={certifyId} onChange={(e) => setCertifyId(e.target.value)} />
              <button className="btn-primary !text-sm">Certifier</button>
            </form>
            {certify.isSuccess && <p className="mt-2 text-sm text-green-600">Certification mise à jour.</p>}
          </section>

          {/* Gestion Publicités */}
          <section className="mt-10" id="admin-gestion-publicites" data-admin-section tabIndex={-1} hidden={!sectionVisible("admin-gestion-publicites")}>
            <h2 className="text-lg font-bold text-slate-800">Gestion Publicités <span className="text-xs font-normal text-gold-dark">(Direction / PDG)</span></h2>
            <p className="mt-1 text-sm text-slate-500">Emplacements de la plateforme : demandes et diffusion sont deux étapes séparées. Une demande approuvée ne déclenche pas automatiquement la diffusion.</p>

            {/* Positions existantes de l'accueil : mêmes clés que le moteur d'affichage public. */}
            <h3 className="mt-5 text-sm font-bold text-slate-700">Écrans de la page d'accueil</h3>
            <div className="mt-2 space-y-2">
              {HOME_AD_PLACEMENTS.map(placement => {
                const count = (activeBannersQ.data ?? []).filter(b => b.active && matchesHomeAdPlacement(placement, b.emplacement) && b.titre?.trim() && safeBannerUrl(b.imageUrl) && safeBannerUrl(b.targetUrl)).length;
                return <div key={placement.key} className="card p-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-800">{placement.label}</p>
                    <p className="text-xs text-slate-500">{placement.format} · {placement.key}</p>
                    <p className="text-xs text-slate-500">Aucune disponibilité commerciale ni réservation déduite automatiquement.</p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-700">
                    {activeBannersQ.isPending ? "Vérification…" : activeBannersQ.isError ? "Diffusion indisponible" : `${count} visuel(s) actif(s) configuré(s)`}
                  </span>
                </div>;
              })}
              <p className="text-xs text-slate-500">Les autres familles (produits, recherche, résultats) restent accessibles dans le formulaire public ; leur disponibilité est examinée dossier par dossier.</p>
              <Link to="/demande-publicite" className="text-sm font-bold underline text-slate-700">Consulter le formulaire public</Link>
            </div>

            {pdg && <HomeAdAdministration />}

            {/* Demandes de publicités — données dynamiques */}
            <h3 id="demandes-publicitaires" data-admin-menu-alias data-admin-label="Demandes de publicité" tabIndex={-1} className="mt-6 scroll-mt-24 text-sm font-bold text-slate-700">Demandes de publicité</h3>
            <div className="mt-2 space-y-3">
              {pubRequestsQ.isLoading && <p className="text-xs text-slate-400">Chargement…</p>}
              {pubRequestsQ.data && pubRequestsQ.data.length === 0 && <p className="text-xs text-slate-400">Aucune demande de publicité.</p>}
              {pubRequestsQ.data?.map((d: any) => (
                <div key={d.id} className="card p-4 cursor-pointer hover:shadow-md transition" onClick={() => { setSelectedPubRequest(d); setRefusalReason(""); }}>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-bold text-slate-800">{d.entreprise} <span className="text-xs font-normal text-slate-400">(PUB-{String(d.id).padStart(3, "0")})</span></p>
                      <p className="text-xs text-slate-500">Type : <span className="font-semibold">{d.type}</span> · Emplacement {d.emplacement}</p>
                      <p className="mt-1 text-xs text-slate-600 line-clamp-2">{d.description}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${d.status === "approuvee" ? "bg-green-100 text-green-700" : d.status === "refusee" ? "bg-red-100 text-red-600" : "bg-amber-100 text-amber-700"}`}>{d.status === "approuvee" ? "Approuvée" : d.status === "refusee" ? "Refusée" : "En attente"}</span>
                  </div>
                  {d.status === "en_attente" && (
                    <div className="mt-3 flex gap-2" onClick={(e) => e.stopPropagation()}>
                      <button className="rounded-lg bg-green-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-green-700" onClick={() => { if(confirm("Approuver cette demande de publicité ?")) decidePub.mutate({ id: d.id, decision: "approuvee" }); }}>Approuver</button>
                      <button className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700" onClick={() => { setSelectedPubRequest(d); setRefusalReason(""); }}>Refuser</button>
                    </div>
                  )}
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-slate-400">Publicités interdites : alcool, cigarettes, armes, contenu illicite. Filtrage par type d'activité (restaurateur, vendeur pièces, garage, etc.).</p>
          </section>
        </>
      )}

          </div>
        </div>
      </div>
      <p className="admin-console-note">Les rubriques et actions dépendent des autorisations de votre compte. <Link className="font-bold underline" to="/superadmin">Ouvrir le répertoire Super Admin</Link></p>
      {/* MODALE DÉTAIL DEMANDE PUBLICITÉ */}
      {selectedPubRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setSelectedPubRequest(null)}>
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-800">Demande PUB-{String(selectedPubRequest.id).padStart(3, "0")}</h2>
              <button onClick={() => setSelectedPubRequest(null)} className="rounded-full p-1 hover:bg-slate-100"><X size={18} /></button>
            </div>

            <div className="space-y-3">
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-[10px] font-bold text-slate-400 uppercase">Entreprise</p>
                <p className="text-sm font-bold text-slate-800">{selectedPubRequest.entreprise}</p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-slate-50 p-3">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Type d'activité</p>
                  <p className="text-sm text-slate-700">{selectedPubRequest.type}</p>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Emplacement</p>
                  <p className="text-sm text-slate-700">{selectedPubRequest.emplacement}</p>
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-[10px] font-bold text-slate-400 uppercase">Description de la demande</p>
                <p className="text-sm text-slate-700 mt-1">{selectedPubRequest.description || "—"}</p>
              </div>

              {/* Contenu créatif réel (photo/vidéo/lien) */}
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Contenu publicitaire {selectedPubRequest.pays ? `· Pays : ${selectedPubRequest.pays}` : ""}</p>
                {selectedPubRequest.contentType === "video" && selectedPubRequest.mediaUrl ? (
                  <video src={selectedPubRequest.mediaUrl} controls className="w-full max-h-48 rounded-lg" />
                ) : selectedPubRequest.contentType === "photo" && selectedPubRequest.mediaUrl ? (
                  <img src={selectedPubRequest.mediaUrl} alt="" className="w-full max-h-48 object-cover rounded-lg" />
                ) : selectedPubRequest.linkUrl ? (
                  <a href={selectedPubRequest.linkUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-[#D4AF37] underline break-all">{selectedPubRequest.linkUrl}</a>
                ) : (
                  <p className="text-xs text-slate-400">Aucun contenu créatif joint.</p>
                )}
              </div>

              {/* Contact */}
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Coordonnées</p>
                {selectedPubRequest.contactName && <p className="text-xs text-slate-700">Nom : <span className="font-semibold">{selectedPubRequest.contactName}</span></p>}
                {selectedPubRequest.contactEmail && <p className="text-xs text-slate-700">Email : <span className="font-semibold">{selectedPubRequest.contactEmail}</span></p>}
                {selectedPubRequest.contactPhone && <p className="text-xs text-slate-700">Tél : <span className="font-semibold">{selectedPubRequest.contactPhone}</span></p>}
                {!selectedPubRequest.contactName && !selectedPubRequest.contactEmail && !selectedPubRequest.contactPhone && <p className="text-xs text-slate-400">Aucune coordonnée renseignée.</p>}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-slate-50 p-3">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Budget</p>
                  <p className="text-sm text-slate-700">{selectedPubRequest.budget || "—"}</p>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Durée souhaitée</p>
                  <p className="text-sm text-slate-700">{selectedPubRequest.duree || "—"}</p>
                </div>
              </div>

              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-[10px] font-bold text-slate-400 uppercase">Statut</p>
                <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-bold ${selectedPubRequest.status === "approuvee" ? "bg-green-100 text-green-700" : selectedPubRequest.status === "refusee" ? "bg-red-100 text-red-600" : "bg-amber-100 text-amber-700"}`}>
                  {selectedPubRequest.status === "approuvee" ? "Approuvée" : selectedPubRequest.status === "refusee" ? "Refusée" : "En attente"}
                </span>
              </div>

              {selectedPubRequest.refusalReason && (
                <div className="rounded-lg bg-red-50 p-3">
                  <p className="text-[10px] font-bold text-red-400 uppercase">Motif du refus</p>
                  <p className="text-sm text-red-700">{selectedPubRequest.refusalReason}</p>
                </div>
              )}

              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-[10px] font-bold text-slate-400 uppercase">Date de la demande</p>
                <p className="text-sm text-slate-700">{selectedPubRequest.createdAt ? new Date(selectedPubRequest.createdAt).toLocaleString("fr-FR") : "—"}</p>
              </div>
            </div>

            {/* Actions */}
            {selectedPubRequest.status === "en_attente" && (
              <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
                <button
                  className="w-full rounded-lg bg-green-600 py-2.5 text-sm font-bold text-white hover:bg-green-700"
                  onClick={() => { decidePub.mutate({ id: selectedPubRequest.id, decision: "approuvee" }); setSelectedPubRequest(null); }}
                >Approuver cette demande</button>

                <div>
                  <label className="text-xs font-semibold text-slate-600">Motif du refus (optionnel)</label>
                  <textarea
                    value={refusalReason}
                    onChange={(e) => setRefusalReason(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 p-2 text-sm"
                    rows={2}
                    placeholder="Indiquer la raison du refus…"
                  />
                  <button
                    className="mt-2 w-full rounded-lg bg-red-600 py-2.5 text-sm font-bold text-white hover:bg-red-700"
                    onClick={() => { decidePub.mutate({ id: selectedPubRequest.id, decision: "refusee", refusalReason: refusalReason || undefined }); setSelectedPubRequest(null); }}
                  >Refuser cette demande</button>
                </div>

                <button
                  className="w-full rounded-lg border border-red-200 py-2 text-xs font-bold text-red-500 hover:bg-red-50"
                  onClick={() => { if(confirm("Supprimer définitivement cette demande ?")) { deletePub.mutate({ id: selectedPubRequest.id }); setSelectedPubRequest(null); } }}
                >Supprimer la demande</button>
              </div>
            )}

            {selectedPubRequest.status !== "en_attente" && (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <button
                  className="w-full rounded-lg border border-red-200 py-2 text-xs font-bold text-red-500 hover:bg-red-50"
                  onClick={() => { if(confirm("Supprimer définitivement cette demande ?")) { deletePub.mutate({ id: selectedPubRequest.id }); setSelectedPubRequest(null); } }}
                >Supprimer la demande</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
