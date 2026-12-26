import { Link } from "react-router-dom";
import { User, Car, ShoppingCart, Home, Wrench, FileText, Euro, Heart, MessageSquare, ChevronRight, Shield, Settings, Bell, HelpCircle } from "lucide-react";
import {useAuth} from "../../lib/auth";
import {ROLE_LABELS, type UserRole} from "@shared/roles";
import OwnerPage from "../../components/OwnerPage";
const MENUS = [
 {label:"Mon profil",icon:User,to:"/compte?tab=profil"},
 {label:"Mes annonces",icon:Car,to:"/compte?tab=annonces"},
 {label:"Mon carnet véhicule",icon:Car,to:"/dossier-vehicule-numerique"},
 {label:"Mes réservations",icon:Home,to:"/compte?tab=reservations"},
 {label:"Mes achats",icon:ShoppingCart,to:"/utilisateurs/historique-achats"},
 {label:"Mes locations",icon:Home,to:"/utilisateurs/historique-locations"},
 {label:"Mes interventions",icon:Wrench,to:"/utilisateurs/historique-entretiens"},
 {label:"Mes démarches",icon:FileText,to:"/demarches/suivi-dossier"},
 {label:"Mes paiements",icon:Euro,to:"/utilisateurs/factures-utilisateur"},
 {label:"Mes documents",icon:FileText,to:"/documents"},
 {label:"Mes favoris",icon:Heart,to:"/favoris"},
 {label:"Mes recherches et alertes",icon:Bell,to:"/utilisateurs/centre-alertes-utilisateur"},
 {label:"Mes messages",icon:MessageSquare,to:"/messagerie"},
 {label:"Mes notifications",icon:Bell,to:"/notifications"},
 {label:"Sécurité et connexion",icon:Shield,to:"/utilisateurs/securite-utilisateur"},
 {label:"Paramètres",icon:Settings,to:"/parametres"},
 {label:"Mes demandes d’assistance",icon:HelpCircle,to:"/utilisateurs/centre-support-utilisateur"},
];
export default function CompteParticulier(){return <OwnerPage><Hub/></OwnerPage>;}
function Hub(){const {user}=useAuth();return <div className="min-h-screen bg-[#F5F3EF] pb-24"><header className="bg-[#102334] p-5 text-white"><Link to="/compte" className="text-sm font-semibold text-slate-200">Retour à mon compte</Link><h1 className="mt-2 flex gap-2 text-2xl font-black"><User size={22} className="text-[#D4AF37]"/> Mon espace personnel</h1><p className="mt-1 text-sm text-slate-200">{user?.name||"Mon compte"} · {ROLE_LABELS[user?.role as UserRole]??"Compte connecté"}</p></header><main className="mx-auto grid max-w-5xl gap-2 px-4 py-4 sm:grid-cols-2">{MENUS.map(({label,icon:Icon,to})=><Link key={to} to={to} className="flex min-w-0 items-center gap-3 rounded-xl border border-slate-200 bg-white p-4"><Icon size={20} className="shrink-0 text-[#9b7418]"/><span className="min-w-0 flex-1 break-words text-sm font-bold">{label}</span><ChevronRight size={15}/></Link>)}</main></div>;}
