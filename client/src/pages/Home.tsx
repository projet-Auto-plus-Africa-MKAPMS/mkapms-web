import { useState, useEffect } from "react";
import "./HomeMarketplace.css";
import { Link, useNavigate } from "react-router-dom";
import { useRef } from "react";
import {
  Search, Tag, KeyRound, Wrench, Car, Star, ArrowRight, ShieldCheck,
  Users, Gauge, Heart, ChevronRight, ChevronLeft, ChevronDown,
  CheckCircle, Clock, Package, MapPin, Globe, Headphones, Award, Shield,
  Truck, Zap, FileText, CreditCard, Phone, Settings, Eye, Navigation,
  Briefcase, Building2, Stethoscope, BadgeCheck, CarFront, Bus, HardHat,
  Fuel, History, Lock, Hammer, Receipt, Scale, Banknote, CircleDollarSign,
  BookOpen, Cog, Play, Bell, MessageSquare, Wallet, User,
  QrCode, RefreshCw, ThumbsUp,
  SlidersHorizontal, ChevronUp, ShoppingBag
} from "lucide-react";
import { trpc } from "../lib/trpc";
import { SmartLink } from "../lib/redirect";
import MicroVocal from "../components/MicroVocal";
import BoutonIntelligences from "../components/BoutonIntelligences";
import { ALL_BRANDS_AUTO, getModelsForBrand } from "../lib/vehicleData";
import { useAuth } from "../lib/auth";
import { getMarketplaceAnnonceUrl } from "../lib/annonceUrl";
import { useCurrency } from "../lib/currency";
import { Logo } from "../components/Logo";
import DomainSelector from "../components/DomainSelector";
import { CurrencySelect, NotificationsBell } from "../components/Layout";
import MarketplaceFooter from "../components/MarketplaceFooter";
import { PARTNER_JOURNEYS } from "@shared/partner-journeys";

/* ══════════════════════════════════════════════════════════════════════════
   PAGE D'ACCUEIL MKA.P-MS — VERSION DÉFINITIVE V1
   16 sections dans l'ordre exact spécifié.
   ══════════════════════════════════════════════════════════════════════════ */

/* ── DONNÉES ANNONCES (Supprimées : utilisation des vraies données DB uniquement) ── */

/* ── PUBS LATÉRALES ── */
const ADS_LEFT = [
  { titre: "LOA", sous: "Explorez les solutions", prix: "", cta: "EN SAVOIR PLUS", color: "bg-[#D4AF37]", to: "/finance" },
  { titre: "ASSURANCE AUTO", sous: "Options à découvrir", prix: "", cta: "DÉCOUVRIR", color: "bg-red-600", to: "/demarches" },
  { titre: "PIÈCES AUTO D'ORIGINE", sous: "QUALITÉ PREMIUM", prix: "", cta: "DÉCOUVRIR", color: "bg-[#D4AF37]", to: "/pieces" },
  { titre: "REPRISE CASH", sous: "Estimer votre véhicule", prix: "", cta: "FAIRE ESTIMER", color: "bg-[#111]", to: "/vendre" },
  { titre: "VÉHICULES UTILITAIRES", sous: "POUR PROS", prix: "", cta: "VOIR NOS OFFRES", color: "bg-orange-600", to: "/louer/utilitaires" },
];

const ADS_RIGHT = [
  { titre: "CRÉDIT AUTO", sous: "RAPIDE & FACILE", prix: "", cta: "SIMULER", color: "bg-[#111]", to: "/finance" },
  { titre: "GARANTIE MÉCANIQUE", sous: "Conditions & garanties", prix: "", cta: "EN SAVOIR PLUS", color: "bg-[#D4AF37]", to: "/vente/garantie" },
  { titre: "NETTOYAGE AUTO", sous: "INTÉRIEUR / EXTÉRIEUR", prix: "", cta: "PRENDRE RDV", color: "bg-blue-600", to: "/garages" },
  { titre: "PNEUS", sous: "TOUTES MARQUES", prix: "", cta: "VOIR LES OFFRES", color: "bg-[#333]", to: "/pieces" },
  { titre: "CONTRÔLE TECHNIQUE", sous: "Trouver un centre", prix: "", cta: "EN SAVOIR PLUS", color: "bg-green-700", to: "/garage/controle-technique" },
];

/* ── PUBLICITÉS CENTRALES ── */
const ADS_CENTER = [
  { titre: "BOOSTEZ VOTRE VISIBILITÉ", sous: "AVEC MKA.P-MS", color: "bg-[#111]", to: "/demande-publicite" },
  { titre: "ASSURANCE AUTO", sous: "Découvrez les options", color: "bg-red-700", to: "/demarches" },
  { titre: "FINANCE+ MKA.P-MS", sous: "Financement & simulation", color: "bg-emerald-700", to: "/finance" },
  { titre: "CONTRÔLE TECHNIQUE", sous: "Contrôle et rendez-vous", color: "bg-green-700", to: "/garage/controle-technique" },
  { titre: "LIVRAISON PARTOUT", sous: "Selon destination et véhicule", color: "bg-blue-700", to: "/livraison" },
  { titre: "REPRISE CASH IMMÉDIATE", sous: "Estimez votre véhicule", color: "bg-[#D4AF37]", to: "/vendre" },
];

/* ── PUBLICITÉ SERVICES ── */
const ADS_SERVICES = [
  { titre: "GARAGE & RÉPARATION", sous: "Trouver un garage", color: "bg-orange-600", to: "/devis" },
  { titre: "DÉPANNAGE 24H/24", sous: "Demander une assistance", color: "bg-red-600", to: "/depannage" },
  { titre: "LOCATION VÉHICULE", sous: "Particulier, Pro, VTC & Taxi", color: "bg-blue-600", to: "/louer" },
  { titre: "PIÈCES AUTO", sous: "Rechercher une référence", color: "bg-gray-800", to: "/pieces" },
  { titre: "CARTE GRISE EN LIGNE", sous: "DÉMARCHES ADMINISTRATIVES SIMPLIFIÉES", color: "bg-purple-700", to: "/demarches" },
  { titre: "HISTORIQUE VÉHICULE", sous: "Vérifier avant achat", color: "bg-indigo-700", to: "/historique" },
];

/* ── CARROUSEL PRINCIPAL VIDÉO ── */
const HOME_HERO_VIDEOS = [
  { src: "/videos/home/home_acheter.mp4", label: "Acheter" },
  { src: "/videos/home/home_vendre.mp4", label: "Vendre" },
  { src: "/videos/home/home_louer.mp4", label: "Louer" },
  { src: "/videos/home/home_reparer.mp4", label: "Réparer" },
  { src: "/videos/home/home_finance.mp4", label: "Finance+" },
  { src: "/videos/home/home_services.mp4", label: "Services" },
];

/* ── VIDÉOS SERVICES PAGE D'ACCUEIL ── */
const HOME_SERVICE_VIDEOS = [
  { src: "/videos/home/home_acheter.mp4", label: "Acheter", sub: "Un véhicule", to: "/acheter", icon: "🚗" },
  { src: "/videos/home/home_vendre.mp4", label: "Vendre", sub: "Mon véhicule", to: "/vendre", icon: "🏷️" },
  { src: "/videos/home/home_louer.mp4", label: "Louer", sub: "Un véhicule", to: "/louer", icon: "🔑" },
  { src: "/videos/home/home_reparer.mp4", label: "Réparer", sub: "Mon véhicule", to: "/devis", icon: "🔧" },
  { src: "/videos/home/home_finance.mp4", label: "Finance+", sub: "Financement auto", to: "/finance", icon: "💳" },
  { src: "/videos/home/home_services.mp4", label: "Services", sub: "Livraison, CT, démarches", to: "/services", icon: "⚙️" },
  { src: "/videos/home/home_livraison.mp4", label: "Livraison", sub: "Moto, utilitaire, fourgon", to: "/livraison", icon: "📦" },
  { src: "/videos/home/home_livraison.mp4", label: "Livraison véhicules", sub: "Voitures, camions, engins", to: "/livraison-vehicule", icon: "🚛" },
  { src: "/videos/home/home_depannage.mp4", label: "Dépannage", sub: "Remorquage & intervention", to: "/depannage", icon: "🚨" },
];

/* ── FILTRES DE RECHERCHE VÉHICULE (styles communs) ── */
const SELECT_CLS =
  "w-full appearance-none rounded-xl border border-[#E5E7EB] bg-white pl-8 pr-3 py-2.5 text-xs text-[#111] outline-none focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37]/30 transition cursor-pointer font-medium";
const INPUT_CLS =
  "w-full rounded-xl border border-[#E5E7EB] bg-white pl-8 pr-3 py-2.5 text-xs text-[#111] outline-none focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37]/30 transition font-medium placeholder:text-[#9CA3AF]";
const ICON_CLS = "pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#D4AF37] text-[10px]";
const ANNEES = Array.from(
  { length: new Date().getFullYear() - 1989 },
  (_, i) => new Date().getFullYear() - i,
);
const BUDGETS = [1000, 3000, 5000, 8000, 10000, 15000, 20000, 30000, 50000, 80000, 100000, 200000, 500000];
const KILOMETRAGES = [5000, 10000, 30000, 50000, 80000, 100000, 150000, 200000, 300000];
const CATEGORIES_FILTRE = [
  { v: "citadine", l: "Citadine" }, { v: "berline", l: "Berline" }, { v: "break", l: "Break" },
  { v: "suv", l: "SUV / 4x4" }, { v: "coupe", l: "Coupé" }, { v: "cabriolet", l: "Cabriolet" },
  { v: "monospace", l: "Monospace" }, { v: "utilitaire", l: "Utilitaire" }, { v: "camion", l: "Camion" },
  { v: "moto", l: "Moto" }, { v: "scooter", l: "Scooter" }, { v: "quad", l: "Quad" }, { v: "luxe", l: "Luxe" },
];
const CARBURANTS_FILTRE = ["essence", "diesel", "hybride", "electrique", "gpl", "ethanol"];

/* ── COMPOSANT SCROLL HORIZONTAL ── */
function HScroll({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`${className}`}>
      <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide scroll-smooth">{children}</div>
    </div>
  );
}

function useAutoHomeRail(railRef: React.RefObject<HTMLDivElement>, interactionUntil: React.MutableRefObject<number>, onAllVisible?: () => void) {
  const onAllVisibleRef = useRef(onAllVisible);
  onAllVisibleRef.current = onAllVisible;
  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    let visible = false;
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }, { threshold: 0.2 });
    observer.observe(rail);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const t = window.setInterval(() => {
      if (!visible || document.hidden || reducedMotion.matches || Date.now() < interactionUntil.current || rail.contains(document.activeElement)) return;
      const cards = Array.from(rail.children) as HTMLElement[];
      const first = cards[0];
      if (!first) return;
      const last = rail.scrollWidth - rail.clientWidth;
      if (last < 2) {
        onAllVisibleRef.current?.();
        return;
      }
      const offsets = cards.map((card) => card.offsetLeft - first.offsetLeft);
      const next = offsets.find((left) => left > rail.scrollLeft + 5);
      const target = rail.scrollLeft >= last - 5 ? 0 : Math.min(next ?? last, last);
      rail.scrollTo({ left: target, behavior: "smooth" });
    }, 4000);
    return () => { window.clearInterval(t); observer.disconnect(); };
  }, [railRef, interactionUntil]);
}


function AutoHomeRail({ children, testId, label, className = "" }: {children: React.ReactNode; testId: string; label: string; className?: string}) {
  const railRef = useRef<HTMLDivElement>(null);
  const interactionUntil = useRef(0);
  useAutoHomeRail(railRef, interactionUntil);
  return <div ref={railRef} data-testid={testId} aria-label={label} className={`relative flex gap-3 overflow-x-auto pb-2 scrollbar-hide snap-x snap-proximity ${className}`}
    onPointerDown={() => { interactionUntil.current = Date.now() + 5500; }}
    onWheel={() => { interactionUntil.current = Date.now() + 5500; }}>{children}</div>;
}

const HOME_DISCOVERY = [
  { title: "Motos & deux-roues", sub: "Explorer les modèles", photo: "/categories/cover_moto.jpg", to: "/acheter/moto", tone: "mka-tone-indigo" },
  { title: "Camions & engins", sub: "Transport, chantier, agriculture", photo: "/categories/engin_pelleteuse.jpg", to: "/acheter/camions-engins", tone: "mka-tone-amber" },
  { title: "Pièces & accessoires", sub: "Trouvez votre référence", photo: "/b2b-pro/pieces.webp", to: "/pieces", tone: "mka-tone-teal" },
  { title: "Utilitaires & flottes", sub: "Vos besoins professionnels", photo: "/categories/cover_utilitaires.jpg", to: "/acheter/utilitaires", tone: "mka-tone-blue" },
  { title: "Offres véhicules", sub: "Voir les promotions disponibles", photo: "/categories/cover_promo.jpg", to: "/acheter/promotions", tone: "mka-tone-rust" },
  { title: "VTC & taxis", sub: "Solutions de mobilité", photo: "/categories/cover_vtc_taxi.jpg", to: "/louer/vtc-taxi", tone: "mka-tone-indigo" },
];
const HOME_SERVICE_DISCOVERY = [
  { title: "Atelier & entretien", sub: "Trouver un professionnel", photo: "/b2b-pro/garage.webp", to: "/garages", tone: "mka-tone-blue" },
  { title: "Pièces pour votre véhicule", sub: "Moteur, freinage, accessoires", photo: "/b2b-pro/frein.webp", to: "/pieces", tone: "mka-tone-teal" },
  { title: "Transport international", sub: "Acheminer un véhicule", photo: "/b2b-pro/port.webp", to: "/livraison-vehicule", tone: "mka-tone-amber" },
  { title: "Contrôle technique", sub: "Trouver un centre", photo: "/b2b-pro/controle.webp", to: "/garage/controle-technique", tone: "mka-tone-indigo" },
  { title: "Estimation automobile", sub: "Évaluez votre véhicule", photo: "/categories/cover_mkapms.jpg", to: "/acheter/estimation", tone: "mka-tone-rust" },
];

function HomeDiscovery({ title, items, testId }: {title: string; items: typeof HOME_DISCOVERY; testId: string}) {
  return <section className="bg-white px-4 py-4">
    <div className="mb-3 flex items-center justify-between gap-2">
      <h2 className="font-black text-base text-[#111]">{title}</h2>
      <Link to="/univers" className="shrink-0 text-[11px] font-bold text-[#475569]">Tout explorer <span aria-hidden="true">→</span></Link>
    </div>
    <AutoHomeRail testId={testId} label={title}>
      {items.map(item => <Link key={item.to} to={item.to} className={`mka-home-discovery-card snap-start shrink-0 relative overflow-hidden rounded-2xl ${item.tone}`}>
        <img src={item.photo} alt="" className="absolute inset-0 w-full h-full object-cover" loading="lazy" />
        <span className="mka-home-discovery-glaze absolute inset-0" />
        <span className="relative z-10 flex h-full flex-col justify-end p-4 text-white">
          <span className="text-xl md:text-2xl font-black leading-tight">{item.title}</span>
          <span className="mt-1 text-xs font-medium text-white/95">{item.sub}</span>
          <span className="mt-3 inline-flex w-fit items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-[#172f3e]">Découvrir <ArrowRight size={14} /></span>
        </span>
      </Link>)}
    </AutoHomeRail>
  </section>;
}

/* ── CARTE ANNONCE STANDARD ── */
function AnnonceCard({ a, badgeColor = "bg-[#D4AF37]" }: { a: any; badgeColor?: string }) {
  const { format } = useCurrency();
  const FALLBACK_IMG = "/categories/cover_particulier.jpg";
  const imgSrc = a.photo || a.photoPrincipale || FALLBACK_IMG;
  return (
    <Link to={getMarketplaceAnnonceUrl(a)} className="mka-home-listing shrink-0 rounded-2xl overflow-hidden transition group">
      <div className="relative mka-home-listing-photo">
        <img src={imgSrc} alt={a.titre} className="w-full h-full object-cover" loading="lazy" onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_IMG; }} />
        {a.badge && <span className={`absolute top-2 left-2 rounded-sm ${badgeColor} px-2 py-0.5 text-[8px] font-extrabold text-white uppercase tracking-wide`}>{a.badge}</span>}
        {(a.displayType || a.type) && <span className="absolute top-2 right-2 rounded-sm bg-[#D4AF37] px-2 py-0.5 text-[8px] font-extrabold text-white uppercase">{a.displayType || a.type}</span>}
        {a.distance && <span className="absolute top-2 left-2 rounded-full bg-[#D4AF37] px-2 py-0.5 text-[9px] font-bold text-white">{a.distance}</span>}
      </div>
      <div className="p-3">
        <h3 className="text-sm font-bold text-[#111] line-clamp-2 min-h-[2.4em] leading-tight">{a.titre}</h3>
        <div className="mt-1 flex flex-wrap gap-x-2 text-[11px] text-[#475569]">
          {a.annee && <span>{a.annee}</span>}
          {(a.kilometrage ?? a.km) != null && <span>· {Number(a.kilometrage ?? a.km).toLocaleString("fr-FR")} km</span>}
          {(a.carburant || a.energie) && <span>· {a.carburant || a.energie}</span>}
        </div>
        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
          <p className="text-base font-black text-[#111]">
            {a.type === "location" ? (a.prixJour ? `${format(Number(a.prixJour))}/jour` : "Sur demande") : a.prix != null ? format(Number(a.prix)) : "Sur demande"}
          </p>
          {a.ville && <span className="text-[11px] text-[#475569] flex items-center gap-1 min-w-0"><MapPin size={8} className="text-red-500" />{a.ville}</span>}
        </div>
      </div>
    </Link>
  );
}

/* ── ÉTAT DÉMO ── Jamais de vide : quand une section n'a aucune annonce réelle,
   on affiche des cartes « démonstration » filigranées DEMO / TEST avec de faux
   prix et un appel à déposer une annonce. Même disposition que les vraies
   cartes (remplit la ligne). */
const DEMO_ANNONCES = [
  { titre: "Votre véhicule ici", prix: 12900, annee: 2021, km: 45000, energie: "Essence", ville: "Paris" },
  { titre: "Votre véhicule ici", prix: 8500, annee: 2019, km: 78000, energie: "Diesel", ville: "Lyon" },
  { titre: "Votre véhicule ici", prix: 24500, annee: 2022, km: 21000, energie: "Hybride", ville: "Marseille" },
  { titre: "Votre véhicule ici", prix: 5300, annee: 2016, km: 132000, energie: "Essence", ville: "Toulouse" },
  { titre: "Votre véhicule ici", prix: 38900, annee: 2023, km: 9000, energie: "Électrique", ville: "Bordeaux" },
  { titre: "Votre véhicule ici", prix: 16700, annee: 2020, km: 56000, energie: "Diesel", ville: "Nice" },
];

function DemoCard({ a, cta }: { a: (typeof DEMO_ANNONCES)[number]; cta: string }) {
  return (
    <Link to="/vendre" className="mka-home-listing mka-home-demo shrink-0 rounded-2xl overflow-hidden transition group">
      <div className="relative mka-home-listing-photo bg-gradient-to-br from-[#1f2937] to-[#0b1220] flex items-center justify-center overflow-hidden">
        <Car size={56} className="text-white/15" />
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center select-none text-[24px] font-black uppercase tracking-widest text-white/10 -rotate-12">DÉMO</span>
        <span className="absolute top-2 left-2 rounded-sm bg-[#D4AF37] px-2 py-0.5 text-[8px] font-extrabold text-white uppercase tracking-wide">DEMO / TEST</span>
        <span className="absolute bottom-0 inset-x-0 bg-black/55 px-2 py-1.5 text-center text-[9px] font-semibold leading-tight text-white">{cta}</span>
      </div>
      <div className="p-3">
        <h3 className="text-sm font-bold text-[#111] line-clamp-2 min-h-[2.4em] leading-tight">{a.titre}</h3>
        <div className="mt-1 flex flex-wrap gap-x-2 text-[11px] text-[#475569]">
          <span>{a.annee}</span>
          <span>· {a.km.toLocaleString("fr-FR")} km</span>
          <span>· {a.energie}</span>
        </div>
        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
          <p className="text-base font-black text-[#111]">{a.prix.toLocaleString("fr-FR")} €</p>
          <span className="text-[11px] text-[#475569] flex items-center gap-1 min-w-0"><MapPin size={8} className="text-red-500" />{a.ville}</span>
        </div>
        <p className="mt-1 text-[10px] font-semibold text-[#80621b] group-hover:underline">Exemple — cliquez pour déposer votre annonce</p>
      </div>
    </Link>
  );
}

/* Ligne de démonstration à afficher quand aucune annonce réelle n'existe. */
function DemoRow({ cta = "Vos futures annonces apparaîtront ici." }: { cta?: string }) {
  return (
    <div>
      <HScroll>
        {DEMO_ANNONCES.map((a, i) => (
          <DemoCard key={i} a={a} cta={cta} />
        ))}
      </HScroll>
      <p className="mt-1 text-center text-[11px] text-[#475569]">
        Annonce de démonstration — {cta}
      </p>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════════
   HEADER PREMIUM — PAGE D'ACCUEIL DESKTOP UNIQUEMENT
   Rendu uniquement en desktop (`hidden lg:block`). Sur "/", le header partagé
   (Layout) est masqué en desktop et reste actif sur mobile/tablette et sur
   toutes les autres pages. Aucune redirection existante n'est modifiée :
   chaque entrée pointe vers sa vraie page (le clic ouvre la page complète, le
   survol présente le méga-menu). On ne supprime aucun service : on ajoute.
   ══════════════════════════════════════════════════════════════════════════ */
type MegaLink = { label: string; to: string };
type MegaCol = { heading?: string; links: MegaLink[] };
type MegaMenu = {
  key: string;
  label: string;
  to: string;
  cols: MegaCol[];
  promo?: { title: string; sub: string; cta: string; to: string };
};

const HOME_MENUS: MegaMenu[] = [
  {
    key: "acheter", label: "Acheter", to: "/acheter",
    cols: [{ links: [
      { label: "Tous les véhicules", to: "/acheter" },
      { label: "MKA.P-MS Officiel", to: "/acheter/mkapms-officiel" },
      { label: "Annonces Élite", to: "/acheter?boost=true" },
      { label: "Occasions", to: "/acheter/particulier" },
      { label: "Professionnels", to: "/acheter/professionnel" },
      { label: "Comparateur", to: "/comparateur" },
      { label: "Estimation reprise", to: "/acheter/estimation" },
    ] }],
    promo: { title: "Estimez votre véhicule", sub: "Estimation gratuite en 2 minutes", cta: "Estimer", to: "/acheter/estimation" },
  },
  {
    key: "vendre", label: "Vendre", to: "/vendre",
    cols: [{ links: [
      { label: "Déposer une annonce", to: "/vendre" },
      { label: "Reprise cash", to: "/acheter/reprise" },
      { label: "Estimation Intelligence", to: "/acheter/estimation" },
      { label: "Vente Pro", to: "/acheter/espace-pro" },
      { label: "Vente Particulier", to: "/acheter/particulier" },
      { label: "Mes annonces", to: "/acheter/mes-annonces" },
    ] }],
    promo: { title: "Vendez plus vite", sub: "Boostez la visibilité de votre annonce", cta: "Déposer", to: "/vendre" },
  },
  {
    key: "louer", label: "Louer", to: "/louer",
    cols: [{ links: [
      { label: "Location de voitures", to: "/louer" },
      { label: "VTC & Taxi", to: "/louer/vtc-taxi" },
      { label: "Utilitaires", to: "/louer/utilitaires" },
      { label: "Camions", to: "/louer/camions" },
      { label: "Minibus", to: "/louer/minibus" },
      { label: "Location LOA", to: "/louer/loa" },
    ] }],
    promo: { title: "Location tout compris", sub: "Particulier, Pro, VTC & Taxi dès 29€/jour", cta: "Découvrir", to: "/louer" },
  },
  {
    key: "reparer", label: "Réparer", to: "/devis",
    cols: [{ links: [
      { label: "Garage & Réparation", to: "/devis" },
      { label: "Contrôle technique", to: "/garage/controle-technique" },
      { label: "Carrosserie / Peinture", to: "/garage/carrosserie-garage" },
      { label: "Dépannage 24h/24", to: "/depannage" },
      { label: "Pièces auto", to: "/pieces" },
      { label: "Carte grise", to: "/carte-grise" },
      { label: "Historique (VIN)", to: "/historique" },
      { label: "Livraison", to: "/livraison" },
      { label: "Livraison véhicules & camions", to: "/livraison-vehicule" },
    ] }],
    promo: { title: "Trouvez un garage vérifié", sub: "Devis en ligne près de chez vous", cta: "Trouver", to: "/devis" },
  },
  {
    key: "finance", label: "Finance+", to: "/finance",
    cols: [{ links: [
      { label: "Crédit auto", to: "/finance" },
      { label: "LOA / LLD", to: "/finance/l-o-a-finance" },
      { label: "Paiement fractionné", to: "/finance/paiement-fractionne" },
      { label: "Garantie mécanique", to: "/finance/garantie-securite" },
      { label: "Assurance auto", to: "/demarches" },
      { label: "Mes factures", to: "/finance/centre-factures" },
    ] }],
    promo: { title: "Crédit auto en 24h", sub: "LOA · Paiement jusqu'à 10x", cta: "Simuler", to: "/finance" },
  },
  {
    key: "services", label: "Services", to: "/demarches",
    cols: [
      { heading: "Véhicules", links: [
        { label: "Acheter", to: "/acheter" },
        { label: "Louer", to: "/louer" },
        { label: "Vendre", to: "/vendre" },
        { label: "Comparateur", to: "/comparateur" },
      ] },
      { heading: "Services auto", links: [
        { label: "Garage & Réparation", to: "/devis" },
        { label: "Contrôle technique", to: "/garage/controle-technique" },
        { label: "Dépannage", to: "/depannage" },
        { label: "Pièces auto", to: "/pieces" },
        { label: "Carrosserie", to: "/garage/carrosserie-garage" },
      ] },
      { heading: "Administratif", links: [
        { label: "Carte grise", to: "/carte-grise" },
        { label: "Immatriculation", to: "/demarches" },
        { label: "Import véhicule", to: "/demarches/importation-vehicule" },
        { label: "Documents officiels", to: "/documents" },
        { label: "Historique (VIN)", to: "/historique" },
      ] },
      { heading: "Mobilité & compte", links: [
        { label: "VTC & Taxi", to: "/louer/vtc-taxi" },
        { label: "Livraison", to: "/livraison" },
        { label: "Livraison véhicules & camions", to: "/livraison-vehicule" },
        { label: "Mon compte", to: "/compte" },
        { label: "Abonnements", to: "/abonnements" },
        { label: "Centre d'aide", to: "/aide" },
      ] },
    ],
    promo: { title: "Tout l'automobile réuni", sub: "Un écosystème complet, partout dans le monde", cta: "Explorer", to: "/demarches" },
  },
  {
    key: "partenaires", label: "Partenaires", to: "/partenaires",
    cols: [{ links: [
      { label: "Devenir partenaire", to: "/partenaires/inscription-partenaire" },
      { label: "Nos partenaires", to: "/corporate/nos-partenaires" },
      { label: "Carte des partenaires", to: "/partenaires/carte-partenaires" },
      { label: "Niveaux partenaires", to: "/partenaires/niveaux-partenaires" },
      { label: "Espace Pro", to: "/espace-pro" },
      { label: "Devenir investisseur", to: "/investissement/devenir-investisseur" },
    ] }],
    promo: { title: "Développez votre activité", sub: "Rejoignez le réseau MKA.P-MS", cta: "Rejoindre", to: "/partenaires/inscription-partenaire" },
  },
];

function HomeHeaderDesktop() {
  const { user } = useAuth();
  const [openKey, setOpenKey] = useState<string | null>(null);
  const active = HOME_MENUS.find((m) => m.key === openKey) ?? null;

  return (
    <header
      className="fixed inset-x-0 top-0 z-50 hidden border-b border-[#E5E7EB] bg-white/95 backdrop-blur lg:block"
      onMouseLeave={() => setOpenKey(null)}
    >
      <div className="mx-auto max-w-[1680px] px-4 xl:px-8">
        {/* LIGNE 1 — logo (gauche) + actions utilisateur (droite) */}
        <div
          className="flex h-[64px] items-center justify-between gap-3"
          onMouseEnter={() => setOpenKey(null)}
        >
          {/* Gauche — logo (système inchangé : ouvert visiteur / fermé membre) */}
          <Link
            to="/"
            className="flex shrink-0 flex-col items-center justify-center leading-none"
            aria-label="MKA.P-MS — Accueil"
          >
            <Logo variant={user ? "closed" : "open"} size={40} withWordmark />
          </Link>

          {/* Droite — pays, devise, actions utilisateur */}
          <div className="flex shrink-0 items-center gap-1.5 xl:gap-2">
            <DomainSelector />
            <CurrencySelect />
            <NotificationsBell />
            <SmartLink redirKey="bouton_favoris" fallback="/favoris" aria-label="Favoris" className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:text-[#D4AF37]">
              <Heart size={17} />
            </SmartLink>
            <SmartLink redirKey="bouton_messagerie" fallback="/messagerie" aria-label="Messages" className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:text-[#D4AF37]">
              <MessageSquare size={17} />
            </SmartLink>
            <SmartLink redirKey="bouton_portefeuille" fallback="/compte" aria-label="Portefeuille" className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-2 text-[13px] font-semibold text-slate-700 hover:border-[#D4AF37] hover:text-[#111]">
              <Wallet size={16} /> <span className="hidden xl:inline">Portefeuille</span>
            </SmartLink>
            {user && (
              <SmartLink redirKey="bouton_compte" fallback="/compte" className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-2 text-[13px] font-semibold text-slate-700 hover:border-[#D4AF37] hover:text-[#111]">
                <User size={16} /> Mon compte
              </SmartLink>
            )}
            <SmartLink redirKey="bouton_deposer_annonce" fallback="/vendre" className="whitespace-nowrap rounded-lg bg-[#D4AF37] px-3 py-2.5 text-[13px] font-bold text-white shadow-sm hover:bg-[#c9a430]">
              + Déposer une annonce
            </SmartLink>
            {!user && (
              <SmartLink redirKey="bouton_connexion" fallback="/connexion" className="whitespace-nowrap rounded-lg bg-[#111] px-3 py-2.5 text-[13px] font-bold text-white shadow-sm hover:bg-black">
                Connexion
              </SmartLink>
            )}
          </div>
        </div>

        {/* LIGNE 2 — services principaux + méga-menus (jamais sur la même ligne que les icônes) */}
        <nav className="flex h-[52px] items-center gap-0.5 border-t border-[#F0EEE9] xl:gap-1">
          {HOME_MENUS.map((m) => (
            <div key={m.key} onMouseEnter={() => setOpenKey(m.key)}>
              <Link
                to={m.to}
                className={`flex items-center gap-1 rounded-lg px-3 py-2 text-[14px] font-semibold transition xl:px-4 xl:text-[15px] ${
                  openKey === m.key ? "bg-[#F5F3EF] text-[#111]" : "text-slate-700 hover:text-[#111]"
                }`}
              >
                {m.label}
                <ChevronDown size={15} className={`transition ${openKey === m.key ? "rotate-180 text-[#D4AF37]" : "text-slate-400"}`} />
              </Link>
            </div>
          ))}
        </nav>
      </div>

      {/* Méga-menu (présentation) — s'ouvre au survol, se ferme quand le curseur quitte le header */}
      {active && (
        <div className="absolute inset-x-0 top-full border-t border-[#E5E7EB] bg-white shadow-xl">
          <div className="mx-auto grid max-w-[1680px] grid-cols-12 gap-8 px-6 py-8 xl:px-8">
            <div className={`grid gap-8 ${active.promo ? "col-span-9" : "col-span-12"} ${active.cols.length > 1 ? "grid-cols-4" : "grid-cols-1"}`}>
              {active.cols.map((col, ci) => (
                <div key={ci}>
                  {col.heading && (
                    <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">{col.heading}</p>
                  )}
                  <ul className={`${active.cols.length === 1 ? "grid max-w-md grid-cols-2 gap-x-10" : ""} space-y-2`}>
                    {col.links.map((l) => (
                      <li key={l.to + l.label}>
                        <Link to={l.to} className="block py-1 text-[15px] text-slate-600 transition hover:text-[#111] hover:underline">
                          {l.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            {active.promo && (
              <Link to={active.promo.to} className="col-span-3 flex flex-col justify-between rounded-2xl bg-gradient-to-br from-[#111] to-[#333] p-6 text-white transition hover:opacity-95">
                <div>
                  <p className="text-lg font-black leading-tight">{active.promo.title}</p>
                  <p className="mt-2 text-sm text-white/70">{active.promo.sub}</p>
                </div>
                <span className="mt-4 inline-flex w-fit items-center gap-1 rounded-full bg-[#D4AF37] px-4 py-2 text-sm font-bold">
                  {active.promo.cta} <ArrowRight size={14} />
                </span>
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

export default function Home() {
  const { user } = useAuth();
  const navigate = useNavigate();

  /* Carrousel principal vidéo */
  const [heroVidIdx, setHeroVidIdx] = useState(0);
  const [heroProgress, setHeroProgress] = useState(0);
  const heroProgressRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const heroVideoRefs = useRef<(HTMLVideoElement | null)[]>([]);

  useEffect(() => {
    if (heroProgressRef.current) clearInterval(heroProgressRef.current);
    setHeroProgress(0);
    heroProgressRef.current = setInterval(() => {
      setHeroProgress((p) => {
        if (p >= 100) {
          setHeroVidIdx((i) => (i + 1) % HOME_HERO_VIDEOS.length);
          return 0;
        }
        return p + 100 / 80;
      });
    }, 100);
    return () => { if (heroProgressRef.current) clearInterval(heroProgressRef.current); };
  }, [heroVidIdx]);

  useEffect(() => {
    heroVideoRefs.current.forEach((v, i) => {
      if (!v) return;
      if (i === heroVidIdx) { v.currentTime = 0; v.play().catch(() => {}); }
      else { v.pause(); }
    });
  }, [heroVidIdx]);

  /* Carrousel vidéos services : la piste avance sans déplacer la page. */
  const [svcVidIdx, setSvcVidIdx] = useState(0);
  const svcVideoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const universRailRef = useRef<HTMLDivElement>(null);
  const universInteractionUntil = useRef(0);
  useEffect(() => {
    const videos = svcVideoRefs.current.filter((v): v is HTMLVideoElement => v !== null);
    const visible = new Set<HTMLVideoElement>();
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    function sync(video: HTMLVideoElement) {
      if (!visible.has(video) || document.hidden || reducedMotion.matches) {
        video.autoplay = false;
        video.pause();
        if (reducedMotion.matches) video.style.opacity = "0";
        return;
      }
      if (!video.paused) return;
      // Ne pas masquer le média avant play(): WebKit peut refuser l'autoplay d'un élément invisible.
      video.style.opacity = "1";
      // Les cartes visibles jouent indépendamment, sans son ni plein écran iOS.
      video.defaultMuted = true;
      video.muted = true;
      video.setAttribute("muted", "");
      video.playsInline = true;
      video.autoplay = true;
      void video.play().catch(() => { if (video.readyState < 2) video.style.opacity = "0"; });
    }
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const video = entry.target as HTMLVideoElement;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.08) visible.add(video);
        else visible.delete(video);
        sync(video);
      }
    }, { threshold: [0, 0.08] });
    const syncAll = () => videos.forEach(sync);
    videos.forEach(video => observer.observe(video));
    document.addEventListener("visibilitychange", syncAll);
    reducedMotion.addEventListener("change", syncAll);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", syncAll);
      reducedMotion.removeEventListener("change", syncAll);
      videos.forEach(video => video.pause());
    };
  }, []);
  useAutoHomeRail(universRailRef, universInteractionUntil, () => setSvcVidIdx((i) => (i + 1) % HOME_SERVICE_VIDEOS.length));

  function syncUniversVideo() {
    const rail = universRailRef.current;
    if (!rail || !rail.firstElementChild) return;
    const cards = Array.from(rail.children) as HTMLElement[];
    const first = cards[0];
    const index = cards.reduce((best, card, i) =>
      Math.abs(card.offsetLeft - first.offsetLeft - rail.scrollLeft) <
      Math.abs(cards[best].offsetLeft - first.offsetLeft - rail.scrollLeft) ? i : best, 0);
    setSvcVidIdx(index);
  }

  /* Pubs latérales rotation */
  const [adLeftIdx, setAdLeftIdx] = useState(0);
  const [adRightIdx, setAdRightIdx] = useState(0);
  const [adCenter1, setAdCenter1] = useState(0);
  const [adCenter2, setAdCenter2] = useState(3);
  const [adServices, setAdServices] = useState(0);
  useEffect(() => {
    const t1 = setInterval(() => setAdLeftIdx((p) => (p + 1) % ADS_LEFT.length), 6000);
    const t2 = setInterval(() => setAdRightIdx((p) => (p + 1) % ADS_RIGHT.length), 7000);
    const t3 = setInterval(() => setAdCenter1((p) => (p + 1) % ADS_CENTER.length), 5000);
    const t4 = setInterval(() => setAdCenter2((p) => (p + 1) % ADS_CENTER.length), 6000);
    const t5 = setInterval(() => setAdServices((p) => (p + 1) % ADS_SERVICES.length), 4500);
    return () => { clearInterval(t1); clearInterval(t2); clearInterval(t3); clearInterval(t4); clearInterval(t5); };
  }, []);

  /* Recherche véhicules — fermée par défaut, ouverte au clic sur l'en-tête. */
  const [rechercheOuverte, setRechercheOuverte] = useState(false);
  const [sCategorie, setSCategorie] = useState("");
  const [sMarque, setSMarque] = useState("");
  const [sModele, setSModele] = useState("");
  const [sPrix, setSPrix] = useState("");
  const [sPrixMin, setSPrixMin] = useState("");
  const [sLocalisation, setSLocalisation] = useState("");
  const [sAnnee, setSAnnee] = useState("");
  const [sAnneeMax, setSAnneeMax] = useState("");
  const [sKm, setSKm] = useState("");
  const [sCarburant, setSCarburant] = useState("");
  const [sBoite, setSBoite] = useState("");
  const [sEtat, setSEtat] = useState("");
  const [sCouleur, setSCouleur] = useState("");
  const [sPortes, setSPortes] = useState("");
  const [sPlaces, setSPlaces] = useState("");
  const [sPuissance, setSPuissance] = useState("");
  const [sVendeur, setSVendeur] = useState("");
  const [sPays, setSPays] = useState("");
  const [sCodePostal, setSCodePostal] = useState("");
  const [sType, setSType] = useState("");
  /* Ce que la dictée a été comprise — affiché tel quel, jamais reformulé. */
  const [sLecture, setSLecture] = useState("");

  function paramsRecherche() {
    const params = new URLSearchParams();
    if (sType) params.set("type", sType);
    if (sCategorie) params.set("categorie", sCategorie);
    if (sMarque) params.set("marque", sMarque);
    if (sModele) params.set("modele", sModele);
    if (sPrix) params.set("prixMax", sPrix);
    if (sPrixMin) params.set("prixMin", sPrixMin);
    if (sLocalisation) params.set("ville", sLocalisation);
    if (sAnnee) params.set("anneeMin", sAnnee);
    if (sAnneeMax) params.set("anneeMax", sAnneeMax);
    if (sKm) params.set("kmMax", sKm);
    if (sCarburant) params.set("carburant", sCarburant);
    if (sBoite) params.set("boite", sBoite);
    if (sEtat) params.set("etat", sEtat);
    if (sCouleur) params.set("couleur", sCouleur);
    if (sPortes) params.set("portes", sPortes);
    if (sPlaces) params.set("places", sPlaces);
    if (sPuissance) params.set("puissanceMin", sPuissance);
    if (sVendeur) params.set("categorieAnnonce", sVendeur);
    if (sPays) params.set("pays", sPays);
    if (sCodePostal) params.set("codePostal", sCodePostal);
    return params;
  }

  function doSearch() {
    const params = paramsRecherche();
    params.set("resultats", "1");
    navigate(`/acheter?${params.toString()}`);
  }

  /* Dictée → critères réels lus par MKA.P-MS AI. */
  const lireDictee = trpc.intelligences.interpreterRecherche.useMutation({
    onSuccess: (lecture) => {
      const c = lecture.criteres;
      if (c.categorie) setSCategorie(c.categorie);
      if (c.marque) setSMarque(c.marque);
      if (c.modele) setSModele(c.modele);
      if (c.prixMax !== undefined) setSPrix(String(c.prixMax));
      if (c.prixMin !== undefined) setSPrixMin(String(c.prixMin));
      if (c.ville) setSLocalisation(c.ville);
      if (c.anneeMin !== undefined) setSAnnee(String(c.anneeMin));
      if (c.anneeMax !== undefined) setSAnneeMax(String(c.anneeMax));
      if (c.kmMax !== undefined) setSKm(String(c.kmMax));
      if (c.carburant) setSCarburant(c.carburant);
      if (c.boite) setSBoite(c.boite);
      if (c.etat) setSEtat(c.etat);
      if (c.couleur) setSCouleur(c.couleur);
      if (c.places !== undefined) setSPlaces(String(c.places));
      if (c.portes !== undefined) setSPortes(String(c.portes));
      if (c.puissanceMin !== undefined) setSPuissance(String(c.puissanceMin));
      if (c.vendeur) setSVendeur(c.vendeur);
      if (c.type) setSType(c.type);
      const lus = lecture.compris.length
        ? `Compris : ${lecture.compris.join(" · ")}`
        : "Aucun critère reconnu dans la dictée.";
      const restes = lecture.nonCompris.length
        ? ` — non pris en compte : ${lecture.nonCompris.join(", ")}`
        : "";
      setSLecture(`${lus}${restes} · ${lecture.resultats} véhicule(s) correspondant(s).`);
      setRechercheOuverte(true);
    },
    onError: (e) => setSLecture(`Dictée non interprétée : ${e.message}`),
  });

  /* Pays, villes et couleurs réellement présents dans le stock publié. */
  const facettes = trpc.annonces.facettes.useQuery(undefined, {
    enabled: rechercheOuverte,
    staleTime: 5 * 60 * 1000,
  });
  const modelesDisponibles = sMarque ? getModelsForBrand(sMarque) : [];

  /* Annonces réelles depuis la DB — chaque section filtre correctement, et
     s'adapte automatiquement au pays actif (chaque pays voit ses annonces). */
  const { country, format: formatPrice } = useCurrency();
  const pays = country ?? undefined;
  const { data: officielles } = trpc.annonces.list.useQuery({ categorieAnnonce: "officielle", pays, limit: 10 });
  const { data: boostees } = trpc.annonces.list.useQuery({ boosted: true, pays, limit: 10 });
  const { data: premium } = trpc.annonces.list.useQuery({ selectionMka: true, pays, limit: 10 });
  const { data: recentes } = trpc.annonces.list.useQuery({ type: "vente", pays, limit: 10 });
  const { data: locations } = trpc.annonces.list.useQuery({ type: "location", pays, limit: 10 });
  const { data: particuliers } = trpc.annonces.list.useQuery({ categorieAnnonce: "particulier", type: "vente", pays, limit: 10 });
  const { data: professionnelles } = trpc.annonces.list.useQuery({ categorieAnnonce: "professionnelle", pays, limit: 10 });
  const { data: motos } = trpc.annonces.list.useQuery({ famille: "moto", pays, limit: 10 });

  const realOfficielles = (officielles?.items ?? []).map((a: any) => ({ ...a, badge: "MKA.P-MS OFFICIEL" }));
  const realBoostees = (boostees?.items ?? []).map((a: any) => ({ ...a, badge: "ELITE", displayType: "BOOSTÉ" }));
  const realPremium = (premium?.items ?? []).map((a: any) => ({ ...a, badge: "PREMIUM" }));
  const realPro = (professionnelles?.items ?? []).map((a: any) => ({ ...a, badge: "PRO" }));
  const realProches = recentes?.items ?? [];
  const realLocations = locations?.items ?? [];
  const realParticuliers = (particuliers?.items ?? []).map((a: any) => ({ ...a, badge: "PARTICULIER" }));
  const realMotos = (motos?.items ?? []).map((a: any) => ({ ...a, badge: "MOTO" }));

  return (
    <div className="mka-marketplace-home bg-[#F5F3EF] min-h-screen">

      {/* Header premium — DESKTOP UNIQUEMENT (mobile/tablette : header partagé du Layout) */}
      <HomeHeaderDesktop />
      {/* Spacer desktop pour compenser le header fixe (aucun effet mobile/tablette) */}
      <div className="hidden h-[117px] lg:block" />

      {/* ═══════════════════════════════════════════════════════════════════
          LAYOUT 3 COLONNES : PUB GAUCHE | CONTENU | PUB DROITE
          ═══════════════════════════════════════════════════════════════════ */}
      <div className="max-w-[1400px] xl:max-w-[1680px] 2xl:max-w-[1800px] mx-auto flex">

        {/* ── PUB GAUCHE (desktop seulement) ── */}
        <aside className="hidden xl:flex flex-col gap-4 w-[160px] shrink-0 pt-4 pl-2 sticky top-20 self-start h-fit">
          {ADS_LEFT.map((ad, i) => (
            <Link key={i} to={ad.to} className={`${ad.color} rounded-xl p-3 text-white text-center hover:opacity-90 transition`}>
              <p className="text-[9px] uppercase tracking-wide opacity-80">À DÉCOUVRIR</p>
              <p className="mt-2 text-lg font-black leading-tight">{ad.titre}</p>
              <p className="text-[10px] mt-1 opacity-90">{ad.sous}</p>
              {ad.prix && <p className="text-xl font-black mt-1">{ad.prix}</p>}
              <span className="mt-2 inline-block rounded-full bg-white/20 px-3 py-1 text-[10px] font-bold">{ad.cta}</span>
            </Link>
          ))}
        </aside>

        {/* ── CONTENU PRINCIPAL ── */}
        <main className="flex-1 min-w-0">

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 2 — HERO PREMIUM VIDÉO CAROUSEL
              ═══════════════════════════════════════════════════════════════ */}
          <section className="relative overflow-hidden bg-[#111]">
            {/* Vidéos préchargées */}
            {HOME_HERO_VIDEOS.map((v, i) => (
              <video
                key={i}
                ref={(el) => { heroVideoRefs.current[i] = el; }}
                src={v.src}
                muted
                playsInline
                loop
                preload="auto"
                className="absolute inset-0 h-full w-full object-cover transition-opacity duration-700"
                style={{ opacity: i === heroVidIdx ? 1 : 0 }}
              />
            ))}
            {/* Overlay sombre premium */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/35 to-black/20" />
            {/* Contenu overlay */}
            <div className="relative z-10 flex flex-col items-center justify-center text-center p-4 md:p-8 lg:p-12 h-[220px] md:h-[340px] lg:h-[420px] xl:h-[600px] 2xl:h-[680px]">
              <p className="text-[10px] md:text-xs lg:text-sm xl:text-base font-semibold uppercase tracking-widest text-[#D4AF37]">LA MARKETPLACE AUTOMOBILE</p>
              <h1 className="mt-1 text-xl md:text-3xl lg:text-4xl xl:text-5xl 2xl:text-6xl font-black text-white uppercase leading-tight">
                ACHETEZ, VENDEZ, LOUEZ, RÉPAREZ
              </h1>
              <p className="text-xs md:text-sm lg:text-base xl:text-lg text-white/80 mt-1 xl:mt-2">EN TOUTE CONFIANCE, PARTOUT, À TOUT MOMENT.</p>
              <p className="text-[10px] md:text-xs lg:text-sm text-white/60 mt-0.5">Tout l'univers automobile réuni au même endroit.</p>
              {/* Badges confiance */}
              <div className="mt-3 flex gap-4 md:gap-6">
                {[
                  { icon: Shield, label: "100% Sécurisé", desc: "Transactions protégées" },
                  { icon: Award, label: "Meilleurs prix", desc: "Des offres compétitives" },
                  { icon: Headphones, label: "Support 7J/7", desc: "Une équipe à votre écoute" },
                  { icon: CheckCircle, label: "Rapide & Facile", desc: "Publiez ou trouvez en quelques clics" },
                ].map((b) => (
                  <div key={b.label} className="flex items-center gap-1.5">
                    <b.icon size={14} className="text-[#D4AF37] shrink-0" />
                    <div>
                      <p className="text-[8px] md:text-[10px] font-bold text-white">{b.label}</p>
                      <p className="text-[7px] md:text-[9px] text-white/60 hidden md:block">{b.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            {/* Indicateurs vidéo avec progression */}
            <div className="relative z-20 bg-[#111] px-4 pb-2 pt-1">
              <div className="flex gap-1.5 justify-center mb-1">
                {HOME_HERO_VIDEOS.map((v, i) => (
                  <button
                    key={i}
                    onClick={() => { setHeroVidIdx(i); setHeroProgress(0); }}
                    className="relative h-[3px] rounded-full overflow-hidden bg-white/30 flex-1 max-w-[60px]"
                    title={v.label}
                  >
                    <div
                      className="absolute left-0 top-0 h-full bg-[#D4AF37] transition-none"
                      style={{ width: i === heroVidIdx ? `${heroProgress}%` : i < heroVidIdx ? '100%' : '0%' }}
                    />
                  </button>
                ))}
              </div>
              <div className="flex gap-1.5 justify-center">
                {HOME_HERO_VIDEOS.map((v, i) => (
                  <span key={i} className={`flex-1 max-w-[60px] text-center text-[8px] font-semibold truncate ${
                    i === heroVidIdx ? 'text-[#D4AF37]' : 'text-white/40'
                  }`}>{v.label}</span>
                ))}
              </div>
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 3 — UNIVERS MKA.P-MS (Acheter, Vendre, Louer, Réparer, Boutique)
              ═══════════════════════════════════════════════════════════════ */}
          <section className="bg-white px-4 py-3 md:py-5">
            <div className="grid grid-cols-5 gap-1.5 md:gap-3 max-w-2xl lg:max-w-none mx-auto">
              {[
                { icon: Search, label: "ACHETER", sub: "Un véhicule", to: "/acheter", iconClass: "text-blue-600", iconBg: "bg-blue-50", iconBorder: "border-blue-200", hoverBorder: "hover:border-blue-300" },
                { icon: Tag, label: "VENDRE", sub: "Mon véhicule", to: "/vendre", iconClass: "text-emerald-600", iconBg: "bg-emerald-50", iconBorder: "border-emerald-200", hoverBorder: "hover:border-emerald-300" },
                { icon: KeyRound, label: "LOUER", sub: "Un véhicule", to: "/louer", iconClass: "text-violet-600", iconBg: "bg-violet-50", iconBorder: "border-violet-200", hoverBorder: "hover:border-violet-300" },
                { icon: Wrench, label: "RÉPARER", sub: "Mon véhicule", to: "/devis", iconClass: "text-orange-600", iconBg: "bg-orange-50", iconBorder: "border-orange-200", hoverBorder: "hover:border-orange-300" },
                { icon: ShoppingBag, label: "BOUTIQUE", sub: "MKA.P-MS SHOP", to: "/boutique", pending: true, iconClass: "text-cyan-600", iconBg: "bg-cyan-50", iconBorder: "border-cyan-200", hoverBorder: "hover:border-cyan-300" },
              ].map((a) => (
                <Link
                  key={a.to}
                  to={a.to}
                  onClick={a.pending ? (event) => {
                    event.preventDefault();
                    window.location.assign("https://shop.mkapms.site/");
                  } : undefined}
                  aria-label={a.pending ? "Ouvrir MKA.P-MS SHOP" : a.label}
                  title={a.pending ? "Ouvrir la boutique MKA.P-MS" : undefined}
                  className={`group flex min-w-0 flex-col items-center gap-1 rounded-xl border border-[#E5E7EB] bg-white p-2 md:gap-1.5 md:p-3 text-center ${a.hoverBorder} hover:shadow-md transition`}
                >
                  <div className={`flex h-9 w-9 md:h-12 md:w-12 items-center justify-center rounded-full border ${a.iconBorder} ${a.iconBg}`}>
                    <a.icon size={18} className={a.iconClass} />
                  </div>
                  <span className="text-[9px] md:text-xs font-extrabold uppercase tracking-wide text-[#111] truncate max-w-full">{a.label}</span>
                  <span className="text-[7px] md:text-[11px] text-[#475569] truncate max-w-full">{a.sub}</span>
                </Link>
              ))}
            </div>
          </section>


          {/* ═══════════════════════════════════════════════════════════════
              SECTION 3B — BARRE DE RECHERCHE UNIVERSELLE
              ═══════════════════════════════════════════════════════════════ */}
          <section className="mka-home-search-sticky px-4 py-2.5" data-testid="home-intelligent-search">
            <div className="max-w-2xl lg:max-w-none mx-auto">
              <div className="mka-home-search-panel flex items-center gap-2 rounded-2xl px-3 py-1.5">
                <Link to="/recherche-universelle" className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl py-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#b88b23]">
                  <span className="mka-home-search-icon grid shrink-0 place-items-center rounded-xl"><Search size={20} strokeWidth={2.5} /></span>
                  <span className="min-w-0">
                    <span className="block text-[13px] sm:text-sm font-extrabold leading-tight">Recherche intelligente</span>
                    <span className="block text-[11px] sm:text-xs leading-snug mka-home-search-hint">Véhicule, garage, pièce, service…</span>
                  </span>
                </Link>
                <MicroVocal
                  titre="Dicter ma recherche — véhicules, pièces, services, aide"
                  onTexte={(texte, final) => {
                    if (final && texte.trim()) {
                      navigate(`/recherche-universelle?q=${encodeURIComponent(texte.trim())}`);
                    }
                  }}
                  className="shrink-0"
                />
                <BoutonIntelligences code="accueil_intelligences_ouvrir" />
              </div>
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 4 — RECHERCHE AVANCÉE PREMIUM
              ═══════════════════════════════════════════════════════════════ */}
          <section className="bg-white px-4 pb-4">
            <div className="mka-home-vehicle-search max-w-3xl lg:max-w-none mx-auto rounded-2xl p-3 xl:p-5">
              {/* En-tête cliquable — ouvre et ferme les filtres ET les boutons */}
              <button
                type="button"
                onClick={() => setRechercheOuverte((o) => !o)}
                aria-expanded={rechercheOuverte}
                className="w-full text-left"
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="flex min-w-0 items-center gap-2">
                    <div className="mka-home-vehicle-icon grid h-10 w-10 shrink-0 place-items-center rounded-xl">
                      <SlidersHorizontal size={19} strokeWidth={2.4} />
                    </div>
                    <h2 className="text-sm font-extrabold text-[#111] tracking-tight">Rechercher un véhicule</h2>
                  </div>
                  <span className="flex items-center gap-2">
                    <span className="mka-home-global-label text-[10px] font-bold uppercase tracking-wider rounded-full px-2 py-1">Mondial</span>
                    {rechercheOuverte ? <ChevronUp size={16} className="text-[#D4AF37]" /> : <ChevronDown size={16} className="text-[#D4AF37]" />}
                  </span>
                </div>
                <p className="text-[11px] sm:text-xs leading-snug mka-home-search-hint pl-12">
                  {rechercheOuverte
                    ? "Voitures · Motos · Utilitaires · Partout dans le monde"
                    : "Marque, modèle, année, kilométrage, prix…"}
                </p>
              </button>

              {rechercheOuverte && (
                <>
                  {/* Dictée — MKA.P-MS AI lit les critères énoncés */}
                  <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#D4AF37]/30 bg-white px-3 py-2">
                    <MicroVocal
                      titre="Dicter ma recherche de véhicule"
                      onTexte={(texte, final) => {
                        setSLecture(texte);
                        if (final && texte.trim().length > 2) {
                          lireDictee.mutate({ texte: texte.trim(), pays: country ?? null });
                        }
                      }}
                    />
                    <span className="text-[10px] leading-snug text-[#6B7280] flex-1">
                      {sLecture || "« Je cherche une BYD 2025, moins de 30 000 km, budget 20 000, j'habite à Dakar »"}
                    </span>
                  </div>

                  {/* Filtres — uniquement des critères réellement filtrés en base */}
                  <div className="mt-3 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2">
                    <div className="relative">
                      <select value={sType} onChange={(e) => setSType(e.target.value)} className={SELECT_CLS}>
                        <option value="">Achat ou location</option>
                        <option value="vente">Achat</option>
                        <option value="location">Location</option>
                      </select>
                      <span className={ICON_CLS}>🔁</span>
                    </div>
                    <div className="relative">
                      <select value={sCategorie} onChange={(e) => setSCategorie(e.target.value)} className={SELECT_CLS}>
                        <option value="">Catégorie</option>
                        {CATEGORIES_FILTRE.map((c) => <option key={c.v} value={c.v}>{c.l}</option>)}
                      </select>
                      <span className={ICON_CLS}>🚗</span>
                    </div>
                    <div className="relative">
                      <select
                        value={sMarque}
                        onChange={(e) => { setSMarque(e.target.value); setSModele(""); }}
                        className={SELECT_CLS}
                      >
                        <option value="">Marque</option>
                        {ALL_BRANDS_AUTO.map((m) => <option key={m} value={m}>{m}</option>)}
                      </select>
                      <span className={ICON_CLS}>🏷️</span>
                    </div>
                    <div className="relative">
                      <select
                        value={sModele}
                        onChange={(e) => setSModele(e.target.value)}
                        disabled={!sMarque}
                        className={`${SELECT_CLS} disabled:bg-[#F9FAFB] disabled:text-[#9CA3AF]`}
                      >
                        <option value="">{sMarque ? "Modèle" : "Modèle — choisir la marque"}</option>
                        {modelesDisponibles.map((m) => <option key={m} value={m}>{m}</option>)}
                      </select>
                      <span className={ICON_CLS}>🔍</span>
                    </div>
                    <div className="relative">
                      <select value={sAnnee} onChange={(e) => setSAnnee(e.target.value)} className={SELECT_CLS}>
                        <option value="">Année min</option>
                        {ANNEES.map((y) => <option key={y} value={y}>{y}</option>)}
                      </select>
                      <span className={ICON_CLS}>📅</span>
                    </div>
                    <div className="relative">
                      <select value={sAnneeMax} onChange={(e) => setSAnneeMax(e.target.value)} className={SELECT_CLS}>
                        <option value="">Année max</option>
                        {ANNEES.map((y) => <option key={y} value={y}>{y}</option>)}
                      </select>
                      <span className={ICON_CLS}>📅</span>
                    </div>
                    <div className="relative">
                      <select value={sKm} onChange={(e) => setSKm(e.target.value)} className={SELECT_CLS}>
                        <option value="">Kilométrage max</option>
                        {KILOMETRAGES.map((k) => <option key={k} value={k}>{k.toLocaleString("fr-FR")} km</option>)}
                      </select>
                      <span className={ICON_CLS}>🛣️</span>
                    </div>
                    <div className="relative">
                      <select value={sPrixMin} onChange={(e) => setSPrixMin(e.target.value)} className={SELECT_CLS}>
                        <option value="">Budget min</option>
                        {BUDGETS.map((b) => <option key={b} value={b}>{b.toLocaleString("fr-FR")}</option>)}
                      </select>
                      <span className={ICON_CLS}>💶</span>
                    </div>
                    <div className="relative">
                      <select value={sPrix} onChange={(e) => setSPrix(e.target.value)} className={SELECT_CLS}>
                        <option value="">Budget max</option>
                        {BUDGETS.map((b) => <option key={b} value={b}>{b.toLocaleString("fr-FR")}</option>)}
                      </select>
                      <span className={ICON_CLS}>💶</span>
                    </div>
                    <div className="relative">
                      <select value={sCarburant} onChange={(e) => setSCarburant(e.target.value)} className={SELECT_CLS}>
                        <option value="">Carburant</option>
                        {CARBURANTS_FILTRE.map((c) => <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>)}
                      </select>
                      <span className={ICON_CLS}>⛽</span>
                    </div>
                    <div className="relative">
                      <select value={sBoite} onChange={(e) => setSBoite(e.target.value)} className={SELECT_CLS}>
                        <option value="">Boîte</option>
                        <option value="manuelle">Manuelle</option>
                        <option value="automatique">Automatique</option>
                      </select>
                      <span className={ICON_CLS}>⚙️</span>
                    </div>
                    <div className="relative">
                      <select value={sEtat} onChange={(e) => setSEtat(e.target.value)} className={SELECT_CLS}>
                        <option value="">État</option>
                        <option value="neuf">Neuf</option>
                        <option value="occasion">Occasion</option>
                      </select>
                      <span className={ICON_CLS}>✨</span>
                    </div>
                    <div className="relative">
                      <select value={sPuissance} onChange={(e) => setSPuissance(e.target.value)} className={SELECT_CLS}>
                        <option value="">Puissance min</option>
                        {[70, 90, 110, 130, 150, 200, 250, 300, 400].map((p) => <option key={p} value={p}>{p} cv</option>)}
                      </select>
                      <span className={ICON_CLS}>🐎</span>
                    </div>
                    <div className="relative">
                      <select value={sPortes} onChange={(e) => setSPortes(e.target.value)} className={SELECT_CLS}>
                        <option value="">Portes</option>
                        {[2, 3, 4, 5].map((p) => <option key={p} value={p}>{p} portes</option>)}
                      </select>
                      <span className={ICON_CLS}>🚪</span>
                    </div>
                    <div className="relative">
                      <select value={sPlaces} onChange={(e) => setSPlaces(e.target.value)} className={SELECT_CLS}>
                        <option value="">Places</option>
                        {[2, 4, 5, 7, 9].map((p) => <option key={p} value={p}>{p} places</option>)}
                      </select>
                      <span className={ICON_CLS}>💺</span>
                    </div>
                    <div className="relative">
                      <select value={sCouleur} onChange={(e) => setSCouleur(e.target.value)} className={SELECT_CLS}>
                        <option value="">Couleur</option>
                        {(facettes.data?.couleurs ?? []).map((c) => (
                          <option key={c.valeur} value={c.valeur}>{c.valeur} ({c.n})</option>
                        ))}
                      </select>
                      <span className={ICON_CLS}>🎨</span>
                    </div>
                    <div className="relative">
                      <select value={sVendeur} onChange={(e) => setSVendeur(e.target.value)} className={SELECT_CLS}>
                        <option value="">Vendeur</option>
                        <option value="officielle">MKA.P-MS officiel</option>
                        <option value="professionnelle">Professionnel</option>
                        <option value="particulier">Particulier</option>
                      </select>
                      <span className={ICON_CLS}>🧑‍💼</span>
                    </div>
                    <div className="relative">
                      <select value={sPays} onChange={(e) => setSPays(e.target.value)} className={SELECT_CLS}>
                        <option value="">Pays</option>
                        {(facettes.data?.pays ?? []).map((p) => (
                          <option key={p.valeur} value={p.valeur}>{p.valeur} ({p.n})</option>
                        ))}
                      </select>
                      <span className={ICON_CLS}>🌍</span>
                    </div>
                    <div className="relative">
                      <input
                        type="text"
                        list="home-villes"
                        value={sLocalisation}
                        onChange={(e) => setSLocalisation(e.target.value)}
                        placeholder="Ville"
                        className={INPUT_CLS}
                      />
                      <datalist id="home-villes">
                        {(facettes.data?.villes ?? []).map((v) => <option key={v.valeur} value={v.valeur} />)}
                      </datalist>
                      <span className={ICON_CLS}>📍</span>
                    </div>
                    <div className="relative">
                      <input
                        type="text"
                        value={sCodePostal}
                        onChange={(e) => setSCodePostal(e.target.value)}
                        placeholder="Code postal"
                        className={INPUT_CLS}
                      />
                      <span className={ICON_CLS}>✉️</span>
                    </div>
                  </div>

                  {/* Ce que la plateforme ne sait pas encore filtrer : dit, pas caché */}
                  <p className="mt-2 flex items-start gap-1.5 text-[9px] leading-snug text-[#9CA3AF]">
                    <SlidersHorizontal size={11} className="mt-px shrink-0 text-[#D4AF37]" />
                    Conduite (gauche/droite), homologation par pays, rayon en km et livraison possible ne sont pas
                    encore renseignés sur les annonces : ces filtres seront ouverts dès que la donnée existera, plutôt
                    que d'afficher un résultat faux.
                  </p>

                  {/* Séparateur fin doré */}
                  <div className="my-3 h-px bg-gradient-to-r from-transparent via-[#D4AF37]/30 to-transparent" />
                  {/* Actions compactes — mêmes moteurs et destinations, cibles accessibles sur mobile. */}
                  <div className="mka-home-search-actions" data-testid="home-vehicle-search-actions">
                    <button type="button" onClick={doSearch} className="mka-home-search-action mka-home-search-action--primary">
                      <Search aria-hidden="true" size={15} /><span>Rechercher</span>
                    </button>
                    <button type="button" aria-label="Simuler / Estimer" title="Simuler / Estimer" onClick={() => navigate("/acheter/estimation")} className="mka-home-search-action mka-home-search-action--estimate">
                      <Star aria-hidden="true" size={15} /><span>Estimer</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 5 — VÉHICULES MKA.P-MS OFFICIELS
              ═══════════════════════════════════════════════════════════════ */}
          <section className="px-4 py-4 bg-white border-t border-[#F3F4F6]">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <h2 className="text-sm md:text-base font-bold text-[#111]">MKA.P-MS OFFICIEL</h2>
                <span className="rounded-sm bg-[#D4AF37] px-2 py-0.5 text-[8px] font-extrabold text-white uppercase">STOCK OFFICIEL</span>
              </div>
              <Link to="/acheter/mkapms-officiel" className="text-[10px] font-semibold text-[#6B7280] hover:text-[#D4AF37] flex items-center gap-0.5">Voir tout <ArrowRight size={10} className="text-red-500" /></Link>
            </div>
            {realOfficielles.length > 0 ? (
              <HScroll>
                {realOfficielles.map((a: any) => (
                  <AnnonceCard key={a.id} a={a} badgeColor="bg-[#D4AF37]" />
                ))}
              </HScroll>
            ) : (
              <DemoRow cta="Bientôt : le stock officiel MKA.P-MS apparaîtra ici." />
            )}
          </section>

          <HomeDiscovery title="Bien plus que des voitures" items={HOME_DISCOVERY} testId="home-discovery-vehicles" />

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 6 — ANNONCES BOOSTÉES / ELITE
              ═══════════════════════════════════════════════════════════════ */}
          <section className="px-4 py-4 bg-white border-t border-[#F3F4F6]">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Star size={14} className="text-[#D4AF37]" />
                <h2 className="text-sm md:text-base font-bold text-[#111]">ANNONCES BOOSTÉES / ELITE</h2>
              </div>
              <Link to="/acheter?boost=true" className="text-[10px] font-semibold text-[#6B7280] hover:text-[#D4AF37] flex items-center gap-0.5">Voir tout <ArrowRight size={10} className="text-red-500" /></Link>
            </div>
            {realBoostees.length > 0 ? (
              <HScroll>
                {realBoostees.map((a: any) => (
                  <AnnonceCard key={a.id} a={a} badgeColor="bg-[#111]" />
                ))}
              </HScroll>
            ) : (
              <DemoRow cta="Boostez votre annonce pour apparaître ici." />
            )}
          </section>

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 7 — ANNONCES PREMIUM
              ═══════════════════════════════════════════════════════════════ */}
          <section className="px-4 py-4 bg-white border-t border-[#F3F4F6]">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Heart size={14} className="text-[#D4AF37]" />
                <h2 className="text-sm md:text-base font-bold text-[#111]">ANNONCES PREMIUM</h2>
              </div>
              <Link to="/acheter?premium=true" className="text-[10px] font-semibold text-[#6B7280] hover:text-[#D4AF37] flex items-center gap-0.5">Voir tout <ArrowRight size={10} className="text-red-500" /></Link>
            </div>
            {realPremium.length > 0 ? (
              <HScroll>
                {realPremium.map((a: any) => (
                  <AnnonceCard key={a.id} a={a} badgeColor="bg-blue-600" />
                ))}
              </HScroll>
            ) : (
              <DemoRow cta="Passez Premium pour apparaître ici." />
            )}
          </section>

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 7C — VIDÉOS SERVICES PREMIUM (NOS UNIVERS)
              ═══════════════════════════════════════════════════════════════ */}
          <section className="bg-white px-4 py-4 border-t border-[#F3F4F6]">
            <div className="flex items-center justify-between mb-3">
              <div>
                <p className="text-[9px] uppercase tracking-widest text-[#D4AF37] font-semibold">MKA.P-MS</p>
                <h2 className="text-base font-black text-[#111]">Nos univers</h2>
              </div>
              <span className="text-[10px] font-semibold text-[#475569] uppercase tracking-wide">Appuyez pour explorer</span>
            </div>
            <div ref={universRailRef} data-testid="home-univers-rail" aria-label="Nos univers" className="relative flex gap-3 overflow-x-auto pb-2 scrollbar-hide snap-x snap-proximity"
              onScroll={syncUniversVideo}
              onPointerDown={() => { universInteractionUntil.current = Date.now() + 5500; }}
              onWheel={() => { universInteractionUntil.current = Date.now() + 5500; }}>
              {HOME_SERVICE_VIDEOS.map((sv, i) => (
                <Link
                  key={i}
                  to={sv.to}
                  className="mka-home-universe-card shrink-0 snap-start relative rounded-2xl overflow-hidden cursor-pointer group"
                  onFocus={() => setSvcVidIdx(i)}
                  style={{ backgroundColor: "#122035", backgroundImage: `url(${sv.src.replace(/\.mp4$/, ".jpg")})`, backgroundPosition: "center", backgroundSize: "cover" }}
                >
                  <video
                    ref={(el) => { svcVideoRefs.current[i] = el; }}
                    src={sv.src}
                    poster={sv.src.replace(/\.mp4$/, ".jpg")}
                    muted
                    playsInline
                    loop
                    preload="none"
                    onPlaying={(e) => { if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) e.currentTarget.style.opacity = "1"; }}
                    onError={(e) => { e.currentTarget.style.opacity = "0"; }}
                    className="absolute inset-0 w-full h-full object-cover object-center"
                    style={{ minWidth: "100%", minHeight: "100%" }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                  {i === svcVidIdx && (
                    <div className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#D4AF37] animate-pulse" />
                  )}
                  <div className="absolute bottom-0 left-0 right-0 p-3">
                    <p className="text-base leading-none mb-0.5">{sv.icon}</p>
                    <p className="text-xs font-black text-white uppercase leading-tight">{sv.label}</p>
                    <p className="text-[11px] text-white/95 font-medium mt-0.5">{sv.sub}</p>
                    <div className="mt-1.5 flex items-center gap-1">
                      <Play size={8} className="text-[#D4AF37]" />
                      <span className="text-[10px] text-[#f9db73] font-bold">Explorer</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 7B — ANNONCES PRO
              ═══════════════════════════════════════════════════════════════ */}
          <section className="px-4 py-4 bg-white border-t border-[#F3F4F6]">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Building2 size={14} className="text-blue-600" />
                <h2 className="text-sm md:text-base font-bold text-[#111]">ANNONCES PRO</h2>
                <span className="rounded-sm bg-blue-600 px-2 py-0.5 text-[8px] font-extrabold text-white uppercase">PROFESSIONNEL</span>
              </div>
              <Link to="/acheter/professionnel" className="text-[10px] font-semibold text-[#6B7280] hover:text-[#D4AF37] flex items-center gap-0.5">Voir tout <ArrowRight size={10} className="text-red-500" /></Link>
            </div>
            {realPro.length > 0 ? (
              <HScroll>
                {realPro.map((a: any) => (
                  <AnnonceCard key={a.id} a={a} badgeColor="bg-blue-600" />
                ))}
              </HScroll>
            ) : (
              <DemoRow cta="Professionnels : déposez vos annonces ici." />
            )}
          </section>

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 8 — PUBLICITÉ PREMIUM #1
              ═══════════════════════════════════════════════════════════════ */}
          <section className="px-4 py-3 bg-white border-t border-[#F3F4F6]">
            <div className="rounded-xl overflow-hidden relative h-[110px] md:h-[120px] lg:h-[140px]">
              <span className="absolute top-2 left-2 z-10 text-[8px] font-semibold uppercase tracking-wider text-white/50">PUBLICITÉ</span>
              {ADS_CENTER.map((ad, i) => (
                <Link key={i} to={ad.to} className={`absolute inset-0 ${ad.color} p-4 md:p-6 flex items-center justify-between transition-transform duration-700 ease-in-out`} style={{ transform: `translateX(${(i - adCenter1) * 100}%)` }}>
                  <div className="min-w-0">
                    <h3 className="text-lg md:text-xl lg:text-2xl font-black text-white uppercase truncate">{ad.titre}</h3>
                    <p className="text-xs md:text-sm text-white/70 mt-1 truncate">{ad.sous}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#D4AF37] px-4 py-2 text-xs md:text-sm font-bold text-white">EN SAVOIR PLUS</span>
                </Link>
              ))}
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 9 — VÉHICULES AUTOUR DE VOUS
              ═══════════════════════════════════════════════════════════════ */}
          <section className="px-4 py-4 bg-white border-t border-[#F3F4F6]">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <MapPin size={14} className="text-red-500" />
                <h2 className="text-sm md:text-base font-bold text-[#111]">VÉHICULES RÉCENTS</h2>
              </div>
              <Link to="/acheter?resultats=1" className="text-[10px] font-semibold text-[#6B7280] hover:text-[#D4AF37] flex items-center gap-0.5">Voir tout <ArrowRight size={10} className="text-red-500" /></Link>
            </div>
            {realProches.length > 0 ? (
              <HScroll>
                {realProches.map((a: any) => (
                  <AnnonceCard key={a.id} a={a} badgeColor="bg-[#D4AF37]" />
                ))}
              </HScroll>
            ) : (
              <DemoRow cta="Vos futures annonces apparaîtront ici." />
            )}
          </section>

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 10 — LOCATION (Particulier, Pro, VTC, Taxi mélangé)
              ═══════════════════════════════════════════════════════════════ */}
          <section className="px-4 py-4 bg-white border-t border-[#F3F4F6]">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <KeyRound size={14} className="text-[#D4AF37]" />
                <h2 className="text-sm md:text-base font-bold text-[#111]">LOCATION TOUT COMPRIS (PARTICULIER, PRO, VTC, TAXI)</h2>
              </div>
              <Link to="/louer" className="text-[10px] font-semibold text-[#6B7280] hover:text-[#D4AF37] flex items-center gap-0.5">Voir tout <ArrowRight size={10} className="text-red-500" /></Link>
            </div>
            {realLocations.length > 0 ? (
              <HScroll>
                {realLocations.map((a: any) => {
                  const imgSrc = a.photo || a.photoPrincipale || "https://images.unsplash.com/photo-1494976388531-d1058494cdd8?w=400&h=280&fit=crop";
                  const locType = a.segmentLocation === "vtc_taxi" ? "VTC & Taxi" : a.segmentLocation === "professionnel" ? "Pro" : a.type || "Particulier";
                  const pj = a.prixJour == null || Number(a.prixJour) <= 0 ? null : Number(a.prixJour);
                  return (
                    <Link key={a.id} to={getMarketplaceAnnonceUrl(a)} className="mka-home-listing shrink-0 rounded-2xl overflow-hidden transition group">
                      <div className="relative mka-home-listing-photo">
                        <img src={imgSrc} alt={a.titre} className="w-full h-full object-cover" loading="lazy" onError={(e) => { (e.target as HTMLImageElement).src = "https://images.unsplash.com/photo-1494976388531-d1058494cdd8?w=400&h=280&fit=crop"; }} />
                        <span className={`absolute top-2 left-2 rounded-sm px-2 py-0.5 text-[8px] font-extrabold text-white uppercase ${locType === "VTC" ? "bg-[#111] border border-[#D4AF37]" : locType === "Pro" ? "bg-blue-800" : locType === "Taxi" ? "bg-yellow-600" : "bg-[#D4AF37]"}`}>{pj == null ? "Sur demande" : `${formatPrice(pj)}/jour`}</span>
                        <span className="absolute top-2 right-2 rounded-sm bg-white/90 px-1.5 py-0.5 text-[8px] font-bold text-[#111]">{locType}</span>
                      </div>
                      <div className="p-3">
                        <h3 className="text-sm font-bold text-[#111] line-clamp-2 min-h-[2.4em] leading-tight">{a.titre}</h3>
                        <div className="mt-1 flex gap-2 text-[11px] text-[#475569]">
                          <span>{a.carburant || a.energie || ""}</span>
                          <span>· {a.annee || ""}</span>
                        </div>
                        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
                          <p className="text-base font-black text-[#D4AF37]">{pj == null ? "Sur demande" : formatPrice(pj)}{pj != null && <span className="text-[10px] font-normal text-[#6B7280]">/jour</span>}</p>
                          <span className="text-[11px] text-[#475569] flex items-center gap-1 min-w-0"><MapPin size={8} className="text-red-500" />{a.ville}</span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </HScroll>
            ) : (
              <DemoRow cta="Mettez votre véhicule en location ici." />
            )}
          </section>

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 11 — ANNONCES PARTICULIERS
              ═══════════════════════════════════════════════════════════════ */}
          <section className="px-4 py-4 bg-white border-t border-[#F3F4F6]">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Users size={14} className="text-[#D4AF37]" />
                <h2 className="text-sm md:text-base font-bold text-[#111]">ANNONCES PARTICULIERS</h2>
              </div>
              <Link to="/acheter/particulier" className="text-[10px] font-semibold text-[#6B7280] hover:text-[#D4AF37] flex items-center gap-0.5">Voir tout <ArrowRight size={10} className="text-red-500" /></Link>
            </div>
            {realParticuliers.length > 0 ? (
              <HScroll>
                {realParticuliers.map((a: any) => (
                  <AnnonceCard key={a.id} a={a} badgeColor="bg-green-600" />
                ))}
              </HScroll>
            ) : (
              <DemoRow cta="Particuliers : déposez votre annonce ici." />
            )}
          </section>

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 11B — PUBLICITÉ SERVICES
              ═══════════════════════════════════════════════════════════════ */}
          <section className="px-4 py-3 bg-white border-t border-[#F3F4F6]">
            <div className="rounded-xl overflow-hidden relative h-[110px] md:h-[120px] lg:h-[140px]">
              <span className="absolute top-2 left-2 z-10 text-[8px] font-semibold uppercase tracking-wider text-white/50">PUBLICITÉ</span>
              {ADS_SERVICES.map((ad, i) => (
                <Link key={i} to={ad.to} className={`absolute inset-0 ${ad.color} p-4 md:p-6 flex items-center justify-between transition-transform duration-700 ease-in-out`} style={{ transform: `translateX(${(i - adServices) * 100}%)` }}>
                  <div className="min-w-0">
                    <h3 className="text-lg md:text-xl lg:text-2xl font-black text-white uppercase truncate">{ad.titre}</h3>
                    <p className="text-xs md:text-sm text-white/70 mt-1 truncate">{ad.sous}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#D4AF37] px-4 py-2 text-xs md:text-sm font-bold text-white">DÉCOUVRIR</span>
                </Link>
              ))}
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 11.5 — MOTOS & DEUX-ROUES
              ═══════════════════════════════════════════════════════════════ */}
          <section className="px-4 py-4 bg-white border-t border-[#F3F4F6]">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Zap size={14} className="text-[#D4AF37]" />
                <h2 className="text-sm md:text-base font-bold text-[#111]">MOTOS & DEUX-ROUES</h2>
              </div>
              <Link to="/acheter/moto" className="text-[10px] font-semibold text-[#6B7280] hover:text-[#D4AF37] flex items-center gap-0.5">Voir tout <ArrowRight size={10} className="text-red-500" /></Link>
            </div>
            {realMotos.length > 0 ? (
              <HScroll>
                {realMotos.map((a: any) => (
                  <AnnonceCard key={a.id} a={a} badgeColor="bg-orange-500" />
                ))}
              </HScroll>
            ) : (
              <DemoRow cta="Déposez votre moto ou deux-roues ici." />
            )}
          </section>

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 12 — NOS SERVICES (TRÈS IMPORTANT)
              ═══════════════════════════════════════════════════════════════ */}
          <section className="px-4 py-6 bg-[#F5F3EF] border-t border-[#E5E7EB]">
            <div className="flex items-center justify-between mb-3 gap-2"><h2 className="text-base md:text-lg font-black text-[#111]">Nos services</h2><Link to="/services" className="text-[11px] font-bold text-[#475569] shrink-0">Tout voir →</Link></div>
            <AutoHomeRail testId="home-services-rail" label="Tous nos services">
              {[
                { icon: Car, label: "Achat / Vente", desc: "Véhicules neufs et d'occasion", to: "/acheter", color: "text-[#D4AF37]" },
                { icon: KeyRound, label: "Location", desc: "Particulier, Pro, VTC & Taxi", to: "/louer", color: "text-blue-600" },
                { icon: Wrench, label: "Garage", desc: "Réparation et entretien", to: "/devis", color: "text-orange-600" },
                { icon: Truck, label: "Dépannage", desc: "Assistance 24h/24 7j/7", to: "/depannage", color: "text-red-600" },
                { icon: ShieldCheck, label: "Contrôle Technique", desc: "Prise en charge et suivi", to: "/garage/controle-technique", color: "text-green-600" },
                { icon: FileText, label: "Carte Grise", desc: "Démarches administratives", to: "/carte-grise", color: "text-purple-600" },
                { icon: Package, label: "Livraison", desc: "Partout en France et à l'international", to: "/livraison", color: "text-[#D4AF37]" },
                { icon: Truck, label: "Livraison véhicules", desc: "Voitures, camions, engins — devis réel", to: "/livraison-vehicule", color: "text-blue-700" },
                { icon: CreditCard, label: "Finance+", desc: "LOA, crédit, paiement jusqu'à 10x", to: "/finance", color: "text-emerald-600" },
                { icon: History, label: "Historique Véhicule", desc: "Rapports officiels & Analyse Intelligence", to: "/historique", color: "text-indigo-600" },
                { icon: Cog, label: "Pièces Auto", desc: "Pièces d'origine au meilleur prix", to: "/pieces", color: "text-gray-700" },
                { icon: Shield, label: "Assurance", desc: "Assurance auto compétitive", to: "/demarches", color: "text-sky-600" },
                { icon: BadgeCheck, label: "VTC / Taxi", desc: "Solutions professionnelles VTC & Taxi", to: "/louer/vtc-taxi", color: "text-[#111]" },
              ].map((s) => (
                <Link key={s.label} to={s.to} className="mka-home-service-tile snap-start shrink-0 flex flex-col items-center text-center rounded-2xl bg-white px-2 py-3 transition group">
                  <div className="flex h-10 w-10 md:h-12 md:w-12 items-center justify-center rounded-full bg-[#F5F3EF] group-hover:bg-[#D4AF37]/10 transition">
                    <s.icon size={20} className={s.color} />
                  </div>
                  <h3 className="mt-2 text-[10px] md:text-xs font-bold text-[#111]">{s.label}</h3>
                </Link>
              ))}
            </AutoHomeRail>
          </section>
          <HomeDiscovery title="Tout pour votre mobilité" items={HOME_SERVICE_DISCOVERY} testId="home-discovery-services" />

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 13 — PUBLICITÉ PREMIUM #2
              ═══════════════════════════════════════════════════════════════ */}
          <section className="px-4 py-3 bg-white border-t border-[#F3F4F6]">
            <div className="rounded-xl overflow-hidden relative h-[110px] md:h-[120px] lg:h-[140px]">
              <span className="absolute top-2 left-2 z-10 text-[8px] font-semibold uppercase tracking-wider text-white/50">PUBLICITÉ</span>
              {ADS_CENTER.map((ad, i) => (
                <Link key={i} to={ad.to} className={`absolute inset-0 ${ad.color} p-4 md:p-6 flex items-center justify-between transition-transform duration-700 ease-in-out`} style={{ transform: `translateX(${(i - adCenter2) * 100}%)` }}>
                  <div className="min-w-0">
                    <h3 className="text-lg md:text-xl lg:text-2xl font-black text-white uppercase truncate">{ad.titre}</h3>
                    <p className="text-xs md:text-sm text-white/70 mt-1 truncate">{ad.sous}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#D4AF37] px-4 py-2 text-xs md:text-sm font-bold text-white">EN SAVOIR PLUS</span>
                </Link>
              ))}
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 14 — BLOC PROFESSIONNELS
              ═══════════════════════════════════════════════════════════════ */}
          <section className="px-4 py-6 bg-white border-t border-[#F3F4F6]">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-base md:text-lg font-black text-[#111]">Vous êtes professionnel ?</h2>
              <Link to="/partenaires" className="shrink-0 text-[11px] font-bold text-[#475569]">Tous les métiers →</Link>
            </div>
            <AutoHomeRail testId="home-pro-rail" label="Métiers professionnels">
              {PARTNER_JOURNEYS.map((p) => (
                <Link key={p.code} to={`/partenaires/inscription-partenaire?profil=${encodeURIComponent(p.profile)}`} className="mka-home-pro-tile snap-start shrink-0 overflow-hidden rounded-2xl">
                  <img src={p.photo} alt="" loading="lazy" className="w-full aspect-[1.65] object-cover" />
                  <h3 className="p-2 text-xs font-bold text-[#111]">{p.label}</h3>
                </Link>
              ))}
              <Link to="/b2b" className="mka-home-pro-tile snap-start shrink-0 overflow-hidden rounded-2xl">
                <img src="/b2b-pro/coffre.webp" alt="" loading="lazy" className="w-full aspect-[1.65] object-cover" />
                <h3 className="p-2 text-xs font-bold text-[#111]">Démarches administratives</h3>
              </Link>
            </AutoHomeRail>
            <div className="mt-4 text-center">
              <SmartLink redirKey="bouton_devenir_partenaire" fallback="/partenaires" className="inline-block rounded-full bg-[#D4AF37] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#c9a430] transition">
                Devenir partenaire
              </SmartLink>
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 15 — SERVICES PREMIUM MKA.P-MS
              ═══════════════════════════════════════════════════════════════ */}
          <section className="px-4 py-5 bg-[#F5F3EF] border-t border-[#E5E7EB]">
            <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide max-w-4xl lg:max-w-none mx-auto">
              {[
                { icon: CreditCard, label: "Finance+", desc: "LOA, Crédit, Paiement jusqu'à 10x", to: "/finance" },
                { icon: History, label: "Historique véhicule", desc: "Rapports officiels & Analyse Intelligence", to: "/historique" },
                { icon: Package, label: "Livraison", desc: "Partout en France et à l'International", to: "/livraison" },
                { icon: Truck, label: "Livraison véhicules", desc: "Voitures, camions, engins", to: "/livraison-vehicule" },
                { icon: Shield, label: "Garantie", desc: "Jusqu'à 60 mois offerte", to: "/vente/garantie" },
                { icon: ShieldCheck, label: "Contrôle technique", desc: "Prise de rendez-vous en ligne", to: "/garage/controle-technique" },
                { icon: Cog, label: "Pièces auto", desc: "Pièces d'origine au meilleur prix", to: "/pieces" },
                { icon: Headphones, label: "Assistance", desc: "Disponible 7/7 24h/24", to: "/depannage" },
              ].map((s) => (
                <Link key={s.label} to={s.to} className="shrink-0 flex flex-col items-center text-center min-w-[110px] md:min-w-[130px] hover:opacity-80 transition">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#D4AF37]/30 bg-white">
                    <s.icon size={20} className="text-[#D4AF37]" />
                  </div>
                  <h3 className="mt-2 text-[10px] md:text-xs font-bold text-[#111]">{s.label}</h3>
                  <p className="mt-0.5 text-[8px] md:text-[9px] text-[#6B7280] leading-tight">{s.desc}</p>
                </Link>
              ))}
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════════════════
              MKA.P-MS REWARDS BANNER
              ═══════════════════════════════════════════════════════════════ */}
          <section className="px-4 py-6 bg-gradient-to-r from-[#D4AF37] to-[#B8960C]">
            <div className="max-w-3xl lg:max-w-none mx-auto flex flex-col md:flex-row items-center gap-4 text-center md:text-left">
              <div className="flex-1">
                <h3 className="text-lg font-black text-white">MKA.P-MS REWARDS</h3>
                <p className="text-xs text-white/80 mt-1">Gagnez des points a chaque action. Echangez-les contre des boosts, des photos, des abonnements Premium.</p>
              </div>
              <Link to="/rewards" className="shrink-0 rounded-xl bg-white px-6 py-3 text-sm font-bold text-[#D4AF37] hover:bg-[#F5F3EF] transition">Decouvrir mes points</Link>
            </div>
          </section>

          <MarketplaceFooter home />

        </main>

        {/* ── PUB DROITE (desktop seulement) ── */}
        <aside className="hidden xl:flex flex-col gap-4 w-[160px] shrink-0 pt-4 pr-2 sticky top-20 self-start h-fit">
          {ADS_RIGHT.map((ad, i) => (
            <Link key={i} to={ad.to} className={`${ad.color} rounded-xl p-3 text-white text-center hover:opacity-90 transition`}>
              <p className="text-[9px] uppercase tracking-wide opacity-80">À DÉCOUVRIR</p>
              <p className="mt-2 text-lg font-black leading-tight">{ad.titre}</p>
              <p className="text-[10px] mt-1 opacity-90">{ad.sous}</p>
              {ad.prix && <p className="text-sm font-black mt-1">{ad.prix}</p>}
              <span className="mt-2 inline-block rounded-full bg-white/20 px-3 py-1 text-[10px] font-bold">{ad.cta}</span>
            </Link>
          ))}
        </aside>

      </div>
    </div>
  );
}
