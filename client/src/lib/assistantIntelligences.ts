/** Signaux entre les accès publics et l’unique conversation du Layout MAIN. */
import { useEffect, useState, useSyncExternalStore } from "react";
import { WORLD_COUNTRIES } from "@shared/countries";

const EVENEMENT = "mkapms:intelligences";
const ETAT_PANNEAU = "mkapms:intelligences-panneau";
export type Ordre = "ouvrir" | "fermer" | { type: "question"; question: string; domaine: string; envoyer: boolean; accepter: () => void };
let panneauOuvert = false;
let flottantVisible = false;
const abonnementsVisibilite = new Set<() => void>();
function abonnerVisibilite(notifier: () => void): () => void {
  abonnementsVisibilite.add(notifier);
  return () => { abonnementsVisibilite.delete(notifier); };
}
export function publierVisibiliteFlottantIntelligences(visible: boolean): void {
  if (visible === flottantVisible) return;
  flottantVisible = visible;
  abonnementsVisibilite.forEach(notifier => notifier());
}
export function useFlottantIntelligencesVisible(): boolean {
  return useSyncExternalStore(abonnerVisibilite, () => flottantVisible, () => false);
}

export function ouvrirIntelligences(): void {
  window.dispatchEvent(new CustomEvent<Ordre>(EVENEMENT, { detail: "ouvrir" }));
}
export function fermerIntelligences(): void {
  window.dispatchEvent(new CustomEvent<Ordre>(EVENEMENT, { detail: "fermer" }));
}
/** Le portail complet sert de point d’entrée au même fil, et ne déclenche jamais une seconde mutation. */
export function proposerQuestionIntelligences(question: string, domaine: string, envoyer = false): boolean {
  let accepte = false;
  window.dispatchEvent(new CustomEvent<Ordre>(EVENEMENT, { detail: { type: "question", question, domaine, envoyer, accepter: () => { accepte = true; } } }));
  return accepte;
}
export function useOrdreIntelligences(onOrdre: (ordre: Ordre) => void): void {
  useEffect(() => {
    const ecoute = (e: Event) => onOrdre((e as CustomEvent<Ordre>).detail);
    window.addEventListener(EVENEMENT, ecoute);
    return () => window.removeEventListener(EVENEMENT, ecoute);
  }, [onOrdre]);
}
export function publierEtatPanneauIntelligences(ouvert: boolean): void {
  panneauOuvert = ouvert;
  window.dispatchEvent(new CustomEvent<boolean>(ETAT_PANNEAU, { detail: ouvert }));
}
export function usePanneauIntelligencesOuvert(): boolean {
  const [ouvert, setOuvert] = useState(panneauOuvert);
  useEffect(() => {
    const ecoute = (e: Event) => setOuvert((e as CustomEvent<boolean>).detail === true);
    window.addEventListener(ETAT_PANNEAU, ecoute);
    setOuvert(panneauOuvert);
    return () => window.removeEventListener(ETAT_PANNEAU, ecoute);
  }, []);
  return ouvert;
}

// Liste positive de parcours clients publics : les espaces de compte, documents,
// paiements, dossiers privés, Direction/Command et les inconnus ne reçoivent pas
// le mini-portail. Cette restriction d'interface ne remplace jamais le RBAC.
const PAGES_PUBLIQUES = new Set([
  "/", "/b2b", "/univers", "/services", "/rejoindre", "/recherche", "/rechercher", "/recherche-universelle", "/pres-de-moi", "/intelligences",
  "/acheter", "/acheter/particulier", "/acheter/professionnel", "/acheter/mkapms-officiel", "/acheter/moto", "/acheter/utilitaires", "/acheter/camions", "/acheter/minibus", "/acheter/camions-engins", "/acheter/vtc-taxi", "/acheter/promotions", "/acheter/encheres", "/acheter/estimation", "/acheter/historique-vehicule", "/acheter/reprise",
  "/louer", "/louer/particulier", "/louer/pro", "/louer/vtc-taxi", "/louer/utilitaires", "/louer/camions", "/louer/minibus", "/louer/mkapms", "/louer/comparateur", "/louer/loa", "/louer/certifies", "/louer/assistance",
  "/garages", "/devis", "/reparer", "/garage-plus", "/garage-auto", "/garage/controle-technique", "/garage/carrosserie-garage", "/garage/centre-lavage", "/garage/assistance-routiere",
  "/pieces", "/pieces/retours-pieces", "/livraison", "/livraison-vehicule", "/depannage", "/vtc-taxi", "/import-africa", "/historique", "/carte",
  "/abonnements", "/aide", "/confidentialite", "/confiance", "/mission", "/missions-professionnelles", "/comptables", "/finance", "/demarches", "/marketing",
  "/vendre", "/vehicule-sur-commande", "/comparateur", "/voiture-occasion", "/moto-occasion", "/location-voiture", "/encheres",
  "/investisseurs/espace-investisseurs", "/investisseurs/objectif-global", "/ia/abonnements/automobile",
  "/partenaires", "/garage", "/garage/depannage-garage", "/garage/boutique-pieces", "/depot-vente", "/louer/livraison",
  "/finance/objectif-finance", "/finance/garantie-securite", "/finance/l-o-a-finance",
  "/marketing/publicites-pro", "/marketing/espaces-publicitaires", "/marketing/programme-fidelite", "/marketing/programme-parrainage", "/marketing/codes-promotionnels",
  "/pieces/objectif-pieces", "/pieces/pieces-accessoires", "/pieces/pieces-batteries", "/pieces/pieces-carrosserie", "/pieces/pieces-eclairage", "/pieces/pieces-freinage", "/pieces/pieces-huiles", "/pieces/pieces-moteur", "/pieces/pieces-pneumatiques", "/pieces/pieces-suspension", "/pieces/recherche-intelligente-pieces", "/pieces/vendeurs-pieces", "/operations/controle-qualite-global",
]);
const PAGES_PUBLIC_DETAIL = /^\/(?:vehicule|pieces\/produit|garages|acheter\/(?:particulier|professionnel|mkapms-officiel)\/vehicule|louer\/(?:particulier|pro|vtc-taxi|utilitaires|camions|minibus|mkapms)\/vehicule|publicite)\/[^/]+\/?$/;
const PAGES_SEO = /^\/(?:ville|pays|region|marque|carburant|service|piece|location|reparation)\/[^/]+(?:\/[^/]+)?\/?$/;
const normalisePays = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[\s\p{P}]+/gu," ").trim();
const paysPublics = new Set(WORLD_COUNTRIES.flatMap(c=>[c.code.toLowerCase(),normalisePays(c.name)]));
export function routeAssistantPublic(pathname: string, search: string, hostname: string): boolean {
  const h = hostname.toLowerCase().split(":")[0];
  if (h === "mkapms.shop" || h.endsWith(".mkapms.shop") || h.startsWith("shop.") || h.startsWith("boutique.")) return false;
  const path = pathname.toLowerCase().replace(/\/+$/, "") || "/";
  const params = new URLSearchParams(search);
  if (path === "/location/mes-candidatures") return false;
  if ([...params.keys()].some(key=>/^(direction|admin|panier|commande|commandes|mon-cabinet|dossier|token|jeton|key|password|code|reference|email|vin|plaque|checkout|session|reset|auth)$/i.test(key)) ||
    ["commandes","suivi","dossier","kyc","versements"].includes(params.get("onglet")??"")) return false;
  if (PAGES_PUBLIQUES.has(path) || PAGES_PUBLIC_DETAIL.test(path) || PAGES_SEO.test(path)) return true;
  const parts = path.split("/").filter(Boolean);
  if (parts.length !== 2 && parts.length !== 3) return false;
  // Recherche locale /pays/ville[/modele] : uniquement un vrai pays ISO/libellé.
  try { return paysPublics.has(normalisePays(decodeURIComponent(parts[0]))); } catch { return false; }
}
