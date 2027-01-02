/**
 * <DynamicPWAIcon /> — bascule dynamique de l'icône PWA / favicon
 * selon l'état d'authentification, et de l'identité PWA (manifest,
 * icône Apple, titre) selon la zone : AL-HUDHUD·M (demande PDG) a sa
 * propre identité installable — "Ajouter à l'écran d'accueil" doit
 * créer une app à part, avec son propre lien et son icône, tout en
 * restant le même site et le même moteur IA (aucun doublon côté
 * serveur, voir server/intelligences/index.ts).
 *
 * - Visiteur non connecté  → /icon-192-open.png   (Version 2 – Lune / Expansion)
 * - Utilisateur connecté   → /icon-192-closed.png (Version 1 – Terre / Unité)
 *
 * Le manifeste MAIN conserve son identité et son URL de lancement ; seules
 * ses icônes d’installation utilisent le visuel vitrine approuvé.
 * Les favicons du document suivent la session vérifiée ; apple-touch-icon
 * représente l’icône vitrine de première installation MAIN. Le système d'exploitation peut garder son icône installée en
 * cache : aucune modification dynamique d'un raccourci iOS/Android installé
 * ou d'une icône de l'application native n'est promise par ce composant.
 */
import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { isCommandPwaPresentation,isIntelligencePwaScopedPath } from "../lib/appVariant";

function setIconHref(rel: string, href: string, sizes?: string) {
  // Récupère ou crée la balise <link rel="..." sizes="...">
  const selector = sizes ? `link[rel='${rel}'][sizes='${sizes}']` : `link[rel='${rel}']`;
  let el = document.head.querySelector<HTMLLinkElement>(selector);
  if (!el) {
    el = document.createElement("link");
    el.rel = rel;
    if (sizes) el.sizes = sizes;
    document.head.appendChild(el);
  }
  // URLs distinctes : aucune invalidation de cache à chaque rendu.
  el.href = href;
}

const MANIFEST_DEFAUT = "/manifest.webmanifest";
const MANIFEST_INTELLIGENCE = "/manifest-intelligence.webmanifest";
const TITRE_APPLE_DEFAUT = "MKA.P-MS";
const TITRE_APPLE_INTELLIGENCE = "AL-HUDHUD·M";
const ICONE_APPLE_DEFAUT = "/icon-grandpublic-vitrine-v2-180.png";
const ICONE_APPLE_INTELLIGENCE = "/icon-intelligence-vitrine-v2-180.png";

export function DynamicPWAIcon() {
  const { user,token,isSessionLoading } = useAuth();
  const membre = !!user && !!token && !isSessionLoading;
  const { pathname } = useLocation();
  const standaloneIA = isIntelligencePwaScopedPath(window.location.pathname)||/^\/intelligence(?:\/connexion)?\/?$/i.test(pathname);
  const commandPwa=isCommandPwaPresentation();
  const espaceIA = standaloneIA || pathname.startsWith("/intelligence") || pathname.startsWith("/admin/intelligences");

  useEffect(() => {
    const suffix = membre ? "closed" : "open";
    // Éliminer l'ancienne préférence 32px fermée qui primait parfois sur
    // le favicon 192px ouvert. Le navigateur réduit l'asset officiel 192px.
    document.head.querySelectorAll("link[rel='icon'][sizes='32x32']").forEach(el=>el.remove());
    setIconHref("icon", commandPwa ? "/icon-command-private-192.png" : standaloneIA ? "/icon-intelligence-vitrine-v2-192.png" : `/icon-192-${suffix}.png`, "192x192");
    setIconHref("apple-touch-icon", commandPwa ? "/icon-command-private-180.png" : espaceIA ? ICONE_APPLE_INTELLIGENCE : ICONE_APPLE_DEFAUT);

    const manifestEl = document.head.querySelector<HTMLLinkElement>("link[rel='manifest']");
    if (manifestEl) manifestEl.href = commandPwa ? "/manifest-command.webmanifest" : espaceIA ? MANIFEST_INTELLIGENCE : MANIFEST_DEFAUT;

    const titreAppleEl = document.head.querySelector<HTMLMetaElement>("meta[name='apple-mobile-web-app-title']");
    if (titreAppleEl) titreAppleEl.content = commandPwa ? "MKA.P-MS COMMAND" : espaceIA ? TITRE_APPLE_INTELLIGENCE : TITRE_APPLE_DEFAUT;
  }, [membre, espaceIA, standaloneIA, commandPwa]);
  return null;
}

export default DynamicPWAIcon;
