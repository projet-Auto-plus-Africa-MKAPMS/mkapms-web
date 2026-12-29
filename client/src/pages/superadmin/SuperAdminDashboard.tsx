import { useState } from "react";
import {ADMIN_KPI_LINKS} from "@shared/admin-kpi";
import { Link } from "react-router-dom";
import { useAuth } from "../../lib/auth";
import { useScopedRead } from "../../lib/useScopedRead";
import { trpc } from "../../lib/trpc";
import { isAdmin, isDirection } from "@shared/roles";
import { Shield, Users, FileText, Globe, Car, Home, Wrench, Truck, Package, Euro, Megaphone, Calculator, UserCheck, Cpu, Brain, MapPin, MousePointerClick, Mail, BadgeCheck, CreditCard, Search, type LucideIcon } from "lucide-react";
import { DashboardHero, DashboardLinkTile, DashboardMetricsHeader, DashboardSectionIndex, MetricTile, type DashboardTone } from "../../components/admin/AdminDashboardUI";

type Access = "team" | "direction" | "pdg";
type Destination = { label:string; icon:LucideIcon; to:string; desc:string; tone:DashboardTone; access?:Access };
const QUICK_LINKS:Destination[] = [
  { label:"Utilisateurs",icon:Users,tone:"blue",to:"/superadmin/admin-utilisateurs",desc:"Comptes et vérifications" },
  { label:"Annonces",icon:Car,tone:"green",to:"/superadmin/admin-moderation-annonces",desc:"Modération et validation" },
  { label:"Locations",icon:Home,tone:"purple",to:"/superadmin/admin-location",desc:"Annonces de location" },
  { label:"Ventes",icon:Car,tone:"teal",to:"/superadmin/admin-vente",desc:"Annonces de vente" },
  { label:"Garages",icon:Wrench,tone:"gold",to:"/superadmin/admin-garage",desc:"Interventions enregistrées",access:"direction" },
  { label:"Démarches",icon:FileText,tone:"rose",to:"/superadmin/admin-demarches",desc:"Dossiers administratifs" },
  { label:"Pièces",icon:Package,tone:"teal",to:"/superadmin/admin-pieces",desc:"Interface historique · stock non relié" },
];
const SECTIONS:{title:string;id:string;items:Destination[]}[] = [
  { title:"Services",id:"superadmin-services",items:[
    { label:"Vente",icon:Car,tone:"green",to:"/superadmin/admin-vente",desc:"Annonces, réservations, clients" },
    { label:"Location",icon:Home,tone:"purple",to:"/superadmin/admin-location",desc:"Annonces de location et dossiers" },
    { label:"Garage",icon:Wrench,tone:"gold",to:"/superadmin/admin-garage",desc:"Interventions, rendez-vous et historique",access:"direction" },
    { label:"Contrôle technique",icon:Shield,tone:"blue",to:"/superadmin/admin-controle-technique",desc:"Centres référencés, vérification",access:"direction" },
    { label:"Historique véhicule",icon:FileText,tone:"teal",to:"/superadmin/admin-historique-vehicules",desc:"Dossiers et rapports sourcés",access:"direction" },
    { label:"Dépannage",icon:Truck,tone:"rose",to:"/superadmin/admin-depannage",desc:"Interventions, dépanneurs",access:"direction" },
    { label:"Pièces",icon:Package,tone:"teal",to:"/superadmin/admin-pieces",desc:"Interface historique ; stock non connecté à ce tableau" },
    { label:"Démarches",icon:FileText,tone:"purple",to:"/superadmin/admin-demarches",desc:"Certificats, cessions et dossiers" },
  ]},
  { title:"Système Intelligent",id:"superadmin-intelligence",items:[
    { label:"Système Intelligent MKA.P-MS",icon:Brain,tone:"purple",to:"/superadmin/smart-engine",desc:"Recherches, doublons, fraude, santé",access:"pdg" },
    { label:"Visibilité & Croissance",icon:Globe,tone:"blue",to:"/superadmin/visibilite-croissance",desc:"SEO, audience, réseaux et publications",access:"direction" },
    { label:"Core Engine (Bêta)",icon:Cpu,tone:"teal",to:"/superadmin/core-engine-beta",desc:"Centres, santé, logs, orchestration",access:"direction" },
  ]},
  { title:"Gestion",id:"superadmin-gestion",items:[
    { label:"Fournisseurs",icon:Truck,tone:"gold",to:"/superadmin/fournisseurs",desc:"Fiches, vérifications et suivi des fournisseurs" },
    { label:"Plan Maître Fournisseurs",icon:Truck,tone:"teal",to:"/superadmin/plan-maitre-fournisseurs",desc:"Fournisseurs, véhicules, pièces, logistique et documents",access:"direction" },
    { label:"Prospection partenaires",icon:Globe,tone:"blue",to:"/superadmin/prospection-partenaires",desc:"Contacts approchés, suivi avant candidature" },
    { label:"Finance",icon:Euro,tone:"green",to:"/superadmin/admin-paiements",desc:"Paiements enregistrés et tarifs",access:"direction" },
    { label:"Abonnements",icon:FileText,tone:"purple",to:"/comptabilite/abonnements",desc:"Dossiers et facturation",access:"direction" },
    { label:"Portefeuilles",icon:Euro,tone:"gold",to:"/comptabilite/wallets",desc:"Soldes par devise et demandes de virement",access:"direction" },
    { label:"Administration générale",icon:Shield,tone:"blue",to:"/superadmin/admin-general",desc:"Files de validation réelles" },
    { label:"Publicité",icon:Megaphone,tone:"rose",to:"/admin#demandes-publicitaires",desc:"Demandes réellement enregistrées",access:"direction" },
    { label:"Connecteur Google Business",icon:MapPin,tone:"green",to:"/superadmin/admin-google-business",desc:"Établissements, vérification, relevés d’avis",access:"direction" },
    { label:"Campagnes e-mail",icon:Mail,tone:"teal",to:"/superadmin/campagnes-email",desc:"Audience consentante, composition, envoi confirmé",access:"direction" },
    { label:"Moteur de boutons",icon:MousePointerClick,tone:"purple",to:"/superadmin/moteur-boutons",desc:"Actions non branchées et destinations cassées",access:"pdg" },
    { label:"Comptabilité",icon:Calculator,tone:"blue",to:"/comptabilite",desc:"Écritures, rapports et rapprochements",access:"direction" },
    { label:"Employés",icon:Users,tone:"gold",to:"/superadmin/admin-employes",desc:"Rôles, droits, planning",access:"direction" },
    { label:"Utilisateurs",icon:UserCheck,tone:"blue",to:"/superadmin/admin-utilisateurs",desc:"Comptes, validation, badges" },
    { label:"Sécurité",icon:Shield,tone:"rose",to:"/superadmin/admin-securite",desc:"Journal et sécurité des comptes",access:"direction" },
  ]},
];
const normalized=(value:string)=>value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();

export default function SuperAdminDashboard(){
  const {user,isSessionLoading}=useAuth();
  const allowed=isAdmin(user?.role),direction=isDirection(user?.role),pdg=user?.role==="super_admin";
  const [search,setSearch]=useState("");
  const utils=trpc.useUtils();
  const stats=useScopedRead(allowed,"superadmin-overview:"+user?.role,signal=>utils.client.admin.stats.query(undefined,{signal}));
  const authorized=(d:Destination)=>!d.access||d.access==="team"||d.access==="direction"&&direction||d.access==="pdg"&&pdg;
  const matches=(d:Destination)=>normalized(d.label+" "+d.desc).includes(normalized(search.trim()));
  const visible=SECTIONS.map(s=>({...s,items:s.items.filter(d=>authorized(d)&&matches(d))})).filter(s=>s.items.length);
  const shortcuts=QUICK_LINKS.filter(d=>authorized(d)&&matches(d));

  if(!allowed)return <main className="container-page py-10" role="status">{isSessionLoading?"Vérification de vos accès…":"Accès réservé à l’équipe MKA.P-MS."}</main>;
  const cards=[
    {label:"Utilisateurs",value:stats.data?.users,icon:Users,tone:"blue",to:ADMIN_KPI_LINKS.users},
    {label:"Annonces",value:stats.data?.annonces,icon:Car,tone:"green",to:ADMIN_KPI_LINKS.annonces},
    {label:"Garages",value:stats.data?.garages,icon:Wrench,tone:"gold",to:ADMIN_KPI_LINKS.garages},
    {label:"Abonnements",value:stats.data?.subscriptions,icon:BadgeCheck,tone:"purple",to:ADMIN_KPI_LINKS.subscriptions,directionOnly:true},
    {label:"Paiements",value:stats.data?.payments,icon:CreditCard,tone:"teal",to:ADMIN_KPI_LINKS.payments,directionOnly:true},
    {label:"Demandes de devis",value:stats.data?.devis,icon:FileText,tone:"rose",to:ADMIN_KPI_LINKS.devis},
  ].filter(c=>direction||!c.directionOnly);
  return <main className="mka-admin-dashboard">
    <DashboardHero title="Super Admin" description="Répertoire des services et des fonctions de pilotage." role={pdg?"Fondateur / PDG":direction?"Direction":"Équipe back-office"}><Link className="admin-console-role" to="/admin">Back-office →</Link></DashboardHero>
    <div className="admin-console-sticky"><div className="min-w-0 flex-1"><label className="admin-console-search !mt-0"><Search size={16} aria-hidden="true"/><input value={search} onChange={e=>setSearch(e.target.value)} aria-label="Rechercher un accès" placeholder="Rechercher un accès…"/></label></div><DashboardSectionIndex scope={user?.role+":"+search}/></div>
    <DashboardMetricsHeader title="Vue d’ensemble" description="Totaux enregistrés sur la plateforme. Utilisateurs : comptes réels, hors démonstration et comptes supprimés." onRefresh={stats.refetch} loading={stats.isLoading} error={stats.isError}/>
    <div className="admin-metric-grid">{cards.map(c=><MetricTile key={c.label} {...c} tone={c.tone as DashboardTone} loading={stats.isLoading} error={stats.isError}/>)}</div>
    <div id="admin-dashboard-content">
      {shortcuts.length>0&&<section id="superadmin-raccourcis" data-admin-section><h2 className="font-bold mb-3">Accès rapides</h2><div className="admin-link-grid">{shortcuts.map(c=><DashboardLinkTile key={c.to} {...c} description={c.desc}/>)}</div></section>}
      {visible.map(s=><section id={s.id} data-admin-section key={s.id}><h2 className="font-bold mb-3">{s.id==="superadmin-intelligence"&&!pdg?"Pilotage technique":s.title}</h2><div className="admin-link-grid">{s.items.map(c=><DashboardLinkTile key={c.to} {...c} description={c.desc}/>)}</div></section>)}
      {!visible.length&&!shortcuts.length&&<p role="status" className="admin-console-note">Aucun accès correspondant à votre recherche pour ce compte.</p>}
    </div>
    <p className="admin-console-note">Les autorisations effectives de votre compte déterminent les actions disponibles. Les indicateurs non disponibles restent signalés.</p>
  </main>;
}
