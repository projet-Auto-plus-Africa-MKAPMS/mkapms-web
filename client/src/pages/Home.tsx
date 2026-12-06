import { useState, useEffect } from "react";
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
  Facebook, Instagram, Youtube, Linkedin, QrCode, RefreshCw, ThumbsUp,
  SlidersHorizontal, ChevronUp, ShoppingBag
} from "lucide-react";
import { trpc } from "../lib/trpc";
import { SmartLink } from "../lib/redirect";
import MicroVocal from "../components/MicroVocal";
import BoutonIntelligences from "../components/BoutonIntelligences";
import { ALL_BRANDS_AUTO, getModelsForBrand } from "../lib/vehicleData";
import { useAuth } from "../lib/auth";
import { getAnnonceUrl } from "../lib/annonceUrl";
import { useCurrency } from "../lib/currency";
import { Logo } from "../components/Logo";
import DomainSelector from "../components/DomainSelector";
import { CurrencySelect, NotificationsBell } from "../components/Layout";
import NewsletterForm from "../components/NewsletterForm";

/* Icône TikTok (absente de lucide-react) — même style que les autres réseaux. */
function TikTokIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M16.5 3c.3 2 1.5 3.6 3.5 3.9v2.6c-1.2.1-2.4-.2-3.5-.8v5.9c0 3.2-2.6 5.4-5.5 5.4S5.5 17.8 5.5 14.9 8 9.6 10.9 9.9v2.7c-.4-.1-.8-.2-1.2-.1-1.2.1-2.1 1.1-2 2.3.1 1.2 1.1 2.1 2.3 2 1.2-.1 2-1 2-2.2V3h2.5z" />
    </svg>
  );
}

/* ══════════════════════════════════════════════════════════════════════════
   PAGE D'ACCUEIL MKA.P-MS — VERSION DÉFINITIVE V1
   16 sections dans l'ordre exact spécifié.
   ══════════════════════════════════════════════════════════════════════════ */

/* ── DONNÉES ANNONCES (Supprimées : utilisation des vraies données DB uniquement) ── */

/* ── PUBS LATÉRALES ── */
const ADS_LEFT = [
  { titre: "LOA", sous: "À PARTIR DE", prix: "199 €/MOIS", cta: "EN SAVOIR PLUS", color: "bg-[#D4AF37]", to: "/finance" },
  { titre: "ASSURANCE AUTO", sous: "PROFITEZ DE", prix: "-30%", cta: "DÉCOUVRIR", color: "bg-red-600", to: "/demarches" },
  { titre: "PIÈCES AUTO D'ORIGINE", sous: "QUALITÉ PREMIUM", prix: "", cta: "DÉCOUVRIR", color: "bg-[#D4AF37]", to: "/pieces" },
  { titre: "REPRISE CASH", sous: "ESTIMATION IMMÉDIATE", prix: "", cta: "FAIRE ESTIMER", color: "bg-[#111]", to: "/vendre" },
  { titre: "VÉHICULES UTILITAIRES", sous: "POUR PROS", prix: "", cta: "VOIR NOS OFFRES", color: "bg-orange-600", to: "/louer/utilitaires" },
];

const ADS_RIGHT = [
  { titre: "CRÉDIT AUTO", sous: "RAPIDE & FACILE", prix: "RÉPONSE EN 24H", cta: "SIMULER", color: "bg-[#111]", to: "/finance" },
  { titre: "GARANTIE MÉCANIQUE", sous: "JUSQU'À 60 MOIS", prix: "", cta: "EN SAVOIR PLUS", color: "bg-[#D4AF37]", to: "/vente/garantie" },
  { titre: "NETTOYAGE AUTO", sous: "INTÉRIEUR / EXTÉRIEUR", prix: "", cta: "PRENDRE RDV", color: "bg-blue-600", to: "/garages" },
  { titre: "PNEUS", sous: "TOUTES MARQUES", prix: "PRIX IMBATTABLES", cta: "VOIR LES OFFRES", color: "bg-[#333]", to: "/pieces" },
  { titre: "CONTRÔLE TECHNIQUE", sous: "PRIS EN CHARGE", prix: "", cta: "EN SAVOIR PLUS", color: "bg-green-700", to: "/garage/controle-technique" },
];

/* ── PUBLICITÉS CENTRALES ── */
const ADS_CENTER = [
  { titre: "BOOSTEZ VOTRE VISIBILITÉ", sous: "AVEC MKA.P-MS", color: "bg-[#111]", to: "/demande-publicite" },
  { titre: "ASSURANCE AUTO", sous: "PROTECTION COMPLÈTE DÈS 29€/MOIS", color: "bg-red-700", to: "/demarches" },
  { titre: "FINANCE+ MKA.P-MS", sous: "CRÉDIT AUTO EN 24H — LOA — PAIEMENT 10X", color: "bg-emerald-700", to: "/finance" },
  { titre: "CONTRÔLE TECHNIQUE", sous: "PRISE EN CHARGE 100% EN LIGNE", color: "bg-green-700", to: "/garage/controle-technique" },
  { titre: "LIVRAISON PARTOUT", sous: "FRANCE & INTERNATIONAL — EXPRESS", color: "bg-blue-700", to: "/livraison" },
  { titre: "REPRISE CASH IMMÉDIATE", sous: "ESTIMATION GRATUITE EN 2 MINUTES", color: "bg-[#D4AF37]", to: "/vendre" },
];

/* ── PUBLICITÉ SERVICES ── */
const ADS_SERVICES = [
  { titre: "GARAGE & RÉPARATION", sous: "TROUVEZ UN GARAGE VÉRIFIÉ PRÈS DE CHEZ VOUS", color: "bg-orange-600", to: "/garage" },
  { titre: "DÉPANNAGE 24H/24", sous: "ASSISTANCE ROUTIÈRE PARTOUT EN FRANCE", color: "bg-red-600", to: "/depannage" },
  { titre: "LOCATION VÉHICULE", sous: "PARTICULIER, PRO, VTC & TAXI — DÈS 29€/JOUR", color: "bg-blue-600", to: "/louer" },
  { titre: "PIÈCES AUTO", sous: "PIÈCES D'ORIGINE — LIVRAISON EXPRESS", color: "bg-gray-800", to: "/pieces" },
  { titre: "CARTE GRISE EN LIGNE", sous: "DÉMARCHES ADMINISTRATIVES SIMPLIFIÉES", color: "bg-purple-700", to: "/demarches" },
  { titre: "HISTORIQUE VÉHICULE", sous: "RAPPORTS OFFICIELS — CONTRÔLE AVANT ACHAT", color: "bg-indigo-700", to: "/historique" },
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
  { src: "/videos/home/home_reparer.mp4", label: "Réparer", sub: "Mon véhicule", to: "/garage", icon: "🔧" },
  { src: "/videos/home/home_finance.mp4", label: "Finance+", sub: "Financement auto", to: "/finance", icon: "💳" },
  { src: "/videos/home/home_services.mp4", label: "Services", sub: "Livraison, CT, démarches", to: "/demarches", icon: "⚙️" },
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

/** Icône par famille de canal social configurée côté PDG (aucune marque codée en dur ailleurs). */
const ICONE_RESEAU: Record<string, React.ElementType> = {
  video_court: TikTokIcon,
  video_long: Youtube,
  photo: Instagram,
  general: Facebook,
  pro: Linkedin,
};

/* ── COMPOSANT SCROLL HORIZONTAL ── */
function HScroll({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`${className}`}>
      <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide scroll-smooth">{children}</div>
    </div>
  );
}

/* ── CARTE ANNONCE STANDARD ── */
function AnnonceCard({ a, badgeColor = "bg-[#D4AF37]" }: { a: any; badgeColor?: string }) {
  const FALLBACK_IMG = "https://images.unsplash.com/photo-1494976388531-d1058494cdd8?w=400&h=280&fit=crop";
  const imgSrc = a.photo || a.photoPrincipale || FALLBACK_IMG;
  return (
    <Link to={getAnnonceUrl(a.id, a.categorieAnnonce, a.vendeurType)} className="shrink-0 w-[200px] md:w-[240px] lg:w-[260px] 2xl:w-[280px] rounded-xl bg-white border border-[#E5E7EB] overflow-hidden hover:shadow-lg transition group">
      <div className="relative h-[130px] md:h-[150px] lg:h-[170px]">
        <img src={imgSrc} alt={a.titre} className="w-full h-full object-cover" loading="lazy" onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_IMG; }} />
        {a.badge && <span className={`absolute top-2 left-2 rounded-sm ${badgeColor} px-2 py-0.5 text-[8px] font-extrabold text-white uppercase tracking-wide`}>{a.badge}</span>}
        {a.type && <span className="absolute top-2 right-2 rounded-sm bg-[#D4AF37] px-2 py-0.5 text-[8px] font-extrabold text-white uppercase">{a.type}</span>}
        {a.distance && <span className="absolute top-2 left-2 rounded-full bg-[#D4AF37] px-2 py-0.5 text-[9px] font-bold text-white">{a.distance}</span>}
      </div>
      <div className="p-3">
        <h3 className="text-sm font-bold text-[#111] truncate">{a.titre}</h3>
        <div className="mt-1 flex flex-wrap gap-x-2 text-[10px] text-[#6B7280]">
          {a.annee && <span>{a.annee}</span>}
          {(a.km !== undefined && a.km !== null) && <span>· {Number(a.km).toLocaleString("fr-FR")} km</span>}
          {(a.carburant || a.energie) && <span>· {a.carburant || a.energie}</span>}
        </div>
        <div className="mt-2 flex items-end justify-between">
          <p className="text-base font-black text-[#111]">
            {a.prix ? `${Number(a.prix).toLocaleString("fr-FR")} €` : a.prixJour ? `${Number(a.prixJour).toLocaleString("fr-FR")} €/jour` : ""}
          </p>
          {a.ville && <span className="text-[10px] text-[#9CA3AF] flex items-center gap-0.5"><MapPin size={8} className="text-red-500" />{a.ville}</span>}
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
    <Link to="/vendre" className="shrink-0 w-[200px] md:w-[240px] lg:w-[260px] 2xl:w-[280px] rounded-xl bg-white border border-dashed border-[#D4AF37]/50 overflow-hidden hover:shadow-lg transition group">
      <div className="relative h-[130px] md:h-[150px] lg:h-[170px] bg-gradient-to-br from-[#1f2937] to-[#0b1220] flex items-center justify-center overflow-hidden">
        <Car size={56} className="text-white/15" />
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center select-none text-[24px] font-black uppercase tracking-widest text-white/10 -rotate-12">DÉMO</span>
        <span className="absolute top-2 left-2 rounded-sm bg-[#D4AF37] px-2 py-0.5 text-[8px] font-extrabold text-white uppercase tracking-wide">DEMO / TEST</span>
        <span className="absolute bottom-0 inset-x-0 bg-black/55 px-2 py-1.5 text-center text-[9px] font-semibold leading-tight text-white">{cta}</span>
      </div>
      <div className="p-3">
        <h3 className="text-sm font-bold text-[#111] truncate">{a.titre}</h3>
        <div className="mt-1 flex flex-wrap gap-x-2 text-[10px] text-[#6B7280]">
          <span>{a.annee}</span>
          <span>· {a.km.toLocaleString("fr-FR")} km</span>
          <span>· {a.energie}</span>
        </div>
        <div className="mt-2 flex items-end justify-between">
          <p className="text-base font-black text-[#111]">{a.prix.toLocaleString("fr-FR")} €</p>
          <span className="text-[10px] text-[#9CA3AF] flex items-center gap-0.5"><MapPin size={8} className="text-red-500" />{a.ville}</span>
        </div>
        <p className="mt-1 text-[9px] font-semibold text-[#D4AF37] group-hover:underline">Exemple — cliquez pour déposer votre annonce</p>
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
      <p className="mt-1 text-center text-[11px] text-[#9CA3AF]">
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
    key: "reparer", label: "Réparer", to: "/garage",
    cols: [{ links: [
      { label: "Garage & Réparation", to: "/garage" },
      { label: "Contrôle technique", to: "/garage/controle-technique" },
      { label: "Carrosserie / Peinture", to: "/garage/carrosserie-garage" },
      { label: "Dépannage 24h/24", to: "/depannage" },
      { label: "Pièces auto", to: "/pieces" },
      { label: "Carte grise", to: "/carte-grise" },
      { label: "Historique (VIN)", to: "/historique" },
      { label: "Livraison", to: "/livraison" },
      { label: "Livraison véhicules & camions", to: "/livraison-vehicule" },
    ] }],
    promo: { title: "Trouvez un garage vérifié", sub: "Devis en ligne près de chez vous", cta: "Trouver", to: "/garage" },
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
        { label: "Garage & Réparation", to: "/garage" },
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

  /* Carrousel vidéos services — rotation automatique toutes les 4 secondes */
  const [svcVidIdx, setSvcVidIdx] = useState(0);
  const svcVideoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  useEffect(() => {
    svcVideoRefs.current.forEach((v, i) => {
      if (!v) return;
      if (i === svcVidIdx) { v.currentTime = 0; v.play().catch(() => {}); }
      else { v.pause(); }
    });
  }, [svcVidIdx]);
  useEffect(() => {
    const t = setInterval(() => setSvcVidIdx((p) => (p + 1) % HOME_SERVICE_VIDEOS.length), 4000);
    return () => clearInterval(t);
  }, []);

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
    navigate(`/acheter?${paramsRecherche().toString()}`);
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
  const { country } = useCurrency();
  const pays = country ?? undefined;
  const { data: officielles } = trpc.annonces.list.useQuery({ categorieAnnonce: "officielle", pays, limit: 10 });
  const { data: boostees } = trpc.annonces.list.useQuery({ boosted: true, pays, limit: 10 });
  const { data: premium } = trpc.annonces.list.useQuery({ selectionMka: true, pays, limit: 10 });
  const { data: recentes } = trpc.annonces.list.useQuery({ type: "vente", pays, limit: 10 });
  const { data: locations } = trpc.annonces.list.useQuery({ type: "location", pays, limit: 10 });
  const { data: particuliers } = trpc.annonces.list.useQuery({ categorieAnnonce: "particulier", type: "vente", pays, limit: 10 });
  const { data: professionnelles } = trpc.annonces.list.useQuery({ categorieAnnonce: "professionnelle", pays, limit: 10 });
  const { data: motos } = trpc.annonces.list.useQuery({ famille: "moto", pays, limit: 10 });
  const { data: reseauxData } = trpc.visibilityOs.reseauxPublics.useQuery(undefined, { staleTime: 300_000 });
  const reseaux = reseauxData ?? [];

  const realOfficielles = (officielles?.items ?? []).map((a: any) => ({ ...a, badge: "MKA.P-MS OFFICIEL" }));
  const realBoostees = (boostees?.items ?? []).map((a: any) => ({ ...a, badge: "ELITE", type: "BOOSTÉ" }));
  const realPremium = (premium?.items ?? []).map((a: any) => ({ ...a, badge: "PREMIUM" }));
  const realPro = (professionnelles?.items ?? []).map((a: any) => ({ ...a, badge: "PRO" }));
  const realProches = (recentes?.items ?? []).map((a: any) => ({ ...a, distance: `${Math.floor(Math.random() * 20 + 1)} km` }));
  const realLocations = (locations?.items ?? []).map((a: any) => ({ ...a, prixJour: a.prixJour || Math.round(Number(a.prix) / 30) }));
  const realParticuliers = (particuliers?.items ?? []).map((a: any) => ({ ...a, badge: "PARTICULIER" }));
  const realMotos = (motos?.items ?? []).map((a: any) => ({ ...a, badge: "MOTO" }));

  return (
    <div className="bg-[#F5F3EF] min-h-screen">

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
              <p className="text-[9px] uppercase tracking-wide opacity-80">PUBLICITÉS SPONSORISÉES</p>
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
                { icon: Wrench, label: "RÉPARER", sub: "Mon véhicule", to: "/garage", iconClass: "text-orange-600", iconBg: "bg-orange-50", iconBorder: "border-orange-200", hoverBorder: "hover:border-orange-300" },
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
                  <span className="text-[7px] md:text-[10px] text-[#6B7280] truncate max-w-full">{a.sub}</span>
                </Link>
              ))}
            </div>
          </section>


          {/* ═══════════════════════════════════════════════════════════════
              SECTION 3B — BARRE DE RECHERCHE UNIVERSELLE
              ═══════════════════════════════════════════════════════════════ */}
          <section className="bg-white px-4 py-3 border-t border-[#F3F4F6]">
            <div className="max-w-2xl lg:max-w-none mx-auto">
              <div
                onClick={() => navigate("/recherche-universelle")}
                className="flex items-center gap-2 rounded-xl border-2 border-[#D4AF37]/30 bg-[#F5F3EF] px-4 py-3 cursor-pointer hover:border-[#D4AF37] hover:shadow-md transition"
              >
                <Search size={16} className="text-[#D4AF37] shrink-0" />
                <span className="text-sm text-slate-400 flex-1">Vehicule, garage, piece, service, aide...</span>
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
            <div className="max-w-3xl lg:max-w-none mx-auto rounded-2xl border border-[#D4AF37]/20 bg-gradient-to-br from-[#FAFAF8] to-white p-4 xl:p-6 shadow-md">
              {/* En-tête cliquable — ouvre et ferme les filtres ET les boutons */}
              <button
                type="button"
                onClick={() => setRechercheOuverte((o) => !o)}
                aria-expanded={rechercheOuverte}
                className="w-full text-left"
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#D4AF37]/10">
                      <Search size={15} className="text-[#D4AF37]" />
                    </div>
                    <h2 className="text-sm font-extrabold text-[#111] tracking-tight">Rechercher un véhicule</h2>
                  </div>
                  <span className="flex items-center gap-2">
                    <span className="text-[9px] font-bold text-[#D4AF37] uppercase tracking-wider border border-[#D4AF37]/30 rounded-full px-2 py-0.5">Mondial</span>
                    {rechercheOuverte ? <ChevronUp size={16} className="text-[#D4AF37]" /> : <ChevronDown size={16} className="text-[#D4AF37]" />}
                  </span>
                </div>
                <p className="text-[10px] text-[#9CA3AF] pl-10">
                  {rechercheOuverte
                    ? "Voitures · Motos · Utilitaires · Partout dans le monde"
                    : "Appuyez pour ouvrir les filtres — marque, modèle, année, kilométrage, prix…"}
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
                  {/* Boutons Rechercher et Simuler — fermés avec les filtres */}
                  <div className="flex gap-2">
                    <button onClick={doSearch} className="flex-1 rounded-xl bg-[#111] px-5 py-3 text-sm font-bold text-white hover:bg-[#333] active:scale-[0.98] transition flex items-center justify-center gap-2 shadow-sm">
                      <Search size={15} /> Rechercher
                    </button>
                    <button onClick={() => navigate("/acheter/estimation")} className="flex-1 rounded-xl bg-[#D4AF37] px-5 py-3 text-sm font-bold text-white hover:bg-[#c9a430] active:scale-[0.98] transition flex items-center justify-center gap-2 shadow-sm">
                      <Star size={15} /> Simuler / Estimer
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
              <Link to="/acheter?categorieAnnonce=officielle" className="text-[10px] font-semibold text-[#6B7280] hover:text-[#D4AF37] flex items-center gap-0.5">Voir tout <ArrowRight size={10} className="text-red-500" /></Link>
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
                <h2 className="text-sm font-black text-[#111]">Nos univers</h2>
              </div>
              <span className="text-[9px] text-[#6B7280] uppercase tracking-wide">Appuyez pour explorer</span>
            </div>
            <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide scroll-smooth">
              {HOME_SERVICE_VIDEOS.map((sv, i) => (
                <Link
                  key={i}
                  to={sv.to}
                  className="shrink-0 relative rounded-2xl overflow-hidden cursor-pointer group"
                  style={{ width: 140, height: 200 }}
                  onMouseEnter={() => setSvcVidIdx(i)}
                  onTouchStart={() => setSvcVidIdx(i)}
                >
                  <video
                    ref={(el) => { svcVideoRefs.current[i] = el; }}
                    src={sv.src}
                    muted
                    playsInline
                    loop
                    preload="auto"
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
                    <p className="text-[9px] text-white/60 mt-0.5">{sv.sub}</p>
                    <div className="mt-1.5 flex items-center gap-1">
                      <Play size={8} className="text-[#D4AF37]" />
                      <span className="text-[8px] text-[#D4AF37] font-semibold">Explorer</span>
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
              <Link to="/acheter?categorieAnnonce=professionnelle" className="text-[10px] font-semibold text-[#6B7280] hover:text-[#D4AF37] flex items-center gap-0.5">Voir tout <ArrowRight size={10} className="text-red-500" /></Link>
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
                <h2 className="text-sm md:text-base font-bold text-[#111]">VÉHICULES AUTOUR DE VOUS</h2>
              </div>
              <Link to="/recherche" className="text-[10px] font-semibold text-[#6B7280] hover:text-[#D4AF37] flex items-center gap-0.5">Voir tout <ArrowRight size={10} className="text-red-500" /></Link>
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
                  const pj = a.prixJour || Math.round(Number(a.prix || 0) / 30);
                  return (
                    <Link key={a.id} to={getAnnonceUrl(a.id, a.categorieAnnonce, a.vendeurType)} className="shrink-0 w-[200px] md:w-[240px] lg:w-[260px] 2xl:w-[280px] rounded-xl bg-white border border-[#E5E7EB] overflow-hidden hover:shadow-lg transition group">
                      <div className="relative h-[130px] md:h-[150px] lg:h-[170px]">
                        <img src={imgSrc} alt={a.titre} className="w-full h-full object-cover" loading="lazy" onError={(e) => { (e.target as HTMLImageElement).src = "https://images.unsplash.com/photo-1494976388531-d1058494cdd8?w=400&h=280&fit=crop"; }} />
                        <span className={`absolute top-2 left-2 rounded-sm px-2 py-0.5 text-[8px] font-extrabold text-white uppercase ${locType === "VTC" ? "bg-[#111] border border-[#D4AF37]" : locType === "Pro" ? "bg-blue-800" : locType === "Taxi" ? "bg-yellow-600" : "bg-[#D4AF37]"}`}>{pj} €/jour</span>
                        <span className="absolute top-2 right-2 rounded-sm bg-white/90 px-1.5 py-0.5 text-[8px] font-bold text-[#111]">{locType}</span>
                      </div>
                      <div className="p-3">
                        <h3 className="text-sm font-bold text-[#111] truncate">{a.titre}</h3>
                        <div className="mt-1 flex gap-2 text-[10px] text-[#6B7280]">
                          <span>{a.carburant || a.energie || ""}</span>
                          <span>· {a.annee || ""}</span>
                        </div>
                        <div className="mt-2 flex items-center justify-between">
                          <p className="text-base font-black text-[#D4AF37]">{pj} €<span className="text-[10px] font-normal text-[#6B7280]">/jour</span></p>
                          <span className="text-[10px] text-[#9CA3AF] flex items-center gap-0.5"><MapPin size={8} className="text-red-500" />{a.ville}</span>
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
              <Link to="/acheter?categorieAnnonce=particulier" className="text-[10px] font-semibold text-[#6B7280] hover:text-[#D4AF37] flex items-center gap-0.5">Voir tout <ArrowRight size={10} className="text-red-500" /></Link>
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
              <Link to="/acheter?famille=moto" className="text-[10px] font-semibold text-[#6B7280] hover:text-[#D4AF37] flex items-center gap-0.5">Voir tout <ArrowRight size={10} className="text-red-500" /></Link>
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
            <h2 className="text-base md:text-lg font-black text-[#111] text-center uppercase mb-1">Nos Services</h2>
            <p className="text-[10px] md:text-xs text-[#6B7280] text-center mb-4">MKA.P-MS — L'écosystème automobile complet</p>
            <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 max-w-4xl lg:max-w-none mx-auto">
              {[
                { icon: Car, label: "Achat / Vente", desc: "Véhicules neufs et d'occasion", to: "/acheter", color: "text-[#D4AF37]" },
                { icon: KeyRound, label: "Location", desc: "Particulier, Pro, VTC & Taxi", to: "/louer", color: "text-blue-600" },
                { icon: Wrench, label: "Garage", desc: "Réparation et entretien", to: "/garage", color: "text-orange-600" },
                { icon: Truck, label: "Dépannage", desc: "Assistance 24h/24 7j/7", to: "/depannage", color: "text-red-600" },
                { icon: ShieldCheck, label: "Contrôle Technique", desc: "Prise en charge et suivi", to: "/garage/controle-technique", color: "text-green-600" },
                { icon: FileText, label: "Carte Grise", desc: "Démarches administratives", to: "/demarches", color: "text-purple-600" },
                { icon: Package, label: "Livraison", desc: "Partout en France et à l'international", to: "/livraison", color: "text-[#D4AF37]" },
                { icon: Truck, label: "Livraison véhicules", desc: "Voitures, camions, engins — devis réel", to: "/livraison-vehicule", color: "text-blue-700" },
                { icon: CreditCard, label: "Finance+", desc: "LOA, crédit, paiement jusqu'à 10x", to: "/finance", color: "text-emerald-600" },
                { icon: History, label: "Historique Véhicule", desc: "Rapports officiels & Analyse Intelligence", to: "/historique", color: "text-indigo-600" },
                { icon: Cog, label: "Pièces Auto", desc: "Pièces d'origine au meilleur prix", to: "/pieces", color: "text-gray-700" },
                { icon: Shield, label: "Assurance", desc: "Assurance auto compétitive", to: "/demarches", color: "text-sky-600" },
                { icon: BadgeCheck, label: "VTC / Taxi", desc: "Solutions professionnelles VTC & Taxi", to: "/louer/vtc-taxi", color: "text-[#111]" },
              ].map((s) => (
                <Link key={s.label} to={s.to} className="flex flex-col items-center text-center rounded-xl bg-white border border-[#E5E7EB] p-3 hover:border-[#D4AF37] hover:shadow-md transition group">
                  <div className="flex h-10 w-10 md:h-12 md:w-12 items-center justify-center rounded-full bg-[#F5F3EF] group-hover:bg-[#D4AF37]/10 transition">
                    <s.icon size={20} className={s.color} />
                  </div>
                  <h3 className="mt-2 text-[10px] md:text-xs font-bold text-[#111]">{s.label}</h3>
                  <p className="mt-0.5 text-[8px] md:text-[9px] text-[#6B7280] leading-tight">{s.desc}</p>
                </Link>
              ))}
            </div>
          </section>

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
            <h2 className="text-base md:text-lg font-black text-[#111] text-center uppercase mb-1">Vous êtes professionnel ?</h2>
            <p className="text-[10px] md:text-xs text-[#6B7280] text-center mb-4">Rejoignez MKA.P-MS et développez votre activité automobile</p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 max-w-3xl lg:max-w-none mx-auto">
              {[
                { icon: Wrench, label: "Garages", desc: "Gérez vos ateliers et devis", to: "/espace-pro" },
                { icon: Car, label: "Marchands", desc: "Vendez vos véhicules", to: "/espace-pro" },
                { icon: KeyRound, label: "Loueurs", desc: "Gérez votre flotte", to: "/espace-pro" },
                { icon: Truck, label: "Dépanneurs", desc: "Recevez des interventions", to: "/espace-pro" },
                { icon: ShieldCheck, label: "Contrôleurs techniques", desc: "Prises en charge en ligne", to: "/espace-pro" },
                { icon: BadgeCheck, label: "Sociétés VTC & Taxi", desc: "Location VTC & Taxi", to: "/espace-pro" },
                { icon: Package, label: "Transporteurs", desc: "Livraison et logistique", to: "/espace-pro" },
                { icon: Receipt, label: "Démarches administratives", desc: "Carte grise, déclarations", to: "/espace-pro" },
              ].map((p) => (
                <Link key={p.label} to={p.to} className="flex items-center gap-3 rounded-xl bg-[#F5F3EF] border border-[#E5E7EB] p-3 hover:border-[#D4AF37] hover:shadow-sm transition">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#D4AF37]/10">
                    <p.icon size={18} className="text-[#D4AF37]" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-[#111]">{p.label}</h3>
                    <p className="text-[9px] text-[#6B7280]">{p.desc}</p>
                  </div>
                </Link>
              ))}
            </div>
            <div className="mt-4 text-center">
              <SmartLink redirKey="bouton_devenir_partenaire" fallback="/espace-pro" className="inline-block rounded-full bg-[#D4AF37] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#c9a430] transition">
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

          {/* ═══════════════════════════════════════════════════════════════
              BANDE DE GARANTIES — DESKTOP UNIQUEMENT (conforme à la maquette)
              ═══════════════════════════════════════════════════════════════ */}
          <section className="hidden lg:block bg-[#F5F3EF] border-t border-[#E5E7EB]">
            <div className="mx-auto max-w-[1680px] px-8 py-6 grid grid-cols-5 gap-6">
              {[
                { icon: Lock, t: "Paiement sécurisé", s: "Transactions 100% protégées" },
                { icon: ThumbsUp, t: "Satisfait ou remboursé", s: "Jusqu'à 14 jours" },
                { icon: Headphones, t: "Support client 7J/7", s: "Toujours à votre écoute" },
                { icon: ShieldCheck, t: "Garantie incluse", s: "Jusqu'à 60 mois offerte" },
                { icon: BadgeCheck, t: "Professionnels certifiés", s: "Partenaires de confiance" },
              ].map((g) => (
                <div key={g.t} className="flex items-center gap-3">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white border border-[#D4AF37]/30">
                    <g.icon size={18} className="text-[#D4AF37]" />
                  </div>
                  <div>
                    <p className="text-[13px] font-bold text-[#111] leading-tight">{g.t}</p>
                    <p className="text-[11px] text-[#6B7280] leading-tight">{g.s}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════════════════
              FOOTER PREMIUM — DESKTOP UNIQUEMENT (conforme à la maquette validée)
              ═══════════════════════════════════════════════════════════════ */}
          <footer className="hidden lg:block bg-[#111] text-white">
            <div className="mx-auto max-w-[1680px] px-8 py-12">
              <div className="grid grid-cols-12 gap-8">
                {/* Marque + slogan + réseaux sociaux */}
                <div className="col-span-4">
                  <div className="mb-3">
                    <Logo variant="closed" size={44} withWordmark />
                  </div>
                  <p className="text-[12px] uppercase tracking-wider text-[#D4AF37] font-bold">La marketplace automobile de confiance</p>
                  <p className="mt-2 text-[13px] text-white/60 leading-relaxed max-w-sm">
                    Achetez, vendez, louez, réparez et entretenez votre véhicule en toute confiance, partout, à tout moment.
                  </p>
                  {reseaux.length > 0 && (
                    <div className="mt-4 flex gap-2.5">
                      {reseaux.map((r) => {
                        const Ic = ICONE_RESEAU[r.connector] ?? Facebook;
                        return (
                          <a
                            key={r.channelKey}
                            href={r.url}
                            target="_blank"
                            rel="noreferrer noopener"
                            aria-label={r.label}
                            className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-white/70 hover:bg-[#D4AF37] hover:text-white transition"
                          >
                            <Ic size={16} />
                          </a>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Explorer */}
                <div className="col-span-2">
                  <p className="text-[11px] uppercase tracking-wider text-[#D4AF37] font-bold mb-3">Explorer</p>
                  {[
                    { label: "Acheter", to: "/acheter" },
                    { label: "Vendre", to: "/vendre" },
                    { label: "Louer", to: "/louer" },
                    { label: "Réparer / Garage", to: "/garage" },
                    { label: "Finance+", to: "/finance" },
                    { label: "Services", to: "/demarches" },
                  ].map((l) => (
                    <Link key={l.label} to={l.to} className="block text-[13px] text-white/60 hover:text-white py-1">{l.label}</Link>
                  ))}
                </div>

                {/* Aide & support */}
                <div className="col-span-2">
                  <p className="text-[11px] uppercase tracking-wider text-[#D4AF37] font-bold mb-3">Aide &amp; Support</p>
                  {[
                    { label: "Centre d'aide", to: "/aide" },
                    { label: "FAQ", to: "/aide" },
                    { label: "Contact", to: "/aide" },
                    { label: "Conditions générales", to: "/aide" },
                    { label: "Politique de confidentialité", to: "/aide" },
                  ].map((l) => (
                    <Link key={l.label} to={l.to} className="block text-[13px] text-white/60 hover:text-white py-1">{l.label}</Link>
                  ))}
                </div>

                {/* Compte */}
                <div className="col-span-2">
                  <p className="text-[11px] uppercase tracking-wider text-[#D4AF37] font-bold mb-3">Compte</p>
                  {[
                    { label: "Mon compte", to: "/compte" },
                    { label: "Mes annonces", to: "/compte" },
                    { label: "Mes réservations", to: "/compte" },
                    { label: "Mes paiements", to: "/compte" },
                    { label: "Mes favoris", to: "/favoris" },
                  ].map((l) => (
                    <Link key={l.label} to={l.to} className="block text-[13px] text-white/60 hover:text-white py-1">{l.label}</Link>
                  ))}
                </div>

                {/* Téléchargez l'application */}
                <div className="col-span-2">
                  <p className="text-[11px] uppercase tracking-wider text-[#D4AF37] font-bold mb-3">Téléchargez l'application</p>
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2 cursor-pointer hover:bg-white/20 transition">
                      <Play size={16} className="text-white/70" />
                      <div>
                        <p className="text-[8px] text-white/50 uppercase">Disponible sur</p>
                        <p className="text-[13px] font-bold">App Store</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2 cursor-pointer hover:bg-white/20 transition">
                      <Play size={16} className="text-white/70" />
                      <div>
                        <p className="text-[8px] text-white/50 uppercase">Disponible sur</p>
                        <p className="text-[13px] font-bold">Google Play</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <QrCode size={40} className="text-white/70" />
                      <p className="text-[10px] text-white/40 leading-tight">Scannez pour<br/>télécharger l'app</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Newsletter */}
              <div className="mt-10 rounded-2xl bg-white/[0.04] border border-white/10 px-6 py-5 flex items-center justify-between gap-6">
                <div>
                  <p className="text-[14px] font-bold text-white">Restez informé</p>
                  <p className="text-[12px] text-white/50">Recevez nos meilleures offres et nouveautés</p>
                </div>
                <div className="w-full max-w-md">
                  <NewsletterForm
                    source="footer_desktop"
                    inputClassName="flex-1 rounded-lg bg-white/10 border border-white/20 px-4 py-2.5 text-[13px] text-white placeholder-white/40 outline-none focus:border-[#D4AF37]"
                    buttonClassName="rounded-lg bg-[#D4AF37] px-5 py-2.5 text-[13px] font-bold text-white hover:bg-[#c9a430] transition disabled:opacity-60"
                  />
                </div>
              </div>

              {/* Bande des pays */}
              <div className="mt-8 pt-6 border-t border-white/10 flex flex-wrap items-center gap-x-5 gap-y-2">
                {[
                  { f: "🇫🇷", n: "France" }, { f: "🇧🇪", n: "Belgique" }, { f: "🇨🇭", n: "Suisse" },
                  { f: "🇲🇦", n: "Maroc" }, { f: "🇩🇿", n: "Algérie" }, { f: "🇨🇦", n: "Canada" },
                  { f: "🇸🇳", n: "Sénégal" }, { f: "🇨🇮", n: "Côte d'Ivoire" }, { f: "🇨🇲", n: "Cameroun" },
                ].map((c) => (
                  <span key={c.n} className="flex items-center gap-1.5 text-[12px] text-white/60">
                    <span className="text-base leading-none">{c.f}</span> {c.n}
                  </span>
                ))}
                <Link to="/international/multi-pays" className="flex items-center gap-1.5 text-[12px] font-semibold text-[#D4AF37] hover:underline">
                  <Globe size={14} /> Tous les pays
                </Link>
              </div>

              {/* Copyright */}
              <div className="mt-6 flex items-center justify-between text-[11px] text-white/40">
                <p>La plateforme s'adapte automatiquement à votre pays, langue et devise.</p>
                <p>© {new Date().getFullYear()} MKA.P-MS — Tous droits réservés.</p>
              </div>
            </div>
          </footer>

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 16 — FOOTER MOBILE/TABLETTE (inchangé)
              ═══════════════════════════════════════════════════════════════ */}
          <footer className="lg:hidden bg-[#111] text-white">
            <div className="max-w-5xl xl:max-w-7xl 2xl:max-w-[1500px] mx-auto px-4 py-8 md:py-12">
              <div className="grid grid-cols-2 md:grid-cols-5 gap-6">
                {/* Newsletter */}
                <div className="col-span-2 md:col-span-1">
                  <p className="text-[10px] uppercase tracking-wider text-[#D4AF37] font-bold">RESTEZ INFORMÉ</p>
                  <p className="text-xs text-white/60 mt-1">Recevez nos meilleures offres</p>
                  <div className="mt-2">
                    <NewsletterForm
                      source="footer_mobile"
                      placeholder="Votre email"
                      inputClassName="flex-1 rounded-lg bg-white/10 border border-white/20 px-3 py-2 text-xs text-white placeholder-white/40 outline-none"
                      buttonClassName="rounded-lg bg-[#D4AF37] px-3 py-2 text-xs font-bold text-white disabled:opacity-60"
                    />
                  </div>
                </div>
                {/* Logo — Version FERMÉE (Version 1 – Terre / Unité) : bloc interne du footer */}
                <div>
                  <img src="/logo-closed.png" alt="MKA.P-MS" className="h-10 w-auto mb-1" draggable={false} />
                  <p className="text-[9px] text-white/50 uppercase tracking-wider mt-0.5">LA MARKETPLACE AUTOMOBILE</p>
                  {reseaux.length > 0 && (
                    <div className="flex gap-2 mt-3">
                      {reseaux.map((r) => {
                        const Ic = ICONE_RESEAU[r.connector] ?? Facebook;
                        return (
                          <a
                            key={r.channelKey}
                            href={r.url}
                            target="_blank"
                            rel="noreferrer noopener"
                            aria-label={r.label}
                            className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white/60 hover:bg-[#D4AF37]/20 hover:text-white transition"
                          >
                            <Ic size={14} />
                          </a>
                        );
                      })}
                    </div>
                  )}
                </div>
                {/* Explorer */}
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-[#D4AF37] font-bold mb-2">EXPLORER</p>
                  {[
                    { label: "Acheter", to: "/acheter" },
                    { label: "Vendre", to: "/vendre" },
                    { label: "Louer", to: "/louer" },
                    { label: "Réparer / Garage", to: "/garage" },
                    { label: "Finance+", to: "/finance" },
                    { label: "Services", to: "/demarches" },
                  ].map((l) => (
                    <Link key={l.label} to={l.to} className="block text-xs text-white/60 hover:text-white py-0.5">{l.label}</Link>
                  ))}
                </div>
                {/* Aide */}
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-[#D4AF37] font-bold mb-2">AIDE & SUPPORT</p>
                  {[
                    { label: "Centre d'aide", to: "/aide" },
                    { label: "Contact", to: "/aide" },
                    { label: "Conditions générales", to: "/aide" },
                    { label: "Politique de confidentialité", to: "/aide" },
                  ].map((l) => (
                    <Link key={l.label} to={l.to} className="block text-xs text-white/60 hover:text-white py-0.5">{l.label}</Link>
                  ))}
                </div>
                {/* App */}
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-[#D4AF37] font-bold mb-2">TÉLÉCHARGEZ L'APPLICATION</p>
                  <div className="space-y-2">
                    <div className="rounded-lg bg-white/10 px-3 py-2 text-xs text-white/80 cursor-pointer hover:bg-white/20 transition">
                      <p className="text-[8px] text-white/50">Disponible sur</p>
                      <p className="font-bold">App Store</p>
                    </div>
                    <div className="rounded-lg bg-white/10 px-3 py-2 text-xs text-white/80 cursor-pointer hover:bg-white/20 transition">
                      <p className="text-[8px] text-white/50">DISPONIBLE SUR</p>
                      <p className="font-bold">Google Play</p>
                    </div>
                  </div>
                </div>
              </div>
              <div className="mt-8 pt-4 border-t border-white/10 text-center">
                <p className="text-[10px] text-white/40">© {new Date().getFullYear()} MKA.P-MS — Tous droits réservés.</p>
              </div>
            </div>
          </footer>

        </main>

        {/* ── PUB DROITE (desktop seulement) ── */}
        <aside className="hidden xl:flex flex-col gap-4 w-[160px] shrink-0 pt-4 pr-2 sticky top-20 self-start h-fit">
          {ADS_RIGHT.map((ad, i) => (
            <Link key={i} to={ad.to} className={`${ad.color} rounded-xl p-3 text-white text-center hover:opacity-90 transition`}>
              <p className="text-[9px] uppercase tracking-wide opacity-80">PUBLICITÉS SPONSORISÉES</p>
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
