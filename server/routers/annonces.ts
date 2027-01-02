import { vehicleProductDelivery } from "../logistics-engine/product-delivery.js";
import { statutAnnonceIA, preparerAnnonceIA, demandeAnnonceIA } from "../modules/annonce-assistance-ia.js";
import { notifyMatchingSearches, notifyPublishedAnnonce } from "../modules/search-alerts.js";
import {vehiclePublicSupplierMasks,neutralSourcedMedia,redactSupplierText} from "../modules/supplier-public-boundary.js";
import { pourLePublic } from "../modules/annonce-publique.js";
import { z } from "zod";
import { ACHAT_CATEGORIES } from "@shared/achat-catalogue.js";
import { proximityInputSchema } from "@shared/home-proximity.js";
import { strictVehicleLookup } from "@shared/vehicle-identity-input.js";
import { distanceKmSql } from "../proximity-engine/distance.js";
import { and, desc, eq, gte, ilike, inArray, isNotNull, isNull, lte, or, sql } from "drizzle-orm";
import { comparableExactSql } from "../modules/comparable-exact.js";
import { TRPCError } from "@trpc/server";
import { router, publicProcedure, protectedProcedure } from "../trpc.js";
import { db } from "../db.js";
import { annonces, annoncePhotos, users, subscriptions, notifications } from "../schema.js";
import { getPlan } from "@shared/plans.js";
import { logAction } from "../audit.js";
import { makeReference } from "../reference.js";
import { sendEmail, emailAnnoncePubliee, emailAnnonceModifiee, emailAnnonceSupprimee, emailAnnonceProlongee } from "../services/email.js";
import { abonnementsRouter } from "./abonnements.js";
import { isBoostActive, legacyBoostPlan } from "@shared/boost.js";
import { boostActiveSql } from "../modules/boost-active.js";
// Smart Engine — hooks (fire-and-forget, jamais bloquants)
import { logSearch } from "../smart-engine/services/search-analytics.js";
import { qualifyListingSearch, hasAdditionalListingCriteria } from "../smart-engine/services/search-taxonomy.js";
import { recordView } from "../smart-engine/services/user-memory.js";
import { learnFromInput } from "../smart-engine/services/learning.js";
import { checkDuplicates } from "../smart-engine/services/duplicate-detection.js";
import { logActivity } from "../smart-engine/services/activity-log.js";
import { emitSafe } from "../event-bus/service.js";
import { ingest as ingestVisibility } from "../visibility-os/index.js";
import { resolvePermission } from "../permission-engine/intelligence.js";
import { termGroups } from "../search-os/index.js";
import { IDENTITE_OFFICIELLE, estDirection } from "../identity-os/identite-officielle.js";
import type { UserRole } from "@shared/roles.js";
import { enregistrerAnnonceSurCommande, obtenirDetailsPublicSurCommande, obtenirLabelPublicParAnnonce } from "../order-engine/service.js";

/**
 * Les politiques contextuelles du Permission Engine (refus par pays, par
 * ancienneté de compte, gel décidé par le PDG) s'appliquent en plus du
 * contrôle de propriété : un refus explicite l'emporte toujours.
 */
async function refusParPolitique(
  user: { uid: number; role: string },
  action: "creer" | "modifier" | "supprimer" | "publier",
  pays?: string | null,
) {
  const decision = await resolvePermission(
    { userId: user.uid, role: user.role as UserRole, countryCode: pays ?? null, universe: "auto" },
    "annonces",
    action,
  );
  if (!decision.allowed && decision.reason === "policy_deny") {
    throw new TRPCError({ code: "FORBIDDEN", message: decision.humanExplanation });
  }
}

/**
 * Auto-heal — si un déploiement précédent a laissé une colonne JSONB manquante
 * (ex: `garanties` non migrée), Drizzle throw sur `select().from(annonces)`.
 * Ce helper détecte le message d'erreur PostgreSQL et crée la colonne à la
 * volée en JSONB DEFAULT '[]'. Idempotent. Ne perd aucune donnée. Ne cache
 * PAS les vraies erreurs (autres que "column does not exist").
 */
async function selectAnnoncesResilient<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    const msg = (err as Error)?.message ?? "";
    const match = msg.match(/column\s+"?([\w_]+)"?\s+does not exist/i)
      ?? msg.match(/undefined column\s+"?([\w_]+)"?/i);
    if (!match) throw err;
    const missing = match[1];
    // Seules les colonnes JSONB additives (safe) sont auto-créées.
    const safe = new Set([
      "garanties",
      "points_forts",
      "equipements",
      "imperfections",
      "confort",
      "multimedia",
      "securite",
      "videos360",
      "videos_normales",
    ]);
    if (!safe.has(missing)) throw err;
    console.warn(`[annonces] auto-heal: colonne « ${missing} » manquante, ajout automatique`);
    await db.execute(sql`ALTER TABLE annonces ADD COLUMN IF NOT EXISTS ${sql.identifier(missing)} jsonb DEFAULT '[]'::jsonb`);
    return fn();
  }
}



// Quota d'annonces du pro selon son abonnement actif. Renvoie l'état SANS bloquer
// (règle Partie A §2 : on facture les dépassements, on ne bloque jamais).
async function quotaInfo(userId: number) {
  const actives = await db
    .select({ id: annonces.id })
    .from(annonces)
    .where(and(eq(annonces.ownerId, userId), eq(annonces.status, "publiee")));
  const used = actives.length;
  const [sub] = await db
    .select()
    .from(subscriptions)
    .where(and(eq(subscriptions.userId, userId), eq(subscriptions.status, "active")))
    .orderBy(desc(subscriptions.createdAt))
    .limit(1);
  const plan = sub ? getPlan(sub.planCode) : undefined;
  const limit = plan?.quotas.maxAnnonces ?? null; // null = illimité
  const overageEur = plan?.overageEur ?? 0;
  const over = limit != null && used >= limit;
  const approaching = limit != null && !over && used >= Math.max(1, limit - 2);
  return { used, limit, overageEur, over, approaching, planCode: sub?.planCode ?? null };
}

// Doit accepter CHAQUE valeur que CATEGORIES_AUTO / CATEGORIES_MOTO
// (client/src/lib/vehicleData.ts) peuvent produire via `.toLowerCase()`
// (Vendre.tsx) : sinon le choix d'une catégorie absente d'ici fait échouer
// la création de l'annonce côté serveur sans que l'option ait jamais semblé
// indisponible dans le formulaire (ex : SUV / Crossover, Ludospace, Pick-up,
// Camping-car, 4x4, Limousine, Luxe / Prestige, Coupé, Minibus, Fourgon —
// manquants avant, bien présents dans la liste déroulante du dépôt).
// Anciennes valeurs courtes ("suv", "coupe", "luxe"…) conservées pour ne pas
// invalider des annonces déjà enregistrées avec ces valeurs.
const categorieEnum = z.enum(ACHAT_CATEGORIES);

// Partagé entre `create` (bouton « Manuel » du portail « Véhicule sur
// commande ») et `update` (transformation d'une annonce existante en
// véhicule sur commande, demande Direction 26/10) — même forme, mêmes
// règles, une seule source de vérité.
const vehiculeSurCommandeInputSchema = z
  .object({
    supplierProfileId: z.number().int().positive(),
    vehicleItemId: z.number().int().positive().optional(),
    // Champs ajoutés (demande PDG) : détails affichés sur la fiche
    // produit partagée (jamais confidentiels) et estimation de prix
    // indicative au dépôt (strictement confidentielle, jamais lue par
    // une procédure client).
    vehicleLocation: z.string().trim().max(200).optional(),
    deliveryPrepDetails: z.string().trim().max(4000).optional(),
    returnToStockIfUnsold: z.boolean().optional(),
    installmentPaymentAllowed: z.boolean().optional(),
    // Bloc « Réservation et acompte » + « Livraison ou retrait »
    // (demande PDG, comparaison Autohero/Carvana/cinch) — jamais
    // confidentiels, affichés sur la fiche produit partagée.
    prepDelayDays: z.number().int().min(0).max(365).optional(),
    deliveryDelayDays: z.number().int().min(0).max(365).optional(),
    pickupDelayDays: z.number().int().min(0).max(365).optional(),
    prepFee: z.number().nonnegative().optional(),
    deliveryFee: z.number().nonnegative().optional(),
    pickupFee: z.number().nonnegative().optional(),
    deliveryZones: z.string().trim().max(500).optional(),
    handoverConditions: z.string().trim().max(2000).optional(),
    requiredDocuments: z.string().trim().max(2000).optional(),
    depositAmount: z.number().nonnegative().optional(),
    refundConditions: z.string().trim().max(2000).optional(),
    cancellationConditions: z.string().trim().max(2000).optional(),
    // Jamais exposée avant confirmation de commande (schema.ts).
    exactPickupAddress: z.string().trim().max(300).optional(),
    supplierPurchasePriceEstimated: z.number().nonnegative().optional(),
    transportCostEstimated: z.number().nonnegative().optional(),
    targetMarginPercent: z.number().min(0).max(100).optional(),
  })
  .optional();

export const annoncesRouter = router({
  destinationLivraison: publicProcedure.input(z.object({id:z.number().int().positive(),destination:z.string().regex(/^[A-Z]{2}$/)}).strict()).query(({input})=>vehicleProductDelivery(input.id,input.destination)),
  assistanceIAStatut: protectedProcedure.input(z.object({type:z.enum(["vente","location"]),sessionUserId:z.number().int().positive()})).query(({ctx,input})=>{if(input.sessionUserId!==ctx.user.uid)throw new TRPCError({code:"FORBIDDEN",message:"Session différente."});return statutAnnonceIA(ctx.user,input.type);}),
  assistanceIAPreparer: protectedProcedure.input(demandeAnnonceIA).mutation(({ctx,input})=>preparerAnnonceIA(ctx.user,input)),
  // Liste publique avec filtres (page Acheter / Louer)
  list: publicProcedure
    .input(
      z.object({
        type: z.enum(["vente", "location"]).optional(),
        q: z.string().optional(),
        categorie: categorieEnum.optional(),
        categories: z.array(categorieEnum).min(1).max(44).optional(),
        categoriesLocation: z.array(categorieEnum).min(1).max(30).optional(),
        famille: z.enum(["auto", "moto", "engin"]).optional(),
        vendeurType: z.enum(["particulier", "professionnel", "concession"]).optional(),
        ownership: z.enum(["client", "plateforme", "partenaire"]).optional(),
        categorieAnnonce: z.enum(["officielle", "professionnelle", "particulier"]).optional(),
        prixMax: z.number().optional(),
        prixMin: z.number().optional(),
        anneeMin: z.number().optional(),
        anneeMax: z.number().optional(),
        kmMax: z.number().optional(),
        carburant: z.string().optional(),
        carburants: z.array(z.string()).optional(),
        boite: z.string().optional(),
        etat: z.string().optional(),
        couleur: z.string().optional(),
        portes: z.number().optional(),
        places: z.number().optional(),
        puissanceMin: z.number().optional(),
        puissanceMax: z.number().optional(),
        kmMin: z.number().optional(),
        cylindreeMin: z.number().optional(),
        cylindreeMax: z.number().optional(),
        equipements: z.array(z.string()).optional(),
        avecPhotos: z.boolean().optional(),
        avecVideo: z.boolean().optional(),
        publieDepuisHeures: z.number().optional(),
        codePostal: z.string().optional(),
        marque: z.string().optional(),
        modele: z.string().optional(),
        ville: z.string().optional(),
        villeExacte: z.boolean().optional(),
        comparablesExacts: z.boolean().optional(),
        proximite: proximityInputSchema.optional(),
        pays: z.string().optional(),
        devise: z.string().regex(/^[A-Z]{3}$/).optional(),
        segmentLocation: z.enum(["particulier", "professionnel", "vtc_taxi"]).optional(),
        boosted: z.boolean().optional(),
        selectionMka: z.boolean().optional(),
        miseAvantAccueil: z.boolean().optional(),
        limit: z.number().min(1).max(100).default(24),
        offset: z.number().min(0).default(0),
      }),
    )
    .query(async ({ input, ctx }) => {
      const conds = [eq(annonces.status, "publiee")];
      if (input.type) conds.push(eq(annonces.type, input.type));
      if (input.categorie) conds.push(eq(annonces.categorie, input.categorie));
      if (input.categories) conds.push(inArray(annonces.categorie, input.categories));
      if (input.type === "location" && input.categoriesLocation) conds.push(inArray(annonces.categorie, input.categoriesLocation));
      if (input.famille) conds.push(eq(annonces.famille, input.famille));
      if (input.vendeurType) conds.push(eq(annonces.vendeurType, input.vendeurType));
      if (input.ownership) conds.push(eq(annonces.ownership, input.ownership));
      if (input.categorieAnnonce) conds.push(eq(annonces.categorieAnnonce, input.categorieAnnonce));
      if (input.segmentLocation) {
        const legacyCategory = input.segmentLocation === "professionnel" ? "professionnelle" : input.segmentLocation === "particulier" ? "particulier" : null;
        conds.push(input.type === "location" && legacyCategory
          ? or(eq(annonces.segmentLocation,input.segmentLocation),and(isNull(annonces.segmentLocation),eq(annonces.categorieAnnonce,legacyCategory)))!
          : eq(annonces.segmentLocation,input.segmentLocation));
      }
      if (input.boosted !== undefined) conds.push(input.boosted ? boostActiveSql : sql<boolean>`not ${boostActiveSql}`);
      if (input.selectionMka !== undefined) conds.push(eq(annonces.selectionMka, input.selectionMka));
      if (input.miseAvantAccueil !== undefined) conds.push(eq(annonces.miseAvantAccueil, input.miseAvantAccueil));
      if (input.prixMax !== undefined) conds.push(lte(annonces.prix, String(input.prixMax)));
      if (input.prixMin !== undefined) conds.push(gte(annonces.prix, String(input.prixMin)));
      if (input.devise) conds.push(eq(annonces.devise, input.devise));
      if (input.anneeMin) conds.push(gte(annonces.annee, input.anneeMin));
      if (input.anneeMax) conds.push(lte(annonces.annee, input.anneeMax));
      if (input.kmMax) conds.push(lte(annonces.kilometrage, input.kmMax));
      if (input.kmMin) conds.push(gte(annonces.kilometrage, input.kmMin));
      if (input.puissanceMin) conds.push(gte(annonces.puissanceCv, input.puissanceMin));
      if (input.puissanceMax) conds.push(lte(annonces.puissanceCv, input.puissanceMax));
      if (input.portes) conds.push(eq(annonces.portes, input.portes));
      if (input.places) conds.push(eq(annonces.places, input.places));
      // Les colonnes enum sont comparées en texte : la valeur vient d'un filtre
      // public, on ne la fait pas transiter par un cast d'enum PostgreSQL qui
      // ferait échouer toute la requête sur une valeur inconnue.
      if (input.carburant) conds.push(sql`${annonces.carburant}::text = ${input.carburant}`);
      if (input.boite) conds.push(sql`${annonces.boite}::text = ${input.boite}`);
      if (input.etat) conds.push(sql`${annonces.etat}::text = ${input.etat}`);
      if (input.couleur) conds.push(ilike(annonces.couleur, `%${input.couleur}%`));
      // Plusieurs carburants cochés = union, sinon cocher « Diesel » et
      // « Essence » ne rendrait aucune annonce.
      if (input.carburants?.length) {
        conds.push(
          or(
            ...input.carburants.map(
              (c) => sql`${annonces.carburant}::text = ${c}`,
            ),
          )!,
        );
      }
      // La cylindrée est saisie librement (« 125 cm³ ») : on ne compare que les
      // chiffres qu'elle contient, et une valeur non numérique est écartée du
      // filtre au lieu de faire échouer la requête.
      const cylindree = sql`nullif(regexp_replace(${annonces.cylindree}, '[^0-9]', '', 'g'), '')::int`;
      if (input.cylindreeMin) conds.push(sql`${cylindree} >= ${input.cylindreeMin}`);
      if (input.cylindreeMax) conds.push(sql`${cylindree} <= ${input.cylindreeMax}`);
      // Les équipements sont stockés en listes JSON séparées selon l'écran de
      // dépôt (équipements, confort, multimédia, sécurité) : un équipement
      // demandé est cherché dans les quatre.
      for (const equipement of input.equipements ?? []) {
        conds.push(
          sql`(${annonces.equipements}::text ilike ${`%${equipement}%`}
            or ${annonces.confort}::text ilike ${`%${equipement}%`}
            or ${annonces.multimedia}::text ilike ${`%${equipement}%`}
            or ${annonces.securite}::text ilike ${`%${equipement}%`})`,
        );
      }
      if (input.avecPhotos) {
        conds.push(
          sql`exists (select 1 from ${annoncePhotos} where ${annoncePhotos.annonceId} = ${annonces.id})`,
        );
      }
      if (input.avecVideo) {
        conds.push(
          sql`(coalesce(${annonces.videos}, '') <> ''
            or coalesce(${annonces.videosNormales}::text, '[]') <> '[]'
            or coalesce(${annonces.videos360}::text, '[]') <> '[]')`,
        );
      }
      if (input.publieDepuisHeures) {
        conds.push(
          sql`coalesce(${annonces.publishedAt}, ${annonces.createdAt}) >= now() - make_interval(hours => ${input.publieDepuisHeures})`,
        );
      }
      if (input.codePostal) conds.push(ilike(annonces.codePostal, `${input.codePostal}%`));
      if (input.marque) conds.push(input.comparablesExacts ? comparableExactSql(annonces.marque, input.marque) : ilike(annonces.marque, `%${input.marque}%`));
      if (input.modele) conds.push(input.comparablesExacts ? comparableExactSql(annonces.modele, input.modele) : ilike(annonces.modele, `%${input.modele}%`));
      // Le portail ville demande une correspondance exacte (accents latins,
      // casse, espaces et traits d’union normalisés). Les autres portails
      // conservent leur recherche historique par correspondance partielle.
      if (input.ville) {
        if (input.comparablesExacts) {
          conds.push(comparableExactSql(annonces.ville, input.ville));
        } else if (input.villeExacte) {
          const ville = input.ville.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[\s\p{P}]+/gu, " ").trim();
          conds.push(sql`btrim(regexp_replace(translate(lower(${annonces.ville}), 'àâäáãåéèêëíìîïóòôöõúùûüçñÿý', 'aaaaaaeeeeiiiiooooouuuucnyy'), '[[:space:][:punct:]]+', ' ', 'g')) = ${ville}`);
        } else conds.push(ilike(annonces.ville, `%${input.ville}%`));
      }
      // Filtrage strict par pays : une annonce sans pays ne peut pas être
      // présentée comme locale. Cela évite de mélanger des marchés différents.
      if (input.pays) {
        conds.push(eq(annonces.pays, input.pays));
      }
      if (input.proximite) {
        // Rayon réel AVANT limite/tri commercial. Coordonnées arrondies
        // comme dans pourLePublic : ne pas révéler la localisation exacte
        // du vendeur à travers une recherche par rayon. Aucun repli national.
        const position = {
          latitude: Math.round(input.proximite.latitude * 100) / 100,
          longitude: Math.round(input.proximite.longitude * 100) / 100,
        };
        const distance = distanceKmSql(sql`round(${annonces.latitude},2)`, sql`round(${annonces.longitude},2)`, position);
        conds.push(isNotNull(annonces.latitude),isNotNull(annonces.longitude));
        conds.push(sql`abs(${annonces.latitude}) <= 90 and abs(${annonces.longitude}) <= 180`);
        conds.push(sql`${distance} <= ${input.proximite.radiusKm}`);
      }
      if (input.q) {
        // Search OS : accents neutralisés et synonymes (« 4x4 » → « suv »…).
        // Chaque terme saisi doit être trouvé (lui ou un synonyme) dans un champ.
        const groupes = termGroups(input.q);
        for (const groupe of groupes.length ? groupes : [[input.q]]) {
          conds.push(
            or(
              ...groupe.flatMap((t) => {
                const like = `%${t}%`;
                return [
                  ilike(annonces.titre, like),
                  ilike(annonces.marque, like),
                  ilike(annonces.modele, like),
                  ilike(annonces.version, like),
                ];
              }),
            )!,
          );
        }
      }
      const where = and(...conds);
      const rows = await selectAnnoncesResilient(() =>
        db
          .select()
          .from(annonces)
          .where(where)
          .orderBy(desc(boostActiveSql), desc(annonces.publishedAt), desc(annonces.createdAt))
          .limit(input.limit)
          .offset(input.offset),
      );

      const [{ count }] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(annonces)
        .where(where);

      // photo principale par annonce
      const ids = rows.map((r) => r.id);
      const photos = ids.length
        ? await db
            .select()
            .from(annoncePhotos)
            .where(sql`${annoncePhotos.annonceId} in (${sql.join(ids, sql`, `)})`)
            .orderBy(annoncePhotos.ordre)
        : [];
      const photoMap = new Map<number, string>();
      for (const p of photos) {
        if (!photoMap.has(p.annonceId!)) photoMap.set(p.annonceId!, p.url);
      }
      // Smart Engine — enregistrer la recherche (fire-and-forget)
      const observed = qualifyListingSearch(ctx.req, input);
      if (observed.qualified) logSearch({
        query: input.q,
        filters: { type: input.type, categorie: input.categorie, categories: input.categories, categoriesLocation: input.type === "location" ? input.categoriesLocation : undefined, categorieAnnonce: input.categorieAnnonce, famille: input.famille },
        // Un échec sous texte libre, prix, marque, ville, etc. n'est pas
        // une preuve de manque de cette catégorie à l'échelle du pays.
        additionalCriteria: hasAdditionalListingCriteria(input) || Boolean(input.pays && !observed.market),
        qualifiedListing: observed.qualified,
        pays: observed.market ?? undefined,
        resultCount: count,
      }, ctx.req, "annonces_list").catch(() => {});

      const supplierMasks=await vehiclePublicSupplierMasks(rows.filter(r=>r.ownership==="partenaire").map(r=>r.id));
      return {
        total: count,
        items: rows.map((r) => ({ ...pourLePublic(r,supplierMasks.get(r.id)), photoPrincipale:r.ownership==="partenaire"?neutralSourcedMedia(photoMap.get(r.id),supplierMasks.get(r.id)??[]):photoMap.get(r.id)??null })),
      };
    }),

  /**
   * Valeurs réellement présentes dans le stock publié (pays, villes, couleurs).
   * Les filtres de l'accueil s'appuient là-dessus : proposer un choix qui ne
   * ramène aucun véhicule est une fausse promesse faite à l'acheteur.
   */
  facettes: publicProcedure
    .input(z.object({ pays: z.string().max(4).optional() }).optional())
    .query(async ({ input }) => {
      const base = [eq(annonces.status, "publiee")];
      if (input?.pays) {
        base.push(eq(annonces.pays, input.pays));
      }
      const where = and(...base);
      const [pays, villes, couleurs, marques, categories] = await Promise.all([
        db
          .select({ valeur: annonces.pays, n: sql<number>`count(*)::int` })
          .from(annonces)
          .where(and(eq(annonces.status, "publiee"), isNotNull(annonces.pays)))
          .groupBy(annonces.pays)
          .orderBy(desc(sql`count(*)`))
          .limit(200),
        db
          .select({ valeur: annonces.ville, n: sql<number>`count(*)::int` })
          .from(annonces)
          .where(and(where, isNotNull(annonces.ville)))
          .groupBy(annonces.ville)
          .orderBy(desc(sql`count(*)`))
          .limit(300),
        db
          .select({ valeur: annonces.couleur, n: sql<number>`count(*)::int` })
          .from(annonces)
          .where(and(where, isNotNull(annonces.couleur)))
          .groupBy(annonces.couleur)
          .orderBy(desc(sql`count(*)`))
          .limit(60),
        db
          .select({ valeur: annonces.marque, n: sql<number>`count(*)::int` })
          .from(annonces)
          .where(and(where, isNotNull(annonces.marque)))
          .groupBy(annonces.marque)
          .orderBy(desc(sql`count(*)`))
          .limit(200),
        db
          .select({ valeur: sql<string | null>`${annonces.categorie}::text`, n: sql<number>`count(*)::int` })
          .from(annonces)
          .where(and(where, isNotNull(annonces.categorie)))
          .groupBy(annonces.categorie)
          .orderBy(desc(sql`count(*)`))
          .limit(60),
      ]);
      const propre = (rows: { valeur: string | null; n: number }[]) =>
        rows
          .filter(
            (r): r is { valeur: string; n: number } =>
              typeof r.valeur === "string" && r.valeur.trim().length > 0,
          )
          .map((r) => ({ valeur: r.valeur.trim(), n: r.n }));
      return {
        pays: propre(pays),
        villes: propre(villes),
        couleurs: propre(couleurs),
        marques: propre(marques),
        categories: propre(categories),
      };
    }),

  // Fiche véhicule détaillée
  get: publicProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => {
      const [a] = await selectAnnoncesResilient(() =>
        db.select().from(annonces).where(eq(annonces.id, input.id)).limit(1),
      );
      if (!a) throw new TRPCError({ code: "NOT_FOUND" });
      // Une fiche non publiée (brouillon, refusée, archivée, vendue/louée…)
      // ne doit jamais être ouvrable par un visiteur qui n'en est ni le
      // propriétaire ni un administrateur — sans ce garde, connaître ou
      // deviner un id suffisait à consulter n'importe quelle annonce, quel
      // que soit son vrai statut. Le propriétaire garde l'accès à sa propre
      // fiche pour pouvoir la modifier/republier (ModificationAnnonce.tsx).
      const isAdmin = ctx.user?.role === "admin" || ctx.user?.role === "super_admin" || ctx.user?.role === "directeur";
      const isOwner = !!ctx.user && a.ownerId === ctx.user.uid;
      if (a.status !== "publiee" && !isOwner && !isAdmin) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }
      // Smart Engine — enregistrer la vue (fire-and-forget)
      if (ctx.user?.uid) recordView(ctx.user.uid, input.id).catch(() => {});
      const photos = await db
        .select()
        .from(annoncePhotos)
        .where(eq(annoncePhotos.annonceId, a.id))
        .orderBy(annoncePhotos.ordre);
      const [owner] = a.ownerId
        ? await db.select().from(users).where(eq(users.id, a.ownerId)).limit(1)
        : [];

      // Order Engine — statut public « disponible sur commande / sur visite »
      // (sections 3 et 6, demande PDG). Uniquement pour les annonces
      // « partenaire » (fournisseur, pas encore possédées par MKA.P-MS) —
      // jamais calculé pour les annonces normales, pour ne pas alourdir
      // chaque lecture d'annonce.
      const vehiculeSurCommandeLabel = a.ownership === "partenaire" ? await obtenirLabelPublicParAnnonce(a.id) : null;
      // Détails non confidentiels (localisation, livraison/préparation, paiement
      // en plusieurs fois autorisé ou non) — section « Voir les détails »
      // (demande PDG) ; jamais de donnée fournisseur ni de prix ici.
      const rawDetails = a.ownership === "partenaire" ? await obtenirDetailsPublicSurCommande(a.id) : null;
      const supplierMask=a.ownership==="partenaire"?(await vehiclePublicSupplierMasks([a.id])).get(a.id)??[]:[];
      const publicRow=isOwner||isAdmin?a:pourLePublic(a,supplierMask);
      const redactDetail=(text:string|null)=>supplierMask.length?redactSupplierText(text,supplierMask):null;
      const vehiculeSurCommandeDetails=rawDetails?{...rawDetails,vehicleLocation:redactDetail(rawDetails.vehicleLocation),deliveryPrepDetails:redactDetail(rawDetails.deliveryPrepDetails),deliveryZones:redactDetail(rawDetails.deliveryZones),handoverConditions:redactDetail(rawDetails.handoverConditions),requiredDocuments:redactDetail(rawDetails.requiredDocuments),refundConditions:redactDetail(rawDetails.refundConditions),cancellationConditions:redactDetail(rawDetails.cancellationConditions)}:null;

      // Corriger les champs JSONB qui auraient été double-encodés (stockés
      // comme chaîne JSON au lieu d'un tableau). Garantit que le frontend
      // reçoit toujours un tableau, jamais une chaîne.
      const safeArray = (v: unknown): unknown[] => {
        if (Array.isArray(v)) return v;
        if (typeof v === "string") { try { const p = JSON.parse(v); if (Array.isArray(p)) return p; } catch {} }
        return [];
      };

      return {
        ...publicRow,
        boosted: isBoostActive(a),
        vehiculeSurCommandeLabel,
        vehiculeSurCommandeLocation: vehiculeSurCommandeDetails?.vehicleLocation ?? null,
        vehiculeSurCommandePrepDetails: vehiculeSurCommandeDetails?.deliveryPrepDetails ?? null,
        vehiculeSurCommandeInstallmentAllowed: vehiculeSurCommandeDetails?.installmentPaymentAllowed ?? false,
        // Blocs « Disponibilité », « Réservation et acompte », « Livraison ou
        // retrait » (demande PDG, comparaison Autohero/Carvana/cinch) — jamais
        // l'adresse exacte de remise ni une donnée fournisseur ici.
        vehiculeSurCommandeReservation: vehiculeSurCommandeDetails
          ? {
              updatedAt: vehiculeSurCommandeDetails.updatedAt,
              prepDelayDays: vehiculeSurCommandeDetails.prepDelayDays,
              deliveryDelayDays: vehiculeSurCommandeDetails.deliveryDelayDays,
              pickupDelayDays: vehiculeSurCommandeDetails.pickupDelayDays,
              prepFee: vehiculeSurCommandeDetails.prepFee,
              deliveryFee: vehiculeSurCommandeDetails.deliveryFee,
              pickupFee: vehiculeSurCommandeDetails.pickupFee,
              deliveryZones: vehiculeSurCommandeDetails.deliveryZones,
              handoverConditions: vehiculeSurCommandeDetails.handoverConditions,
              requiredDocuments: vehiculeSurCommandeDetails.requiredDocuments,
              depositAmount: vehiculeSurCommandeDetails.depositAmount,
              refundConditions: vehiculeSurCommandeDetails.refundConditions,
              cancellationConditions: vehiculeSurCommandeDetails.cancellationConditions,
            }
          : null,
        pointsForts: safeArray(publicRow.pointsForts),
        equipements: safeArray(publicRow.equipements),
        imperfections: safeArray(publicRow.imperfections),
        garanties: safeArray(publicRow.garanties),
        confort: safeArray(publicRow.confort),
        multimedia: safeArray(publicRow.multimedia),
        securite: safeArray(publicRow.securite),
        videos360: safeArray(publicRow.videos360),
        videosNormales: safeArray(publicRow.videosNormales),
        photos: a.ownership==="partenaire"&&!isOwner&&!isAdmin?photos.filter(p=>neutralSourcedMedia(p.url,supplierMask)!==null):photos,
        vendeur: owner
          ? (estDirection(owner.role)||a.ownership==="partenaire")
            ? {
                id: owner.id,
                name: IDENTITE_OFFICIELLE.nom,
                accountType: owner.accountType,
                rating: owner.rating,
                reviewCount: owner.reviewCount,
                phone: a.ownership==="partenaire"?IDENTITE_OFFICIELLE.telephone:a.contactTelephone || IDENTITE_OFFICIELLE.telephone,
              }
            : {
                id: owner.id,
                name: owner.companyName || owner.name,
                accountType: owner.accountType,
                rating: owner.rating,
                reviewCount: owner.reviewCount,
                phone: a.contactTelephone || owner.phone,
              }
          : null,
      };
    }),

  // Estimation intelligente du prix (Partie 5 §4) — basée sur les annonces
  // comparables réellement présentes sur la plateforme (data-driven), avec repli
  // heuristique transparent si l'échantillon est insuffisant. Barèmes affinables.
  estimate: publicProcedure
    .input(
      z.object({
        marque: z.string().min(1),
        modele: z.string().min(1),
        annee: z.number().optional(),
        kilometrage: z.number().optional(),
        carburant: z.string().optional(),
        boite: z.string().optional(),
        etat: z.string().optional(),
      }),
    )
    .query(async ({ input }) => {
      const conds = [
        eq(annonces.status, "publiee"),
        eq(annonces.type, "vente"),
        ilike(annonces.marque, input.marque),
        ilike(annonces.modele, input.modele),
      ];
      if (input.annee) {
        conds.push(gte(annonces.annee, input.annee - 3));
        conds.push(lte(annonces.annee, input.annee + 3));
      }
      const rows = await db
        .select({ prix: annonces.prix, km: annonces.kilometrage, annee: annonces.annee })
        .from(annonces)
        .where(and(...conds));

      const sample = rows
        .map((r) => ({ prix: Number(r.prix), km: r.km, annee: r.annee }))
        .filter((r) => Number.isFinite(r.prix) && r.prix > 500);

      const percentile = (arr: number[], p: number) => {
        if (!arr.length) return 0;
        const s = [...arr].sort((a, b) => a - b);
        const idx = Math.min(s.length - 1, Math.max(0, Math.round((p / 100) * (s.length - 1))));
        return s[idx];
      };

      if (sample.length >= 4) {
        const prices = sample.map((s) => s.prix);
        let mid = percentile(prices, 50);
        let low = percentile(prices, 25);
        let high = percentile(prices, 75);

        // Ajustement kilométrage : si le véhicule a plus/moins de km que la
        // médiane, on nudge la fourchette de ±20 % maximum.
        const kms = sample.map((s) => s.km).filter((k): k is number => k != null && k > 0);
        if (input.kilometrage != null && kms.length >= 3) {
          const medianKm = percentile(kms, 50);
          if (medianKm > 0) {
            const factorRaw = 1 + (medianKm - input.kilometrage) / (medianKm * 4);
            const factor = Math.min(1.2, Math.max(0.8, factorRaw));
            mid = Math.round(mid * factor);
            low = Math.round(low * factor);
            high = Math.round(high * factor);
          }
        }
        return {
          method: "comparables" as const,
          sampleSize: sample.length,
          low: Math.round(low),
          mid: Math.round(mid),
          high: Math.round(high),
        };
      }

      // Estimation intelligente basée sur marque, modèle, année, km, état, carburant, boîte
      // Prix neufs moyens par marque (base de calcul, le système applique la décote ensuite)
      const brandBases: Record<string, number> = {
        "renault": 24000, "peugeot": 26000, "citroën": 23000, "citroen": 23000,
        "volkswagen": 30000, "bmw": 42000, "mercedes": 45000, "audi": 40000,
        "toyota": 28000, "nissan": 26000, "ford": 26000, "opel": 22000,
        "fiat": 19000, "hyundai": 26000, "kia": 27000, "dacia": 16000,
        "skoda": 25000, "seat": 24000, "volvo": 38000, "mazda": 28000,
        "honda": 27000, "suzuki": 21000, "mitsubishi": 28000, "jeep": 38000,
        "land rover": 55000, "porsche": 85000, "tesla": 48000, "mini": 30000,
        "alfa romeo": 32000, "ds": 35000, "jaguar": 48000, "lexus": 50000,
        "cupra": 34000, "mg": 22000, "smart": 18000,
      };

      // Ajustement modèle — prix neuf moyen spécifique au modèle pour plus de précision
      const modelBases: Record<string, Record<string, number>> = {
        "renault": { "clio": 18000, "megane": 28000, "captur": 24000, "arkana": 30000, "twingo": 14000, "scenic": 32000, "kadjar": 28000, "austral": 34000, "zoe": 26000, "kangoo": 22000, "trafic": 35000, "master": 40000, "espace": 42000 },
        "peugeot": { "208": 20000, "308": 28000, "2008": 26000, "3008": 34000, "5008": 38000, "508": 40000, "108": 14000, "partner": 25000, "expert": 35000, "rifter": 26000, "e-208": 28000 },
        "citroen": { "c3": 17000, "c4": 26000, "c5": 38000, "c3 aircross": 22000, "c5 aircross": 32000, "berlingo": 24000, "jumpy": 33000, "ami": 8000 },
        "citroën": { "c3": 17000, "c4": 26000, "c5": 38000, "c3 aircross": 22000, "c5 aircross": 32000, "berlingo": 24000, "jumpy": 33000 },
        "volkswagen": { "polo": 22000, "golf": 32000, "tiguan": 38000, "t-roc": 30000, "passat": 40000, "touran": 35000, "t-cross": 24000, "id.3": 38000, "id.4": 42000, "arteon": 48000, "up!": 14000, "caddy": 28000, "transporter": 42000 },
        "bmw": { "serie 1": 32000, "serie 2": 36000, "serie 3": 44000, "serie 4": 48000, "serie 5": 56000, "x1": 38000, "x2": 40000, "x3": 50000, "x5": 68000, "x6": 75000, "i3": 35000, "i4": 52000, "ix": 72000 },
        "mercedes": { "classe a": 34000, "classe b": 36000, "classe c": 48000, "classe e": 58000, "classe s": 110000, "gla": 38000, "glb": 40000, "glc": 52000, "gle": 68000, "gls": 90000, "cla": 38000, "eqa": 48000, "eqb": 50000, "vito": 38000, "sprinter": 42000 },
        "audi": { "a1": 28000, "a3": 34000, "a4": 42000, "a5": 48000, "a6": 56000, "q2": 30000, "q3": 36000, "q5": 48000, "q7": 68000, "q8": 75000, "e-tron": 55000, "tt": 45000 },
        "toyota": { "yaris": 18000, "corolla": 26000, "c-hr": 30000, "rav4": 36000, "yaris cross": 24000, "camry": 38000, "land cruiser": 55000, "aygo": 14000, "hilux": 40000, "proace": 35000 },
        "dacia": { "sandero": 12000, "duster": 18000, "jogger": 16000, "spring": 15000, "logan": 11000 },
        "ford": { "fiesta": 18000, "focus": 28000, "puma": 26000, "kuga": 34000, "mustang": 50000, "ranger": 42000, "transit": 38000, "ecosport": 22000, "explorer": 55000 },
        "tesla": { "model 3": 42000, "model y": 46000, "model s": 90000, "model x": 100000 },
        "porsche": { "911": 120000, "cayenne": 85000, "macan": 60000, "panamera": 95000, "taycan": 90000, "boxster": 65000, "cayman": 62000 },
        "fiat": { "500": 16000, "panda": 14000, "tipo": 20000, "500x": 24000, "ducato": 35000, "doblo": 22000 },
        "hyundai": { "i10": 14000, "i20": 18000, "i30": 26000, "tucson": 34000, "kona": 28000, "ioniq": 35000, "ioniq 5": 42000, "santa fe": 42000, "bayon": 20000 },
        "kia": { "picanto": 14000, "rio": 18000, "ceed": 26000, "sportage": 34000, "niro": 32000, "ev6": 45000, "stonic": 22000, "sorento": 44000, "xceed": 28000 },
        "nissan": { "micra": 16000, "juke": 24000, "qashqai": 32000, "x-trail": 38000, "leaf": 30000, "navara": 38000, "ariya": 42000 },
        "opel": { "corsa": 18000, "astra": 26000, "mokka": 26000, "crossland": 24000, "grandland": 34000, "combo": 24000, "vivaro": 34000 },
        "volvo": { "xc40": 36000, "xc60": 50000, "xc90": 68000, "s60": 42000, "v60": 44000, "v90": 55000, "c40": 42000, "ex30": 35000 },
        "land rover": { "evoque": 42000, "discovery": 55000, "defender": 60000, "range rover": 110000, "velar": 58000, "discovery sport": 40000 },
        "jaguar": { "e-pace": 38000, "f-pace": 55000, "xe": 40000, "xf": 50000, "f-type": 75000, "i-pace": 65000 },
        "mini": { "cooper": 26000, "countryman": 32000, "clubman": 30000, "one": 22000, "john cooper works": 38000 },
        "skoda": { "fabia": 18000, "octavia": 28000, "karoq": 30000, "kodiaq": 38000, "superb": 38000, "scala": 22000, "enyaq": 40000, "kamiq": 24000 },
        "seat": { "ibiza": 18000, "leon": 26000, "arona": 22000, "ateca": 30000, "tarraco": 38000 },
        "mazda": { "2": 18000, "3": 26000, "cx-3": 24000, "cx-30": 28000, "cx-5": 34000, "cx-60": 44000, "mx-5": 32000 },
        "honda": { "jazz": 22000, "civic": 30000, "hr-v": 28000, "cr-v": 38000, "e": 36000, "zr-v": 38000 },
        "suzuki": { "swift": 16000, "vitara": 24000, "s-cross": 26000, "ignis": 16000, "jimny": 22000 },
        "jeep": { "renegade": 28000, "compass": 34000, "wrangler": 55000, "grand cherokee": 65000, "avenger": 30000 },
        "ds": { "ds3": 28000, "ds4": 36000, "ds7": 48000, "ds9": 55000 },
        "alfa romeo": { "giulia": 40000, "stelvio": 48000, "tonale": 38000, "giulietta": 28000 },
        "lexus": { "ux": 36000, "nx": 48000, "rx": 62000, "es": 50000, "is": 42000, "lc": 95000, "ls": 110000, "rz": 55000 },
      };

      const year = new Date().getFullYear();
      const age = input.annee ? Math.max(0, year - input.annee) : 6;
      const brandKey = input.marque.toLowerCase().trim();
      const modelKey = input.modele.toLowerCase().trim();

      // Chercher d'abord le prix par modèle, sinon par marque
      const modelMap = modelBases[brandKey];
      let base: number;
      if (modelMap) {
        // Chercher correspondance exacte ou partielle
        const exactMatch = modelMap[modelKey];
        if (exactMatch) {
          base = exactMatch;
        } else {
          // Correspondance partielle (ex: "clio iv" → "clio")
          const partialKey = Object.keys(modelMap).find((k) => modelKey.includes(k) || k.includes(modelKey));
          base = partialKey ? modelMap[partialKey] : (brandBases[brandKey] || 26000);
        }
      } else {
        base = brandBases[brandKey] || 26000;
      }

      // Décote réaliste : 1ère année -25%, puis -12%/an standard, -10%/an premium
      const isPremium = ["bmw", "mercedes", "audi", "porsche", "tesla", "jaguar", "land rover", "lexus", "volvo", "ds", "alfa romeo"].includes(brandKey);
      let mid: number;
      if (age === 0) {
        mid = base;
      } else if (age === 1) {
        // 1ère année : grosse décote (-20% standard, -15% premium)
        mid = base * (isPremium ? 0.85 : 0.80);
      } else {
        const firstYearFactor = isPremium ? 0.85 : 0.80;
        const annualFactor = isPremium ? 0.92 : 0.90;
        mid = base * firstYearFactor * Math.pow(annualFactor, age - 1);
      }

      // Ajustement carburant : diesel décote plus vite depuis 2020, électrique garde mieux
      if (input.carburant) {
        const c = input.carburant.toLowerCase();
        if (c === "diesel" && age <= 5) mid *= 0.92; // diesel récent perd de la valeur
        else if (c === "electrique") mid *= 1.08; // électrique garde mieux
        else if (c === "hybride") mid *= 1.05;
      }

      // Ajustement boîte : automatique vaut plus
      if (input.boite === "automatique") mid *= 1.06;

      // Pénalité kilométrique — proportionnelle au prix du véhicule
      if (input.kilometrage != null && input.kilometrage > 0) {
        const kmNormal = Math.max(1, age) * 15000; // 15 000 km/an en moyenne en France
        const excessKm = Math.max(0, input.kilometrage - kmNormal);
        // Pénalité proportionnelle : ~0.5% du prix par tranche de 5 000 km excédentaires
        const kmPenalty = (excessKm / 5000) * mid * 0.005;
        mid -= kmPenalty;
        // Bonus si faible km (véhicule peu roulé)
        if (input.kilometrage < kmNormal * 0.5) mid *= 1.10;
        else if (input.kilometrage < kmNormal * 0.7) mid *= 1.05;
        // Grosse pénalité haute kilométrage
        if (input.kilometrage > 250000) mid *= 0.65;
        else if (input.kilometrage > 200000) mid *= 0.75;
        else if (input.kilometrage > 150000) mid *= 0.85;
        else if (input.kilometrage > 100000) mid *= 0.92;
      }

      // Ajustement état général
      if (input.etat) {
        const etatFactors: Record<string, number> = {
          "Excellent": 1.10,
          "Très bon": 1.05,
          "Bon": 1.00,
          "Correct": 0.90,
          "À rénover": 0.70,
        };
        mid *= etatFactors[input.etat] || 1.0;
      }

      mid = Math.max(500, Math.round(mid));
      // Fourchette ±15% pour refléter la réalité du marché occasion
      return {
        method: "estimation_marche" as const,
        sampleSize: sample.length,
        low: Math.round(mid * 0.85),
        mid,
        high: Math.round(mid * 1.15),
      };
    }),

  // Identification rapide par plaque ou VIN — API externe + fallback base locale
  lookupPlate: publicProcedure
    .input(z.object({
      type: z.enum(["plaque", "vin"]),
      query: z.string().min(1),
      strictIdentity: z.boolean().optional(),
      registrationCountry: z.string().length(2).optional(),
    }))
    .query(async ({ input }) => {
      const q = input.query.replace(/[\s]/g, "").toUpperCase();
      // Strict identification in the home quote: no France inference, demo token,
      // partial title matching or implicit external query for unsupported countries.
      const strictToken = process.env.PLATE_API_TOKEN?.trim();
      if (input.strictIdentity && (!strictVehicleLookup(input.type, q, input.registrationCountry).ok || !strictToken || /^TokenDemo/i.test(strictToken))) return null;
      const token = process.env.PLATE_API_TOKEN || "TokenDemo2026B";

      // 1. Appel API externe pour identification par plaque
      if (input.type === "plaque") {
        try {
          const url = `https://api.apiplaqueimmatriculation.com/plaque?immatriculation=${encodeURIComponent(q)}&token=${token}&pays=FR`;
          const resp = await fetch(url, { method: "POST", signal: AbortSignal.timeout(8000) });
          if (resp.ok) {
            const data = await resp.json();
            if (data && (data.marque || data.modele)) {
              // Mapper les énergies
              const energyMap: Record<string, string> = {
                "GO": "diesel", "ES": "essence", "EL": "electrique",
                "EH": "hybride", "GH": "hybride", "GL": "gpl",
                "DIESEL": "diesel", "ESSENCE": "essence", "ELECTRIQUE": "electrique",
              };
              const carburant = energyMap[(data.energie || data.carburant || "").toUpperCase()] || data.energie || null;
              return {
                marque: data.marque || null,
                modele: data.modele || data.modele_etude || null,
                version: data.version || data.variante || null,
                annee: data.annee ? Number(data.annee) : (data.date_mise_circulation ? Number(data.date_mise_circulation.substring(0, 4)) : null),
                carburant,
                categorie: null,
                boite: data.boite || data.boite_vitesse || null,
                puissance: data.puissance_cv || data.puissance_fiscale || null,
              };
            }
          }
        } catch {
          // API externe indisponible — on continue avec le fallback
        }
      }

      // 2. Pour VIN, essayer l'API VIN
      if (input.type === "vin" && q.length >= 11) {
        try {
          const url = `https://api.apiplaqueimmatriculation.com/vin?vin=${encodeURIComponent(q)}&token=${token}`;
          const resp = await fetch(url, { method: "POST", signal: AbortSignal.timeout(8000) });
          if (resp.ok) {
            const data = await resp.json();
            if (data && (data.marque || data.modele)) {
              return {
                marque: data.marque || null,
                modele: data.modele || null,
                version: data.version || null,
                annee: data.annee ? Number(data.annee) : null,
                carburant: data.energie || data.carburant || null,
                categorie: null,
                boite: data.boite || null,
                puissance: data.puissance_cv || null,
              };
            }
          }
        } catch {
          // API VIN indisponible
        }
      }

      // A title substring is not a verified identity. Keep legacy behavior for existing non-strict consumers only.
      if (input.strictIdentity) return null;
      // 3. Fallback : chercher dans les annonces existantes
      const existing = await db
        .select({
          marque: annonces.marque,
          modele: annonces.modele,
          version: annonces.version,
          annee: annonces.annee,
          carburant: annonces.carburant,
          categorie: annonces.categorie,
        })
        .from(annonces)
        .where(ilike(annonces.titre, `%${q}%`))
        .limit(1);

      if (existing.length > 0) {
        const e = existing[0];
        return {
          marque: e.marque,
          modele: e.modele,
          version: e.version,
          annee: e.annee,
          carburant: e.carburant,
          categorie: e.categorie,
          boite: null,
          puissance: null,
        };
      }

      return null;
    }),

  incrementView: publicProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await db
        .update(annonces)
        .set({ vues: sql`${annonces.vues} + 1` })
        .where(eq(annonces.id, input.id));
      return { ok: true };
    }),

  // Mes annonces (espace compte)
  mine: protectedProcedure.query(async ({ ctx }) => {
    const rows = await db
      .select()
      .from(annonces)
      .where(eq(annonces.ownerId, ctx.user.uid))
      .orderBy(desc(annonces.createdAt));
    return rows.map(a=>({...a,boosted:isBoostActive(a)}));
  }),

  // État du quota d'annonces (alerte préventive côté client, jamais de blocage)
  quotaStatus: protectedProcedure.query(async ({ ctx }) => quotaInfo(ctx.user.uid)),

  // Dépôt d'annonce (Vendre)
  create: protectedProcedure
    .input(
      z.object({
        type: z.enum(["vente", "location"]).default("vente"),
        titre: z.string().min(3),
        description: z.string().optional(),
        marque: z.string().min(1),
        modele: z.string().min(1),
        version: z.string().optional(),
        categorie: categorieEnum.default("berline"),
        famille: z.enum(["auto", "moto"]).default("auto"),
        carburant: z.string().default("essence"),
        boite: z.string().default("manuelle"),
        annee: z.number().optional(),
        kilometrage: z.number().optional(),
        // Déjà lus par la détection de doublons (smart-engine/services/duplicate-detection.ts)
        // et déjà portés par le schéma (annonces.vin/annonces.plaque), mais jamais transmis
        // depuis le dépôt manuel jusqu'ici — utiles pour les véhicules sourcés chez un
        // fournisseur (véhicule sur commande), toujours facultatifs.
        vin: z.string().trim().max(17).optional(),
        plaque: z.string().trim().max(16).optional(),
        couleur: z.string().optional(),
        puissanceCv: z.number().optional(),
        portes: z.number().optional(),
        places: z.number().optional(),
        prix: z.number().default(0),
        prixJour: z.number().optional(),
        prixSemaine: z.number().optional(),
        prixMois: z.number().optional(),
        // Segment location (VTC/Taxi, particulier, professionnel) — utilisé
        // pour le routage vers le bon univers d'affichage.
        segmentLocation: z.enum(["particulier", "professionnel", "vtc_taxi"]).optional(),
        ville: z.string().optional(),
        codePostal: z.string().optional(),
        pays: z.string().default("FR"),
        contactTelephone: z.string().optional(),
        photos: z.array(z.union([
          z.string(),
          z.object({ url: z.string(), categorie: z.string().optional() }),
        ])).default([]),
        pointsForts: z.array(z.string()).default([]),
        equipements: z.array(z.string()).default([]),
        imperfections: z.array(z.string()).default([]),
        // Garanties saisies au dépôt (pro/officielle). Ignoré côté particulier.
        garanties: z
          .array(
            z.object({
              type: z.string().min(1).max(80),
              duree: z.string().max(60).optional(),
              statut: z.string().max(30).optional(),
            }),
          )
          .default([]),
        sellerie: z.string().optional(),
        cylindree: z.string().optional(),
        consommation: z.string().optional(),
        classeEmission: z.string().optional(),
        typeBatterie: z.string().optional(),
        etatBatterie: z.number().optional(),
        confort: z.array(z.string()).default([]),
        multimedia: z.array(z.string()).default([]),
        securite: z.array(z.string()).default([]),
        videos360: z.array(z.string()).default([]),
        videosNormales: z.array(z.string()).default([]),
        // Brouillon réel (demande PDG, dépôt assisté par IA) : une fiche jamais publiée,
        // jamais visible publiquement, mais réellement enregistrée — retrouvable dans
        // « Mes annonces » même après la fermeture de la conversation qui l'a produite.
        // Seule une action explicite et séparée de l'utilisateur (update status=publiee)
        // la met en ligne ; l'IA ne publie jamais elle-même.
        status: z.enum(["brouillon", "publiee"]).default("publiee"),
        // Admin-only: catégorie d'annonce (officielle/professionnelle/particulier)
        categorieAnnonce: z.enum(["officielle", "professionnelle", "particulier"]).optional(),
        // Employé: publier au nom d'un client
        onBehalfOfUserId: z.number().optional(),
        // Employé uniquement — bouton « Manuel » du portail « Véhicule sur
        // commande » (demande PDG) : réutilise ce même dépôt existant plutôt
        // que de créer un second formulaire. Marque l'annonce comme
        // « partenaire » (fournisseur, pas encore possédée par MKA.P-MS) et
        // la lie à son fournisseur dans l'Order Engine, dans le même appel.
        vehiculeSurCommande: vehiculeSurCommandeInputSchema,
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { photos, pointsForts, equipements, imperfections, garanties, confort, multimedia, securite, videos360, videosNormales, categorieAnnonce: inputCatAnnonce, onBehalfOfUserId, vehiculeSurCommande, ...rest } = input;
      await refusParPolitique(ctx.user, "creer", rest.pays ?? null);

      // Déterminer la catégorie d'annonce — vérifier le rôle ACTUEL en DB (le JWT peut être périmé)
      const [freshUser] = await db.select({ role: users.role, staffPosition: users.staffPosition }).from(users).where(eq(users.id, ctx.user.uid)).limit(1);
      const currentRole = freshUser?.role || ctx.user.role;
      const isAdminUser = currentRole === "admin" || currentRole === "super_admin";
      const isEmployee = isAdminUser || currentRole === "employee";
      const isProUser = currentRole === "pro" || currentRole === "garage" || currentRole === "society";
      let categorieAnnonce: "officielle" | "professionnelle" | "particulier";
      if (vehiculeSurCommande && inputCatAnnonce) {
        // L'employé choisit l'univers d'affichage (officielle MKA.P-MS /
        // professionnelle / particulier) au dépôt, comme pour toute autre
        // annonce — c'est `ownership` ("partenaire", forcé juste en dessous
        // quel que soit categorieAnnonce) qui pilote l'affichage "véhicule
        // sur commande" du Product Page Engine, jamais categorieAnnonce.
        // Router selon le choix réel évite qu'une annonce "Officielle"
        // sélectionnée finisse publiée dans l'univers Professionnel
        // (correction Direction 26/10 — l'ancien forçage systématique vers
        // "professionnelle" ignorait ce choix).
        categorieAnnonce = inputCatAnnonce;
      } else if (vehiculeSurCommande) {
        // Valeur par défaut si aucune catégorie n'a été transmise.
        categorieAnnonce = "professionnelle";
      } else if (isEmployee && inputCatAnnonce) {
        // L'employé/admin peut choisir explicitement la catégorie
        categorieAnnonce = inputCatAnnonce;
      } else if (isEmployee) {
        // Tout rôle interne (super_admin, admin, employee) → officielle par défaut
        categorieAnnonce = "officielle";
      } else if (isProUser) {
        categorieAnnonce = "professionnelle";
      } else {
        categorieAnnonce = "particulier";
      }

      // Un compte particulier ne peut PAS déposer une annonce de location
      // (il peut louer un véhicule, mais pas en proposer un à la location).
      if (input.type === "location" && categorieAnnonce === "particulier") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Le dépôt d'annonces de location est réservé aux comptes professionnels. Vous pouvez louer un véhicule depuis l'espace Location.",
        });
      }

      // Déduire vendeurType et ownership depuis categorieAnnonce
      const vendeurType = categorieAnnonce === "particulier" ? "particulier" : "professionnel";
      // « partenaire » (véhicule sur commande, fournisseur — jamais encore
      // possédé par MKA.P-MS) ne peut jamais être déduit par un particulier
      // ou un pro : seul un employé, via `vehiculeSurCommande`, l'obtient.
      const ownership = vehiculeSurCommande ? "partenaire" : categorieAnnonce === "officielle" ? "plateforme" : "client";

      // Propriétaire effectif : si un employé publie au nom d'un client
      const effectiveOwnerId = (isEmployee && onBehalfOfUserId) ? onBehalfOfUserId : ctx.user.uid;
      const createdByEmployeeId = (isEmployee && onBehalfOfUserId) ? ctx.user.uid : undefined;

      // Contrôle automatique de cohérence
      if (categorieAnnonce === "officielle" && !isEmployee) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Seuls les employés et la direction peuvent créer des annonces officielles MKA.P-MS" });
      }
      if (categorieAnnonce === "professionnelle" && !isProUser && !isEmployee) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Seuls les professionnels et la direction peuvent créer des annonces professionnelles" });
      }
      if (vehiculeSurCommande && !isEmployee) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Seuls les employés peuvent déposer un véhicule sur commande." });
      }

      const [created] = await db
        .insert(annonces)
        .values({
          ownerId: effectiveOwnerId,
          titre: rest.titre,
          description: rest.description,
          marque: rest.marque,
          modele: rest.modele,
          version: rest.version,
          type: rest.type,
          categorie: rest.categorie as any,
          famille: rest.famille as any,
          carburant: rest.carburant as any,
          boite: rest.boite as any,
          annee: rest.annee,
          kilometrage: rest.kilometrage,
          vin: rest.vin || undefined,
          plaque: rest.plaque || undefined,
          couleur: rest.couleur,
          puissanceCv: rest.puissanceCv,
          portes: rest.portes,
          places: rest.places,
          prix: String(rest.prix),
          prixJour: rest.prixJour != null ? String(rest.prixJour) : undefined,
          prixSemaine: rest.prixSemaine != null ? String(rest.prixSemaine) : undefined,
          prixMois: rest.prixMois != null ? String(rest.prixMois) : undefined,
          segmentLocation: rest.segmentLocation ?? undefined,
          ville: rest.ville,
          codePostal: rest.codePostal,
          pays: rest.pays,
          contactTelephone: rest.contactTelephone,
          vendeurType,
          ownership,
          categorieAnnonce,
          createdByEmployeeId: createdByEmployeeId ?? null,
          onBehalfOfUserId: onBehalfOfUserId ?? null,
          status: rest.status,
          publishedAt: rest.status === "publiee" ? new Date() : null,
          expiresAt: rest.status === "publiee" ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) : null,
          sellerie: rest.sellerie,
          cylindree: rest.cylindree,
          consommation: rest.consommation,
          classeEmission: rest.classeEmission,
          typeBatterie: rest.typeBatterie,
          etatBatterie: rest.etatBatterie,
          pointsForts: pointsForts,
          equipements: equipements,
          imperfections: imperfections,
          // Garanties : uniquement si vendeur pro ou officielle MKA.P-MS.
          garanties: (vendeurType === "professionnel" ? garanties : []) as any,
          confort: confort,
          multimedia: multimedia,
          securite: securite,
          videos360: videos360,
          videosNormales: videosNormales,
        })
        .returning();

      // Journal d'activité — création
      await logAction(ctx.user.uid, "annonce.create", "annonce", created.id, {
        categorieAnnonce,
        titre: rest.titre,
        marque: rest.marque,
        modele: rest.modele,
        onBehalfOf: onBehalfOfUserId ?? null,
        brouillon: rest.status === "brouillon",
      });

      // Référence unique lisible (Partie 6) — générée à partir de l'id.
      const reference = makeReference("A", created.id);
      await db.update(annonces).set({ reference }).where(eq(annonces.id, created.id));
      created.reference = reference;

      // Bouton « Manuel » du portail « Véhicule sur commande » (demande PDG) :
      // ce dépôt existant sert tel quel, sans second formulaire — on se
      // contente de lier l'annonce qu'il vient de produire à son fournisseur.
      if (vehiculeSurCommande) {
        await enregistrerAnnonceSurCommande({
          annonceId: created.id,
          supplierProfileId: vehiculeSurCommande.supplierProfileId,
          vehicleItemId: vehiculeSurCommande.vehicleItemId,
          creationMode: "manuelle",
          employeeId: ctx.user.uid,
          vehicleLocation: vehiculeSurCommande.vehicleLocation,
          deliveryPrepDetails: vehiculeSurCommande.deliveryPrepDetails,
          returnToStockIfUnsold: vehiculeSurCommande.returnToStockIfUnsold,
          installmentPaymentAllowed: vehiculeSurCommande.installmentPaymentAllowed,
          prepDelayDays: vehiculeSurCommande.prepDelayDays,
          deliveryDelayDays: vehiculeSurCommande.deliveryDelayDays,
          pickupDelayDays: vehiculeSurCommande.pickupDelayDays,
          prepFee: vehiculeSurCommande.prepFee,
          deliveryFee: vehiculeSurCommande.deliveryFee,
          pickupFee: vehiculeSurCommande.pickupFee,
          deliveryZones: vehiculeSurCommande.deliveryZones,
          handoverConditions: vehiculeSurCommande.handoverConditions,
          requiredDocuments: vehiculeSurCommande.requiredDocuments,
          depositAmount: vehiculeSurCommande.depositAmount,
          refundConditions: vehiculeSurCommande.refundConditions,
          cancellationConditions: vehiculeSurCommande.cancellationConditions,
          exactPickupAddress: vehiculeSurCommande.exactPickupAddress,
          supplierPurchasePriceEstimated: vehiculeSurCommande.supplierPurchasePriceEstimated,
          transportCostEstimated: vehiculeSurCommande.transportCostEstimated,
          targetMarginPercent: vehiculeSurCommande.targetMarginPercent,
        });
      }

      if (photos.length) {
        await db.insert(annoncePhotos).values(
          photos.slice(0, 30).map((p, i) => {
            const isObj = typeof p === "object" && p !== null;
            return {
              annonceId: created.id,
              url: isObj ? (p as { url: string }).url : (p as string),
              categorie: isObj ? (p as { categorie?: string }).categorie || null : null,
              ordre: i,
            };
          }),
        );
      }

      // Un brouillon n'est jamais publiquement visible : aucune des suites de
      // publication (quota/dépassement facturé, recherches sauvegardées,
      // indexation SEO, notification « annonce publiée ») n'a de sens tant que
      // l'utilisateur n'a pas lui-même validé et publié depuis « Mes annonces »
      // (annonces.update, status: "publiee" — seul geste qui déclenche ces effets).
      if (rest.status === "brouillon") {
        return { ...created, overageBilled: 0, quota: await quotaInfo(ctx.user.uid) };
      }

      // Alerte recherches sauvegardées (Partie 6) — notifie les comptes intéressés.
      try {
        await notifyMatchingSearches(created);
      } catch (err) {
        console.error("[notifyMatchingSearches]", (err as Error).message);
      }

      // Règle Partie A §2 : pas de blocage. Si le quota est dépassé, on TRACE le
      // dépassement facturé (radar PDG + comptabilité) au lieu de refuser l'annonce.
      const quota = await quotaInfo(ctx.user.uid);
      let overageBilled = 0;
      if (quota.over && quota.overageEur > 0) {
        overageBilled = quota.overageEur;
        await logAction(ctx.user.uid, "annonce.overage", "annonce", created.id, {
          planCode: quota.planCode,
          used: quota.used,
          limit: quota.limit,
          overageEur: quota.overageEur,
        });
      }

      // Notifications — publication
      try {
        const [owner] = await db.select().from(users).where(eq(users.id, ctx.user.uid)).limit(1);
        if (owner?.email) {
          const { subject, html } = emailAnnoncePubliee(created.titre || `${rest.marque} ${rest.modele}`, created.id);
          sendEmail(owner.email, subject, html);
        }
        await db.insert(notifications).values({
          userId: ctx.user.uid,
          type: "annonce",
          title: `Annonce publiée : ${created.titre || `${rest.marque} ${rest.modele}`}`,
          body: "Votre annonce est en ligne pour 30 jours.",
          url: `/vehicule/${created.id}`,
        });
      } catch (_) { /* non-bloquant */ }

      // Smart Engine — hooks post-création (fire-and-forget)
      checkDuplicates(created.id).catch(() => {});
      logActivity({ action: "annonce.created", userId: ctx.user.uid, targetType: "annonce", targetId: created.id, data: { marque: rest.marque, modele: rest.modele }, result: "success" }).catch(() => {});
      // SEO OS — indexation automatique + supervision (§1)
      void emitSafe({ source: "annonces", type: "annonce.publiee", payload: { annonceId: created.id } });
      // Global Visibility Engine — injection automatique (SEO/GEO/audience/social)
      ingestVisibility({
        sourceType: "annonce",
        sourceId: String(created.id),
        title: created.titre || `${rest.marque} ${rest.modele}`,
        body: (created.description || `${rest.marque} ${rest.modele}${created.prix ? ` — ${created.prix}` : ""}`).slice(0, 2000),
        country: (created.pays || "FR").slice(0, 2).toUpperCase(),
        link: `/vehicule/${created.id}`,
        keywords: [rest.marque, rest.modele, created.ville].filter((x): x is string => typeof x === "string" && x.length > 0),
      }).catch(() => {});
      // Apprentissage : version/finition saisies manuellement
      if (rest.version) learnFromInput({ field: "version", marque: rest.marque, modele: rest.modele, value: rest.version, submittedBy: ctx.user.uid }).catch(() => {});

      return { ...created, overageBilled, quota };
    }),

  myList: protectedProcedure
    .query(async ({ ctx }) => {
      const rows = await db.select().from(annonces).where(eq(annonces.ownerId, ctx.user.uid)).orderBy(sql`${annonces.createdAt} DESC`);
      const ids = rows.map((r) => r.id);
      const photos = ids.length
        ? await db.select().from(annoncePhotos).where(sql`${annoncePhotos.annonceId} in (${sql.join(ids, sql`, `)})`)
        : [];
      const photoMap = new Map<number, string>();
      for (const p of photos) {
        if (!photoMap.has(p.annonceId!)) photoMap.set(p.annonceId!, p.url);
      }
      return rows.map((r) => ({ ...r, boosted: isBoostActive(r), photoPrincipale: photoMap.get(r.id) ?? null }));
    }),

  update: protectedProcedure
    .input(z.object({
      id: z.number(),
      titre: z.string().optional(),
      marque: z.string().optional(),
      modele: z.string().optional(),
      version: z.string().optional(),
      annee: z.number().optional(),
      kilometrage: z.number().optional(),
      prix: z.number().optional(),
      // Multi-tarifs location — additifs (déjà supportés par create + schema DB)
      prixJour: z.number().optional(),
      prixSemaine: z.number().optional(),
      prixMois: z.number().optional(),
      segmentLocation: z.enum(["particulier", "professionnel", "vtc_taxi"]).optional(),
      carburant: z.string().optional(),
      boite: z.string().optional(),
      categorie: z.string().optional(),
      couleur: z.string().optional(),
      portes: z.number().optional(),
      places: z.number().optional(),
      puissanceCv: z.number().optional(),
      cylindree: z.string().optional(),
      consommation: z.string().optional(),
      classeEmission: z.string().optional(),
      typeBatterie: z.string().optional(),
      etatBatterie: z.number().optional(),
      sellerie: z.string().optional(),
      description: z.string().optional(),
      ville: z.string().optional(),
      codePostal: z.string().optional(),
      contactTelephone: z.string().optional(),
      pointsForts: z.array(z.string()).optional(),
      equipements: z.array(z.string()).optional(),
      // Équipements par catégorie — persistés à la modification comme à la création
      // (sinon Confort / Multimédia / Sécurité étaient perdus à l'édition).
      confort: z.array(z.string()).optional(),
      multimedia: z.array(z.string()).optional(),
      securite: z.array(z.string()).optional(),
      imperfections: z.array(z.string()).optional(),
      garanties: z
        .array(
          z.object({
            type: z.string().min(1).max(80),
            duree: z.string().max(60).optional(),
            statut: z.string().max(30).optional(),
          }),
        )
        .optional(),
      photos: z.array(z.union([z.string(), z.object({ url: z.string(), categorie: z.string().optional() })])).optional(),
      status: z.enum(["publiee", "reservee", "vendue", "archivee"]).optional(),
      categorieAnnonce: z.enum(["officielle", "professionnelle", "particulier"]).optional(),
      // Admin uniquement — transforme une annonce déjà publiée (quelle que
      // soit sa catégorie actuelle) en véhicule sur commande, directement
      // depuis le récapitulatif de modification (demande Direction 26/10).
      // Réutilise exactement le même enregistrement Order Engine que le
      // bouton « Manuel » à la création.
      vehiculeSurCommande: vehiculeSurCommandeInputSchema,
    }))
    .mutation(async ({ ctx, input }) => {
      const isAdmin = ctx.user.role === "admin" || ctx.user.role === "super_admin" || ctx.user.role === "directeur";
      const [a] = await db.select().from(annonces).where(eq(annonces.id, input.id)).limit(1);
      if (!a || (a.ownerId !== ctx.user.uid && !isAdmin)) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      await refusParPolitique(ctx.user, "modifier", a.pays);
      const { id, categorieAnnonce, photos: inputPhotos, vehiculeSurCommande, ...updates } = input;
      const filtered: Record<string, unknown> = Object.fromEntries(Object.entries(updates).filter(([, v]) => v !== undefined));

      // Changement de catégorie — admin uniquement
      if (categorieAnnonce && isAdmin) {
        filtered.categorieAnnonce = categorieAnnonce;
        filtered.vendeurType = categorieAnnonce === "particulier" ? "particulier" : "professionnel";
        // Ne jamais écraser silencieusement un véhicule sur commande déjà
        // lié (ownership="partenaire") par un simple changement d'univers
        // d'affichage — seule une liaison fournisseur explicite
        // (vehiculeSurCommande ci-dessous) doit faire basculer ownership
        // (demande Direction 26/10).
        if (a.ownership !== "partenaire") {
          filtered.ownership = categorieAnnonce === "officielle" ? "plateforme" : "client";
        }
      }

      // Transformer une annonce existante (n'importe quelle catégorie) en
      // véhicule sur commande — admin uniquement, jamais automatique.
      // Réutilise le même enregistrement Order Engine que la création
      // (bouton « Manuel »), jamais dupliqué.
      if (vehiculeSurCommande && isAdmin) {
        if (a.ownership === "partenaire") {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Cette annonce est déjà un véhicule sur commande." });
        }
        filtered.ownership = "partenaire";
        await enregistrerAnnonceSurCommande({
          annonceId: id,
          supplierProfileId: vehiculeSurCommande.supplierProfileId,
          vehicleItemId: vehiculeSurCommande.vehicleItemId,
          creationMode: "manuelle",
          employeeId: ctx.user.uid,
          vehicleLocation: vehiculeSurCommande.vehicleLocation,
          deliveryPrepDetails: vehiculeSurCommande.deliveryPrepDetails,
          returnToStockIfUnsold: vehiculeSurCommande.returnToStockIfUnsold,
          installmentPaymentAllowed: vehiculeSurCommande.installmentPaymentAllowed,
          prepDelayDays: vehiculeSurCommande.prepDelayDays,
          deliveryDelayDays: vehiculeSurCommande.deliveryDelayDays,
          pickupDelayDays: vehiculeSurCommande.pickupDelayDays,
          prepFee: vehiculeSurCommande.prepFee,
          deliveryFee: vehiculeSurCommande.deliveryFee,
          pickupFee: vehiculeSurCommande.pickupFee,
          deliveryZones: vehiculeSurCommande.deliveryZones,
          handoverConditions: vehiculeSurCommande.handoverConditions,
          requiredDocuments: vehiculeSurCommande.requiredDocuments,
          depositAmount: vehiculeSurCommande.depositAmount,
          refundConditions: vehiculeSurCommande.refundConditions,
          cancellationConditions: vehiculeSurCommande.cancellationConditions,
          exactPickupAddress: vehiculeSurCommande.exactPickupAddress,
          supplierPurchasePriceEstimated: vehiculeSurCommande.supplierPurchasePriceEstimated,
          transportCostEstimated: vehiculeSurCommande.transportCostEstimated,
          targetMarginPercent: vehiculeSurCommande.targetMarginPercent,
        });
      }

      // Première publication réelle d'un brouillon (dépôt assisté par IA ou
      // brouillon manuel) : c'est CE geste explicite de l'utilisateur — jamais
      // l'IA — qui déclenche réellement la mise en ligne. On applique alors les
      // mêmes effets que `create` pour une annonce publiée directement (aucun
      // effet dupliqué : mêmes fonctions déjà importées dans ce fichier).
      const publicationBrouillon = filtered.status === "publiee" && a.status === "brouillon";
      if (publicationBrouillon) {
        filtered.publishedAt = new Date();
        filtered.expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      }

      if (Object.keys(filtered).length > 0) {
        await db.update(annonces).set(filtered).where(eq(annonces.id, id));
        if (filtered.status === "publiee" && a.status !== "publiee") await notifyPublishedAnnonce(id).catch(() => undefined);
      }

      if (publicationBrouillon) {
        const [publiee] = await db.select().from(annonces).where(eq(annonces.id, id)).limit(1);
        if (publiee) {
          checkDuplicates(publiee.id).catch(() => {});
          void emitSafe({ source: "annonces", type: "annonce.publiee", payload: { annonceId: publiee.id } });
          ingestVisibility({
            sourceType: "annonce",
            sourceId: String(publiee.id),
            title: publiee.titre || `${publiee.marque} ${publiee.modele}`,
            body: (publiee.description || `${publiee.marque} ${publiee.modele}${publiee.prix ? ` — ${publiee.prix}` : ""}`).slice(0, 2000),
            country: (publiee.pays || "FR").slice(0, 2).toUpperCase(),
            link: `/vehicule/${publiee.id}`,
            keywords: [publiee.marque, publiee.modele, publiee.ville].filter((x): x is string => typeof x === "string" && x.length > 0),
          }).catch(() => {});
          try {
            await notifyMatchingSearches(publiee);
          } catch (err) {
            console.error("[notifyMatchingSearches]", (err as Error).message);
          }
          const quota = await quotaInfo(ctx.user.uid);
          if (quota.over && quota.overageEur > 0) {
            await logAction(ctx.user.uid, "annonce.overage", "annonce", publiee.id, {
              planCode: quota.planCode,
              used: quota.used,
              limit: quota.limit,
              overageEur: quota.overageEur,
            });
          }
        }
      }

      // Mise à jour des photos si fournies
      if (inputPhotos && inputPhotos.length > 0) {
        await db.delete(annoncePhotos).where(eq(annoncePhotos.annonceId, id));
        await db.insert(annoncePhotos).values(
          inputPhotos.slice(0, 30).map((p, i) => {
            const isObj = typeof p === "object" && p !== null;
            return {
              annonceId: id,
              url: isObj ? (p as { url: string }).url : (p as string),
              categorie: isObj ? (p as { categorie?: string }).categorie || null : null,
              ordre: i,
            };
          }),
        );
      }

      await logAction(ctx.user.uid, "annonce.update", "annonce", id, {
        changes: [...Object.keys(filtered), ...(inputPhotos ? ["photos"] : [])],
        categorieAnnonce: categorieAnnonce ?? a.categorieAnnonce,
      });

      // Notifications — modification
      try {
        const [owner] = await db.select().from(users).where(eq(users.id, a.ownerId)).limit(1);
        if (owner?.email) {
          const { subject, html } = emailAnnonceModifiee(a.titre || "Annonce", id);
          sendEmail(owner.email, subject, html);
        }
        await db.insert(notifications).values({
          userId: a.ownerId,
          type: "annonce",
          title: `Annonce modifiée : ${a.titre || "Annonce"}`,
          body: "Les modifications sont visibles immédiatement.",
          url: `/vehicule/${id}`,
        });
      } catch (_) { /* non-bloquant */ }

      // Smart Engine — hook modification (fire-and-forget)
      logActivity({ action: "annonce.modified", userId: ctx.user.uid, targetType: "annonce", targetId: id, data: { changes: Object.keys(filtered) }, result: "success" }).catch(() => {});
      // SEO OS — resoumission à l'indexation + supervision (§1)
      void emitSafe({ source: "annonces", type: "annonce.modifiee", payload: { annonceId: id } });
      // Apprentissage : une version saisie à la modification doit être retenue
      // au même titre qu'au dépôt.
      if (input.version) {
        learnFromInput({
          field: "version",
          marque: input.marque ?? a.marque ?? undefined,
          modele: input.modele ?? a.modele ?? undefined,
          value: input.version,
          submittedBy: ctx.user.uid,
        }).catch(() => {});
      }

      return { ok: true };
    }),

  remove: protectedProcedure
    .input(z.object({
      id: z.number(),
      reason: z.string().optional(),
      soldOnPlatform: z.boolean().optional(),
      soldPrice: z.number().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const isAdmin = ctx.user.role === "admin" || ctx.user.role === "super_admin" || ctx.user.role === "directeur";
      const [a] = await db.select().from(annonces).where(eq(annonces.id, input.id)).limit(1);
      if (!a || (a.ownerId !== ctx.user.uid && !isAdmin)) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      await refusParPolitique(ctx.user, "supprimer", a.pays);
      await db.update(annonces).set({ status: "archivee" }).where(eq(annonces.id, input.id));
      await logAction(ctx.user.uid, "annonce.delete", "annonce", input.id, {
        reason: input.reason,
        categorieAnnonce: a.categorieAnnonce,
        titre: a.titre,
      });

      // Notifications — suppression
      try {
        const [owner] = await db.select().from(users).where(eq(users.id, a.ownerId)).limit(1);
        if (owner?.email) {
          const { subject, html } = emailAnnonceSupprimee(a.titre || "Annonce", input.reason || "Supprimée par le propriétaire");
          sendEmail(owner.email, subject, html);
        }
        await db.insert(notifications).values({
          userId: a.ownerId,
          type: "annonce",
          title: `Annonce supprimée : ${a.titre || "Annonce"}`,
          body: input.reason || "Supprimée par le propriétaire",
        });
      } catch (_) { /* non-bloquant */ }

      // Smart Engine — hook suppression (fire-and-forget)
      logActivity({ action: "annonce.deleted", userId: ctx.user.uid, targetType: "annonce", targetId: input.id, data: { reason: input.reason, soldOnPlatform: input.soldOnPlatform }, result: "success" }).catch(() => {});

      return { ok: true };
    }),

  // Prolonger une annonce de 30 jours supplémentaires
  prolong: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const isAdminUser = ctx.user.role === "admin" || ctx.user.role === "super_admin" || ctx.user.role === "directeur";
      const [a] = await db.select().from(annonces).where(eq(annonces.id, input.id)).limit(1);
      if (!a || (a.ownerId !== ctx.user.uid && !isAdminUser)) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      // Prolonger de 30 jours à partir de maintenant (ou de la date d'expiration actuelle si encore active)
      const baseDate = a.expiresAt && new Date(a.expiresAt) > new Date() ? new Date(a.expiresAt) : new Date();
      const newExpires = new Date(baseDate.getTime() + 30 * 24 * 60 * 60 * 1000);
      await db.update(annonces).set({
        expiresAt: newExpires,
        status: "publiee",
      }).where(eq(annonces.id, input.id));
      if (a.status !== "publiee") await notifyPublishedAnnonce(input.id).catch(() => undefined);
      await logAction(ctx.user.uid, "annonce.prolong", "annonce", input.id, { newExpiresAt: newExpires.toISOString() });

      // Notifications — prolongation
      try {
        const [owner] = await db.select().from(users).where(eq(users.id, a.ownerId)).limit(1);
        if (owner?.email) {
          const { subject, html } = emailAnnonceProlongee(a.titre || "Annonce", newExpires);
          sendEmail(owner.email, subject, html);
        }
        const dateStr = newExpires.toLocaleDateString("fr-FR");
        await db.insert(notifications).values({
          userId: a.ownerId,
          type: "annonce",
          title: `Annonce prolongée : ${a.titre || "Annonce"}`,
          body: `Nouvelle expiration : ${dateStr}`,
          url: `/vehicule/${input.id}`,
        });
      } catch (_) { /* non-bloquant */ }

      // Smart Engine — hook prolongation (fire-and-forget)
      logActivity({ action: "annonce.prolonged", userId: ctx.user.uid, targetType: "annonce", targetId: input.id, data: { newExpiresAt: newExpires.toISOString() }, result: "success" }).catch(() => {});

      return { ok: true, expiresAt: newExpires };
    }),

  // Legacy entry point: use the same published-listing, ownership, price,
  // payment and webhook checks as the catalogue. Never start a second payment.
  boostAnnonce: protectedProcedure
    .input(z.object({
      annonceId: z.number().int().positive(),
      option: z.enum(["boost_7j", "boost_30j", "mise_avant_home", "premium_30j"]),
    }))
    .mutation(async ({ ctx, input }) => {
      const planCode = legacyBoostPlan(input.option);
      if (!planCode) throw new TRPCError({code:"BAD_REQUEST",message:"Cette option autonome n’est pas disponible dans le catalogue actuel. Consultez les offres de mise en avant avant tout paiement."});
      return abonnementsRouter.createCaller(ctx).createCheckout({planCode,annonceId:input.annonceId});
    }),
});
