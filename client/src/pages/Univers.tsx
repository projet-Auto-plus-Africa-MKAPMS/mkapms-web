import { useState } from "react";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, BadgeEuro, Bot, Boxes, Car, Clock3, FileCheck2, Gavel, Globe2, History, Landmark, MapPinned, PackageCheck, Search, ShieldCheck, Sparkles, Store, Truck, Wrench, Building2 } from "lucide-react";
import { Link } from "react-router-dom";
import MetaSEO from "../components/MetaSEO";
import Breadcrumb from "../components/Breadcrumb";
import { trpc } from "../lib/trpc";

type Group = "mobilite" | "atelier" | "commerce" | "services";
type Presentation = { group: Group; title: string; description: string; image: string; to: string; icon: LucideIcon; action: string };
const GROUPS: { id: Group; title: string; desc: string }[] = [
  { id: "mobilite", title: "Véhicules et mobilité", desc: "Acquérir, vendre, louer et organiser vos déplacements." },
  { id: "atelier", title: "Entretien et expertise", desc: "Préparer une intervention, rechercher un spécialiste ou vérifier un véhicule." },
  { id: "commerce", title: "Commerce et logistique", desc: "Accéder aux catalogues, aux partenaires et aux solutions de transport." },
  { id: "services", title: "Services et développement", desc: "Gérer vos projets automobiles, votre activité et vos démarches." },
];
const PRESENTATIONS: Record<string, Presentation> = {
  vente: { group: "mobilite", title: "Marché automobile", description: "Annonces de particuliers, professionnels et véhicules du stock officiel.", image: "/videos/home/home_acheter.jpg", to: "/acheter", icon: Car, action: "Explorer les véhicules" },
  location: { group: "mobilite", title: "Location de véhicules", description: "Rechercher une location selon la catégorie et le besoin de mobilité.", image: "/videos/home/home_louer.jpg", to: "/louer", icon: Clock3, action: "Consulter les locations" },
  vtc_taxi: { group: "mobilite", title: "VTC et taxi", description: "Solutions automobiles pour chauffeurs, sociétés et gestionnaires de flotte.", image: "/pubs/hero3-vtc.jpg", to: "/vtc-taxi", icon: MapPinned, action: "Accéder au portail" },
  encheres: { group: "mobilite", title: "Enchères automobiles", description: "Explorer les véhicules et lots proposés par le réseau.", image: "/categories/cover_encheres.jpg", to: "/acheter/encheres", icon: Gavel, action: "Consulter les enchères" },
  garage: { group: "atelier", title: "Réseau Garage+", description: "Entretien, réparation, carrosserie et recherche de professionnels.", image: "/images/services/garage.jpg", to: "/garages", icon: Wrench, action: "Ouvrir le réseau" },
  devis: { group: "atelier", title: "Devis et estimation", description: "Préparer votre demande et estimer le coût d’une intervention.", image: "/b2b-pro/atelier.webp", to: "/devis", icon: FileCheck2, action: "Préparer un devis" },
  depannage: { group: "atelier", title: "Assistance routière", description: "Décrire une panne ou un incident pour organiser le dépannage.", image: "/b2b-pro/depannage.webp", to: "/depannage", icon: ShieldCheck, action: "Demander une assistance" },
  controle_technique: { group: "atelier", title: "Contrôle technique", description: "Rechercher des centres référencés selon votre pays et votre ville.", image: "/b2b-pro/controle.webp", to: "/garage/controle-technique#ct-annuaire", icon: ShieldCheck, action: "Trouver un centre" },
  historique: { group: "atelier", title: "Historique véhicule", description: "Vérifier les informations disponibles à partir de la plaque ou du VIN.", image: "/images/services/diagnostic.jpg", to: "/historique", icon: History, action: "Vérifier un véhicule" },
  qualite: { group: "atelier", title: "Qualité et confiance", description: "Contrôles, vérifications et suivi des demandes auprès de la plateforme.", image: "/b2b-pro/preparation.webp", to: "/operations/controle-qualite-global", icon: PackageCheck, action: "Ouvrir le centre qualité" },
  pieces: { group: "commerce", title: "Pièces automobiles", description: "Catalogue multivéhicule, références, compatibilité et pièces disponibles.", image: "/b2b-pro/pieces.webp", to: "/pieces", icon: Boxes, action: "Ouvrir le catalogue" },
  livraison: { group: "commerce", title: "Transport et livraison", description: "Préparer une expédition de pièces et marchandises, consulter les modalités.", image: "/videos/home/home_livraison.jpg", to: "/livraison", icon: Truck, action: "Organiser un transport" },
  fournisseurs: { group: "commerce", title: "Fournisseurs mondiaux", description: "Présenter votre activité, vos catalogues et capacités de distribution.", image: "/b2b-pro/partenaires.webp", to: "/rejoindre?profil=fournisseur#plateforme", icon: Store, action: "Présenter mon activité" },
  import_africa: { group: "commerce", title: "Import Africa+", description: "Étudier les possibilités d’approvisionnement et d’acheminement.", image: "/b2b-pro/import.webp", to: "/import-africa", icon: Globe2, action: "Découvrir l’import" },
  wallet: { group: "services", title: "Wallet professionnel", description: "Consulter les opérations et demandes de retrait de votre compte autorisé.", image: "/b2b-pro/coffre.webp", to: "/wallet", icon: Landmark, action: "Accéder au wallet" },
  finance: { group: "services", title: "Finance+", description: "Préparer une acquisition, retrouver vos documents et paiements.", image: "/videos/home/home_finance.jpg", to: "/finance", icon: BadgeEuro, action: "Ouvrir Finance+" },
  paiement_fractionne: { group: "services", title: "Paiement échelonné", description: "Comparer les échéances indicatives et préparer un dossier pour étude.", image: "/categories/premium.jpg", to: "/finance/paiement-fractionne", icon: BadgeEuro, action: "Simuler les échéances" },
  marketing: { group: "services", title: "Marketing et visibilité", description: "Outils de promotion et solutions de présence commerciale.", image: "/b2b-pro/offres.webp", to: "/marketing", icon: Sparkles, action: "Découvrir les outils" },
  carte_mondiale: { group: "services", title: "Carte du réseau", description: "Localiser les établissements et services effectivement référencés.", image: "/b2b-pro/port.webp", to: "/carte", icon: MapPinned, action: "Explorer la carte" },
  ia: { group: "services", title: "AL-HUDHUD·M", description: "Assistance automobile, professionnelle et quotidienne, selon votre demande.", image: "/videos/home/home_services.jpg", to: "/intelligences", icon: Bot, action: "Ouvrir l’assistant" },
  investisseurs: { group: "services", title: "Espace investisseurs", description: "Étudier une collaboration et présenter un projet de développement.", image: "/pubs/hero5-pro.jpg", to: "/investisseurs/espace-investisseurs", icon: Landmark, action: "Découvrir le portail" },
  lavage: { group: "atelier", title: "Lavage et esthétique", description: "Préparation esthétique et entretien des véhicules.", image: "/b2b-pro/lavage.webp", to: "/garage/demande-devis?service=lavage-esthetique", icon: Wrench, action: "Préparer une demande" },
  demarches: { group: "services", title: "Démarches automobiles", description: "Formalités adaptées au pays et au type de dossier.", image: "/b2b-pro/tableau.webp", to: "/demarches", icon: FileCheck2, action: "Choisir une démarche" },
  comptables: { group: "services", title: "Cabinets comptables", description: "Rechercher un cabinet ou présenter les services de votre entreprise.", image: "/b2b-pro/offres.webp", to: "/comptables", icon: Building2, action: "Consulter l’annuaire" },
};
const INTERNAL = new Set(["lab", "achat", "rh", "centre_qualite", "contrats", "medias", "api_partenaires"]);
const STATUS_LABEL: Record<string, string> = { active: "Accès disponible", masque: "En préparation", maintenance: "Maintenance", desactive: "Indisponible" };
function fold(value: string) { return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase(); }

export default function Univers() {
  const modules = trpc.modules.list.useQuery();
  const [group, setGroup] = useState<Group | "all">("all");
  const [query, setQuery] = useState("");
  const registry = modules.data ?? [];
  // Respecter les décisions de la Direction : pas d'accès alternatif à un module masqué ou suspendu.
  const entries = registry.filter(m => m.visiblePublic && !INTERNAL.has(m.code)).map(m => ({ code: m.code, status: m.status as string, title: m.nom, description: m.description }));
  if (modules.data) {
    // Ces parcours publics existent hors registre historique; ne jamais écraser une décision présente.
    for (const code of ["encheres", "ia", "demarches", "comptables"]) {
      if (!registry.some(m => m.code === code)) entries.push({ code, status: "active", title: PRESENTATIONS[code].title, description: PRESENTATIONS[code].description });
    }
  }
  const shown = entries.filter(m => {
    const p = PRESENTATIONS[m.code];
    return p && (group === "all" || group === p.group) && fold(`${p.title} ${p.description} ${m.title}`).includes(fold(query.trim()));
  });
  const unavailable = entries.filter(m => !PRESENTATIONS[m.code]);
  const privateModules = registry.filter(m => m.visiblePublic && INTERNAL.has(m.code));
  return (
    <div className="min-h-screen bg-[#F3F5F7] pb-24 text-[#09152C]">
      <MetaSEO title="Les univers MKA.P-MS" description="Découvrez les espaces spécialisés de la plateforme automobile internationale : mobilité, atelier, commerce, logistique, démarches et services professionnels." url="https://www.mkapms.site/univers" />
      <div className="mx-auto max-w-7xl px-4 pt-3"><Breadcrumb items={[{ name: "Accueil", url: "/" }, { name: "Univers", url: "/univers" }]} /></div>
      <section className="relative isolate overflow-hidden bg-[#071B2E] px-4 py-9 text-white sm:px-8 sm:py-14">
        <video className="absolute inset-0 -z-20 h-full w-full object-cover opacity-65" autoPlay muted loop playsInline preload="metadata" poster="/pubs/hero5-pro.jpg" aria-hidden="true"><source src="/videos/home/home_services.mp4" type="video/mp4" /></video>
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#071B2E]/95 via-[#071B2E]/75 to-[#071B2E]/35" />
        <div className="mx-auto max-w-7xl"><span className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest text-[#F4D47B]"><Globe2 size={16}/> MKA.P-MS · RÉSEAU INTERNATIONAL</span>
          <h1 className="mt-3 max-w-3xl text-[clamp(1.9rem,6vw,3.8rem)] font-bold leading-tight tracking-tight">L’automobile, dans toutes ses dimensions.</h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/85 sm:text-lg">Une plateforme réunissant des espaces spécialisés pour les particuliers, les professionnels et les partenaires. Choisissez votre service et accédez directement à son parcours.</p>
          <Link to="/recherche-universelle" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#E4C05F] px-4 py-3 text-sm font-bold text-[#10243A]"><Search size={17}/> Rechercher un service <ArrowRight size={17}/></Link>
        </div>
      </section>
      <main className="mx-auto max-w-7xl space-y-7 px-3 py-5 sm:px-6 sm:py-8">
        <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-5" aria-label="Filtrer les univers">
          <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-bold text-lg">Explorer les univers</h2><label className="flex w-full items-center gap-2 rounded-xl border border-slate-300 px-3 py-2 sm:w-auto"><Search size={17} className="shrink-0 text-slate-500"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Rechercher un univers" aria-label="Rechercher un univers" className="min-w-0 flex-1 bg-transparent text-sm outline-none"/></label></div>
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Familles de services">{[{id:"all" as const,title:"Tous"},...GROUPS].map(g=><button type="button" key={g.id} aria-pressed={group===g.id} onClick={()=>setGroup(g.id)} className={`shrink-0 rounded-full border px-3 py-2 text-xs font-semibold sm:text-sm ${group===g.id?"border-[#123857] bg-[#123857] text-white":"border-slate-200 bg-slate-50 text-slate-700"}`}>{g.title}</button>)}</div>
        </section>
        {modules.isLoading ? <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" role="status" aria-label="Chargement des univers">{Array.from({length:8},(_,i)=><div key={i} className="h-48 animate-pulse rounded-2xl bg-slate-200"/>)}</div> : modules.isError ? <div className="rounded-xl bg-white p-5"><p>Le registre des univers est momentanément indisponible.</p><button className="mt-3 rounded-lg bg-[#123857] px-4 py-2 text-white" onClick={()=>void modules.refetch()}>Réessayer</button></div> : <>
          {GROUPS.map(g=>{const items=shown.filter(m=>PRESENTATIONS[m.code].group===g.id);return items.length>0&&<section key={g.id} aria-label={g.title}><div className="mb-3"><h2 className="text-xl font-bold tracking-tight sm:text-2xl">{g.title}</h2><p className="mt-1 text-sm text-slate-600">{g.desc}</p></div><div className="grid grid-cols-1 gap-3 min-[370px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">{items.map(m=>{const p=PRESENTATIONS[m.code], Icon=p.icon, active=m.status==="active";const card=<article className="flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:border-[#B49238]" data-testid={`universe-card-${m.code}`}><div className="relative h-[92px] overflow-hidden bg-[#132B44] min-[640px]:h-32"><img src={p.image} alt="" loading="lazy" className="h-full w-full object-cover"/><div className="absolute inset-0 bg-gradient-to-t from-[#0B223B]/65 to-transparent"/><span className="absolute bottom-2 left-2 rounded-lg bg-white/95 p-1.5 text-[#163C5B]"><Icon size={20}/></span>{!active&&<span className="absolute right-2 top-2 rounded-md bg-[#10243A] px-2 py-1 text-[10px] font-bold text-white">{STATUS_LABEL[m.status]??"Indisponible"}</span>}</div><div className="flex flex-1 flex-col p-3"><h3 className="break-words text-[15px] font-bold leading-snug sm:text-base">{p.title}</h3><p className="mt-1.5 break-words text-xs leading-relaxed text-slate-600 sm:text-sm">{p.description}</p><div className={`mt-auto flex items-center justify-between gap-1 pt-3 text-xs font-bold sm:text-sm ${active?"text-[#125078]":"text-slate-500"}`}><span>{active?p.action:STATUS_LABEL[m.status]??"Indisponible"}</span>{active&&<ArrowRight size={15} className="shrink-0"/>}</div></div></article>;return active?<Link key={m.code} to={p.to} className="block min-w-0 rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#125078]">{card}</Link>:<div key={m.code} className="min-w-0">{card}</div>})}</div></section>})}
          {shown.length===0&&<p className="rounded-xl bg-white p-4 text-slate-600">Aucun univers correspondant. Essayez un autre terme ou sélectionnez « Tous ».</p>}
          {group==="all"&&!query.trim()&&(unavailable.length+privateModules.length>0)&&<details className="rounded-xl border border-slate-200 bg-white p-4"><summary className="cursor-pointer text-sm font-semibold">Modules en préparation et accès réservés</summary><p className="mt-2 text-sm leading-relaxed text-slate-600">Les fonctionnalités internes et les services non opérationnels ne sont pas ouverts automatiquement au public.</p><div className="mt-3 grid gap-2 sm:grid-cols-2">{[...unavailable,...privateModules].map(m=><div key={m.code} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs"><span className="font-semibold">{"title" in m?m.title:m.nom}</span><span className="text-slate-600">{INTERNAL.has(m.code)?"Accès réservé":STATUS_LABEL[m.status]??"Non disponible"}</span></div>)}</div></details>}
        </>}
        <section className="overflow-hidden rounded-2xl bg-[#10243A] text-white md:grid md:grid-cols-[1fr_.55fr]"><div className="p-5 sm:p-8"><p className="text-xs font-bold tracking-widest text-[#E4C05F]">RÉSEAU COMMERCIAL</p><h2 className="mt-2 text-2xl font-bold">Un espace pour chaque activité professionnelle.</h2><p className="mt-2 text-sm leading-relaxed text-white/75">Présentez vos services, développez votre réseau ou explorez la Boutique. Les parcours restent distincts et les conditions sont définies pour chaque activité.</p><div className="mt-4 flex flex-wrap gap-2"><Link to="/rejoindre" className="inline-flex items-center gap-2 rounded-lg bg-[#E4C05F] px-4 py-3 text-sm font-bold text-[#10243A]">Devenir partenaire <ArrowRight size={16}/></Link><a href="https://shop.mkapms.site/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-white/40 px-4 py-3 text-sm font-bold">Boutique <Store size={16}/></a></div></div><img src="/b2b-pro/partenaires.webp" loading="lazy" alt="" className="h-32 w-full object-cover md:h-full"/></section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7"><h2 className="text-xl font-bold">Votre compte MKA.P-MS</h2><p className="mt-2 text-sm leading-relaxed text-slate-600">Retrouvez vos démarches enregistrées, vos favoris et vos services depuis votre espace. Les offres, tarifs et autorisations varient selon le territoire et le professionnel.</p><div className="mt-4 flex flex-wrap gap-2"><Link to="/compte" className="rounded-lg bg-[#123857] px-4 py-3 text-sm font-bold text-white">Mon compte</Link><Link to="/abonnements" className="rounded-lg border border-slate-300 px-4 py-3 text-sm font-bold">Abonnements</Link><Link to="/aide" className="rounded-lg border border-slate-300 px-4 py-3 text-sm font-bold">Centre d’aide</Link></div></section>
      </main>
    </div>
  );
}
