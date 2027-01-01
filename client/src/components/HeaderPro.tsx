/**
 * MKA.P-MS — Header du portail B2B (mkapms.pro / "/b2b")
 *
 * Distinct du header grand public (Layout.tsx) : deux niveaux, orientation
 * professionnelle, lien explicite de retour vers la plateforme principale.
 * Chaque rubrique pointe vers une page réellement construite — pas de menu
 * déroulant fictif tant que le contenu de ces sous-menus n'existe pas.
 */
import { Link, useLocation } from "react-router-dom";
import { ArrowLeftRight, Building2, Handshake, Truck, Star, HelpCircle } from "lucide-react";
import { Logo } from "./Logo";
import { useAuth } from "../lib/auth";
import { isDedicatedVariant, nativeVariantCurrent } from "../lib/appVariant";
import { estNavigateurAccueilOrdinaire } from "../lib/native";
import { useDomain } from "../lib/domain";
import { useCurrency } from "../lib/currency";
import { CurrencySelect, NotificationsBell } from "./Layout";
import RegionalLocaleButton from "./RegionalLocaleButton";
import { useNavigationTranslation } from "../lib/interfaceLanguage";
import {getB2BMetier} from "@shared/seo-canonical";

const B2B_NAV = [
  { to: "/b2b", label: "Tous les métiers", icon: Building2 },
  { to: "/missions-professionnelles", label: "Prestations Pro", icon: Handshake },
  { to: "/investisseurs/espace-investisseurs", label: "Investisseurs", icon: Star },
  { to: "/b2b?metier=partenaires", label: "Partenaires", icon: Handshake },
  { to: "/b2b?metier=transport", label: "Transport & Livraison", icon: Truck },
  { to: "/abonnements?categorie=pro_vente", label: "Abonnements", icon: Star },
  { to: "/aide", label: "Aide", icon: HelpCircle },
];

/** Active state follows the displayed métier and meaningful route params;
 * tracking params and explicit in-page anchors never unselect the current menu. */
function isActiveProNav(to:string,location:{pathname:string;search:string}):boolean {
 const [pathname,query=""]=to.split("?");
 const target=new URLSearchParams(query),current=new URLSearchParams(location.search);
 if(pathname==="/b2b")return (location.pathname==="/"||location.pathname==="/b2b")&&getB2BMetier(current.get("metier"))===getB2BMetier(target.get("metier"));
 return location.pathname===pathname&&[...target.entries()].every(([key,value])=>current.get(key)===value);
}

export default function HeaderPro() {
  const location = useLocation();
  const t=useNavigationTranslation();
  const { user, logout } = useAuth();
  const { country } = useCurrency();
  const domain=useDomain();
  const variant=nativeVariantCurrent();
  const mainApp=variant==="grandpublic"||(!variant&&!domain.isPro&&!estNavigateurAccueilOrdinaire());
  const localMainReturn=mainApp&&!domain.isPro;
  const returnLabel=mainApp?"Retour à l’application":"Plateforme principale";

  return (
    <header data-main-app={mainApp?"true":undefined} className="mka-b2b-header sticky top-0 z-40 border-b border-white/10 bg-[#0A0A0A]/95 backdrop-blur text-white">
      {/* Ligne 1 : identité + compte */}
      <div className="border-b border-white/5">
        <div className="mka-b2b-header-row mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4">
          <Link to="/b2b" className="flex items-center gap-2" aria-label="MKA.P-MS Pro — Accueil">
            <Logo variant={user ? "closed" : "open"} size={26} withWordmark className="shrink-0" />
            <span className="hidden text-[10px] font-bold uppercase tracking-widest text-[#D4AF37] sm:inline">Pro</span>
          </Link>
          <div className="mka-b2b-account-actions flex items-center gap-2">
            {country && <span className="hidden text-xs text-white/50 md:inline">{country}</span>}
            <div className="hidden sm:block [&_select]:bg-white/5 [&_select]:text-white/80 [&_select]:border-white/15">
              <CurrencySelect />
            </div>
            <NotificationsBell />
            {user ? (
              <div className="flex items-center gap-2">
                <Link to={isDedicatedVariant("pro")?"/espace-pro":"/compte"} className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10">
                  {user.name?.split(" ")[0] || t("Compte")}
                </Link>
                <button onClick={logout} className="text-xs text-white/50 hover:text-white">{t("Quitter")}</button>
              </div>
            ) : (
              <Link to="/connexion" className="rounded-lg bg-[#D4AF37] px-3 py-1.5 text-xs font-bold text-[#111] hover:bg-[#C9A227]">
                {t("Connexion")}
              </Link>
            )}
            {localMainReturn ? <Link
              to="/"
              className="hidden items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white/80 hover:bg-white/10 lg:flex"
            >
              <ArrowLeftRight size={13} />
              {t(returnLabel)}
            </Link> : <Link
              to="https://www.mkapms.site/"
              className="hidden items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white/80 hover:bg-white/10 lg:flex"
            >
              <ArrowLeftRight size={13} />
              {t(returnLabel)}
            </Link>}
          </div>
        </div>
      </div>

      {/* Ligne 2 : navigation B2B */}
      <nav className="mka-b2b-nav mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto px-4 py-2 scrollbar-hide" aria-label={t("Navigation B2B")}>
        <RegionalLocaleButton className="text-white/80"/>
        {B2B_NAV.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            aria-current={isActiveProNav(item.to,location)?"page":undefined}
            className={
              `flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                isActiveProNav(item.to,location) ? "bg-[#D4AF37] text-[#111]" : "text-white/70 hover:bg-white/10 hover:text-white"
              }`
            }
          >
            <item.icon size={13} />
            {t(item.label)}
          </Link>
        ))}
        {localMainReturn ? <Link
          to="/"
          className={`mka-b2b-return flex shrink-0 items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold text-white/70 hover:bg-white/10 lg:hidden ${mainApp?"order-first":"ml-auto"}`}
        >
          <ArrowLeftRight size={13} />
          {t(returnLabel)}
        </Link> : <Link
          to="https://www.mkapms.site/"
          className={`mka-b2b-return flex shrink-0 items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold text-white/70 hover:bg-white/10 lg:hidden ${mainApp?"order-first":"ml-auto"}`}
        >
          <ArrowLeftRight size={13} />
          {t(returnLabel)}
        </Link>}
      </nav>
    </header>
  );
}
