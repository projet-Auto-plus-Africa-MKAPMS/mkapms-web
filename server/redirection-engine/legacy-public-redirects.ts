import type { Express } from "express";
import { SHOP_PUBLIC_ENTRY, LEGACY_SITEMAP_ENTRY, CANONICAL_SITEMAP_ENTRY } from "../../shared/legacy-public-entries.js";

/** Compatibilité HTTP explicite : pas de redirection arbitraire, aucun paramètre
 * ou renseignement de session transmis à une autre plateforme. Le site SHOP
 * reste indépendant de la plateforme automobile. */
export function registerLegacyPublicRedirects(app: Express) {
  app.get("/boutique", (_req, res) => res.redirect(302, SHOP_PUBLIC_ENTRY));
  app.get(LEGACY_SITEMAP_ENTRY, (_req, res) => res.redirect(301, CANONICAL_SITEMAP_ENTRY));
}
