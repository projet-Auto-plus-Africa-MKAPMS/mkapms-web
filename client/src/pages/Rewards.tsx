import { useState } from "react";
import { Link } from "react-router-dom";
import { trpc } from "../lib/trpc";
import { useAuth } from "../lib/auth";
import MetaSEO from "../components/MetaSEO";
import {
  ChevronLeft, Star, Award, Gift, Shield, TrendingUp,
  ChevronRight, CheckCircle, AlertTriangle, Lock, Users,
  ShoppingBag, Car, Home as HomeIcon, Wrench, Camera,
  MessageSquare, UserPlus, Zap, Crown, Diamond, Medal,
  BarChart3, History, Info,
} from "lucide-react";

/* ═══════════════════════════════════════════════════════════
   MKA.P-MS REWARDS — SYSTEME DE FIDELITE OFFICIEL V1
   ═══════════════════════════════════════════════════════════ */

type RewardsTab = "historique" | "gagner" | "depenser" | "niveaux" | "regles";
const NIVEAUX = [
  { id: "bronze", label: "Bronze", min: 0 },
  { id: "silver", label: "Argent", min: 500 },
  { id: "gold", label: "Or", min: 2000 },
  { id: "platinum", label: "Platine", min: 6000 },
  { id: "elite", label: "Élite", min: 15000 },
] as const;
interface PointAction {
  action: string;
  points: number;
  categorie: string;
  icon: typeof Star;
  condition?: string;
}

const ACTIONS_GAGNER: PointAction[] = [
  { action: "Annonce publiee", points: 0, categorie: "Depot annonce", icon: ShoppingBag, condition: "Points attribues apres 30 jours actifs" },
  { action: "Annonce active 30 jours", points: 50, categorie: "Depot annonce", icon: ShoppingBag },
  { action: "Annonce active 60 jours", points: 100, categorie: "Depot annonce", icon: ShoppingBag },
  { action: "Annonce vendue", points: 250, categorie: "Depot annonce", icon: ShoppingBag },
  { action: "Annonce vendue via MKA.P-MS", points: 500, categorie: "Depot annonce", icon: ShoppingBag },

  { action: "Achat confirme", points: 300, categorie: "Achat vehicule", icon: Car },
  { action: "Achat avec acompte plateforme", points: 500, categorie: "Achat vehicule", icon: Car },
  { action: "Achat vehicule MKA.P-MS", points: 750, categorie: "Achat vehicule", icon: Car },

  { action: "Location realisee", points: 100, categorie: "Location", icon: Car },
  { action: "Location superieure a 7 jours", points: 200, categorie: "Location", icon: Car },
  { action: "Location superieure a 30 jours", points: 500, categorie: "Location", icon: Car },

  { action: "Devis accepte", points: 50, categorie: "Garage", icon: Wrench },
  { action: "Facture reglee", points: 100, categorie: "Garage", icon: Wrench },
  { action: "Entretien enregistre dans le Dossier", points: 150, categorie: "Garage", icon: Wrench },

  { action: "Ajout d'une facture", points: 20, categorie: "Historique vehicule", icon: History },
  { action: "Ajout d'un controle technique", points: 20, categorie: "Historique vehicule", icon: History },
  { action: "Ajout d'un entretien", points: 30, categorie: "Historique vehicule", icon: History },

  { action: "Avis valide", points: 30, categorie: "Avis clients", icon: MessageSquare },
  { action: "Photo ajoutee", points: 20, categorie: "Avis clients", icon: Camera },
  { action: "Video ajoutee", points: 50, categorie: "Avis clients", icon: Camera },

  { action: "Inscription validee (filleul)", points: 200, categorie: "Parrainage", icon: UserPlus },
  { action: "Premier achat du filleul", points: 500, categorie: "Parrainage", icon: UserPlus },
  { action: "Premier abonnement du filleul", points: 1000, categorie: "Parrainage", icon: UserPlus },
];

interface RecompenseOption {
  points: number;
  recompense: string;
  desc: string;
  icon: typeof Star;
}

const RECOMPENSES: RecompenseOption[] = [
  { points: 500, recompense: "1 photo supplementaire gratuite", desc: "Ajoutez une photo en plus sur votre annonce", icon: Camera },
  { points: 1000, recompense: "Pack photos gratuit", desc: "Pack de 5 photos supplementaires", icon: Camera },
  { points: 2000, recompense: "Boost 7 jours gratuit", desc: "Votre annonce en tete pendant 7 jours", icon: Zap },
  { points: 5000, recompense: "Boost 30 jours gratuit", desc: "Votre annonce en tete pendant 30 jours", icon: Zap },
  { points: 10000, recompense: "Premium Particulier gratuit", desc: "Abonnement Premium Particulier pendant 1 mois", icon: Crown },
  { points: 15000, recompense: "Reduction publicite", desc: "50% de reduction sur votre prochaine publicite", icon: Star },
  { points: 20000, recompense: "Reduction abonnement professionnel", desc: "25% de reduction sur un abonnement pro", icon: Award },
];

const REGLES_ANTI_ABUS = [
  { regle: "Suppression annonce avant 30 jours", consequence: "Aucun point attribue", icon: AlertTriangle },
  { regle: "Annonce supprimee puis recreee", consequence: "Aucun point attribue", icon: AlertTriangle },
  { regle: "Avis frauduleux detecte", consequence: "Points retires + avertissement", icon: Shield },
  { regle: "Comptes multiples detectes", consequence: "Blocage complet des recompenses", icon: Lock },
  { regle: "Manipulation du systeme de parrainage", consequence: "Suspension du compte", icon: AlertTriangle },
];

const REASONS: Record<string,string> = {
  paiement: "Paiement enregistré", avis_depose: "Avis déposé", avis_utile_5_votes: "Avis jugé utile",
  avis_plateforme: "Avis sur la plateforme", faux_avis_detecte: "Correction liée à un avis",
  avis_conteste_accepte: "Correction d'un avis contesté",
};
const TABS: {id:RewardsTab; label:string; icon:typeof Star}[] = [
  {id:"historique", label:"Mes opérations", icon:History},
  {id:"gagner", label:"Acquisition", icon:TrendingUp},
  {id:"depenser", label:"Avantages", icon:Gift},
  {id:"niveaux", label:"Niveaux", icon:Award},
  {id:"regles", label:"Règles", icon:Shield},
];

export default function Rewards() {
  const { user, isSessionLoading } = useAuth();
  const loyalty = trpc.loyalty.me.useQuery(undefined, {enabled: !!user, retry:false});
  const [activeTab, setActiveTab] = useState<RewardsTab>("historique");
  const account = loyalty.data;
  const level = NIVEAUX.find(n=>n.id===account?.tier);
  const next = NIVEAUX.find(n=>n.id===account?.nextTier);
  const catalogueCategories = [...new Set(ACTIONS_GAGNER.map(a=>a.categorie))];
  const known = !!user && loyalty.isSuccess && !!account;
  return <div className="min-h-screen bg-[#f7f8fa] pb-20 text-slate-900">
    <MetaSEO title="Programme fidélité Rewards" description="Consultez votre solde MKA et le détail des points enregistrés." url="https://www.mkapms.site/rewards" />
    <header className="bg-[#0b2037] text-white"><div className="mx-auto max-w-5xl px-4 py-5 sm:px-7 sm:py-8">
      <Link to="/marketing" className="inline-flex min-h-10 items-center gap-1 text-sm font-bold text-slate-200"><ChevronLeft size={16}/> Marketing</Link>
      <div className="grid items-center gap-4 py-4 sm:grid-cols-[1.05fr_.95fr]"><div>
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#f3d086]"><Award size={19}/> Fidélité · Compte personnel</p>
        <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">MKA.P-MS Rewards</h1>
        <p className="mt-3 max-w-lg text-sm leading-relaxed text-slate-200">Retrouvez les points effectivement enregistrés, votre niveau et les mouvements de votre compte. Le solde n'est pas une valeur monétaire.</p>
      </div><div className="rounded-2xl bg-white/10 p-4 ring-1 ring-white/15 sm:p-5">
        {isSessionLoading || (user&&loyalty.isLoading) ? <p role="status">Chargement du solde…</p> : !user ? <><p className="font-bold">Accéder à mes points</p><p className="mt-2 text-sm text-slate-200">Connectez-vous pour consulter vos opérations et votre niveau.</p><Link to="/connexion?next=%2Frewards" className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#edc978] px-4 py-2 text-sm font-bold text-[#0b2037]">Se connecter <ChevronRight size={17}/></Link></> : loyalty.isError || !account ? <><p role="alert" className="text-sm">Le solde est momentanément indisponible.</p><button type="button" className="mt-3 font-bold underline" onClick={()=>loyalty.refetch()}>Réessayer</button></> : <><p className="text-xs font-bold text-slate-200">Points enregistrés</p><p className="mt-1 break-all text-3xl font-black text-[#f3d086]">{account.points.toLocaleString("fr-FR")}</p><p className="mt-2 text-sm font-semibold">Niveau : {level?.label ?? account.tier}</p>{next&&<p className="mt-1 text-sm text-slate-200">{account.pointsToNext.toLocaleString("fr-FR")} points avant le niveau {next.label}.</p>}</>}
      </div></div>
    </div></header>
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-7 sm:py-9">
      <nav className="flex gap-2 overflow-x-auto pb-2" aria-label="Programme fidélité">{TABS.map(({id,label,icon:Icon})=><button key={id} type="button" aria-pressed={activeTab===id} onClick={()=>setActiveTab(id)} className={"inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-sm font-bold "+(activeTab===id?"border-[#0b2037] bg-[#0b2037] text-white":"border-slate-200 bg-white text-slate-700")}><Icon size={17}/>{label}</button>)}</nav>
      {activeTab==="historique"&&<section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
        <h2 className="text-xl font-black">Dernières opérations</h2><p className="mt-2 text-sm text-slate-600">Jusqu'aux 20 mouvements les plus récents, tels qu'enregistrés par le moteur de fidélité.</p>
        {!known?<p className="mt-4 text-sm text-slate-700">{user?"Le solde et l'historique seront affichés lorsque la lecture de votre compte sera disponible.":"Connectez-vous pour consulter vos données."}</p>:account.transactions.length===0?<p className="mt-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">Aucun mouvement enregistré sur votre compte.</p>:<div className="mt-4 divide-y divide-slate-100">{account.transactions.map(t=><div key={t.id} className="flex items-start justify-between gap-3 py-3"><div className="min-w-0"><p className="break-words text-sm font-bold">{REASONS[t.reason]??t.reason}</p><p className="mt-1 text-xs text-slate-500">{new Date(t.createdAt).toLocaleDateString("fr-FR")}</p></div><p className={"shrink-0 text-sm font-black "+(t.points>=0?"text-green-700":"text-red-700")}>{t.points>=0?"+":""}{t.points.toLocaleString("fr-FR")}</p></div>)}</div>}
      </section>}
      {activeTab==="gagner"&&<section className="space-y-3"><div className="rounded-xl bg-[#e6edf2] p-4"><h2 className="text-xl font-black">Acquisition de points</h2><p className="mt-2 text-sm leading-relaxed text-slate-700">Le moteur peut actuellement enregistrer des points liés à des paiements, à certains avis et à des attributions de la Direction. Les autres actions et barèmes suivants sont issus du programme envisagé : ils ne constituent pas une promesse d'attribution automatique.</p></div>{catalogueCategories.map(cat=><details key={cat} className="rounded-xl border border-slate-200 bg-white p-4"><summary className="cursor-pointer font-bold">{cat}</summary><ul className="mt-3 space-y-2">{ACTIONS_GAGNER.filter(a=>a.categorie===cat).map(a=><li key={a.action} className="flex justify-between gap-2 text-sm text-slate-700"><span>{a.action}{a.condition&&<span className="block text-xs text-slate-500">{a.condition}</span>}</span><span className="shrink-0 font-semibold">{a.points} pts envisagés</span></li>)}</ul></details>)}</section>}
      {activeTab==="depenser"&&<section className="space-y-3"><div className="rounded-xl bg-[#f4ead4] p-4"><h2 className="text-xl font-black">Avantages envisagés</h2><p className="mt-2 text-sm leading-relaxed text-[#65450c]">Le référentiel initial décrit les possibilités ci-dessous. Aucun moteur de conversion ou de déduction automatique n'est confirmé ; ces avantages ne sont donc pas réservables depuis cet écran. Consultez le support pour connaître les modalités applicables.</p></div>{RECOMPENSES.map(r=><article key={r.recompense} className="flex gap-3 rounded-xl border border-slate-200 bg-white p-4"><r.icon size={22} className="shrink-0 text-[#79540e]"/><div className="min-w-0 flex-1"><h3 className="font-bold">{r.recompense}</h3><p className="mt-1 text-sm text-slate-600">{r.desc}</p><p className="mt-2 text-sm font-semibold text-[#79540e]">{r.points.toLocaleString("fr-FR")} pts envisagés</p></div></article>)}<Link to="/aide?topic=paiement#contact" className="inline-flex rounded-xl bg-[#0b2037] px-4 py-3 text-sm font-bold text-white">Demander les conditions applicables</Link></section>}
      {activeTab==="niveaux"&&<section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6"><h2 className="text-xl font-black">Les niveaux du moteur de fidélité</h2><div className="mt-4 grid gap-2 sm:grid-cols-2">{NIVEAUX.map(n=><div className="rounded-xl bg-slate-50 p-4" key={n.id}><p className="font-bold">{n.label}{known&&account.tier===n.id&&<span className="ml-2 text-xs font-semibold text-green-700">Niveau actuel</span>}</p><p className="mt-1 text-sm text-slate-600">À partir de {n.min.toLocaleString("fr-FR")} points</p></div>)}</div></section>}
      {activeTab==="regles"&&<section className="space-y-3"><div className="rounded-xl bg-[#e6edf2] p-4"><h2 className="text-xl font-black">Intégrité du programme</h2><p className="mt-2 text-sm text-slate-700">Le référentiel de prévention prévoit les mesures ci-dessous. Elles restent soumises aux conditions réelles et à la vérification des opérations. Une décision ou une correction ne doit pas être présumée avant son enregistrement.</p></div>{REGLES_ANTI_ABUS.map(r=><article className="rounded-xl border border-slate-200 bg-white p-4" key={r.regle}><p className="font-bold">{r.regle}</p><p className="mt-1 text-sm text-slate-600">Mesure envisagée : {r.consequence}</p></article>)}</section>}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4"><div><h2 className="font-black">Une question sur vos points ?</h2><p className="mt-1 text-sm text-slate-600">Précisez la référence de l'opération et le service concerné.</p></div><Link to="/aide?topic=paiement#contact" className="inline-flex rounded-xl bg-[#0b2037] px-4 py-3 text-sm font-bold text-white">Contacter l'assistance</Link></section>
    </div>
  </div>;
}
