import { Link } from "react-router-dom";
import { useAuth } from "../../lib/auth";
import { isDirection } from "@shared/roles";
import { Shield, Users, FileText, BarChart3, Bell, Settings, Globe, Lock, ChevronRight, Car, Home, Wrench, Truck, Package, Euro, Megaphone, Calculator, UserCheck, Cpu, Brain, MapPin, MousePointerClick, Mail } from "lucide-react";
const QUICK_LINKS = [
  { l: "Utilisateurs", color: "#D4AF37", to: "/superadmin/admin-utilisateurs" },
  { l: "Annonces", color: "#10B981", to: "/superadmin/admin-moderation-annonces" },
  { l: "Locations", color: "#3B82F6", to: "/superadmin/admin-location" },
  { l: "Ventes", color: "#8B5CF6", to: "/superadmin/admin-vente" },
  { l: "Garages", color: "#F59E0B", to: "/superadmin/admin-garage" },
  { l: "Démarches", color: "#EF4444", to: "/superadmin/admin-demarches" },
  { l: "Pièces", color: "#14B8A6", to: "/superadmin/admin-pieces" },
];
const SECTIONS = [
  { title: "Services", items: [
    { label: "Vente", icon: Car, to: "/superadmin/admin-vente", desc: "Annonces, réservations, clients" },
    { label: "Location", icon: Home, to: "/superadmin/admin-location", desc: "Contrats, cautions, véhicules" },
    { label: "Garage", icon: Wrench, to: "/superadmin/admin-garage", desc: "Planning, mécaniciens, devis" },
    { label: "Contrôle technique", icon: Shield, to: "/superadmin/admin-controle-technique", desc: "Centres référencés, vérification" },
    { label: "Historique véhicule", icon: FileText, to: "/superadmin/admin-historique-vehicules", desc: "Dossiers et rapports sourcés" },
    { label: "Dépannage", icon: Truck, to: "/superadmin/admin-depannage", desc: "Interventions, dépanneurs" },
    { label: "Pièces", icon: Package, to: "/superadmin/admin-pieces", desc: "Stock, commandes, vendeurs" },
    { label: "Démarches", icon: FileText, to: "/superadmin/admin-demarches", desc: "CG, cessions, dossiers" },
  ]},
  { title: "Système Intelligent", items: [
    { label: "Système Intelligent MKA.P-MS", icon: Brain, to: "/superadmin/smart-engine", desc: "14 fonctionnalités — recherches, doublons, fraude, santé" },
    { label: "Visibilité & Croissance", icon: Globe, to: "/superadmin/visibilite-croissance", desc: "SEO · visibilité Intelligence · audience · réseaux · mots-clés · promos" },
    { label: "Core Engine (Bêta)", icon: Cpu, to: "/superadmin/core-engine-beta", desc: "15 centres, santé, logs, orchestration" },
  ]},
  { title: "Gestion", items: [
    { label: "Fournisseurs", icon: Truck, to: "/superadmin/fournisseurs", desc: "Créer, vérifier et activer un fournisseur (véhicule sur commande, dépôt manuel)" },
    { label: "Plan Maître Fournisseurs", icon: Truck, to: "/superadmin/plan-maitre-fournisseurs", desc: "Fournisseurs, véhicules, pièces, logistique, versements, documents" },
    { label: "Prospection partenaires", icon: Globe, to: "/superadmin/prospection-partenaires", desc: "Contacts approchés (fournisseurs, transporteurs, logisticiens, boutique) — avant candidature ou fiche fournisseur" },
    { label: "Finance", icon: Euro, to: "/superadmin/admin-paiements", desc: "Paiements enregistrés et tarifs" },
    { label: "Abonnements", icon: FileText, to: "/comptabilite/abonnements", desc: "Dossiers et facturation réels" },
    { label: "Portefeuilles", icon: Euro, to: "/comptabilite/wallets", desc: "Soldes par devise et demandes de virement" },
    { label: "Administration générale", icon: Shield, to: "/superadmin/admin-general", desc: "Files de validation réelles" },
    { label: "Publicité", icon: Megaphone, to: "/admin#demandes-publicitaires", desc: "Demandes réellement enregistrées" },
    { label: "Connecteur Google Business", icon: MapPin, to: "/superadmin/admin-google-business", desc: "Établissements, vérification, relevés d'avis" },
    { label: "Campagnes e-mail", icon: Mail, to: "/superadmin/campagnes-email", desc: "Lettre d'information : audience consentante, composition, envoi confirmé" },
    { label: "Moteur de boutons", icon: MousePointerClick, to: "/superadmin/moteur-boutons", desc: "Ghost buttons, actions non branchées, destinations cassées" },
    { label: "Comptabilité", icon: Calculator, to: "/comptabilite", desc: "Écritures, rapports et rapprochements" },
    { label: "Employés", icon: Users, to: "/superadmin/admin-employes", desc: "Rôles, droits, planning" },
    { label: "Utilisateurs", icon: UserCheck, to: "/superadmin/admin-utilisateurs", desc: "Comptes, validation, badges" },
    { label: "Sécurité", icon: Shield, to: "/superadmin/admin-securite", desc: "2FA, journal, sauvegardes" },
  ]},
];
export default function SuperAdminDashboard() {
  const {user}=useAuth();
  const direction=isDirection(user?.role);
  return (
    <div className="min-h-screen bg-[#F5F3EF] pb-24">
      <div className="bg-gradient-to-b from-[#111] to-[#1a1a1a] px-4 pt-6 pb-6">
        <div className="flex items-center justify-between">
          <div><h1 className="text-2xl font-black text-white flex items-center gap-2"><Shield size={22} className="text-[#D4AF37]" /> Super Admin</h1><p className="mt-0.5 text-xs text-white/50">{user?.role==="super_admin"?"Accès fondateur MKA.P-MS":"Accès selon les autorisations du compte"}</p></div>
          <div className="bg-[#D4AF37]/20 rounded-full px-3 py-1"><span className="text-[10px] font-bold text-[#D4AF37]">{user?.role==="super_admin"?"FONDATEUR":"BACK-OFFICE"}</span></div>
        </div>
      </div>
      <div className="px-4 -mt-3 relative z-10 grid grid-cols-4 gap-1.5 mb-4">
        {QUICK_LINKS.map(s => (<Link key={s.l} to={s.to} className="rounded-lg bg-white border border-[#E5E7EB] p-2 text-center shadow-sm hover:shadow-md active:scale-95 transition"><p className="text-sm font-black" style={{ color: s.color }}>{s.l}</p><p className="mt-1 text-[10px] text-[#6B7280] font-semibold">Ouvrir</p></Link>))}
      </div>
      {SECTIONS.map(sec => (
        <div key={sec.title} className="px-4 mb-4">
          <h2 className="text-xs font-bold text-[#6B7280] uppercase tracking-wider mb-2">{sec.title}</h2>
          <div className="space-y-1.5">
            {sec.items.filter(m=>direction||!["/comptabilite","/admin#demandes-publicitaires","/superadmin/admin-paiements","/comptabilite/abonnements","/comptabilite/wallets","/superadmin/admin-employes","/superadmin/campagnes-email"].includes(m.to)).map(m => { const Icon = m.icon; return (
              <Link key={m.label} to={m.to} className="flex items-center gap-3 rounded-xl bg-white border border-[#E5E7EB] p-3 active:scale-[0.99] shadow-sm">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#D4AF37]/10"><Icon size={16} className="text-[#D4AF37]" /></div>
                <div className="flex-1"><p className="text-sm font-semibold text-[#111]">{m.label}</p><p className="text-[10px] text-[#6B7280]">{m.desc}</p></div>
                <ChevronRight size={14} className="text-red-500" />
              </Link>); })}
          </div>
        </div>
      ))}
      <div className="px-4"><p className="text-center text-[10px] text-[#9CA3AF]">Les autorisations effectives de votre compte déterminent les actions disponibles.</p></div>
    </div>
  );
}
