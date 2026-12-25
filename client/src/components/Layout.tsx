import { Link, NavLink, useLocation } from "react-router-dom";
import type { CSSProperties, ReactNode } from "react";
import {
  Home,
  Search,
  Heart,
  PlusCircle,
  MessageSquare,
  User,
  Menu,
  X,
  Bell,
  Settings,
} from "lucide-react";
import SupportWidget from "./SupportWidget";
import AssistantFlottant from "./AssistantFlottant";
import DomainSelector from "./DomainSelector";
import { Logo } from "./Logo";
import MarketplaceFooter from "./MarketplaceFooter";
import { DynamicPWAIcon } from "./DynamicPWAIcon";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { getToken, useAuth } from "../lib/auth";
import { useNotificationIdentity } from "../lib/notificationIdentity";
import { isAdmin } from "@shared/roles";
import { canAccessModule } from "@shared/permissions";
import { useCurrency } from "../lib/currency";
import { CURRENCIES } from "@shared/currency";
import { trpc } from "../lib/trpc";
import { SmartLink, useResolvedTarget } from "../lib/redirect";
import { useDomain } from "../lib/domain";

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

// Décalage haut du header en mode application installée (PWA).
// - iPhone : valeur historique 28px (rendu déjà validé, on n'y touche pas).
// - Android & autres : zone de sécurité native `env(safe-area-inset-top)` qui
//   s'adapte à chaque appareil (0 si l'OS gère déjà la barre d'état), ce qui
//   corrige le header « trop bas » sur Samsung sans affecter iPhone.
function standaloneTopOffset(): string | undefined {
  if (typeof window === "undefined") return undefined;
  const iOSStandalone = (navigator as unknown as { standalone?: boolean }).standalone === true;
  const standalone = window.matchMedia("(display-mode: standalone)").matches || iOSStandalone;
  if (!standalone) return undefined;
  return iOSStandalone ? "28px" : "env(safe-area-inset-top, 0px)";
}

// Élément de menu résolu par le Moteur de Redirection (garde l'état actif).
function NavItem({ to, label, redirKey }: { to: string; label: string; redirKey: string }) {
  const { target } = useResolvedTarget(redirKey, to);
  return (
    <NavLink
      to={target}
      className={({ isActive }) =>
        `rounded-lg px-3 py-2 text-sm font-medium transition ${
          isActive ? "text-brand" : "text-slate-600 hover:text-brand"
        }`
      }
    >
      {label}
    </NavLink>
  );
}

function Header() {
  const { user, logout } = useAuth();
  const canSeeSurCommande = canAccessModule(user?.role, "back_office");
  const navVisible = NAV.filter((item) => item.redirKey !== "nav_sur_commande" || canSeeSurCommande);
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  // Page d'accueil desktop : le header partagé cède la place au header premium
  // propre à Home (voir Home.tsx). Sur mobile/tablette il reste affiché partout.
  const isHome = pathname === "/";
  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur ${isHome ? "lg:hidden" : ""}`}
      style={{ paddingTop: standaloneTopOffset() }}
    >
      <div className="container-page flex h-[72px] items-center justify-between gap-4 lg:max-w-[1680px]">
        <Link
          to="/"
          className="flex shrink-0 flex-col items-center justify-center leading-none overflow-visible"
          aria-label="MKA.P-MS — Accueil"
          data-testid="header-logo-link"
        >
          {/* Blason : ÉTAT OUVERT pour les visiteurs, ÉTAT FERMÉ dès qu'un
              compte est créé / l'utilisateur connecté (charte de marque).
              Le nom officiel « MKA.P-MS » (image charte exacte) est sous le blason.
              Taille du blason réduite pour rentrer proprement dans le cadre
              du header sur toutes les tailles d'appareils (mobile + PWA). */}
          <Logo
            variant={user ? "closed" : "open"}
            size={32}
            withWordmark
            className="shrink-0"
            data-testid={user ? "header-logo-closed" : "header-logo-open"}
          />
        </Link>

        <nav className="hidden min-w-0 items-center gap-1 lg:flex">
          {navVisible.map((n) => (
            <NavItem key={n.to} to={n.to} label={n.label} redirKey={n.redirKey} />
          ))}
        </nav>

        <div className="hidden shrink-0 items-center gap-2 lg:flex">
          <DomainSelector />
          <CurrencySelect />
          <SupportWidget />
          <NotificationsBell />
          <SmartLink redirKey="bouton_deposer_annonce" fallback="/vendre" className="btn-gold">
            Déposer une annonce
          </SmartLink>
          {user ? (
            <div className="flex items-center gap-2">
              <SmartLink
                redirKey="bouton_messagerie"
                fallback="/messagerie"
                className="relative grid h-10 w-10 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:text-brand"
              >
                <MessageSquare size={18} />
              </SmartLink>
              {isAdmin(user.role) && (
                <SmartLink redirKey="bouton_admin" fallback="/admin" className="rounded-lg bg-[#111] px-3 py-1.5 text-xs font-bold text-[#D4AF37] hover:bg-[#222]">
                  Admin
                </SmartLink>
              )}
              <SmartLink redirKey="bouton_compte" fallback="/compte" className="btn-outline">
                {user.name?.split(" ")[0] || "Compte"}
              </SmartLink>
              <button onClick={logout} className="text-sm text-slate-500 hover:text-slate-800">
                Quitter
              </button>
            </div>
          ) : (
            <SmartLink redirKey="bouton_connexion" fallback="/connexion" className="btn-primary">
              Connexion
            </SmartLink>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5 lg:hidden">
          <DomainSelector />
          {/* Cloche notification : TOUJOURS visible (même utilisateur non connecté
              ou chargement session en cours). Le composant gère lui-même le cas
              non connecté en redirigeant vers /connexion au clic. Résout :
              - Icône invisible sur mkapms.pro et mkapms.site
              - Icône qui apparaît après 2-5s avec réseau lent (l'attente de
                user est supprimée, l'icône est stable dès le premier rendu). */}
          <NotificationsBell />
          <SupportWidget />
          <button
            aria-label="Menu"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:text-brand"
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-slate-200 bg-white lg:hidden">
          <div className="container-page flex flex-col py-2">
            {navVisible.map((n) => (
              <SmartLink
                key={n.to}
                redirKey={n.redirKey}
                fallback={n.to}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700"
              >
                {n.label}
              </SmartLink>
            ))}
            <SmartLink redirKey="bouton_deposer_annonce" fallback="/vendre" onClick={() => setOpen(false)} className="btn-gold mt-2">
              Déposer une annonce
            </SmartLink>
            {user && (
              <Link to="/parametres" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition">
                <Settings size={16} className="text-slate-500" />
                Paramètres
              </Link>
            )}
            {!user && (
              <SmartLink redirKey="bouton_connexion" fallback="/connexion" onClick={() => setOpen(false)} className="btn-primary mt-2">
                Connexion
              </SmartLink>
            )}
          </div>
        </div>
      )}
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

export function NotificationsBell() {
  const { sessionUserId } = useNotificationIdentity();
  return <NotificationsBellSession key={sessionUserId ?? "guest"} sessionUserId={sessionUserId}/>;
}
function NotificationsBellSession({ sessionUserId }: { sessionUserId: number | null }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { token } = useAuth();
  const user = sessionUserId !== null;
  const utils = trpc.useUtils();
  const unread = trpc.notifications.unreadCount.useQuery({ sessionUserId: sessionUserId ?? undefined }, {
    refetchInterval: 60_000,
    enabled: user,
    staleTime: 0,
    gcTime: 0,
  });
  const list = trpc.notifications.list.useQuery({ limit: 15, sessionUserId: sessionUserId ?? undefined }, { enabled: open && user, staleTime: 0, gcTime: 0 });
  const markRead = trpc.notifications.markRead.useMutation();
  const markAll = trpc.notifications.markAllRead.useMutation({
    onSuccess: () => {
      utils.notifications.unreadCount.invalidate();
      utils.notifications.list.invalidate();
    },
  });
  const count = user && !unread.isError ? unread.data ?? 0 : 0;

  async function openNotif(id: number, url: string | null) {
    if (!user || !token || getToken() !== token) return;
    try {
      await markRead.mutateAsync({ id, sessionUserId: sessionUserId ?? undefined });
      utils.notifications.unreadCount.invalidate();
      utils.notifications.list.invalidate();
      if (getToken() !== token) return;
      setOpen(false);
      if (url && url.startsWith("/") && !url.startsWith("//")) navigate(url);
    } catch { /* L’état d’erreur est affiché dans le panneau. */ }
  }

  return (
    <div className="relative">
      <button
        aria-label="Notifications"
        onClick={() => (user ? setOpen((o) => !o) : navigate("/connexion"))}
        className="relative grid h-10 w-10 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:text-brand"
      >
        <Bell size={18} />
        {count > 0 && (
          <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
            {count > 9 ? "9+" : count}
          </span>
        )}
      </button>
      {open && user && (
        <div className="fixed left-1/2 top-[68px] z-50 w-[calc(100vw-1.5rem)] max-w-sm -translate-x-1/2 rounded-xl border border-slate-200 bg-white shadow-xl lg:absolute lg:left-auto lg:right-0 lg:top-full lg:mt-2 lg:w-80 lg:max-w-none lg:translate-x-0">
          <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2">
            <span className="text-sm font-bold text-slate-800">Notifications</span>
            {count > 0 && (
              <button
                onClick={() => markAll.mutate({ sessionUserId: sessionUserId ?? undefined })}
                disabled={markAll.isPending}
                className="text-xs text-brand hover:underline disabled:opacity-50"
              >
                Tout marquer lu
              </button>
            )}
          </div>
          <div className="max-h-96 overflow-auto">
            {list.isLoading && <p className="px-3 py-4 text-sm text-slate-500">Chargement…</p>}
            {(list.isError || markRead.isError || markAll.isError) && <p role="alert" className="px-3 py-3 text-xs text-red-700">Les notifications n’ont pas pu être mises à jour.</p>}
            {!list.isError && list.data && list.data.length === 0 && (
              <p className="px-3 py-6 text-center text-sm text-slate-500">
                Aucune notification.<br />
                Enregistre une recherche pour être alerté des nouvelles annonces.
              </p>
            )}
            {!list.isError && list.data?.map((n) => (
              <button
                key={n.id}
                onClick={() => openNotif(n.id, n.url)}
                className={`flex w-full items-start gap-2 border-b border-l-2 border-slate-50 px-3 py-2.5 text-left hover:bg-slate-50 ${
                  n.read ? "border-l-transparent" : "border-l-red-500 bg-red-50/40"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read ? "bg-white ring-1 ring-slate-200" : "bg-red-500"}`}
                />
                <span className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-800">{n.title}</p>
                  {n.body && <p className="text-xs text-slate-500">{n.body}</p>}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Footer() {
  const { pathname } = useLocation();
  return pathname === "/" ? null : <MarketplaceFooter />;
}

function BottomNav() {
  const loc = useLocation();
  const items = [
    { to: "/", label: "Accueil", icon: Home },
    { to: "/recherche-universelle", label: "Rechercher", icon: Search },
    { to: "/favoris", label: "Favoris", icon: Heart },
    { to: "/vendre", label: "Publier", icon: PlusCircle },
    { to: "/messagerie", label: "Messages", icon: MessageSquare },
    { to: "/compte", label: "Compte", icon: User },
  ];
  return (
    <nav aria-label="Navigation principale" className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-6 border-t border-slate-200 bg-white shadow-[0_-4px_18px_rgba(15,23,42,0.07)] lg:hidden" style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
      {items.map((it) => {
        const Icon = it.icon;
        const active = loc.pathname === it.to;
        return (
          <Link
            key={it.to}
            to={it.to}
            aria-current={active ? "page" : undefined}
            className={`flex min-w-0 flex-col items-center justify-center gap-1 py-2.5 text-[10px] min-[380px]:text-[11px] font-semibold leading-tight focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#b88b23] ${
              active ? "text-brand font-extrabold" : "text-slate-800"
            }`}
          >
            <Icon size={22} strokeWidth={2.5} className={active ? "text-brand" : "text-slate-800"} />
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
}

function BackButton() {
  const location = useLocation();
  const navigate = useNavigate();
  if (location.pathname === "/") return null;
  return (
    <div className="container-page pt-3">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="flex items-center gap-1 text-sm font-medium text-[#6B7280] hover:text-[#111] transition"
      >
        <span className="text-lg leading-none">←</span> Retour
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
  const { pathname } = useLocation();
  const { key: domainKey } = useDomain();
  const isHome = pathname === "/";
  const pleinEcran = ECRANS_PLEIN_ECRAN.includes(pathname) || (isHome && domainKey === "pro");

  return (
    <>
    {pleinEcran ? (
      <div className="min-h-screen">
        <DynamicPWAIcon />
        {children}
      </div>
    ) : (
    <div className="flex min-h-screen flex-col" style={{ "--mka-mobile-header-offset": standaloneTopOffset() ?? "0px" } as CSSProperties}>
      {/* Bascule dynamique de l'icône PWA / favicon selon état d'authentification */}
      <DynamicPWAIcon />
      <Header />
      {/* Spacer pour compenser le header fixe (même décalage que le header).
          Sur desktop home, le header partagé est masqué → pas de spacer (Home gère le sien). */}
      <div className={`h-[72px] ${isHome ? "lg:hidden" : ""}`} style={{ marginTop: standaloneTopOffset() }} />
      <BackButton />
      <main className="flex-1 pb-20 lg:pb-0">{children}</main>
      <Footer />
      <BottomNav />
    </div>
    )}
    {/* Une seule instance, hors du chrome variable : même conversation sur les pages publiques. */}
    <AssistantFlottant />
    </>
  );
}
