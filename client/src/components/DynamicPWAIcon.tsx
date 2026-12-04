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
 * ⚠️ Limitation iOS Safari : une fois qu'une PWA est ajoutée à l'écran
 * d'accueil iPhone, iOS ne re-télécharge JAMAIS l'icône, quel que soit
 * ce qu'on fait côté client. Cette bascule dynamique est donc effective :
 *   ✅ dans l'onglet Safari (favicon)
 *   ✅ dans la barre d'onglets Chrome/Firefox (favicon)
 *   ✅ dans les PWA Android nouvellement installées après connexion
 *   ❌ pour les PWA iOS déjà installées (limitation Apple)
 */
import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "../lib/auth";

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
  // Cache-buster léger pour forcer le refetch au changement d'état
  el.href = `${href}?v=${Date.now()}`;
}

const MANIFEST_DEFAUT = "/manifest.webmanifest";
const MANIFEST_INTELLIGENCE = "/manifest-intelligence.webmanifest";
const TITRE_APPLE_DEFAUT = "MKA.P-MS";
const TITRE_APPLE_INTELLIGENCE = "AL-HUDHUD·M";
const ICONE_APPLE_INTELLIGENCE = "/icon-intelligence-192.png";

export function DynamicPWAIcon() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const espaceIA = pathname.startsWith("/intelligence") || pathname.startsWith("/admin/intelligences");

  useEffect(() => {
    const suffix = user ? "closed" : "open";
    setIconHref("icon", `/favicon.png`);
    setIconHref("icon", `/icon-192-${suffix}.png`, "192x192");
    setIconHref("apple-touch-icon", espaceIA ? ICONE_APPLE_INTELLIGENCE : `/icon-192-${suffix}.png`);

    const manifestEl = document.head.querySelector<HTMLLinkElement>("link[rel='manifest']");
    if (manifestEl) manifestEl.href = espaceIA ? MANIFEST_INTELLIGENCE : MANIFEST_DEFAUT;

    const titreAppleEl = document.head.querySelector<HTMLMetaElement>("meta[name='apple-mobile-web-app-title']");
    if (titreAppleEl) titreAppleEl.content = espaceIA ? TITRE_APPLE_INTELLIGENCE : TITRE_APPLE_DEFAUT;
  }, [user?.id, espaceIA]);
  return null;
}

export default DynamicPWAIcon;
