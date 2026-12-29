import NativeAppLogout from "../../components/NativeAppLogout";
import NativeSessionStatus from "../../components/NativeSessionStatus";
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
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { LayoutDashboard, Wallet, FileText, Banknote, Sparkles, ShieldCheck } from "lucide-react";
import { isDedicatedVariant } from "../../lib/appVariant";
import { getToken,useAuth } from "../../lib/auth";
import { Candidatures } from "./modules/Candidatures";
import { Dashboard } from "./modules/Dashboard";
import { NativeInvestorDashboard } from "./modules/NativeInvestorDashboard";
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
  const { user,token,isSessionLoading } = useAuth();
  const [params] = useSearchParams();
  const onglet: Onglet = ONGLETS.find(o => o.cle === params.get("onglet"))?.cle ?? "dashboard";

  if(isDedicatedVariant("investor")&&(isSessionLoading||token!==getToken()||(!!token&&!user)))return <NativeSessionStatus loading={isSessionLoading||token!==getToken()}/>;
  if(isSessionLoading)return <p role="status" className="container-page py-10 text-center text-sm">Vérification de la session…</p>;
  // Native launch is a showcase for visitors AND signed-in users. The account
  // tab and existing explicit links retain their genuine protected modules.
  if(isDedicatedVariant("investor")&&!params.has("onglet"))return <Navigate to="/investisseurs/espace-investisseurs" replace/>;
  if (!user||!token||token!==getToken()) {
    return (
      <div className="container-page py-8 text-slate-700"><div className="mx-auto max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 text-center md:p-8"><ShieldCheck size={40} className="mx-auto text-sky-900"/><h1 className="mt-3 text-2xl font-black text-[#102334]">MKA.P-MS Investisseur</h1>
        <p>Connectez-vous pour accéder à votre espace Investisseur MKA.P-MS.</p>
        <Link to={`/connexion?next=${encodeURIComponent(`/investissement?onglet=${onglet}`)}`} className="mt-4 inline-flex rounded-lg bg-[#123857] px-4 py-3 text-sm font-bold text-white">Connexion</Link>
        <p className="mt-3">
          Pas encore investisseur ?{" "}
          <Link to="/investisseurs/espace-investisseurs" className="font-bold text-[#D4AF37] underline">
            Découvrir comment le devenir
          </Link>
        </p><p className="mt-3 text-sm leading-relaxed">Suivez vos candidatures liées au compte, vos dossiers contractuels, vérifications et mouvements réellement enregistrés. Aucun placement ni rendement garanti.</p></div>
      </div>
    );
  }
  return <InvestorSession key={user.id+":"+token}/>;
}
function InvestorSession(){
  const [params,setParams]=useSearchParams();
  const onglet:Onglet=ONGLETS.find(o=>o.cle===params.get("onglet"))?.cle??"dashboard";
  const native=isDedicatedVariant("investor");

  return (
    <div className={"min-h-screen min-w-0 bg-[#F5F3EF] pb-20"+(native?" mka-investor-account":"")}>
      <div className={"bg-[#111] px-4 pt-6 pb-5"+(native?" mka-investor-account-header":"")}>
        <h1 className="text-xl font-black text-white">MKA.P-MS Investisseur</h1>
        <p className="mt-1 text-sm text-white/70">Droit économique temporaire — univers, pays, durée, contrat.</p>
        <NativeAppLogout variant="investor" className="mr-2 mt-3 border-white/30 text-white"/><Link to={isDedicatedVariant("investor")?"/investisseurs/espace-investisseurs?vue=univers":"/investisseurs/espace-investisseurs#univers-investisseurs"} className="mt-3 inline-flex rounded-lg border border-white/30 px-3 py-2 text-sm font-bold text-white">Explorer les univers</Link>
      </div>

      <div role="group" aria-label="Services investisseur" className={"flex max-w-full gap-1 overflow-x-auto border-b border-[#E5E7EB] bg-white px-2 py-2"+(native?" mka-investor-account-tabs":"")}>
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

      <div className="mx-auto max-w-6xl min-w-0 space-y-4 px-3 py-4 md:px-6">
        {onglet === "dashboard" && (native?<NativeInvestorDashboard/>:<><Candidatures/><Dashboard/></>)}
        {onglet === "investissements" && <MesInvestissements />}
        {onglet === "ledger" && <Ledger />}
        {onglet === "versements" && <Versements />}
        {onglet === "assistant" && <Assistant />}
        {onglet === "kyc" && <Kyc />}
      </div>
    </div>
  );
}
