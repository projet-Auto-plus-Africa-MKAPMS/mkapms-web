import {vehiclePublicSupplierMasks,neutralSourcedMedia,partPublicSupplierMasks,publicSourcedPart} from "./modules/supplier-public-boundary.js";
import {pourLePublic} from "./modules/annonce-publique.js";
import { publicGarageVisibleSql } from "./public-garage-visibility.js";
import { publicGarageText, declaredGarageServices } from "../shared/garage-public-profile.js";
/**
 * MKA.P-MS — SEO indépendant par domaine (Règle 6)
 *
 * Chaque domaine possède :
 *   - son propre sitemap.xml
 *   - ses propres métadonnées (title, description)
 *   - ses propres balises SEO (Open Graph, Twitter Card, JSON-LD)
 *   - ses propres mots-clés
 *   - son propre robots.txt
 *
 * Tout en partageant la même base de données d'annonces.
 */

import type { Request, Response } from "express";
import { B2B_METIER_SEO, getB2BMetier } from "../shared/seo-canonical.js";
import { and, desc, eq, isNotNull, sql } from "drizzle-orm";
import { db } from "./db.js";
import { annonces, annoncePhotos, seoPages, garagesPublics, partsCatalog, partsShops } from "./schema.js";
import { resolveDomain, type DomainKey } from "./domain.js";
import { PUBLIC_STATIC_PATHS, indexKind, validProgrammaticPage, excludedHtml, excludedPageHtml, isPublicListingReference, NON_PUBLIC_LISTING_REFERENCE_PATTERN } from "./seo-index-policy.js";
import { STATIC_SEO, breadcrumbSchema, homeSchema } from "./seo-static.js";
import { reputationJsonLdBlock } from "./reputation-engine/seo.js";
import { env } from "./env.js";
import { listLanguages } from "./language-os/index.js";
import {
  PROVIDER_META_NAME,
  VERIFICATION_PROVIDERS,
  scheduleVerificationRefresh,
  tokensFor,
} from "./site-verification/index.js";
import {
  publicReputationPage,
  universWithPublicReviews,
} from "./reputation-engine/public-pages.js";

// ─── Utilitaires ─────────────────────────────────────────────────────────────

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function baseUrlFrom(req: Request): string {
  const envUrl = process.env.PUBLIC_BASE_URL;
  if (envUrl) return envUrl.replace(/\/$/, "");
  const proto = (req.headers["x-forwarded-proto"] as string) || req.protocol || "https";
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  return `${proto}://${host}`;
}

function hostFrom(req: Request): string {
  return (
    (req.headers["x-forwarded-host"] as string) ||
    (req.headers.host as string) ||
    "mkapms.fr"
  );
}

// ─── Métadonnées SEO par domaine ──────────────────────────────────────────────

interface DomainSeoMeta {
  siteName: string;
  defaultTitle: string;
  defaultDescription: string;
  keywords: string;
  lang: string;
  ogLocale: string;
  /** Chemins statiques à inclure dans le sitemap */
  staticPaths: string[];
}

const DOMAIN_SEO: Record<DomainKey, DomainSeoMeta> = {
  fr: {
    siteName: "MKA.P-MS France",
    defaultTitle: "Achat, vente, location et réparation automobile | MKA.P-MS",
    defaultDescription:
      "Recherchez un véhicule à acheter ou à louer, déposez une annonce et trouvez un garage. Consultez les offres et prestations disponibles selon votre pays et votre ville.",
    keywords:
      "voiture occasion, achat voiture, vente voiture, location voiture, garage, mécanicien à domicile, réparation voiture à domicile, diagnostic automobile, marketplace automobile, France, particulier, professionnel",
    lang: "fr",
    ogLocale: "fr_FR",
    staticPaths: [
      "/",
      "/acheter",
      "/acheter/particulier",
      "/acheter/professionnel",
      "/acheter/mkapms-officiel",
      "/acheter/minibus",
      "/acheter/camions-engins",
      "/louer",
      "/vendre",
      "/garages",
      "/garage",
      "/garage/demande-devis",
      "/pieces",
      "/devis",
      "/finance",
      "/demarches",
      "/livraison",
      "/depannage",
      "/univers",
      "/intelligences",
      "/ia/abonnements", "/ia/abonnements/automobile",
      "/abonnements",
      "/confiance",
      "/aide",
      "/confidentialite",
      "/mission",
    ],
  },
  pro: {
    siteName: "MKA.P-MS Pro",
    defaultTitle: "Services automobiles pour les professionnels | MKA.P-MS Pro",
    defaultDescription:
      "Découvrez les services destinés aux garages, vendeurs, loueurs et entreprises automobiles, ainsi que les parcours de candidature et les outils accessibles selon votre activité.",
    keywords:
      "plateforme automobile B2B, gestion flotte, concessionnaire, importateur exportateur, garage professionnel, API automobile, abonnement pro, franchise auto",
    lang: "fr",
    ogLocale: "fr_FR",
    staticPaths: [
      "/",
      "/espace-pro",
      "/garage-plus",
      "/atelier-pro",
      "/comptabilite",
      "/finance",
      "/entreprises/gestion-parc",
      "/labs/place-marche-b2-b",
      "/import-africa",
      "/labs/data-cloud-auto",
      "/abonnements",
      "/partenaires/inscription-partenaire",
      "/rejoindre",
      "/devis",
      "/vente/resume-vendeur",
      "/mission",
    ],
  },
  site: {
    siteName: "MKA.P-MS World",
    defaultTitle: "Achat, vente, location et services automobiles | MKA.P-MS",
    defaultDescription:
      "Recherchez un véhicule à acheter ou à louer, publiez une annonce et explorez les services automobiles selon votre pays. Les offres et modalités dépendent des disponibilités locales.",
    keywords:
      "global automotive marketplace, buy car worldwide, sell car international, vehicle rental, auto repair network, Africa, Europe, Middle East, car platform",
    lang: "fr",
    ogLocale: "fr_FR",
    staticPaths: [
      "/",
      "/acheter",
      "/louer",
      "/vendre",
      "/garages",
      "/mk-global-engine",
      "/expansion/phase-europe",
      "/expansion/phase-afrique-nord",
      "/expansion/phase-afrique-ouest",
      "/expansion/phase-moyen-orient",
      "/expansion/phase-amerique-nord",
      "/expansion/phase-asie",
      "/abonnements",
      "/partenaires/inscription-partenaire",
      "/rejoindre",
      "/aide",
      "/confiance",
      "/confidentialite",
      "/devis",
      "/mission",
    ],
  },
};

// ─── SEO multilingue : alternates hreflang (Priorité 2) ──────────────────────
//
// Chaque langue publique pointe vers son domaine. Une seule URL par langue
// (pas de doublon fr↔pro qui déclencherait un conflit hreflang côté Google).
// `x-default` renvoie vers le portail international.
//
// `www.` explicite, jamais le nu : constaté le 26/11/2026 (signalement Search
// Console « Introuvable (404) ») que mkapms.fr et mkapms.pro nus n'ont aucun
// enregistrement DNS (seul leur www. pointe vers Railway) — Google ne peut
// même pas se connecter à l'alternate hreflang annoncé sur CHAQUE page. Pour
// mkapms.site, le nu existe mais redirige (301) vers son www. : un hreflang ne
// doit jamais cibler une URL qui redirige. Tant que mkapms.fr/.pro nus ne sont
// pas câblés côté DNS (hors de portée depuis le code), on annonce les hôtes
// qui répondent réellement en 200.
const HREFLANG_DOMAINS: ReadonlyArray<{ hreflang: string; origin: string }> = [
  { hreflang: "fr-FR", origin: "https://www.mkapms.fr" },
  { hreflang: "fr", origin: "https://www.mkapms.site" },
  { hreflang: "x-default", origin: "https://www.mkapms.site" },
];

/**
 * Langues publiques actives selon le Language OS : une langue désactivée par
 * la direction ne doit plus être annoncée à Google. Rafraîchi à chaque rendu
 * SSR (best-effort : sans base, toutes les langues déclarées restent servies).
 */
let languesActives: ReadonlySet<string> | null = null;
let languesActivesLuesA = 0;
async function refreshPublicLanguages(): Promise<void> {
  if (Date.now() - languesActivesLuesA < 60_000) return;
  languesActivesLuesA = Date.now();
  try {
    const rows = await listLanguages(true);
    languesActives = rows.length ? new Set(rows.map((r) => r.code)) : null;
  } catch {
    languesActives = null;
  }
}

/**
 * Construit les balises <link rel="alternate" hreflang> pour un chemin donné,
 * afin que chaque langue soit indexée indépendamment (P2 — SEO par langue).
 */
function hreflangLinks(path: string, canonical: string): string {
  if (new URL(canonical).hostname === "www.mkapms.pro") return "";
  const clean = path.startsWith("/") ? path : `/${path}`;
  return HREFLANG_DOMAINS.filter(
    (d) => d.hreflang === "x-default" || !languesActives || languesActives.has(d.hreflang.split("-")[0]),
  ).map(
    (d) => `<link rel="alternate" hreflang="${d.hreflang}" href="${escapeHtml(`${d.origin}${clean}`)}" />`,
  ).join("\n    ");
}

/** Extrait le chemin (pathname) d'une URL canonique absolue, avec repli sûr. */
function pathFromCanonical(canonical: string): string {
  try {
    const url = new URL(canonical); return url.pathname + url.search || "/";
  } catch {
    return "/";
  }
}

// ─── SEO Annonce ──────────────────────────────────────────────────────────────

const publishedIndexableListing = () => and(eq(annonces.status,"publiee"), sql`coalesce(btrim(${annonces.reference}), '') !~* ${NON_PUBLIC_LISTING_REFERENCE_PATTERN}`);

async function annonceSeoHead(
  id: number,
  baseUrl: string,
  domainKey: DomainKey,
): Promise<string | null> {
  const [raw] = await db.select().from(annonces).where(eq(annonces.id, id)).limit(1);
  if (!raw || raw.status !== "publiee" || !isPublicListingReference(raw.reference)) return null;
  const mask=raw.ownership==="partenaire"?(await vehiclePublicSupplierMasks([id])).get(id):undefined;
  const a=pourLePublic(raw,mask);

  const photos = await db
    .select()
    .from(annoncePhotos)
    .where(eq(annoncePhotos.annonceId, id))
    .orderBy(annoncePhotos.ordre);

  const meta = DOMAIN_SEO[domainKey];
  const url = `${baseUrl}/vehicule/${a.id}`;
  const prix = Number(a.prix) || 0;

  const title = `${a.titre} — ${a.marque} ${a.modele}${a.annee ? ` (${a.annee})` : ""} | ${meta.siteName}`;
  const descParts = [
    `${a.marque} ${a.modele}`,
    a.annee ? `${a.annee}` : "",
    a.kilometrage ? `${a.kilometrage.toLocaleString("fr-FR")} km` : "",
    a.carburant,
    a.ville ? `à ${a.ville}` : "",
    prix ? `— ${prix.toLocaleString("fr-FR")} €` : "",
  ].filter(Boolean);
  const description = (a.description?.slice(0, 200) || descParts.join(" · "))
    .replace(/\s+/g, " ")
    .trim();
  // Une photo stockée en data: URI (base64, faute de stockage objet pour cette annonce) n'est pas une
  // image au sens de Google (ni og:image, ni schema.org/image) : elle ne gonfle la page que pour rien,
  // et peut faire rejeter la validation des données structurées. On l'écarte, jamais on ne l'expose.
  const photosUrlReelles = photos.filter((p) => /^https?:\/\//i.test(p.url)&&(a.ownership!=="partenaire"||neutralSourcedMedia(p.url,mask??[])!==null));
  // Repli vers un fichier qui existe réellement (l'ancien /favicon.svg n'existe pas — bug connu, corrigé ici).
  const image = photosUrlReelles[0]?.url || `${baseUrl}/logo-open.png`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": a.type === "vente" ? "Vehicle" : "Product",
    name: a.titre,
    description,
    brand: a.marque,
    model: a.modele,
    ...(a.annee ? { vehicleModelDate: String(a.annee) } : {}),
    ...(a.kilometrage
      ? { mileageFromOdometer: { "@type": "QuantitativeValue", value: a.kilometrage, unitCode: "KMT" } }
      : {}),
    ...(a.carburant ? { fuelType: a.carburant } : {}),
    ...(photosUrlReelles.length > 0 ? { image: photosUrlReelles.map((p) => p.url).slice(0, 8) } : {}),
    url,
    sku: a.reference || `MKA-A-${a.id}`,
    offers: {
      "@type": "Offer",
      price: prix,
      priceCurrency: a.devise || "EUR",
      availability: "https://schema.org/InStock",
      url,
    },
  };

  // Alternates hreflang par langue (une URL par langue — cf. hreflangLinks).
  const hreflang = hreflangLinks(`/vehicule/${a.id}`, url);

  return [
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="description" content="${escapeHtml(description)}" />`,
    `<link rel="canonical" href="${escapeHtml(url)}" />`,
    hreflang,
    `<meta property="og:type" content="product" />`,
    `<meta property="og:site_name" content="${escapeHtml(meta.siteName)}" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:image" content="${escapeHtml(image)}" />`,
    `<meta property="og:url" content="${escapeHtml(url)}" />`,
    `<meta property="og:locale" content="${meta.ogLocale}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(image)}" />`,
    `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, "\\u003c")}</script>`,
  ].join("\n    ");
}

// ─── Constructeur de <head> générique ─────────────────────────────────────────

interface HeadInput {
  title: string;
  description: string;
  canonical: string;
  keywords?: string;
  image?: string;
  type?: string;
  lang: string;
  jsonLd?: object[];
}

function buildHead(h: HeadInput): string {
  const parts = [
    `<title>${escapeHtml(h.title)}</title>`,
    `<meta name="description" content="${escapeHtml(h.description)}" />`,
    `<link rel="canonical" href="${escapeHtml(h.canonical)}" />`,
    hreflangLinks(pathFromCanonical(h.canonical), h.canonical),
    `<meta property="og:type" content="${h.type || "website"}" />`,
    `<meta property="og:title" content="${escapeHtml(h.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(h.description)}" />`,
    h.image ? `<meta property="og:image" content="${escapeHtml(h.image)}" />` : "",
    `<meta property="og:url" content="${escapeHtml(h.canonical)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(h.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(h.description)}" />`,
    h.image ? `<meta name="twitter:image" content="${escapeHtml(h.image)}" />` : "",
    ...(h.jsonLd || []).map(
      (j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, "\\u003c")}</script>`,
    ),
  ];
  return parts.filter(Boolean).join("\n    ");
}

/** SEO d'une page publique curée (marque, achat, location, garages, pièces…). */
function staticSeoHead(path: string, baseUrl: string, domainKey: DomainKey, query = ""): string | null {
  const meta = DOMAIN_SEO[domainKey];
  const s = STATIC_SEO[path];
  const canonical = `${baseUrl}${path}`;
  const jsonLd: object[] = [];
  const metier = (path === "/b2b" || (path === "/" && domainKey === "pro")) ? getB2BMetier(new URLSearchParams(query).get("metier")) : null;
  if (metier) {
    const page = B2B_METIER_SEO[metier];
    return buildHead({ title: `${page.title} | ${meta.siteName}`, description: page.description, canonical: `${baseUrl}/b2b?metier=${metier}`, lang: meta.lang });
  }

  if (path === "/") {
    jsonLd.push(...homeSchema(baseUrl, meta.siteName));
    return buildHead({
      title: meta.defaultTitle,
      description: meta.defaultDescription,
      keywords: meta.keywords,
      canonical: `${baseUrl}/`,
      lang: meta.lang,
      jsonLd,
    });
  }

  if (!s) return null;
  jsonLd.push(breadcrumbSchema(baseUrl, path, s.title));
  if (s.schema) jsonLd.push(s.schema);
  return buildHead({
    title: s.title.includes("MKA.P-MS") ? s.title : `${s.title} | ${meta.siteName}`,
    description: s.description,
    keywords: s.keywords || meta.keywords,
    canonical,
    lang: meta.lang,
    jsonLd,
  });
}

/** SEO d'une page programmatique enregistrée en base (seo_pages). */
async function seoPageHead(path: string, baseUrl: string, domainKey: DomainKey): Promise<string | null> {
  const slug = path.replace(/^\/+/, "").replace(/\/+$/, "");
  if (!slug) return null;
  const meta = DOMAIN_SEO[domainKey];
  let row: typeof seoPages.$inferSelect | undefined;
  try {
    [row] = await db
      .select()
      .from(seoPages)
      .where(and(eq(seoPages.slug, slug), eq(seoPages.indexed, true)))
      .limit(1);
  } catch {
    return null;
  }
  if (!row || !validProgrammaticPage(row)) return null;
  const jsonLd: object[] = [];
  if (row.schemaMarkup && typeof row.schemaMarkup === "object") jsonLd.push(row.schemaMarkup as object);
  jsonLd.push(breadcrumbSchema(baseUrl, "/" + slug, row.title));
  return buildHead({
    title: row.title.includes("MKA") ? row.title : `${row.title} | ${meta.siteName}`,
    description: row.metaDescription,
    keywords: Array.isArray(row.keywords) ? (row.keywords as string[]).join(", ") : meta.keywords,
    canonical: `${baseUrl}/${slug}`,
    image: row.ogImage || undefined,
    lang: meta.lang,
    jsonLd,
  });
}

/**
 * SEO d'une fiche garage/professionnel (/garages/:slug) — Phase 19.
 * Chaque fiche est indexée indépendamment avec un schéma AutoRepair
 * (adresse, téléphone, horaires, note moyenne, spécialités).
 */
async function garageSeoHead(path: string, baseUrl: string, domainKey: DomainKey): Promise<string | null> {
  const m = path.match(/^\/garages\/([^/?]+)\/?$/);
  if (!m) return null;
  const ident = decodeURIComponent(m[1]);
  const meta = DOMAIN_SEO[domainKey];

  let g: typeof garagesPublics.$inferSelect | undefined;
  try {
    const byNumericId = /^\d+$/.test(ident);
    [g] = await db
      .select()
      .from(garagesPublics)
      .where(
        and(
          publicGarageVisibleSql,
          byNumericId ? eq(garagesPublics.id, Number(ident)) : eq(garagesPublics.slug, ident),
        ),
      )
      .limit(1);
  } catch {
    return null;
  }
  if (!g) return null;

  const url = `${baseUrl}/garages/${g.slug || g.id}`;
  const ville = g.city ? ` à ${g.city}` : "";
  const specialites = declaredGarageServices(g.specialites, g.services).join(", ");
  const title = `${g.name}${ville} — garage automobile | ${meta.siteName}`;
  const description = (
    publicGarageText(g.description).replace(/\s+/g, " ").trim().slice(0, 200) ||
    `${g.name}${ville} : garage automobile référencé sur MKA.P-MS.` +
      (specialites ? ` Spécialités : ${specialites.slice(0, 120)}.` : "") +
      " Avis, horaires et prise de rendez-vous en ligne."
  );

  // Point 51 — la note structurée vient des avis réellement publiés, pas de la
  // colonne `garages_publics.rating` que le module d'avis n'alimente pas.
  let reputation: Record<string, unknown> = {};
  try {
    reputation = await reputationJsonLdBlock({
      targetType: "garage",
      targetId: g.id,
      univers: "garage",
    });
  } catch {
    reputation = {};
  }

  const address: Record<string, string> = { "@type": "PostalAddress" };
  if (g.addressLine) address.streetAddress = g.addressLine;
  if (g.city) address.addressLocality = g.city;
  if (g.postalCode) address.postalCode = g.postalCode;
  if (g.country) address.addressCountry = g.country;

  const jsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "AutoRepair",
    name: g.name,
    description,
    url,
    address,
    ...(g.logoUrl ? { logo: g.logoUrl, image: g.logoUrl } : {}),
    ...(g.coverUrl ? { image: g.coverUrl } : {}),
    ...(g.latitude && g.longitude
      ? { geo: { "@type": "GeoCoordinates", latitude: Number(g.latitude), longitude: Number(g.longitude) } }
      : {}),
    ...(g.hours ? { openingHours: publicGarageText(g.hours) } : {}),
    ...(specialites ? { knowsAbout: specialites.split(/[,;]/).map((s) => s.trim()).filter(Boolean).slice(0, 12) } : {}),
    ...reputation,
  };

  return buildHead({
    title,
    description,
    keywords: [g.name, `garage ${g.city || ""}`.trim(), "garage automobile", "réparation auto"].filter(Boolean).join(", "),
    canonical: url,
    image: g.coverUrl || g.logoUrl || undefined,
    type: "website",
    lang: meta.lang,
    jsonLd: [jsonLd, breadcrumbSchema(baseUrl, `/garages/${g.slug || g.id}`, g.name)],
  });
}

/**
 * Point 57 — /avis/:univers. Le JSON-LD ne décrit que ce que la page affiche
 * réellement : chaque professionnel avec sa vraie note et son vrai volume.
 * Aucune note d'ensemble n'est déclarée, parce qu'une moyenne mélangeant
 * plusieurs professionnels ne représente aucun d'entre eux.
 */
async function reputationSeoHead(
  path: string,
  baseUrl: string,
  domainKey: DomainKey,
): Promise<string | null> {
  const m = path.match(/^\/avis\/([a-z0-9_-]+)\/?$/i);
  if (!m) return null;
  const meta = DOMAIN_SEO[domainKey];

  let page: Awaited<ReturnType<typeof publicReputationPage>>;
  try {
    page = await publicReputationPage(decodeURIComponent(m[1]), 50);
  } catch {
    return null;
  }

  if (!page.entrees.length || !page.totalAvis) return null;
  const url = `${baseUrl}/avis/${page.univers}`;
  const title = `Avis et notes ${page.libelle} — ${meta.siteName}`;
  const description = page.raison
    ? `${page.libelle} : aucun avis publié pour l'instant sur ${meta.siteName}.`
    : `${page.entrees.length} professionnel(s) ${page.libelle} évalués sur ${meta.siteName}, ${page.totalAvis} avis publiés. Notes réelles, avis vérifiés après transaction.`;

  const items = page.entrees
    .filter((e) => e.nom)
    .map((e, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: {
        "@type": "LocalBusiness",
        name: e.nom,
        ...(e.url ? { url: `${baseUrl}${e.url}` } : {}),
        ...(e.ville || e.pays
          ? {
              address: {
                "@type": "PostalAddress",
                ...(e.ville ? { addressLocality: e.ville } : {}),
                ...(e.pays ? { addressCountry: e.pays } : {}),
              },
            }
          : {}),
        aggregateRating: {
          "@type": "AggregateRating",
          ratingValue: e.noteMoyenne,
          reviewCount: e.avis,
          bestRating: 5,
          worstRating: 1,
        },
      },
    }));

  const jsonLd: Record<string, unknown>[] = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: title,
      description,
      url,
      ...(items.length > 0
        ? {
            mainEntity: {
              "@type": "ItemList",
              numberOfItems: items.length,
              itemListElement: items,
            },
          }
        : {}),
    },
    breadcrumbSchema(baseUrl, `/avis/${page.univers}`, `Avis ${page.libelle}`),
  ];

  return buildHead({
    title,
    description,
    keywords: [`avis ${page.libelle}`, `note ${page.libelle}`, "avis vérifiés", "réputation"].join(", "),
    canonical: url,
    type: "website",
    lang: meta.lang,
    jsonLd,
  });
}

/**
 * Collections réelles par carburant / marque (/carburant/:valeur, /marque/:valeur).
 * Demande PDG : une recherche générique ("véhicule électrique", "Peugeot occasion")
 * doit trouver une vraie page de résultats, pas seulement une fiche isolée. Même
 * discipline que reputationSeoHead : seules les annonces réellement publiées sont
 * listées ; une valeur sans aucune annonce ne reçoit aucune page spécifique (le
 * dispatcheur retombe sur les meta par défaut du domaine) plutôt qu'une page vide
 * prétendant lister des véhicules qui n'existent pas.
 */
const CARBURANT_LABELS: Record<string, string> = {
  essence: "Essence",
  diesel: "Diesel",
  electrique: "Électrique",
  hybride: "Hybride",
  hybride_rechargeable: "Hybride rechargeable",
  gpl: "GPL",
  hydrogene: "Hydrogène",
  ethanol: "Éthanol",
  autre: "Autre",
};

async function collectionSeoHead(
  path: string,
  baseUrl: string,
  domainKey: DomainKey,
): Promise<string | null> {
  const m = path.match(/^\/(carburant|marque)\/([^/?]+)\/?$/);
  if (!m) return null;
  const [, type, encoded] = m;
  const valeur = decodeURIComponent(encoded);
  const meta = DOMAIN_SEO[domainKey];

  let rows: { id: number; marque: string; modele: string; updatedAt: Date | null }[] = [];
  try {
    const where =
      type === "carburant"
        ? and(publishedIndexableListing(), sql`${annonces.carburant}::text = ${valeur}`)
        : and(publishedIndexableListing(), sql`lower(${annonces.marque}) = lower(${valeur})`);
    rows = await db
      .select({ id: annonces.id, marque: annonces.marque, modele: annonces.modele, updatedAt: annonces.updatedAt })
      .from(annonces)
      .where(where)
      .orderBy(desc(annonces.updatedAt))
      .limit(200);
  } catch {
    return null;
  }
  if (!rows.length) return null;

  const label = type === "carburant" ? CARBURANT_LABELS[valeur] || valeur : valeur;
  const url = `${baseUrl}/${type}/${encodeURIComponent(valeur)}`;
  const title = `Véhicules ${label} d'occasion — ${rows.length} annonce${rows.length > 1 ? "s" : ""} | ${meta.siteName}`;
  const description = `${rows.length} véhicule${rows.length > 1 ? "s" : ""} ${type === "carburant" ? label.toLowerCase() : label} publié${rows.length > 1 ? "s" : ""} sur ${meta.siteName}. Achat direct entre particuliers et professionnels, prix réels, annonces vérifiées.`;

  const items = rows.slice(0, 50).map((r, i) => ({
    "@type": "ListItem",
    position: i + 1,
    url: `${baseUrl}/vehicule/${r.id}`,
    name: `${r.marque} ${r.modele}`,
  }));

  const jsonLd: Record<string, unknown>[] = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: title,
      description,
      url,
      mainEntity: { "@type": "ItemList", numberOfItems: items.length, itemListElement: items },
    },
    breadcrumbSchema(baseUrl, `/${type}/${encodeURIComponent(valeur)}`, title),
  ];

  return buildHead({
    title,
    description,
    keywords: [`véhicule ${label}`, `voiture ${label} occasion`, `achat ${label}`, meta.keywords].join(", "),
    canonical: url,
    type: "website",
    lang: meta.lang,
    jsonLd,
  });
}

// ─── Exports publics ──────────────────────────────────────────────────────────

/**
 * Balises de vérification de propriété du site pour tous les moteurs.
 *
 * Devin a déjà branché la méthode « fichier » pour Google (route `/google:jeton.html`).
 * On complète ici avec la méthode « balise HTML meta » — indispensable quand le
 * jeton fourni par Google contient des caractères hors [a-z0-9] (underscores,
 * tirets), ce qui interdit la méthode fichier.
 *
 * Ajoute également le lien app Android :
 *   - <meta name="google-play-app" content="app-id=..."> pour la bannière
 *     Smart App Banner sur Chrome mobile
 *   - <link rel="alternate" href="android-app://..."> pour signaler
 *     l'application à Google Search et faciliter la validation Play Console
 *
 * Toutes les valeurs viennent des variables d'environnement — rien n'est
 * publié tant qu'une variable est vide.
 */
export function siteVerificationMeta(req?: Request): string {
  const parts: string[] = [];

  // Google Search Console — supporte PLUSIEURS jetons séparés par une virgule,
  // dans deux formats : « <jeton> » ou « google<jeton>.html ». Pour chaque
  // jeton, on émet la meta officielle utilisée par la méthode « balise HTML ».
  // Cas ambigu : quand le jeton contient uniquement [a-z0-9] et qu'il est
  // aussi utilisé pour la méthode fichier, la meta reste correcte — Google
  // accepte les deux méthodes en parallèle sur la même propriété.
  // Les jetons proviennent de la variable d'hébergeur ET du jeton collé par le
  // PDG dans la plateforme (Vérification de propriété) : sans accès à
  // l'hébergeur, la propriété du domaine restait invérifiable.
  scheduleVerificationRefresh();
  for (const provider of VERIFICATION_PROVIDERS) {
    for (const jeton of tokensFor(provider)) {
      parts.push(
        `<meta name="${PROVIDER_META_NAME[provider]}" content="${escapeHtml(jeton)}" />`,
      );
    }
  }

  // ─── Application Android — reconnaissance croisée site ↔ Play Store ─────
  // La bannière Smart App Banner de Chrome mobile propose l'installation
  // directement au visiteur, et l'alternate android-app signale l'app à
  // Google Search (indexation croisée). Combiné avec /.well-known/assetlinks.json
  // (Digital Asset Links), Play Console valide la propriété du site.
  if (env.ANDROID_APP_ID) {
    parts.push(
      `<meta name="google-play-app" content="app-id=${escapeHtml(env.ANDROID_APP_ID)}" />`,
    );
    const host = req ? hostFrom(req) : "mkapms.site";
    const p = req?.originalUrl || "/";
    parts.push(
      `<link rel="alternate" href="android-app://${escapeHtml(env.ANDROID_APP_ID)}/https/${escapeHtml(host)}${escapeHtml(p)}" />`,
    );
  }

  return parts.join("\n    ");
}

/**
 * Injecte les balises SEO par page dans l'index.html servi aux robots.
 * Ordre de résolution : annonce (/vehicule/:id) → page programmatique
 * (seo_pages) → page publique curée → meta par défaut du domaine.
 * Le nom est conservé pour compatibilité avec les appels existants.
 */
export async function injectAnnonceSeo(req: Request, html: string): Promise<string> {
  await refreshPublicLanguages();
  const host = hostFrom(req);
  const domainKey = resolveDomain(host);
  const meta = DOMAIN_SEO[domainKey];
  const baseUrl = baseUrlFrom(req);
  const path = req.path.replace(/\/+$/, "") || "/";
  const kind = indexKind(path, domainKey, req.originalUrl.split("?")[1] || "");
  if (kind === "excluded") return excludedPageHtml(html, path);

  // Meta transversales du domaine (toujours présentes)
  // + balises de vérification de propriété du site (Google, Bing, Yandex,
  //   Facebook, Pinterest) issues des variables d'environnement Railway.
  // + balises app Android (google-play-app + link alternate android-app)
  //   pour la reconnaissance Play Console et la Smart App Banner Chrome.
  const verificationMeta = siteVerificationMeta(req);
  // Keep the domain-specific metadata as the single authoritative OG declaration.
  const template = html
    .replace(/<meta\s+property="og:site_name"[^>]*>/i, "")
    .replace(/<meta\s+property="og:locale"[^>]*>/i, "");
  const domainMeta = [
    `<meta property="og:site_name" content="${escapeHtml(meta.siteName)}" />`,
    `<meta property="og:locale" content="${meta.ogLocale}" />`,
    verificationMeta,
  ]
    .filter((s) => s.length > 0)
    .join("\n    ");

  // <head> spécifique à la page (title/description/canonical/OG/JSON-LD)
  let pageHead: string | null = null;
  try {
    if (kind === "listing") pageHead = await annonceSeoHead(Number(path.split("/").pop()), baseUrl, domainKey);
    if (kind === "garage") pageHead = await garageSeoHead(path, baseUrl, domainKey);
    if (kind === "review") pageHead = await reputationSeoHead(path, baseUrl, domainKey);
    if (kind === "collection") pageHead = await collectionSeoHead(path, baseUrl, domainKey);
    if (kind === "programmatic") pageHead = await seoPageHead(path, baseUrl, domainKey);
    if (kind === "part") {
      const [raw] = await db.select({ id:partsCatalog.id,shopId:partsCatalog.shopId,fournisseurId:partsCatalog.fournisseurId,nom: partsCatalog.nom, description: partsCatalog.description })
        .from(partsCatalog).innerJoin(partsShops, eq(partsCatalog.shopId, partsShops.id))
        .where(and(eq(partsCatalog.id, Number(path.split("/").pop())), eq(partsCatalog.active, true), eq(partsShops.active, true))).limit(1);
      const part=raw?publicSourcedPart(raw,(await partPublicSupplierMasks([raw])).get(raw.id)):null;
      if (part) pageHead = buildHead({ title: `${part.nom} | ${meta.siteName}`, description: part.description?.slice(0, 300) || part.nom, canonical: baseUrl + path, lang: meta.lang });
    }
    if (kind === "static") pageHead = staticSeoHead(path, baseUrl, domainKey, req.originalUrl.split("?")[1] || "");
  } catch {
    pageHead = null;
  }

  if (pageHead) {
    // La page fournit son propre title/description/OG → on retire ceux par défaut
    // du template pour éviter les doublons vus par Google.
    const cleaned = template
      .replace(/<title>[\s\S]*?<\/title>/, "")
      .replace(/<meta\s+name="description"[^>]*>/i, "")
      .replace(/<meta\s+property="og:title"[^>]*>/i, "")
      .replace(/<meta\s+property="og:description"[^>]*>/i, "")
      .replace(/<meta\s+name="twitter:title"[^>]*>/i, "")
      .replace(/<meta\s+name="twitter:description"[^>]*>/i, "");
    return cleaned.replace("<!--SEO-->", `${domainMeta}\n    ${pageHead}`);
  }

  // A verified, explicitly public static route may use the existing template.
  // Missing, failed or empty data-dependent pages must not become search results.
  if (kind === "static") return template.replace("<!--SEO-->", domainMeta);
  return excludedHtml(html);
}

/**
 * robots.txt — adapté par domaine.
 * mkapms.pro : on bloque les pages purement B2B pour éviter la duplication.
 */
export async function robotsTxt(req: Request, res: Response) {
  const baseUrl = baseUrlFrom(req);
  // Allow crawling so Google can read noindex. Authorization is enforced separately.
  res.type("text/plain").send(`User-agent: *\nAllow: /\nSitemap: ${baseUrl}/sitemap.xml\n`);
}

// ─── Sitemap intelligent (index + sitemaps enfants paginés) ────────────────────

/** Limite officielle Sitemaps = 50 000 URLs. On garde une marge de sécurité. */
const SITEMAP_PAGE_SIZE = 45000;

function xmlUrl(loc: string, opts: { lastmod?: Date | null; changefreq?: string; priority?: string } = {}): string {
  return (
    `<url><loc>${escapeHtml(loc)}</loc>` +
    (opts.lastmod ? `<lastmod>${new Date(opts.lastmod).toISOString()}</lastmod>` : "") +
    (opts.changefreq ? `<changefreq>${opts.changefreq}</changefreq>` : "") +
    (opts.priority ? `<priority>${opts.priority}</priority>` : "") +
    `</url>`
  );
}

function sendUrlset(res: Response, urls: string[]) {
  res
    .type("application/xml")
    .send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join("")}</urlset>`,
    );
}

/**
 * sitemap.xml — INDEX de sitemaps (scalable à des millions d'URLs).
 * Référence des sitemaps enfants paginés (annonces, garages, pages SEO, blog).
 */
export async function sitemapXml(req: Request, res: Response) {
  const baseUrl = baseUrlFrom(req);
  const now = new Date().toISOString();

  let nbAnnonces = 0;
  let nbPages = 0;
  try {
    const [r] = await db
      .select({ n: sql<number>`count(*)` })
      .from(annonces)
      .where(publishedIndexableListing());
    nbAnnonces = Number(r?.n ?? 0);
  } catch {
    nbAnnonces = 0;
  }
  try {
    const [r] = await db
      .select({ n: sql<number>`count(*)` })
      .from(seoPages)
      .where(eq(seoPages.indexed, true));
    nbPages = Number(r?.n ?? 0);
  } catch {
    nbPages = 0;
  }

  const children: string[] = [`${baseUrl}/sitemap-static.xml`];
  const nAnnoncePages = Math.max(1, Math.ceil(nbAnnonces / SITEMAP_PAGE_SIZE));
  for (let i = 1; i <= nAnnoncePages; i++) children.push(`${baseUrl}/sitemap-annonces-${i}.xml`);
  children.push(`${baseUrl}/sitemap-garages.xml`);
  children.push(`${baseUrl}/sitemap-avis.xml`);
  children.push(`${baseUrl}/sitemap-collections.xml`);
  const nSeoPages = Math.max(1, Math.ceil(nbPages / SITEMAP_PAGE_SIZE));
  for (let i = 1; i <= nSeoPages; i++) children.push(`${baseUrl}/sitemap-pages-${i}.xml`);
  // No public article route yet; do not advertise unavailable articles.

  const body = children
    .map((loc) => `<sitemap><loc>${escapeHtml(loc)}</loc><lastmod>${now}</lastmod></sitemap>`)
    .join("");

  res
    .type("application/xml")
    .send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${body}</sitemapindex>`,
    );
}

/** Sitemap des pages statiques du domaine + pages publiques curées. */
export async function sitemapStatic(req: Request, res: Response) {
  const domainKey = resolveDomain(hostFrom(req));
  const baseUrl = baseUrlFrom(req);

  const urls = [...PUBLIC_STATIC_PATHS].filter(p => indexKind(p, domainKey) === "static").map((p) =>
    xmlUrl(`${baseUrl}${p}`, { changefreq: p === "/" ? "daily" : "weekly", priority: p === "/" ? "1.0" : "0.8" }),
  );
  sendUrlset(res, urls);
}

/**
 * Point 57 — sitemap des pages d'avis. Seuls les univers ayant réellement des
 * avis publics y figurent : soumettre une page vide à Google ne sert à rien.
 */
export async function sitemapAvis(req: Request, res: Response) {
  const baseUrl = baseUrlFrom(req);
  let rows: { univers: string; avis: number }[] = [];
  try {
    rows = await universWithPublicReviews();
  } catch {
    rows = [];
  }
  const urls = rows.map((u) =>
    xmlUrl(`${baseUrl}/avis/${u.univers}`, { changefreq: "daily", priority: "0.6" }),
  );
  sendUrlset(res, urls);
}

/**
 * Sitemap des collections réelles (carburant, marque) — seules les valeurs
 * ayant au moins une annonce publiée y figurent (même règle que sitemapAvis :
 * soumettre une page vide à Google ne sert à rien).
 */
export async function sitemapCollections(req: Request, res: Response) {
  const baseUrl = baseUrlFrom(req);
  let carburants: { valeur: string }[] = [];
  let marques: { valeur: string }[] = [];
  try {
    carburants = await db
      .selectDistinct({ valeur: sql<string>`${annonces.carburant}::text` })
      .from(annonces)
      .where(publishedIndexableListing());
  } catch {
    carburants = [];
  }
  try {
    marques = await db
      .selectDistinct({ valeur: annonces.marque })
      .from(annonces)
      .where(and(publishedIndexableListing(), isNotNull(annonces.marque)));
  } catch {
    marques = [];
  }
  const urls = [
    ...carburants
      .filter((c) => c.valeur)
      .map((c) => xmlUrl(`${baseUrl}/carburant/${encodeURIComponent(c.valeur)}`, { changefreq: "daily", priority: "0.6" })),
    ...marques
      .filter((m) => m.valeur)
      .map((m) => xmlUrl(`${baseUrl}/marque/${encodeURIComponent(m.valeur)}`, { changefreq: "daily", priority: "0.6" })),
  ];
  sendUrlset(res, urls);
}

/** Sitemap paginé des annonces publiées. */
export async function sitemapAnnonces(req: Request, res: Response) {
  const baseUrl = baseUrlFrom(req);
  const page = Math.max(1, Number(req.params.page) || 1);
  let rows: { id: number; slug: string | null; updatedAt: Date | null }[] = [];
  try {
    rows = await db
      .select({ id: annonces.id, slug: annonces.slug, updatedAt: annonces.updatedAt })
      .from(annonces)
      .where(publishedIndexableListing())
      .orderBy(desc(annonces.updatedAt))
      .limit(SITEMAP_PAGE_SIZE)
      .offset((page - 1) * SITEMAP_PAGE_SIZE);
  } catch {
    rows = [];
  }
  const urls = rows.map((r) =>
    xmlUrl(`${baseUrl}/vehicule/${r.id}`, { lastmod: r.updatedAt, changefreq: "weekly", priority: "0.7" }),
  );
  sendUrlset(res, urls);
}

/** Sitemap des garages validés. */
export async function sitemapGarages(req: Request, res: Response) {
  const baseUrl = baseUrlFrom(req);
  let rows: { id: number; slug: string | null; updatedAt: Date | null }[] = [];
  try {
    rows = await db
      .select({ id: garagesPublics.id, slug: garagesPublics.slug, updatedAt: garagesPublics.updatedAt })
      .from(garagesPublics)
      .where(publicGarageVisibleSql)
      .limit(SITEMAP_PAGE_SIZE);
  } catch {
    rows = [];
  }
  const urls = rows.map((g) =>
    xmlUrl(`${baseUrl}/garages/${g.slug || g.id}`, { lastmod: g.updatedAt, changefreq: "weekly", priority: "0.7" }),
  );
  sendUrlset(res, urls);
}

/** Sitemap paginé des pages programmatiques (seo_pages). */
export async function sitemapPages(req: Request, res: Response) {
  const baseUrl = baseUrlFrom(req);
  const page = Math.max(1, Number(req.params.page) || 1);
  let rows: (typeof seoPages.$inferSelect)[] = [];
  try {
    rows = await db
      .select()
      .from(seoPages)
      .where(eq(seoPages.indexed, true))
      .limit(SITEMAP_PAGE_SIZE)
      .offset((page - 1) * SITEMAP_PAGE_SIZE);
  } catch {
    rows = [];
  }
  const urls = rows.filter(validProgrammaticPage).map((p) =>
    xmlUrl(`${baseUrl}/${p.slug}`, { lastmod: p.updatedAt, changefreq: p.changeFreq, priority: p.priority }),
  );
  sendUrlset(res, urls);
}

/** Sitemap des articles de blog publiés. */
export async function sitemapBlog(_req: Request, res: Response) {
  sendUrlset(res, []);
}
