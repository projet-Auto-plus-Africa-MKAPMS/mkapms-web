/**
 * MKA.P-MS Investisseur — application dédiée (5e variante mobile,
 * com.mkapms.investor, chemin /investissement).
 *
 * Distinct du « Mode Investisseurs » interne masqué (routes /investisseurs/*,
 * tableau de bord de croissance pour investisseurs en capital) — sans
 * rapport, jamais touché ici. Cette page consomme le vrai moteur
 * server/investment/ (trpc.investment.*), jamais une donnée simulée : un
 * compte sans investissement voit un dashboard vide et honnête, jamais un
 * chiffre inventé.
 */
import { Link, useSearchParams } from "react-router-dom";
import { LayoutDashboard, Wallet, FileText, Banknote, Sparkles, ShieldCheck } from "lucide-react";
import { useAuth } from "../../lib/auth";
import { Dashboard } from "./modules/Dashboard";
import { MesInvestissements } from "./modules/MesInvestissements";
import { Ledger } from "./modules/Ledger";
import { Versements } from "./modules/Versements";
import { Assistant } from "./modules/Assistant";
import { Kyc } from "./modules/Kyc";

type Onglet = "dashboard" | "investissements" | "ledger" | "versements" | "assistant" | "kyc";

const ONGLETS: { cle: Onglet; label: string; icon: typeof LayoutDashboard }[] = [
  { cle: "dashboard", label: "Tableau de bord", icon: LayoutDashboard },
  { cle: "investissements", label: "Mes investissements", icon: FileText },
  { cle: "ledger", label: "Revenus", icon: Wallet },
  { cle: "versements", label: "Versements", icon: Banknote },
  { cle: "assistant", label: "Assistant", icon: Sparkles },
  { cle: "kyc", label: "Vérification", icon: ShieldCheck },
];

export default function EspaceInvestissement() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const onglet: Onglet = ONGLETS.find(o => o.cle === params.get("onglet"))?.cle ?? "dashboard";

  if (!user) {
    return (
      <div className="container-page py-16 text-center text-slate-500">
        <p>Connectez-vous pour accéder à votre espace Investisseur MKA.P-MS.</p>
        <Link to={`/connexion?next=${encodeURIComponent(`/investissement?onglet=${onglet}`)}`} className="mt-4 inline-flex rounded-lg bg-[#123857] px-4 py-3 text-sm font-bold text-white">Connexion</Link>
        <p className="mt-3">
          Pas encore investisseur ?{" "}
          <Link to="/investisseurs/espace-investisseurs" className="font-bold text-[#D4AF37] underline">
            Découvrir comment le devenir
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F3EF] pb-20">
      <div className="bg-[#111] px-4 pt-6 pb-5">
        <h1 className="text-xl font-black text-white">MKA.P-MS Investisseur</h1>
        <p className="mt-1 text-sm text-white/70">Droit économique temporaire — univers, pays, durée, contrat.</p>
        <Link to="/investisseurs/espace-investisseurs#univers-investisseurs" className="mt-3 inline-flex rounded-lg border border-white/30 px-3 py-2 text-sm font-bold text-white">Explorer les univers</Link>
      </div>

      <div className="flex gap-1 overflow-x-auto border-b border-[#E5E7EB] bg-white px-2 py-2">
        {ONGLETS.map((o) => {
          const Icon = o.icon;
          const actif = onglet === o.cle;
          return (
            <button
              key={o.cle}
              onClick={() => setParams({onglet:o.cle})}
              aria-pressed={actif}
              className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                actif ? "bg-[#111] text-white" : "text-[#6B7280] hover:bg-[#F5F3EF]"
              }`}
            >
              <Icon size={14} /> {o.label}
            </button>
          );
        })}
      </div>

      <div className="px-4 py-4">
        {onglet === "dashboard" && <Dashboard />}
        {onglet === "investissements" && <MesInvestissements />}
        {onglet === "ledger" && <Ledger />}
        {onglet === "versements" && <Versements />}
        {onglet === "assistant" && <Assistant />}
        {onglet === "kyc" && <Kyc />}
      </div>
    </div>
  );
}
