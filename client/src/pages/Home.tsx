import { publishMainHomeMotion } from "../lib/mainHomeMotion";
import { isMainInstalledPresentation } from "../lib/appVariant";
import { MarketCityField } from "../components/MarketCityField";
import { DestinationFirstVisit } from "../components/DestinationFirstVisit";
import {PublicPartnerInvitation,PARTNER_APPLICATION} from "../components/PublicPartnerInvitation";
import {useNavigationTranslation} from "../lib/interfaceLanguage";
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
  BookOpen, Cog, Play, Pause, Bell, MessageSquare, Wallet, User,
  QrCode, RefreshCw, ThumbsUp, Home as HomeIcon,
  SlidersHorizontal, ChevronUp, ShoppingBag, X, HandCoins, KeySquare, Store, WrenchIcon
} from "lucide-react";
import { trpc } from "../lib/trpc";
import { SmartLink } from "../lib/redirect";
import { isPublicMenuTarget, isExactAccountEntry } from "../lib/publicMenu";
import MicroVocal from "../components/MicroVocal";
import BoutonIntelligences from "../components/BoutonIntelligences";
import { ALL_BRANDS_AUTO, getModelsForBrand } from "../lib/vehicleData";
import { useAuth } from "../lib/auth";
import { estNavigateurAccueilOrdinaire } from "../lib/native";
import { getMarketplaceAnnonceUrl } from "../lib/annonceUrl";
import { useCurrency } from "../lib/currency";
import HeaderBrandLogo from "../components/HeaderBrandLogo";
import DomainSelector from "../components/DomainSelector";
import { CurrencySelect, NotificationsBell } from "../components/Layout";
import MarketplaceFooter from "../components/MarketplaceFooter";
import HomeAdScreen from "../components/HomeAdScreen";
import { approximateHomePosition, homeDistanceKm, type HomeProximity } from "@shared/home-proximity";
import { lirePosition } from "../lib/position";
import { WORLD_COUNTRIES, countryName } from "@shared/countries";
import { PARTNER_JOURNEYS } from "@shared/partner-journeys";
import { SHOP_PUBLIC_ENTRY } from "@shared/legacy-public-entries";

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

/* ── CARROUSEL PRINCIPAL VIDÉO ── */
const HOME_HERO_VIDEOS = [
  { src: "/videos/home/home_acheter.mp4", label: "Acheter un véhicule", to: "/acheter" },
  { src: "/videos/home/home_vendre.mp4", label: "Vendre mon véhicule", to: "/vendre" },
  { src: "/videos/home/home_louer.mp4", label: "Trouver une location", to: "/louer" },
  { src: "/videos/home/home_reparer.mp4", label: "Réparation et entretien", to: "/garages" },
  { src: "/videos/home/home_finance.mp4", label: "Découvrir Finance+", to: "/finance" },
  { src: "/videos/home/home_services.mp4", label: "Tous les services", to: "/services" },
];

/* ── VIDÉOS SERVICES PAGE D'ACCUEIL ── */
const HOME_SERVICE_VIDEOS = [
  { src: "/videos/home/home_acheter.mp4", label: "Acheter", sub: "Un véhicule", to: "/acheter", icon: "🚗" },
  { src: "/videos/home/home_vendre.mp4", label: "Vendre", sub: "Mon véhicule", to: "/vendre", icon: "🏷️" },
  { src: "/videos/home/home_louer.mp4", label: "Louer", sub: "Un véhicule", to: "/louer", icon: "🔑" },
  { src: "/videos/home/home_reparer.mp4", label: "Réparer", sub: "Mon véhicule", to: "/garages", icon: "🔧" },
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
  { title: "VTC & taxis", sub: "Location de véhicules taxi et VTC", photo: "/categories/cover_vtc_taxi.jpg", to: "/louer/vtc-taxi", tone: "mka-tone-indigo" },
];
const HOME_SERVICE_DISCOVERY = [
  { title: "Atelier & entretien", sub: "Trouver un professionnel", photo: "/b2b-pro/garage.webp", to: "/garages", tone: "mka-tone-blue" },
  { title: "Pièces pour votre véhicule", sub: "Moteur, freinage, accessoires", photo: "/b2b-pro/frein.webp", to: "/pieces", tone: "mka-tone-teal" },
  { title: "Transport international", sub: "Acheminer un véhicule", photo: "/b2b-pro/port.webp", to: "/livraison-vehicule", tone: "mka-tone-amber" },
  { title: "Contrôle technique", sub: "Trouver un centre", photo: "/b2b-pro/controle.webp", to: "/garage/controle-technique", tone: "mka-tone-indigo" },
  { title: "Estimation automobile", sub: "Évaluez votre véhicule", photo: "/categories/cover_mkapms.jpg", to: "/acheter/estimation", tone: "mka-tone-rust" },
];

function HomeDiscovery({ title, items, testId, allTo, vitrineWeb }: {title: string; items: typeof HOME_DISCOVERY; testId: string; allTo: string; vitrineWeb: boolean}) {
  return <section className="bg-white px-4 py-4">
    <div className={vitrineWeb?"mb-3 flex flex-col items-center justify-center gap-1 text-center":"mb-3 flex items-center justify-between gap-2"}>
      <h2 className="font-black text-base text-[#111]">{title}</h2>
      <Link to={vitrineWeb?allTo:"/univers"} className="shrink-0 text-[11px] font-bold text-[#475569]">Tout explorer <span aria-hidden="true">→</span></Link>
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

/* ── Annonces réelles : présentation neutre, même lien vers la fiche source ── */
type HomeListing = {
  id: number; titre: string; type?: string | null; famille?: string | null;
  categorie?: string | null; categorieAnnonce?: string | null; vendeurType?: string | null;
  segmentLocation?: string | null; photo?: string | null; photoPrincipale?: string | null;
  prix?: string | number | null; prixJour?: string | number | null;
  annee?: number | string | null; kilometrage?: number | string | null;
  carburant?: string | null; ville?: string | null; pays?: string | null; codePostal?: string | null; latitude?: string | number | null; longitude?: string | number | null;
};
function AnnonceCard({ a }: { a: HomeListing }) {
  const { format } = useCurrency();
  const [imageError,setImageError]=useState(false);
  const price = a.type === "location" ? a.prixJour : a.prix;
  const priceAvailable = price != null && Number.isFinite(Number(price)) && Number(price) > 0;
  return <Link to={getMarketplaceAnnonceUrl(a)} className="mka-home-listing shrink-0 rounded-2xl overflow-hidden transition group" data-home-annonce={a.id}>
    <div className="relative mka-home-listing-photo">
      {!imageError && (a.photo || a.photoPrincipale) ? <img src={(a.photo || a.photoPrincipale)!} alt={a.titre} className="w-full h-full object-cover" loading="lazy" onError={()=>setImageError(true)} /> : <div className="grid h-full place-items-center bg-slate-100 text-slate-500"><Car size={32}/><span className="sr-only">Photo non fournie</span></div>}
      {a.type === "location" && <span className="absolute top-2 right-2 rounded-md bg-white/95 px-2 py-1 text-[10px] font-bold text-slate-900">Location</span>}
    </div>
    <div className="p-3">
      <h3 className="text-sm font-bold text-[#111] line-clamp-2 min-h-[2.4em] leading-tight">{a.titre}</h3>
      <div className="mt-1 flex flex-wrap gap-x-2 text-[11px] text-[#475569]">
        {a.annee && <span>{a.annee}</span>}
        {a.kilometrage != null && <span>· {Number(a.kilometrage).toLocaleString("fr-FR")} km</span>}
        {a.carburant && <span>· {a.carburant}</span>}
      </div>
      <p className="mt-2 text-base font-black text-[#111]">{priceAvailable ? format(Number(price)) + (a.type === "location" ? "/jour" : "") : "Sur demande"}</p>
      {(a.ville || a.pays) && <p className="mt-1 flex items-start gap-1 text-[11px] leading-4 text-slate-600"><MapPin size={11} className="mt-0.5 shrink-0 text-[#9A6E19]"/> <span className="min-w-0 break-words">{[a.ville, countryName(a.pays)].filter(Boolean).join(" · ")}</span></p>}
    </div>
  </Link>;
}
type HomeZone = { pays: string; ville: string; codePostal?: string; proximite?:HomeProximity };
const normalizeTown = (s?:string|null) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[\s\p{P}]+/gu," ").trim();
const validCountry = (c?:string|null) => WORLD_COUNTRIES.some(p => p.code === c?.toUpperCase()) ? c!.toUpperCase() : "";
function zoneName(zone:HomeZone) { return [zone.proximite ? `Position approximative · rayon ${zone.proximite.radiusKm} km` : zone.ville, zone.codePostal, countryName(zone.pays)].filter(Boolean).join(" · ") || "Toutes les destinations"; }
function zoneBadgeLabel(zone:HomeZone) { return zone.proximite ? "Autour de moi" : zone.ville || zone.codePostal || "Ville"; }
function homeCatalogueHref(zone:HomeZone, type:"vente"|"location", famille?:"moto"|"auto") {
  const p = new URLSearchParams({resultats:"1",type});
  p.set("pays",zone.pays || "monde");
  if (zone.ville) {p.set("ville",zone.ville);p.set("villeExacte","1");}
  if (zone.codePostal) p.set("codePostal",zone.codePostal);
  if (famille) p.set("famille",famille);
  return `/acheter?${p.toString()}`;
}
function HomeListingRail({ title, listings, zone, type, family, loading, error, onBroaden, testId, vitrineWeb, hideEmpty = false }: {
    title:string; listings: HomeListing[]; zone:HomeZone; type:"vente"|"location"; family?:"moto"|"auto"; loading:boolean; error:boolean; onBroaden:()=>void; testId:string; vitrineWeb:boolean; hideEmpty?:boolean;
  }) {
  if (hideEmpty && !listings.length) return null;
  return <section data-testid={testId} className="px-4 py-4 bg-white border-t border-[#E5E7EB]">
    <div className={vitrineWeb?"mb-3 flex flex-col items-center justify-center gap-1 text-center":"mb-3 flex items-start justify-between gap-2"}>
      <div className="min-w-0"><h2 className="text-base font-bold text-[#111]">{title}</h2><p className="mt-0.5 text-xs text-slate-600">{zoneName(zone)}</p></div>
      <Link to={homeCatalogueHref(zone,type,family)} className="shrink-0 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-bold text-slate-800">{zone.proximite ? "Catalogue complet" : "Catalogue"} <ArrowRight size={12} className="inline"/></Link>
    </div>
    {listings.length > 0 ? <div className="mka-home-listings-grid">{listings.map(a => <AnnonceCard key={a.id} a={a}/>)}</div> :
      <div role="status" className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
        <MapPin className="mt-1 shrink-0 text-slate-600" size={20}/>
        <div className="min-w-0"><p className="text-sm font-bold text-slate-800">{loading ? "Recherche des annonces…" : error ? "Consultation indisponible pour le moment" : zone.proximite ? "Aucune annonce géolocalisée dans ce rayon" : (zone.pays || zone.ville || zone.codePostal) ? "Aucune annonce dans cette zone" : "Aucune annonce disponible actuellement"}</p>
        <p className="mt-1 text-xs leading-5 text-slate-600">{loading ? "La liste se met à jour selon votre sélection." : error ? "Réessayez plus tard, sans afficher de résultats inventés." : zone.proximite ? "Certaines annonces ne disposent que d’une ville ou d’un code postal. Vous pouvez les rechercher manuellement." : (zone.ville || zone.codePostal) ? zone.pays ? "Consultez les annonces du pays entier si vous souhaitez élargir la recherche." : "Retirez le filtre de ville ou secteur pour consulter le catalogue mondial." : zone.pays ? "Choisissez une autre destination ou déposez une annonce." : "Choisissez une destination ou déposez une annonce."}</p>
        {!loading && !error && <div className="mt-2 flex flex-wrap gap-2">{(zone.proximite || zone.pays || zone.ville || zone.codePostal) && <button type="button" onClick={onBroaden} className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-bold text-slate-800">{zone.proximite ? "Recherche manuelle" : (zone.ville || zone.codePostal) && zone.pays ? `Tout le pays : ${countryName(zone.pays)}` : "Toutes les destinations"}</button>}<Link className="rounded-lg bg-[#111827] px-2.5 py-2 text-xs font-bold text-white" to="/vendre">Déposer une annonce</Link></div>}</div>
      </div>}
  </section>;
}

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
    promo: { title: "Vendez plus vite", sub: "Présentez votre véhicule aux acheteurs", cta: "Déposer", to: "/vendre" },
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
  const t=useNavigationTranslation();
  const [openKey, setOpenKey] = useState<string | null>(null);
  const active = HOME_MENUS.find((m) => m.key === openKey) ?? null;

  return (
    <header
      className="mka-home-desktop-header fixed inset-x-0 top-0 z-50 hidden border-b border-[#E5E7EB] bg-white/95 backdrop-blur lg:block"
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
            className="mka-home-header-logo flex shrink-0 flex-col items-center justify-center leading-none"
            aria-label="MKA.P-MS — Accueil"
          >
            <HeaderBrandLogo testPrefix="desktop-header-logo" />
          </Link>

          {/* Droite — pays, devise, actions utilisateur */}
          <div className="flex shrink-0 items-center gap-1.5 xl:gap-2">
            <DomainSelector />
            <CurrencySelect />
            <NotificationsBell contactMode={isMainInstalledPresentation()}/>
            <SmartLink redirKey="bouton_favoris" fallback="/favoris" allowTarget={(target,external)=>isExactAccountEntry("/favoris",target,external)} aria-label="Favoris" className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:text-[#D4AF37]">
              <Heart size={17} />
            </SmartLink>
            <SmartLink redirKey="bouton_messagerie" fallback="/messagerie" allowTarget={(target,external)=>isExactAccountEntry("/messagerie",target,external)} aria-label="Messages" className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:text-[#D4AF37]">
              <MessageSquare size={17} />
            </SmartLink>
            <SmartLink redirKey="bouton_portefeuille" fallback="/compte" allowTarget={(target,external)=>["/compte","/compte?tab=wallet","/wallet"].some(path=>isExactAccountEntry(path,target,external))} aria-label="Portefeuille" className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-2 text-[13px] font-semibold text-slate-700 hover:border-[#D4AF37] hover:text-[#111]">
              <Wallet size={16} /> <span className="hidden xl:inline">{t("Portefeuille")}</span>
            </SmartLink>
            {user && (
              <SmartLink redirKey="bouton_compte" fallback="/compte" allowTarget={(target,external)=>isExactAccountEntry("/compte",target,external)} className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-2 text-[13px] font-semibold text-slate-700 hover:border-[#D4AF37] hover:text-[#111]">
                <User size={16} /> {t("Mon compte")}
              </SmartLink>
            )}
            <SmartLink redirKey="bouton_deposer_annonce" fallback="/vendre" allowTarget={isPublicMenuTarget} className="whitespace-nowrap rounded-lg bg-[#D4AF37] px-3 py-2.5 text-[13px] font-bold text-white shadow-sm hover:bg-[#c9a430]">
              + {t("Déposer une annonce")}
            </SmartLink>
            {!user && (
              <SmartLink redirKey="bouton_connexion" fallback="/connexion" allowTarget={(target,external)=>isExactAccountEntry("/connexion",target,external)} className="whitespace-nowrap rounded-lg bg-[#111] px-3 py-2.5 text-[13px] font-bold text-white shadow-sm hover:bg-black">
                {t("Connexion")}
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
                {t(m.label)}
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
                          {t(l.label)}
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
  // Déterminer la surface une seule fois à l'entrée, sans attendre un effet :
  // pas d'apparition tardive ni de déplacement après installation/plein écran.
  const [vitrineWeb] = useState(estNavigateurAccueilOrdinaire);
  const [mainInstalled] = useState(()=>isMainInstalledPresentation()&&!estNavigateurAccueilOrdinaire());

  /* Carrousel principal vidéo */
  const [heroVidIdx, setHeroVidIdx] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [heroLinkHovered, setHeroLinkHovered] = useState(false);
  const [heroLinkFocused, setHeroLinkFocused] = useState(false);
  const heroLinkEngaged = heroLinkHovered || heroLinkFocused;
  const [heroReducedMotion, setHeroReducedMotion] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [heroVisible, setHeroVisible] = useState(true);
  const [heroConnectionSlow, setHeroConnectionSlow] = useState(false);
  const [heroPlayOverride, setHeroPlayOverride] = useState(false);
  const heroLite = heroConnectionSlow && !heroPlayOverride;
  const heroMotionLabel=heroLite?"Lire le bandeau vidéo":heroPaused?"Reprendre le bandeau vidéo":"Mettre le bandeau vidéo en pause";
  useEffect(()=>{
    if(!mainInstalled||heroReducedMotion)return;
    publishMainHomeMotion({label:heroMotionLabel,toggle:()=>{if(heroLite){setHeroPlayOverride(true);setHeroPaused(false);}else setHeroPaused(v=>!v);}});
    return ()=>publishMainHomeMotion(null);
  },[mainInstalled,heroReducedMotion,heroLite,heroMotionLabel]);
  const heroRef = useRef<HTMLElement>(null);
  const heroVideoRefs = useRef<(HTMLVideoElement | null)[]>([]);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setHeroReducedMotion(motion.matches);
    motion.addEventListener("change", sync);
    return () => motion.removeEventListener("change", sync);
  }, []);
  useEffect(() => {
    // On slow connections or data-saving mode, use the matching real poster.
    // The visitor may still choose to play; no network or device data is saved.
    const connection = (navigator as Navigator & {connection?: EventTarget & {saveData?:boolean;effectiveType?:string}}).connection;
    if (!connection) return;
    const sync = () => setHeroConnectionSlow(!!connection.saveData || ["slow-2g","2g"].includes(connection.effectiveType || ""));
    sync(); connection.addEventListener("change",sync);
    return () => connection.removeEventListener("change",sync);
  }, []);
  useEffect(() => {
    const element = heroRef.current;
    if (!element || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(([entry]) => setHeroVisible(entry.isIntersecting), { threshold: .12 });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (heroPaused || heroReducedMotion || heroLite || !heroVisible || heroLinkEngaged) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setHeroVidIdx(i => (i + 1) % HOME_HERO_VIDEOS.length);
    }, 8000);
    return () => window.clearInterval(timer);
  }, [heroPaused, heroReducedMotion, heroLite, heroVisible, heroLinkEngaged]);
  useEffect(() => {
    const current = heroVideoRefs.current[heroVidIdx];
    if (current) { try { current.currentTime = 0; } catch {} }
  }, [heroVidIdx]);
  useEffect(() => {
    const sync = () => heroVideoRefs.current.forEach((v, i) => {
      if (!v) return;
      if (i === heroVidIdx && !heroPaused && !heroReducedMotion && !heroLite && heroVisible && !document.hidden) v.play().catch(() => {});
      else v.pause();
    });
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [heroVidIdx, heroPaused, heroReducedMotion, heroLite, heroVisible]);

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

  // La locale du navigateur est une préférence linguistique, pas une position.
  // Seul un pays choisi explicitement est appliqué ; le profil n’impose aucune destination.
  // La ville est choisie dans ce panneau, le GPS nécessite une permission acquise ou un clic.
  const { country, selectedCountry, setCountry } = useCurrency();
  const comptePays = validCountry(user?.country);
  const compteVille = (user?.city || "").trim();
  const choisiPays = validCountry(selectedCountry);
  const zoneInitiale: HomeZone = {pays: choisiPays, ville: ""};
  const [zoneManuelle,setZoneManuelle] = useState<HomeZone|null>(null);
  const zone = zoneManuelle ?? zoneInitiale;
  const [zoneOuverte,setZoneOuverte]=useState(false);
  const zoneBadgeRef=useRef<HTMLButtonElement>(null);
  const zonePanelRef=useRef<HTMLDivElement>(null);
  const zoneCloseRef=useRef<HTMLButtonElement>(null);
  const [paysSaisi,setPaysSaisi]=useState(zone.pays);
  const [villeSaisie,setVilleSaisie] = useState(zone.ville);
  const [postalSaisi,setPostalSaisi]=useState(zone.codePostal||"");
  const [locating,setLocating]=useState(false);
  const [gpsMessage,setGpsMessage]=useState("");
  const gpsRequest=useRef(0);
  useEffect(()=>()=>{gpsRequest.current++;},[]);
  const comptePrecedent=useRef(user?.id);
  useEffect(()=>{ if(comptePrecedent.current!==user?.id){comptePrecedent.current=user?.id;gpsRequest.current++;setLocating(false);setGpsMessage("");setZoneManuelle(prev=>prev?.proximite?null:prev);} },[user?.id]);
  const choixPrecedent = useRef(choisiPays);
  useEffect(() => {
    if (choixPrecedent.current !== choisiPays) {
      choixPrecedent.current = choisiPays;
      gpsRequest.current++;setLocating(false);setGpsMessage("");
      setZoneManuelle(prev => prev?.pays === choisiPays ? prev : null);
    }
  },[choisiPays]);
  useEffect(()=>{setPaysSaisi(zone.pays);setVilleSaisie(zone.ville);setPostalSaisi(zone.codePostal||"");},[zone.ville,zone.pays,zone.codePostal]);
  function fermerZone(restaurerFocus=true) {
    setZoneOuverte(false);
    if(restaurerFocus) zoneBadgeRef.current?.focus({preventScroll:true});
  }
  useEffect(()=>{
    if(!zoneOuverte)return;
    zoneCloseRef.current?.focus({preventScroll:true});
    function keyboard(e:KeyboardEvent){if(e.key==="Escape"){e.preventDefault();fermerZone();}}
    function dehors(e:PointerEvent){if(e.target instanceof Node&&!zonePanelRef.current?.contains(e.target)&&!zoneBadgeRef.current?.contains(e.target))fermerZone(false);}
    document.addEventListener("keydown",keyboard);
    document.addEventListener("pointerdown",dehors);
    return()=>{document.removeEventListener("keydown",keyboard);document.removeEventListener("pointerdown",dehors);};
  },[zoneOuverte]);
  function basculerZone() {
    if(zoneOuverte){fermerZone();return;}
    setPaysSaisi(zone.pays);setVilleSaisie(zone.ville);setPostalSaisi(zone.codePostal||"");
    setZoneOuverte(true);
  }
  function changerPays(pays:string) {
    // Une nouvelle destination annule un GPS encore en attente, sans appliquer le brouillon.
    gpsRequest.current++;setLocating(false);setGpsMessage("");
    setPaysSaisi(pays);if(paysSaisi){setVilleSaisie("");setPostalSaisi("");}
  }
  function appliquerVille() {
    gpsRequest.current++;setLocating(false);setGpsMessage("");
    setZoneManuelle({pays:paysSaisi,ville:villeSaisie.trim(),codePostal:postalSaisi.trim()});
    // Mémoriser le choix manuel, y compris le retour explicite au monde.
    if(paysSaisi!==choisiPays)setCountry(paysSaisi);
    fermerZone();
  }
  function elargirZone() {
    gpsRequest.current++;setLocating(false);setGpsMessage("");
    setZoneManuelle({pays:zone.proximite || zone.ville || zone.codePostal ? zone.pays : "",ville:""});
    setVilleSaisie("");setPostalSaisi("");
  }

  async function meLocaliser(paysRecherche=zone.pays) {
    // Une permission navigateur explicite est demandée uniquement au clic.
    // La position approximative reste dans cet écran (pas de stockage local).
    const request=++gpsRequest.current;
    setLocating(true); setGpsMessage("");
    try {
      const p=await lirePosition();
      if(request!==gpsRequest.current)return;
      const proximite=approximateHomePosition(p.lat,p.lng);
      if(!proximite || !Number.isFinite(p.margeMetres) || p.margeMetres>10000){
        setGpsMessage("Position trop imprécise pour cette recherche. Renseignez votre ville ou code postal.");
        return;
      }
      // Le pays choisi pour ce clic devient le filtre, sans déduire le pays du GPS ni modifier la devise.
      setZoneManuelle({pays:paysRecherche,ville:"",proximite});
      setGpsMessage("Position approximative (coordonnées arrondies), rayon 50 km. Les annonces sans coordonnées restent accessibles par ville ou code postal.");
    } catch { if(request===gpsRequest.current)setGpsMessage("Position refusée ou indisponible. Choisissez un pays, une ville ou un code postal."); }
    finally {if(request===gpsRequest.current)setLocating(false);}
  }

  function paramsRecherche() {
    const params = new URLSearchParams();
    if (sType) params.set("type", sType);
    if (sCategorie) params.set("categorie", sCategorie);
    if (sMarque) params.set("marque", sMarque);
    if (sModele) params.set("modele", sModele);
    if (sPrix) params.set("prixMax", sPrix);
    if (sPrixMin) params.set("prixMin", sPrixMin);
    if (sLocalisation) params.set("ville", sLocalisation);
    else if (zone.ville && (!sPays || sPays===zone.pays)) { params.set("ville",zone.ville);params.set("villeExacte","1"); }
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
    params.set("pays", sPays || zone.pays || "monde");
    if (sCodePostal) params.set("codePostal", sCodePostal);
    else if (zone.codePostal && (!sPays || sPays===zone.pays)) params.set("codePostal", zone.codePostal);
    return params;
  }

  function searchHref() {
    const params = paramsRecherche();
    params.set("resultats", "1");
    return `/acheter?${params.toString()}`;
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
  const facettes = trpc.annonces.facettes.useQuery({pays:sPays||zone.pays||undefined}, {
    enabled: rechercheOuverte,
    staleTime: 5 * 60 * 1000,
  });
  const modelesDisponibles = sMarque ? getModelsForBrand(sMarque) : [];

  const villesZone=trpc.annonces.facettes.useQuery({pays:paysSaisi||undefined},{enabled:zoneOuverte&&Boolean(paysSaisi),staleTime:5*60*1000});
  const scope={pays:zone.pays||undefined,ville:zone.ville||undefined,villeExacte:Boolean(zone.ville),codePostal:zone.codePostal||undefined,proximite:zone.proximite,limit:10} as const;
  // Conserver les sources de mise en avant, leur éligibilité et le tri du
  // serveur, sans badges ni catégories commerciales dans l'accueil.
  // Chaque requête porte le même filtre de pays/ville, sans élargissement automatique.
  const officielles=trpc.annonces.list.useQuery({...scope,categorieAnnonce:"officielle"});
  const boostees=trpc.annonces.list.useQuery({...scope,boosted:true});
  const premium=trpc.annonces.list.useQuery({...scope,selectionMka:true});
  const recentes=trpc.annonces.list.useQuery({...scope,type:"vente",limit:32});
  const locations=trpc.annonces.list.useQuery({...scope,type:"location",limit:24});
  const particuliers=trpc.annonces.list.useQuery({...scope,categorieAnnonce:"particulier",type:"vente"});
  const professionnelles=trpc.annonces.list.useQuery({...scope,categorieAnnonce:"professionnelle"});
  const motos=trpc.annonces.list.useQuery({...scope,famille:"moto",limit:24});
  const sources=[boostees,premium,officielles,recentes,locations,professionnelles,particuliers,motos];
  const listings=Array.from(new Map(sources.flatMap(q=>(q.data?.items||[]) as HomeListing[])
      // Contrôle défensif : aucun résultat provenant d'une ancienne zone ni
      // d'un pays/ville différent ne doit être présenté comme local.
      .filter(a=>(!zone.pays || validCountry(a.pays)===zone.pays)&&(!zone.ville||normalizeTown(a.ville)===normalizeTown(zone.ville))&&(!zone.codePostal || (a.codePostal||"").toLowerCase().startsWith(zone.codePostal.toLowerCase()))&&(!zone.proximite||((homeDistanceKm(zone.proximite,a.latitude,a.longitude)??Infinity)<=zone.proximite.radiusKm)))
      .map(a=>[a.id,a] as const)).values());
  const ventes=listings.filter(a=>a.type!=="location"&&a.famille!=="moto");
  const locationsLocales=listings.filter(a=>a.type==="location");
  const motosLocales=listings.filter(a=>a.famille==="moto"&&a.type!=="location");
  const listingsLoading=sources.some(q=>q.isLoading);
  const listingsError=sources.some(q=>q.isError);
  const railProps={zone,loading:listingsLoading,error:listingsError,onBroaden:elargirZone,vitrineWeb};
  // Une page d’accueil s'étoffe en groupes de vraies annonces, jamais en cartes
  // de remplissage. Les premières sélections restent réparties entre les écrans.
  const pageSize=8;
  const extraListingSections: { title:string; listings:HomeListing[]; type:"vente"|"location"; family?:"moto"; testId:string }[]=[];
  for(let page=1; page*pageSize<Math.max(ventes.length-pageSize,locationsLocales.length,motosLocales.length);page++){
    const offset=page*pageSize;
    for(const group of [
      { title:"D’autres véhicules à vendre", listings:ventes.slice(offset+pageSize,offset+2*pageSize), type:"vente" as const, testId:"sale" },
      { title:"D’autres véhicules à louer", listings:locationsLocales.slice(offset,offset+pageSize), type:"location" as const, testId:"rental" },
      { title:"D’autres motos et deux-roues", listings:motosLocales.slice(offset,offset+pageSize), type:"vente" as const, family:"moto" as const, testId:"moto" },
    ]){
      if(group.listings.length)extraListingSections.push({...group,testId:`home-listings-extra-${group.testId}-${page}`});
    }
  }

  const rechercheUniverselle = <>
<span aria-hidden="true" data-home-search-anchor className="mka-home-search-anchor" />
          <section className="mka-home-search-sticky px-4 py-2.5" data-testid="home-intelligent-search">
            <div className="max-w-2xl lg:max-w-none mx-auto">
              <div className="mka-home-search-panel rounded-2xl px-3 py-1.5">
                <Link to="/recherche-universelle" className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl py-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#b88b23]">
                  <span className="mka-home-search-icon grid shrink-0 place-items-center rounded-xl"><Search size={20} strokeWidth={2.5} /></span>
                  <span className="min-w-0">
                    <span className="block text-[13px] sm:text-sm font-extrabold leading-tight">Recherche intelligente</span>
                    <span className="block text-[11px] sm:text-xs leading-snug mka-home-search-hint">Véhicule, garage, pièce, service…</span>
                  </span>
                </Link>
                <MicroVocal
                  titre="Dicter ma recherche — véhicules, pièces, services, aide"
                  recherche
                  rechercheManuelle="/recherche-universelle"
                  taille={20}
                  onTexte={(texte, final) => {
                    if (final && texte.trim()) {
                      navigate(`/recherche-universelle?q=${encodeURIComponent(texte.trim())}`);
                    }
                  }}
                  className="shrink-0"
                />
                <BoutonIntelligences code="accueil_intelligences_ouvrir" className="mka-home-assistant-launcher" />
              </div>
              <div className="mka-home-zone relative" data-testid="home-market-zone">
                <button ref={zoneBadgeRef} type="button" onClick={basculerZone}
                  aria-label={`Zone d’annonces : ${zoneName(zone)}`}
                  aria-haspopup="dialog" aria-expanded={zoneOuverte}
                  aria-controls={zoneOuverte?"mka-home-zone-panel":undefined}
                  className="mka-home-zone-badge">
                  <MapPin size={13} aria-hidden="true" className="shrink-0"/>
                  <span className="truncate">{zoneBadgeLabel(zone)}</span>
                  <ChevronDown size={13} aria-hidden="true" className={`shrink-0 transition-transform ${zoneOuverte?"rotate-180":""}`}/>
                </button>
                {zoneOuverte&&<div ref={zonePanelRef} id="mka-home-zone-panel" role="dialog" aria-labelledby="mka-home-zone-title" className="mka-home-zone-popover">
                  <div className="flex items-center justify-between gap-2">
                    <h2 id="mka-home-zone-title" className="text-sm font-bold text-slate-900">Destination des annonces</h2>
                    <button ref={zoneCloseRef} type="button" onClick={()=>fermerZone()} aria-label="Fermer la zone d’annonces" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-slate-300 text-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-800"><X size={16}/></button>
                  </div>
                  <form className="mt-2 grid grid-cols-1 gap-2" onSubmit={e=>{e.preventDefault();appliquerVille();}}>
                    <label className="text-xs font-semibold text-slate-700">Pays<select aria-label="Pays des annonces" value={paysSaisi} onChange={e=>changerPays(e.target.value)} className="mt-1 block w-full min-w-0 rounded-lg border border-slate-300 bg-white p-2 text-sm"><option value="">Toutes les destinations</option>{WORLD_COUNTRIES.map(c=><option key={c.code} value={c.code}>{c.name}</option>)}</select></label>
                    <MarketCityField country={paysSaisi} value={villeSaisie} onChange={setVilleSaisie} cities={villesZone.data?.villes??[]} loading={villesZone.isLoading} error={villesZone.isError}/>
                    {compteVille && comptePays && paysSaisi === comptePays && <button type="button" onClick={()=>setVilleSaisie(compteVille)} className="w-fit min-h-8 rounded-md px-1 py-1 text-left text-xs font-semibold text-slate-700 underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-800">Utiliser la ville de mon profil</button>}
                    <label className="text-xs font-semibold text-slate-700">Code postal / secteur (facultatif)<input aria-label="Code postal des annonces" value={postalSaisi} maxLength={16} onChange={e=>setPostalSaisi(e.target.value)} placeholder="Non obligatoire" className="mt-1 block w-full min-w-0 rounded-lg border border-slate-300 bg-white p-2 text-sm"/></label>
                    <button type="submit" className="rounded-lg bg-[#172f3e] px-3 py-2.5 text-sm font-bold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#b88b23]">Afficher les annonces</button>
                  </form>
                  <div className="mt-3 border-t border-slate-200 pt-2">
                    <button type="button" onClick={()=>void meLocaliser(paysSaisi)} disabled={locating} className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-bold text-slate-800 disabled:opacity-50"><Navigation size={14}/> {locating ? "Localisation…" : "Me localiser"}</button>
                    <p className="mt-1 text-[11px] leading-4 text-slate-600">Facultatif. La position n’est utilisée qu’à votre demande ; vous pouvez choisir le pays et la ville sans GPS.</p>
                    {gpsMessage && <p role="status" className="mt-2 rounded-lg bg-slate-100 p-2 text-xs text-slate-800">{gpsMessage}</p>}
                    {zone.proximite && <button type="button" onClick={elargirZone} className="mt-2 text-xs font-bold underline text-slate-800">Revenir au filtre manuel</button>}
                  </div>
                </div>}
              </div>
            </div>
          </section>
  </>;

  return (
    <div data-home-presentation={vitrineWeb?"site":"application"} data-main-installed={mainInstalled||undefined} className="mka-marketplace-home bg-[#F5F3EF] min-h-screen">

      {/* Header premium — DESKTOP UNIQUEMENT (mobile/tablette : header partagé du Layout) */}
      <HomeHeaderDesktop />
      {/* Spacer desktop pour compenser le header fixe (aucun effet mobile/tablette) */}
      <div aria-hidden="true" className="mka-home-desktop-spacer hidden lg:block" />

      {/* ═══════════════════════════════════════════════════════════════════
          LAYOUT 3 COLONNES : PUB GAUCHE | CONTENU | PUB DROITE
          ═══════════════════════════════════════════════════════════════════ */}
      <div className="w-full min-w-0 max-w-[1400px] xl:max-w-[1680px] 2xl:max-w-[1800px] mx-auto flex">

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

          {/* Vitrine du navigateur uniquement. L’accueil installé conserve
              son ordre historique, le bandeau vidéo et toutes ses sections. */}
          {vitrineWeb && (
            <section aria-label="Présentation du site internet MKA.P-MS" data-testid="main-web-home-intro" className="border-b border-[#e5d6ae] bg-[#fffdf8] px-4 py-2">
              <div className="mx-auto max-w-2xl min-w-0 text-center">
                <p className="text-[10px] font-bold uppercase tracking-[.13em] text-[#775b22]">MKA.P-MS · Site internet</p>
              </div>
            </section>
          )}

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 2 — HERO PREMIUM VIDÉO CAROUSEL
              ═══════════════════════════════════════════════════════════════ */}
          <section ref={heroRef} data-testid="home-video-hero" className="relative isolate overflow-hidden bg-[#111]">
            {HOME_HERO_VIDEOS.map((v, i) => (
              <video
                key={v.src}
                ref={(el) => { heroVideoRefs.current[i] = el; }}
                src={v.src}
                poster={v.src.replace(/\.mp4$/, ".jpg")}
                muted playsInline loop preload={heroLite || heroReducedMotion ? "none" : i === heroVidIdx ? "auto" : "metadata"}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-700 motion-reduce:transition-none"
                style={{ opacity: i === heroVidIdx ? 1 : 0 }}
              />
            ))}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-black/20" />
            <div className={`${mainInstalled?"mka-main-app-hero-copy":vitrineWeb?"mka-home-hero-copy":"min-h-[220px] md:min-h-[340px] lg:min-h-[420px] xl:min-h-[600px] 2xl:min-h-[680px]"} relative z-10 flex flex-col items-center justify-center px-5 text-center md:px-8 ${mainInstalled?"py-4":heroReducedMotion?"py-7":"pt-4 pb-[56px]"}`}>
              <p className="text-[10px] font-semibold uppercase tracking-[.15em] text-[#F1D974] md:text-xs">La marketplace automobile</p>
              <h1 className={`mt-2 max-w-3xl text-[clamp(1.35rem,5.4vw,3.8rem)] font-black text-white ${vitrineWeb?"leading-tight":"leading-[1.07]"}`}>Achetez, vendez, louez, réparez</h1>
              <p className={`mt-2 max-w-xl leading-relaxed text-white/90 md:text-base ${vitrineWeb?"text-sm":"text-xs"}`}>Votre univers automobile, partout dans le monde.</p>
              <Link to={HOME_HERO_VIDEOS[heroVidIdx].to} className="relative mt-4 inline-flex min-h-11 items-center gap-2 rounded-full border border-white/50 bg-black/55 px-4 py-2 text-xs font-bold text-white backdrop-blur-md hover:bg-black/75 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white md:text-sm" data-testid="home-hero-service" onPointerEnter={event=>{if(event.pointerType==="mouse"||event.pointerType==="pen")setHeroLinkHovered(true);}} onPointerLeave={()=>setHeroLinkHovered(false)} onFocus={()=>setHeroLinkFocused(true)} onBlur={()=>setHeroLinkFocused(false)}>{HOME_HERO_VIDEOS[heroVidIdx].label}</Link>
            </div>
            {!mainInstalled&&!heroReducedMotion && <button type="button" data-testid="home-hero-motion-control"
              aria-label={heroLite ? "Lire le bandeau vidéo" : heroPaused ? "Reprendre le bandeau vidéo" : "Mettre le bandeau vidéo en pause"}
              title={heroLite ? "Lire le bandeau vidéo" : heroPaused ? "Reprendre le bandeau vidéo" : "Mettre le bandeau vidéo en pause"}
              className="absolute right-[8px] bottom-[8px] z-20 grid h-[44px] w-[44px] place-items-center rounded-full border border-white/40 bg-black/50 text-white backdrop-blur-sm hover:bg-black/75 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              onClick={()=>{if(heroLite){setHeroPlayOverride(true);setHeroPaused(false);}else setHeroPaused(v=>!v);}}>
              {heroLite || heroPaused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
            </button>}
          </section>

          <PublicPartnerInvitation compact/>

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 3 — UNIVERS MKA.P-MS (Acheter, Vendre, Louer, Réparer, Boutique)
              ═══════════════════════════════════════════════════════════════ */}
          <section className="bg-white px-4 py-3 md:py-5" data-testid="home-main-univers-actions">
            <div className={`grid ${vitrineWeb?"grid-cols-3 sm:grid-cols-5 gap-2":"grid-cols-5 gap-1.5"} md:gap-3 max-w-2xl lg:max-w-none mx-auto`}>
              {[
                { icon: Search, appIcon:CarFront, appTone:"purchase", label: "ACHETER", sub: "Un véhicule", to: "/acheter", iconClass: "text-blue-600", iconBg: "bg-blue-50", iconBorder: "border-blue-200", hoverBorder: "hover:border-blue-300" },
                { icon: Tag, appIcon:HandCoins, appTone:"sale", label: "VENDRE", sub: "Mon véhicule", to: "/vendre", iconClass: "text-emerald-600", iconBg: "bg-emerald-50", iconBorder: "border-emerald-200", hoverBorder: "hover:border-emerald-300" },
                { icon: KeyRound, appIcon:KeySquare, appTone:"rental", label: "LOUER", sub: "Un véhicule", to: "/louer", iconClass: "text-violet-600", iconBg: "bg-violet-50", iconBorder: "border-violet-200", hoverBorder: "hover:border-violet-300" },
                { icon: Wrench, appIcon:WrenchIcon, appTone:"repair", label: "RÉPARER", sub: "Mon véhicule", to: "/garages", iconClass: "text-orange-600", iconBg: "bg-orange-50", iconBorder: "border-orange-200", hoverBorder: "hover:border-orange-300" },
                { icon: ShoppingBag, appIcon:Store, appTone:"shop", label: "BOUTIQUE", sub: "MKA.P-MS SHOP", to: SHOP_PUBLIC_ENTRY, pending: true, iconClass: "text-cyan-600", iconBg: "bg-cyan-50", iconBorder: "border-cyan-200", hoverBorder: "hover:border-cyan-300" },
              ].map((a) => (
                <Link
                  key={a.to}
                  to={a.to}
                  reloadDocument={a.pending}
                  aria-label={a.pending ? "Ouvrir MKA.P-MS SHOP" : a.label}
                  title={a.pending ? "Ouvrir la boutique MKA.P-MS" : undefined}
                  data-app-shortcut={mainInstalled?a.appTone:undefined}
                  className={`group flex min-w-0 flex-col items-center gap-1 rounded-xl border border-[#E5E7EB] bg-white p-2 md:gap-1.5 md:p-3 text-center ${a.hoverBorder} hover:shadow-md transition`}
                >
                  <div className={`flex h-9 w-9 md:h-12 md:w-12 items-center justify-center rounded-full border ${a.iconBorder} ${a.iconBg}`}>
                    {mainInstalled?<a.appIcon size={22} strokeWidth={2.2} aria-hidden="true"/>:<a.icon size={18} className={a.iconClass} />}
                  </div>
                  <span className={`text-[9px] md:text-xs font-extrabold uppercase tracking-wide text-[#111] max-w-full ${vitrineWeb||mainInstalled?"break-words":"truncate"}`}>{a.label}</span>
                  {!mainInstalled&&<span className={`text-[7px] md:text-[11px] text-[#475569] max-w-full ${vitrineWeb?"break-words":"truncate"}`}>{a.sub}</span>}
                </Link>
              ))}
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 3B — BARRE DE RECHERCHE UNIVERSELLE
              ═══════════════════════════════════════════════════════════════ */}
          {rechercheUniverselle}

          <div className="px-4"><DestinationFirstVisit onCountry={()=>{if(!zoneOuverte)basculerZone();zoneBadgeRef.current?.scrollIntoView({block:"start"});}} onPosition={()=>{if(!zoneOuverte)basculerZone();void meLocaliser(zone.pays);}}/></div>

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
                      recherche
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
                        <option value="officielle">Vendeur plateforme</option>
                        <option value="professionnelle">Professionnel</option>
                        <option value="particulier">Particulier</option>
                      </select>
                      <span className={ICON_CLS}>🧑‍💼</span>
                    </div>
                    <div className="relative">
                      <select value={sPays} onChange={(e) => setSPays(e.target.value)} className={SELECT_CLS}>
                        <option value="">Pays</option>
                        {WORLD_COUNTRIES.map(p => (<option key={p.code} value={p.code}>{p.name}</option>))}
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
                    <Link to={searchHref()} className="mka-home-search-action mka-home-search-action--primary">
                      <Search aria-hidden="true" size={15} /><span>Rechercher</span>
                    </Link>
                    <Link to="/acheter/estimation" aria-label="Simuler / Estimer" title="Simuler / Estimer" className="mka-home-search-action mka-home-search-action--estimate">
                      <Star aria-hidden="true" size={15} /><span>Estimer</span>
                    </Link>
                  </div>
                </>
              )}
            </div>
          </section>

          <HomeListingRail {...railProps} title="Véhicules à vendre" listings={ventes.slice(0,pageSize)} type="vente" testId="home-listings-sale" />

          <HomeDiscovery title="Bien plus que des voitures" items={HOME_DISCOVERY} testId="home-discovery-vehicles" allTo="/acheter" vitrineWeb={vitrineWeb} />

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 7C — VIDÉOS SERVICES PREMIUM (NOS UNIVERS)
              ═══════════════════════════════════════════════════════════════ */}
          <section className="bg-white px-4 py-4 border-t border-[#F3F4F6]">
            <div className={vitrineWeb?"flex flex-col items-center justify-center gap-1 mb-3 text-center":"flex items-center justify-between mb-3"}>
              <div>
                <p className="text-[9px] uppercase tracking-widest text-[#D4AF37] font-semibold">MKA.P-MS</p>
                <h2 className="text-base font-black text-[#111]">Nos univers</h2>
              </div>
              {vitrineWeb?<Link to="/univers" className="text-[11px] font-bold text-[#475569]">Tous les univers →</Link>:<span className="text-[10px] font-semibold text-[#475569] uppercase tracking-wide">Appuyez pour explorer</span>}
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

          <HomeListingRail {...railProps} title="Plus de véhicules à vendre" listings={ventes.slice(pageSize,2*pageSize)} type="vente" testId="home-listings-more" hideEmpty />

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 8 — PUBLICITÉ PREMIUM #1
              ═══════════════════════════════════════════════════════════════ */}
          <HomeAdScreen destination={zone.pays && zone.pays===choisiPays ? choisiPays : undefined} placementKey="ad_accueil_haut" />

          <HomeListingRail {...railProps} title="Véhicules à louer" listings={locationsLocales.slice(0,pageSize)} type="location" testId="home-listings-rental" />

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 11B — PUBLICITÉ SERVICES
              ═══════════════════════════════════════════════════════════════ */}
          <HomeAdScreen destination={zone.pays && zone.pays===choisiPays ? choisiPays : undefined} placementKey="ad_accueil_milieu" />

          <HomeListingRail {...railProps} title="Motos et deux-roues" listings={motosLocales.slice(0,pageSize)} type="vente" family="moto" testId="home-listings-moto" />

          {extraListingSections.map(section=><HomeListingRail key={section.testId} {...railProps} {...section} hideEmpty />)}

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 12 — NOS SERVICES (TRÈS IMPORTANT)
              ═══════════════════════════════════════════════════════════════ */}
          <section className="px-4 py-6 bg-[#F5F3EF] border-t border-[#E5E7EB]">
            <div className={vitrineWeb?"flex flex-col items-center justify-center mb-3 gap-1 text-center":"flex items-center justify-between mb-3 gap-2"}><h2 className="text-base md:text-lg font-black text-[#111]">Nos services</h2><Link to="/services" className="text-[11px] font-bold text-[#475569] shrink-0">Tout voir →</Link></div>
            <AutoHomeRail testId="home-services-rail" label="Tous nos services">
              {[
                { icon: Car, label: "Achat / Vente", desc: "Véhicules neufs et d'occasion", to: "/acheter", color: "text-[#D4AF37]" },
                { icon: KeyRound, label: "Location", desc: "Particulier, Pro, VTC & Taxi", to: "/louer", color: "text-blue-600" },
                { icon: Wrench, label: "Garage", desc: "Réparation et entretien", to: "/garages", color: "text-orange-600" },
                { icon: Truck, label: "Dépannage", desc: "Demande d’assistance", to: "/depannage", color: "text-red-600" },
                { icon: ShieldCheck, label: "Contrôle Technique", desc: "Prise en charge et suivi", to: "/garage/controle-technique", color: "text-green-600" },
                { icon: FileText, label: "Carte Grise", desc: "Démarches administratives", to: "/carte-grise", color: "text-purple-600" },
                { icon: Package, label: "Livraison", desc: "Selon la destination", to: "/livraison", color: "text-[#D4AF37]" },
                { icon: Truck, label: "Livraison véhicules", desc: "Voitures, camions, engins — devis réel", to: "/livraison-vehicule", color: "text-blue-700" },
                { icon: CreditCard, label: "Finance+", desc: "LOA, crédit, paiement jusqu'à 10x", to: "/finance", color: "text-emerald-600" },
                { icon: History, label: "Historique Véhicule", desc: "Rapports officiels & Analyse Intelligence", to: "/historique", color: "text-indigo-600" },
                { icon: Cog, label: "Pièces Auto", desc: "Catalogue des pièces", to: "/pieces", color: "text-gray-700" },
                { icon: Shield, label: "Assurance", desc: "Options d’assurance", to: "/demarches", color: "text-sky-600" },
                ...(vitrineWeb? [
                { icon: HomeIcon, label: "Mécanicien à domicile", desc: "Intervention sur place", to: "/mecanicien-domicile", color: "text-[#0B6B8F]" },
                { icon: FileText, label: "Devis garage", desc: "Préparer une demande", to: "/devis", color: "text-[#0B6B8F]" },
                { icon: Wrench, label: "Carrosserie", desc: "Peinture et réparation", to: "/garage/carrosserie-garage", color: "text-orange-600" },
                { icon: Search, label: "Diagnostic", desc: "Identifier un problème", to: "/garage/diagnostic-garage", color: "text-blue-600" },
                { icon: Gauge, label: "Pneus", desc: "Montage et entretien", to: "/garage/pneumatiques", color: "text-slate-700" },
                { icon: Hammer, label: "Enchères", desc: "Consulter les ventes", to: "/acheter/encheres", color: "text-[#D4AF37]" },
                ]:[]),
                { icon: BadgeCheck, label: "VTC / Taxi", desc: "Location taxi et VTC", to: "/louer/vtc-taxi", color: "text-[#111]" },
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
          <HomeDiscovery title="Tout pour votre mobilité" items={HOME_SERVICE_DISCOVERY} testId="home-discovery-services" allTo="/services" vitrineWeb={vitrineWeb} />

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 13 — PUBLICITÉ PREMIUM #2
              ═══════════════════════════════════════════════════════════════ */}
          <HomeAdScreen destination={zone.pays && zone.pays===choisiPays ? choisiPays : undefined} placementKey="ad_accueil_bas" />

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 14 — BLOC PROFESSIONNELS
              ═══════════════════════════════════════════════════════════════ */}
          <section className="px-4 py-6 bg-white border-t border-[#F3F4F6]">
            <div className={vitrineWeb?"flex flex-col items-center justify-center gap-1 mb-3 text-center":"flex items-center justify-between gap-2 mb-3"}>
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
              <SmartLink redirKey="bouton_devenir_partenaire" fallback={PARTNER_APPLICATION} allowTarget={(target,external)=>!external&&target===PARTNER_APPLICATION} className="inline-block rounded-full bg-[#D4AF37] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#c9a430] transition">
                Devenir partenaire
              </SmartLink>
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 15 — SERVICES PREMIUM MKA.P-MS
              ═══════════════════════════════════════════════════════════════ */}
          <section className="mka-home-premium-services" aria-labelledby="home-premium-services-title" data-testid="home-premium-services">
            <div className="mka-home-premium-heading">
              <div>
                <p className="mka-home-premium-eyebrow">Votre mobilité, au quotidien</p>
                <h2 id="home-premium-services-title">Services complémentaires</h2>
              </div>
              <Link to="/services" className="mka-home-premium-all">Tout voir <ArrowRight size={14} aria-hidden="true" /></Link>
            </div>
            <div className="mka-home-premium-grid">
              {[
                { icon: CreditCard, label: "Finance+", desc: "Financement et paiement", to: "/finance", tone: "mint" },
                { icon: History, label: "Historique véhicule", desc: "Consulter les données disponibles", to: "/historique", tone: "blue" },
                { icon: Package, label: "Livraison", desc: "Préparer un envoi", to: "/livraison", tone: "gold" },
                { icon: Truck, label: "Transport de véhicules", desc: "Voitures, camions et engins", to: "/livraison-vehicule", tone: "blue" },
                { icon: Shield, label: "Garantie", desc: "Conditions et couvertures", to: "/vente/garantie", tone: "gold" },
                { icon: ShieldCheck, label: "Contrôle technique", desc: "Trouver un centre", to: "/garage/controle-technique", tone: "mint" },
                { icon: Cog, label: "Pièces auto", desc: "Rechercher vos pièces", to: "/pieces", tone: "slate" },
                { icon: Headphones, label: "Assistance dépannage", desc: "Signaler un besoin", to: "/depannage", tone: "slate" },
              ].map((s) => (
                <Link key={s.to} to={s.to} className="mka-home-premium-card" data-tone={s.tone}>
                  <span className="mka-home-premium-card-top">
                    <span className="mka-home-premium-icon"><s.icon size={20} aria-hidden="true" /></span>
                    <ArrowRight size={15} className="mka-home-premium-arrow" aria-hidden="true" />
                  </span>
                  <h3>{s.label}</h3>
                  <p>{s.desc}</p>
                </Link>
              ))}
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════════════════
              MKA.P-MS REWARDS BANNER
              ═══════════════════════════════════════════════════════════════ */}
          <section className="mka-home-rewards-section" aria-label="Programme de fidélité" data-testid="home-rewards-banner">
            <Link to="/rewards" className="mka-home-rewards-link">
              <span className="mka-home-rewards-icon"><Award size={28} aria-hidden="true" /></span>
              <div className="mka-home-rewards-copy">
                <p className="mka-home-rewards-kicker">Programme de fidélité</p>
                <h2>MKA.P-MS Rewards</h2>
                <p>Consultez vos points enregistrés, votre niveau et vos opérations.</p>
              </div>
              <span className="mka-home-rewards-action">Mes points <ArrowRight size={17} aria-hidden="true" /></span>
            </Link>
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
