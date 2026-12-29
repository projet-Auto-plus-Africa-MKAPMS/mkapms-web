import { Link, NavLink, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import "./MobileLayout.css";
import {
  Home,
  Search,
  Heart,
  PlusCircle,
  MessageSquare,
  User,
  Menu,
  X,
  Settings,
} from "lucide-react";
import SupportWidget from "./SupportWidget";
import AssistantFlottant from "./AssistantFlottant";
import { isDedicatedVariant,isDedicatedAuthPath } from "../lib/appVariant";
import DomainSelector from "./DomainSelector";
import HeaderBrandLogo from "./HeaderBrandLogo";
import MarketplaceFooter from "./MarketplaceFooter";
import { DynamicPWAIcon } from "./DynamicPWAIcon";
import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { getToken, useAuth } from "../lib/auth";
import { isAdmin } from "@shared/roles";
import { NotificationsBell } from "./NotificationsBell";
import GlobalAccountMenu from "./GlobalAccountMenu";
import { isPublicMenuTarget, isExactAccountEntry } from "../lib/publicMenu";
import { canAccessModule } from "@shared/permissions";
import { useCurrency } from "../lib/currency";
import { CURRENCIES } from "@shared/currency";
import { SmartLink, useResolvedTarget } from "../lib/redirect";
import { useDomain } from "../lib/domain";
import { useNavigationTranslation } from "../lib/interfaceLanguage";
import { observeHomeSearchHeader } from "../lib/homeSearchHeader";
import { NativeInvestorPortal,NativeProPortal,NativeServicePortal,isInvestorPortalPath,isCommandPortalPath,isProPortalPath,isIAServicePortalPath } from "./NativeAppPortals";
import { IA_GENERAL_CATALOG,IA_AUTOMOTIVE_CATALOG,isGeneralIaResume } from "@shared/ia-catalog-scope";

export { NotificationsBell } from "./NotificationsBell";

// Navigation publique — aucune donnée interne (VO retiré : confidentiel).
// Chaque entrée passe par le Moteur de Redirection (redirKey) avec un
// fallback = destination par défaut, donc le lien fonctionne toujours.
const NAV = [
  { to: "/acheter", label: "Acheter", redirKey: "nav_acheter" },
  { to: "/louer", label: "Louer", redirKey: "nav_louer" },
  { to: "/vehicule-sur-commande", label: "Sur commande", redirKey: "nav_sur_commande" },
  { to: "/pieces", label: "Pièces", redirKey: "nav_pieces" },
  { to: "/devis", label: "Devis & Garage", redirKey: "nav_garages" },
  { to: "/univers", label: "Univers", redirKey: "nav_univers" },
  { to: "/abonnements", label: "Abonnements", redirKey: "nav_abonnements" },
];

// Élément de menu résolu par le Moteur de Redirection (garde l'état actif).
function NavItem({ to, label, redirKey }: { to: string; label: string; redirKey: string }) {
  const t=useNavigationTranslation();
  const resolved = useResolvedTarget(redirKey, to);
  const target = isPublicMenuTarget(resolved.target) ? resolved.target : to;
  return (
    <NavLink
      to={target}
      className={({ isActive }) =>
        `rounded-lg px-3 py-2 text-sm font-medium transition ${
          isActive ? "text-brand" : "text-slate-600 hover:text-brand"
        }`
      }
    >
      {t(label)}
    </NavLink>
  );
}

function Header() {
  const { user, logout } = useAuth();
  const t=useNavigationTranslation();
  const canSeeSurCommande = canAccessModule(user?.role, "back_office");
  const navVisible = NAV.filter((item) => item.redirKey !== "nav_sur_commande" || canSeeSurCommande);
  const { pathname } = useLocation();
  // Page d'accueil desktop : le header partagé cède la place au header premium
  // propre à Home (voir Home.tsx). Sur mobile/tablette il reste affiché partout.
  const isHome = pathname === "/";
  return (
    <header
      className={`mka-shared-header fixed inset-x-0 top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur ${isHome ? "lg:hidden" : ""}`}
    >
      <div className="mka-shared-header-row container-page lg:max-w-[1680px]">
        <Link
          to="/"
          className="mka-shared-header-logo flex flex-col items-center justify-center leading-none overflow-visible"
          aria-label="MKA.P-MS — Accueil"
          data-testid="header-logo-link"
        >
          <HeaderBrandLogo />
        </Link>

        <nav className="mka-shared-desktop-nav hidden min-w-0 items-center gap-1 xl:flex">
          {navVisible.map((n) => (
            <NavItem key={n.to} to={n.to} label={n.label} redirKey={n.redirKey} />
          ))}
        </nav>

        <div className="hidden shrink-0 items-center gap-2 lg:flex">
          <DomainSelector />
          <CurrencySelect />
          <SupportWidget />
          <NotificationsBell />
          <GlobalAccountMenu navigation={NAV} />
          <SmartLink redirKey="bouton_deposer_annonce" fallback="/vendre" allowTarget={isPublicMenuTarget} className="btn-gold">
            {t("Déposer une annonce")}
          </SmartLink>
          {user ? (
            <div className="flex items-center gap-2">
              <SmartLink
                redirKey="bouton_messagerie"
                fallback="/messagerie"
                aria-label="Messages"
                allowTarget={(target,external)=>isExactAccountEntry("/messagerie",target,external)}
                className="relative grid h-10 w-10 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:text-brand"
              >
                <MessageSquare size={18} />
              </SmartLink>
              <SmartLink redirKey="bouton_compte" fallback="/compte" allowTarget={(target,external)=>isExactAccountEntry("/compte",target,external)} className="btn-outline min-w-0 max-w-[116px] overflow-hidden" aria-label={"Mon compte · "+(user.name||"Compte")} title={user.name||"Compte"}>
                <span className="block min-w-0 truncate">{user.name?.split(" ")[0] || "Compte"}</span>
              </SmartLink>
              <button onClick={logout} className="text-sm text-slate-500 hover:text-slate-800">
                {t("Quitter")}
              </button>
            </div>
          ) : (
            <SmartLink redirKey="bouton_connexion" fallback="/connexion" allowTarget={(target,external)=>isExactAccountEntry("/connexion",target,external)} className="btn-primary">
              {t("Connexion")}
            </SmartLink>
          )}
        </div>

        <div className="mka-shared-header-actions flex shrink-0 items-center lg:hidden">
          <DomainSelector />
          {/* Cloche notification : TOUJOURS visible (même utilisateur non connecté
              ou chargement session en cours). Le composant gère lui-même le cas
              non connecté en redirigeant vers /connexion au clic. Résout :
              - Icône invisible sur mkapms.pro et mkapms.site
              - Icône qui apparaît après 2-5s avec réseau lent (l'attente de
                user est supprimée, l'icône est stable dès le premier rendu). */}
          <NotificationsBell />
          <SupportWidget />
          <GlobalAccountMenu navigation={NAV} />
        </div>
      </div>

    </header>
  );
}

export function CurrencySelect() {
  const { currency, setCurrency } = useCurrency();
  return (
    <select
      aria-label="Devise"
      value={currency}
      onChange={(e) => setCurrency(e.target.value)}
      className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm font-medium text-slate-600"
    >
      {Object.keys(CURRENCIES).map((c) => (
        <option key={c} value={c}>{c}</option>
      ))}
    </select>
  );
}

function Footer() {
  const { pathname } = useLocation();
  return pathname === "/" ? null : <MarketplaceFooter />;
}

function BottomNav() {
  const loc = useLocation();
  const t=useNavigationTranslation();
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav=navRef.current, shell=nav?.closest<HTMLElement>(".mka-shared-layout");
    if(!nav||!shell)return;
    const mesure=()=> {
      const safeBottom=Number.parseFloat(getComputedStyle(nav).paddingBottom)||0;
      shell.style.setProperty("--mka-mobile-nav-content-height",`${Math.max(0,Math.ceil(nav.getBoundingClientRect().height-safeBottom))}px`);
    };
    mesure();
    const observer=typeof ResizeObserver!=="undefined"?new ResizeObserver(mesure):null;
    if(observer){try{observer.observe(nav,{box:"border-box"});}catch{observer.observe(nav);}}
    window.addEventListener("resize",mesure);
    return()=>{observer?.disconnect();window.removeEventListener("resize",mesure);shell.style.removeProperty("--mka-mobile-nav-content-height");};
  },[]);
  const items = [
    { to: "/", label: "Accueil", icon: Home },
    { to: "/recherche-universelle", label: "Rechercher", icon: Search },
    { to: "/favoris", label: "Favoris", icon: Heart },
    { to: "/vendre", label: "Publier", icon: PlusCircle },
    { to: "/messagerie", label: "Messages", icon: MessageSquare },
    { to: "/compte", label: "Compte", icon: User },
  ];
  return (
    <nav ref={navRef} aria-label={t("Navigation principale")} className="mka-shared-bottom-nav fixed bottom-0 left-0 right-0 z-40 grid grid-cols-6 border-t border-slate-200 bg-white shadow-[0_-4px_18px_rgba(15,23,42,0.07)] lg:hidden">
      {items.map((it) => {
        const Icon = it.icon;
        const active = loc.pathname === it.to;
        return (
          <Link
            key={it.to}
            to={it.to}
            aria-current={active ? "page" : undefined}
            className={`mka-shared-nav-item flex min-w-0 flex-col items-center justify-center font-semibold leading-tight focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#b88b23] ${
              active ? "text-brand font-extrabold" : "text-slate-800"
            }`}
          >
            <Icon size={22} strokeWidth={2.5} className={active ? "text-brand" : "text-slate-800"} />
            <span className="mka-shared-nav-label">{t(it.label)}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function BackButton() {
  const location = useLocation();
  const t=useNavigationTranslation();
  const navigate = useNavigate();
  if (location.pathname === "/") return null;
  return (
    <div className="container-page pt-3">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="flex items-center gap-1 text-sm font-medium text-[#6B7280] hover:text-[#111] transition"
      >
        <span className="text-lg leading-none">←</span> {t("Retour")}
      </button>
    </div>
  );
}

// AL-HUDHUD·M (MKAPMSIntelligence) est une appli plein écran avec son propre
// en-tête, son propre pied de page et son propre calcul de hauteur (100dvh).
// Empilée sous le chrome du site (en-tête fixe 72px, pied de page, barre de
// navigation fixe en bas), la page devenait plus haute qu'un écran : il
// fallait défiler pour voir soit le haut, soit la zone de saisie. Ces deux
// routes précises sautent donc le chrome du site — inchangé partout ailleurs.
// "/b2b" fournit son propre en-tête et pied de page (HeaderPro/FooterPro) :
// même raison que les deux routes ci-dessus, pour ne pas empiler deux chromes.
// Sur mkapms.pro, "/" rend aussi HomePro (même composant, même chrome propre)
// — donc "/" doit sauter le chrome du site uniquement sur ce domaine, sinon
// HeaderPro/FooterPro s'empileraient sous le header/footer grand public.
const ECRANS_PLEIN_ECRAN = ["/admin/intelligences", "/intelligence", "/b2b"];

export default function Layout({ children }: { children: ReactNode }) {
  const { pathname, search } = useLocation();
  const { key: domainKey } = useDomain();
  const isHome = pathname === "/";
  const { user, token, isSessionLoading } = useAuth();
  const entreeCommand = isDedicatedVariant("command") && (pathname === "/connexion" || (pathname === "/admin" && (isSessionLoading || !token || token !== getToken() || !user || (!isAdmin(user.role) && !user.isReviewDemoAccount))));
  const standalonePath=pathname.toLowerCase().replace(/\/+$/,"")==="/intelligence";
  const discussionNative = isDedicatedVariant("intelligence") && (standalonePath || pathname==="/intelligences");
  const standaloneIAService=[IA_GENERAL_CATALOG,"/utilisateurs/portefeuille-ia"].includes(pathname.replace(/\/+$/,""));
  const standaloneIAAuth=pathname.replace(/\/+$/,"")==="/connexion"&&isGeneralIaResume(new URLSearchParams(search).get("next"));
  const authNative=isDedicatedAuthPath(pathname)||standaloneIAAuth;
  const investorNative=isDedicatedVariant("investor")&&isInvestorPortalPath(pathname);
  const commandNative=isDedicatedVariant("command")&&isCommandPortalPath(pathname)&&!ECRANS_PLEIN_ECRAN.includes(pathname);
  const proNative=isDedicatedVariant("pro")&&(isProPortalPath(pathname)||(isHome&&domainKey==="pro"));
  const iaServiceNative=standaloneIAService||(isDedicatedVariant("intelligence")&&(isIAServicePortalPath(pathname)||pathname===IA_AUTOMOTIVE_CATALOG));
  const dedicatedPortal=investorNative||commandNative||proNative||iaServiceNative;
  const pleinEcran = dedicatedPortal || authNative || entreeCommand || discussionNative || standalonePath || ECRANS_PLEIN_ECRAN.includes(pathname) || (isHome && domainKey === "pro");
  const shellRef = useRef<HTMLDivElement>(null);
  // Reversible mobile experiment. Other routes, desktop, PRO and reduced motion retain the classic header.
  const searchHeader = isHome && !pleinEcran && new URLSearchParams(search).get("header") !== "classic";
  useEffect(() => {
    if (!searchHeader || !shellRef.current) return;
    return observeHomeSearchHeader(shellRef.current);
  }, [searchHeader]);

  return (
    <>
    {investorNative ? <NativeInvestorPortal><DynamicPWAIcon/>{children}</NativeInvestorPortal>
      : commandNative&&!entreeCommand ? <NativeServicePortal variant="command"><DynamicPWAIcon/>{children}</NativeServicePortal>
      : proNative ? <NativeProPortal><DynamicPWAIcon/>{children}</NativeProPortal>
      : iaServiceNative ? <NativeServicePortal variant="intelligence"><DynamicPWAIcon/>{children}</NativeServicePortal>
      : pleinEcran ? (
      <div className="min-h-screen">
        <DynamicPWAIcon />
        {children}
      </div>
    ) : (
    <div ref={shellRef} data-mobile-home-header={searchHeader ? "" : undefined} className="mka-shared-layout flex min-h-screen flex-col">
      {/* Bascule dynamique de l'icône PWA / favicon selon état d'authentification */}
      <DynamicPWAIcon />
      <Header />
      <div aria-hidden="true" className="mka-shared-status-bar" />
      {/* Spacer pour compenser le header fixe (même décalage que le header).
          Sur desktop home, le header partagé est masqué → pas de spacer (Home gère le sien). */}
      <div aria-hidden="true" className={`mka-shared-header-spacer ${isHome ? "lg:hidden" : ""}`} />
      <BackButton />
      <main className="mka-shared-layout-content flex-1 min-w-0">{children}</main>
      <Footer />
      <BottomNav />
      <div aria-hidden="true" className="mka-shared-nav-spacer lg:hidden" />
    </div>
    )}
    {/* Une seule instance, hors du chrome variable : même conversation sur les pages publiques. */}
    {!authNative && !discussionNative && !entreeCommand && !dedicatedPortal && <AssistantFlottant />}
    </>
  );
}
