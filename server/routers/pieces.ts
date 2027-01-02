import {partPublicSupplierMasks,publicSourcedPart,redactSupplierText} from "../modules/supplier-public-boundary.js";
import { publicPartsShopFields } from "../parts-engine/public-shop.js";
import { partsSupplierShopLinks } from "../parts-engine/schema.js";
import { partProductDelivery } from "../logistics-engine/product-delivery.js";
import { guestCheckout,guestEnabled,getGuestQuote,claimGuestOrder,updateGuestOrderStatus,resendGuestLink,claimGuestByReference } from "../parts-engine/guest-checkout.js";
import { guestQuoteInput,guestOrderInput } from "../parts-engine/guest-quote.js";
import { tryRate } from "../smart-engine/services/rate-limiter.js";
import { isAdmin } from "@shared/roles.js";
import { z } from "zod";
import { and, desc, eq, ilike, sql, gte, lte, or, isNull, inArray } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { router, publicProcedure, protectedProcedure, proProcedure, adminProcedure } from "../trpc.js";
import { db } from "../db.js";
import { notifyEvent } from "../notification-os/triggers.js";
import { createPaymentCheckout } from "../payment-engine/checkout.js";
import {
  payments,
  partsShops,
  partsSites,
  partsCatalog,
  partsCompatibility,
  partsStock,
  partsOrders,
  partsOrderItems,
  partsInvoices,
  partsOrderTracking,
  serviceTracking,
  deliveryPricing,
} from "../schema.js";
import { requestReviewAfterCompletion } from "../reputation-engine/service.js";
import { ajouterPieceDevis, devisDuClient } from "./devis.js";
import { emitSafe } from "../event-bus/service.js";

// ===== BOUTIQUE PIÈCES AUTO PRO — Mini-ERP =====
function safeCarrierLink(raw:string|null){try{const u=new URL(raw??"");return u.protocol==="https:"&&!u.username&&!u.password&&!u.hash&&u.hostname.includes(".")&&!u.hostname.endsWith(".local")&&!/^\d+(?:\.\d+){3}$/.test(u.hostname)?u.href:null;}catch{return null;}}
function publicPartsTracking<T extends {numeroColis:string|null;trackingUrl:string|null}>(o:T){const number=o.numeroColis&&!o.numeroColis.startsWith("MKA-COL-")?o.numeroColis:null;return {...o,numeroColis:number,trackingUrl:number?safeCarrierLink(o.trackingUrl):null};}
async function partsPaymentEvidence(orderId:number,buyerId:number,total:string|null){const rows=await db.select({status:payments.status,amount:payments.amount,currency:payments.currency}).from(payments).where(and(eq(payments.userId,buyerId),sql`${payments.metadata}->>'payment_kind' = 'pieces_order'`,sql`${payments.metadata}->>'order_id' = ${String(orderId)}`)).orderBy(desc(payments.id));const exact=rows.filter(p=>total!==null&&Number(p.amount)===Number(total));const paid=exact.find(p=>p.status==="paid"),refunded=exact.find(p=>p.status==="refunded");return {status:paid?"paid" as const:refunded?"refunded" as const:exact.some(p=>p.status==="failed")?"failed" as const:rows.length?"pending" as const:"unverified" as const,currency:(paid??refunded??exact[0])?.currency??null};}
/** Acheteur, propriétaire de la boutique vendeuse ou back-office. */
async function assertAccesCommandePieces(user: { uid: number; role: string }, orderId: number) {
  if (isAdmin(user.role)) return;
  const [o] = await db.select({ buyerId: partsOrders.buyerId, ownerId: partsShops.ownerId })
    .from(partsOrders).leftJoin(partsShops, eq(partsShops.id, partsOrders.shopId))
    .where(eq(partsOrders.id, orderId)).limit(1);
  if (!o || (o.buyerId !== user.uid && o.ownerId !== user.uid)) throw new TRPCError({ code: "FORBIDDEN", message: "Commande inaccessible" });
}

/** Catalogue global et commandes fournisseur conservés : ce filtre ne
 * concerne que le choix explicite d'un vrai magasin dans l'annuaire. */
function notTechnicalShop(shopId: typeof partsShops.id | typeof partsCatalog.shopId) {
  return sql`not exists (select 1 from ${partsSupplierShopLinks} where ${partsSupplierShopLinks.shopId} = ${shopId} and ${partsSupplierShopLinks.technique} = true)`;
}

type PartsActor = { uid: number; role: string };
const inaccessible = () => new TRPCError({ code: "FORBIDDEN", message: "Ressource professionnelle inaccessible." });

// La procédure pro vérifie le rôle, pas l'appartenance à un magasin. Les
// références ci-dessous ne sont pas des autorisations, même si elles sont
// visibles dans le catalogue. Le back-office conserve son droit existant.
async function assertShopOwner(user: PartsActor, shopId: number) {
  const [shop] = await db.select({ id: partsShops.id, ownerId: partsShops.ownerId })
    .from(partsShops).where(eq(partsShops.id, shopId)).limit(1);
  if (!shop || (!isAdmin(user.role) && shop.ownerId !== user.uid)) throw inaccessible();
}
async function assertCatalogOwner(user: PartsActor, catalogId: number) {
  const [part] = await db.select({ shopId: partsCatalog.shopId }).from(partsCatalog)
    .where(eq(partsCatalog.id, catalogId)).limit(1);
  if (!part) throw inaccessible();
  await assertShopOwner(user, part.shopId);
}
async function assertStockOwner(user: PartsActor, stockId: number) {
  const [stock] = await db.select({ catalogId: partsStock.catalogId }).from(partsStock)
    .where(eq(partsStock.id, stockId)).limit(1);
  if (!stock) throw inaccessible();
  await assertCatalogOwner(user, stock.catalogId);
}
async function assertCompatibilityOwner(user: PartsActor, compatibilityId: number) {
  const [compat] = await db.select({ catalogId: partsCompatibility.catalogId }).from(partsCompatibility)
    .where(eq(partsCompatibility.id, compatibilityId)).limit(1);
  if (!compat) throw inaccessible();
  await assertCatalogOwner(user, compat.catalogId);
}
async function assertSellerOrderOwner(user: PartsActor, orderId: number) {
  const [order] = await db.select({shopId: partsOrders.shopId, buyerId: partsOrders.buyerId})
    .from(partsOrders).where(eq(partsOrders.id, orderId)).limit(1);
  if (!order) throw inaccessible();
  await assertShopOwner(user, order.shopId);
  return order;
}
async function assertInvoiceOwner(user: PartsActor, invoiceId: number) {
  const [invoice] = await db.select({shopId: partsInvoices.shopId}).from(partsInvoices)
    .where(eq(partsInvoices.id, invoiceId)).limit(1);
  if (!invoice) throw inaccessible();
  await assertShopOwner(user, invoice.shopId);
}
async function assertSiteOfShop(siteId: number, shopId: number) {
  const [site] = await db.select({id:partsSites.id}).from(partsSites)
    .where(and(eq(partsSites.id,siteId),eq(partsSites.shopId,shopId))).limit(1);
  if(!site)throw inaccessible();
}

export const piecesRouter = router({
  destinationLivraison: publicProcedure.input(z.object({id:z.number().int().positive(),destination:z.string().regex(/^[A-Z]{2}$/)}).strict()).query(({input})=>partProductDelivery(input.id,input.destination)),
  guestAvailability: publicProcedure.query(()=>({available:guestEnabled()})),
  guestQuote: publicProcedure.input(guestQuoteInput).query(({input})=>getGuestQuote(input)),
  guestCheckout: publicProcedure.input(guestOrderInput).mutation(({input,ctx})=>{
    if(ctx.user)throw new TRPCError({code:"BAD_REQUEST",message:"Utilisez le paiement de votre compte connecté."});
    if(!tryRate("pieces-guest:"+String(ctx.req.ip??"unknown"),{max:8,windowMs:60000}))throw new TRPCError({code:"TOO_MANY_REQUESTS"});
    return guestCheckout(input);
  }),
  resendGuestLink: publicProcedure.input(z.object({email:z.string().trim().email().max(254).transform(v=>v.toLowerCase()),reference:z.string().regex(/^MKA-PG-[A-F0-9]{18}$/)})).mutation(({input,ctx})=>{
    if(!tryRate("pieces-guest-resend:"+String(ctx.req.ip??"unknown"),{max:3,windowMs:3600000}))throw new TRPCError({code:"TOO_MANY_REQUESTS"});
    return resendGuestLink(input.email,input.reference);
  }),
  claimGuestByReference: protectedProcedure.input(z.object({reference:z.string().regex(/^MKA-PG-[A-F0-9]{18}$/)})).mutation(({input,ctx})=>{
    if(!tryRate("pieces-claim:"+ctx.user.uid,{max:8,windowMs:60000}))throw new TRPCError({code:"TOO_MANY_REQUESTS"});
    return claimGuestByReference(ctx.user.uid,input.reference);
  }),
  claimGuestOrder: protectedProcedure.input(z.object({token:z.string().regex(/^[A-Za-z0-9_-]{43}$/)})).mutation(({input,ctx})=>{
    if(!tryRate("pieces-claim:"+ctx.user.uid,{max:8,windowMs:60000}))throw new TRPCError({code:"TOO_MANY_REQUESTS"});
    return claimGuestOrder(ctx.user.uid,input.token);
  }),
  // ── BOUTIQUES ──
  shops: publicProcedure
    .input(
      z.object({
        q: z.string().trim().max(120).optional(),
        country: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/).optional(),
        city: z.string().trim().max(120).optional(),
        types: z.array(z.enum(["magasin_pieces", "casse_auto", "grossiste", "distributeur", "centre_auto", "garage_vendeur"])).min(1).max(6).optional(),
        limit: z.number().int().min(1).max(100).default(30),
        offset: z.number().int().min(0).default(0),
      }).default({}),
    )
    .query(async ({ input }) => {
      const conds = [eq(partsShops.active, true),notTechnicalShop(partsShops.id)];
      if (input.country) conds.push(eq(partsShops.countryCode, input.country));
      if (input.city) conds.push(sql`lower(trim(${partsShops.ville})) = lower(${input.city})`);
      if (input.types?.length) conds.push(inArray(partsShops.type,input.types));
      if (input.q) conds.push(ilike(partsShops.nom, `%${input.q}%`));
      const where = and(...conds);
      const items = await db.select(publicPartsShopFields).from(partsShops).where(where)
        .orderBy(desc(partsShops.createdAt)).limit(input.limit).offset(input.offset);
      const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(partsShops).where(where);
      return { total: count, items };
    }),

  shop: publicProcedure.input(z.object({ id: z.number().int().positive().max(2147483647) })).query(async ({ input }) => {
    const [s] = await db.select(publicPartsShopFields).from(partsShops).where(and(eq(partsShops.id, input.id),eq(partsShops.active,true),notTechnicalShop(partsShops.id))).limit(1);
    return s ?? null;
  }),

  createShop: proProcedure
    .input(
      z.object({
        nom: z.string().min(2),
        type: z.enum(["magasin_pieces", "casse_auto", "grossiste", "distributeur", "centre_auto", "garage_vendeur"]).default("magasin_pieces"),
        description: z.string().optional(),
        adresse: z.string().optional(),
        ville: z.string().optional(),
        codePostal: z.string().optional(),
        countryCode: z.string().optional(),
        telephone: z.string().optional(),
        email: z.string().optional(),
        siret: z.string().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const [s] = await db.insert(partsShops).values({ ...input, ownerId: ctx.user.uid }).returning();
      return s;
    }),

  updateShop: proProcedure
    .input(z.object({
      id: z.number(),
      nom: z.string().min(2).optional(),
      description: z.string().optional(),
      adresse: z.string().optional(),
      ville: z.string().optional(),
      telephone: z.string().optional(),
      email: z.string().optional(),
      active: z.boolean().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      const [s] = await db.update(partsShops).set({ ...data, updatedAt: new Date() })
        .where(and(eq(partsShops.id, id),isAdmin(ctx.user.role)?undefined:eq(partsShops.ownerId,ctx.user.uid))).returning();
      if(!s)throw inaccessible();
      return s;
    }),

  // ── MULTI-SITES (magasins / entrepôts) ──
  sites: proProcedure
    .input(z.object({ shopId: z.number() }))
    .query(async ({ ctx, input }) => {
      await assertShopOwner(ctx.user,input.shopId);
      return db.select().from(partsSites).where(eq(partsSites.shopId, input.shopId)).orderBy(desc(partsSites.createdAt));
    }),

  createSite: proProcedure
    .input(z.object({
      shopId: z.number(),
      nom: z.string().min(2),
      type: z.enum(["magasin", "entrepot", "garage"]).default("entrepot"),
      adresse: z.string().optional(),
      ville: z.string().optional(),
      codePostal: z.string().optional(),
      countryCode: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      await assertShopOwner(ctx.user,input.shopId);
      const [s] = await db.insert(partsSites).values(input).returning();
      return s;
    }),

  // ── CATALOGUE (référencement obligatoire) ──
  catalog: publicProcedure
    .input(
      z.object({
        shopId: z.number().optional(),
        country: z.string().length(2).optional(),
        brand: z.string().optional(),
        brandsOnly: z.boolean().optional(),
        q: z.string().optional(),
        categorie: z.string().optional(),
        sousCategorie: z.string().optional(),
        motorisation: z.string().optional(),
        condition: z.enum(["neuf", "occasion", "reconditionne", "echange_standard"]).optional(),
        typeVehicule: z.enum(["voiture", "utilitaire", "moto", "agricole", "engin_chantier", "bateau", "electrique"]).optional(),
        marqueVehicule: z.string().optional(),
        modeleVehicule: z.string().optional(),
        anneeVehicule: z.number().optional(),
        limit: z.number().min(1).max(100).default(40),
        offset: z.number().min(0).default(0),
      }).default({}),
    )
    .query(async ({ input }) => {
      // Catalogue public : aucun produit d'une boutique inactive ou absente.
      const conds = [eq(partsCatalog.active, true),
        sql`exists (select 1 from ${partsShops} where ${partsShops.id} = ${partsCatalog.shopId} and ${partsShops.active} = true)`];
      if (input.shopId !== undefined) conds.push(eq(partsCatalog.shopId, input.shopId),notTechnicalShop(partsCatalog.shopId));
      const maker = sql<string>`trim(${partsCatalog.marquePiece})`;
      if (input.brandsOnly) {
        const rows = await db.selectDistinct({name:maker}).from(partsCatalog)
          .innerJoin(partsShops,eq(partsShops.id,partsCatalog.shopId))
          .where(and(...conds,eq(partsShops.active,true),eq(partsCatalog.condition,"neuf"),
            input.country ? eq(partsShops.countryCode,input.country) : undefined,
            sql`${maker} <> ''`));
        const brands = Array.from(new Map(rows.map(({name})=>[name.toLowerCase(),name])).values())
          .sort((a,b)=>a.localeCompare(b,"fr"));
        return {total:brands.length,items:[],brands};
      }
      if(input.brand) conds.push(sql`lower(${maker}) = lower(${input.brand.trim()})`);
      if (input.country) {
        const shops = await db.select({ id: partsShops.id }).from(partsShops)
          .where(and(eq(partsShops.active, true), eq(partsShops.countryCode, input.country)));
        const shopIds = shops.map((shop) => shop.id);
        if (shopIds.length === 0) return { total: 0, items: [] };
        conds.push(inArray(partsCatalog.shopId, shopIds));
      }

      if (input.categorie) conds.push(eq(partsCatalog.categorie, input.categorie));
      if (input.sousCategorie) conds.push(eq(partsCatalog.sousCategorie, input.sousCategorie));
      if (input.condition) conds.push(eq(partsCatalog.condition, input.condition));
      if (input.typeVehicule) conds.push(eq(partsCatalog.typeVehicule, input.typeVehicule));
      if (input.q) {
        // Les références sont souvent écrites avec ou sans espaces et tirets.
        const ref = input.q.replace(/[ ._/-]/g, "").toUpperCase();
        const matchRef = /^[A-Z0-9]{3,48}$/.test(ref) && /[0-9]/.test(ref)
          ? [partsCatalog.referenceInterne, partsCatalog.referenceOem, partsCatalog.referenceEquipementier, partsCatalog.codeBarre]
              .map(column => sql`upper(regexp_replace(${column}, '[ ._/-]', '', 'g')) = ${ref}`)
          : [];
        conds.push(or(
          ...matchRef,
          ilike(partsCatalog.nom, `%${input.q}%`),
          ilike(partsCatalog.referenceInterne, `%${input.q}%`),
          ilike(partsCatalog.referenceOem, `%${input.q}%`),
          ilike(partsCatalog.referenceEquipementier, `%${input.q}%`),
          ilike(partsCatalog.codeBarre, `%${input.q}%`),
        )!);
      }

      // Vehicle compatibility filter
      if (input.marqueVehicule || input.modeleVehicule || input.anneeVehicule || input.motorisation) {
        const compatConds = [];
        if (input.motorisation) compatConds.push(ilike(partsCompatibility.moteur, `%${input.motorisation}%`));
        if (input.marqueVehicule) compatConds.push(ilike(partsCompatibility.marque, `%${input.marqueVehicule}%`));
        if (input.modeleVehicule) compatConds.push(ilike(partsCompatibility.modele, `%${input.modeleVehicule}%`));
        if (input.anneeVehicule) {
          // Une compatibilité sans borne d'année déclarée (anneeDebut/anneeFin
          // NULL) vaut « aucune restriction d'année », pas « exclue » : avant
          // ce correctif, isNull() manquait et ces lignes disparaissaient dès
          // qu'un millésime était recherché.
          compatConds.push(or(
            isNull(partsCompatibility.anneeDebut),
            eq(partsCompatibility.anneeDebut, 0),
            lte(partsCompatibility.anneeDebut, input.anneeVehicule),
          )!);
          compatConds.push(or(
            isNull(partsCompatibility.anneeFin),
            eq(partsCompatibility.anneeFin, 0),
            gte(partsCompatibility.anneeFin, input.anneeVehicule),
          )!);
        }
        const compatIds = await db.select({ catalogId: partsCompatibility.catalogId })
          .from(partsCompatibility).where(and(...compatConds));
        const ids = compatIds.map(c => c.catalogId);
        if (ids.length === 0) return { total: 0, items: [] };
        conds.push(inArray(partsCatalog.id, ids));
      }

      const where = and(...conds);
      const items = await db.select().from(partsCatalog).where(where)
        .orderBy(desc(partsCatalog.createdAt)).limit(input.limit).offset(input.offset);
      const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(partsCatalog).where(where);
      const masks=await partPublicSupplierMasks(items);
      return { total: count, items:items.map(p=>publicSourcedPart(p,masks.get(p.id))) };
    }),

  part: publicProcedure.input(z.object({ id: z.number() })).query(async ({ input }) => {
    // Les favoris ne sont pas un droit d'accès à une fiche désactivée.
    const [row] = await db.select({part:partsCatalog}).from(partsCatalog)
      .innerJoin(partsShops,eq(partsShops.id,partsCatalog.shopId))
      .where(and(eq(partsCatalog.id,input.id),eq(partsCatalog.active,true),eq(partsShops.active,true))).limit(1);
    if (!row) return null;
    const raw=row.part;
    const masks=await partPublicSupplierMasks([raw]);
    const p=publicSourcedPart(raw,masks.get(raw.id));
    const compat = await db.select().from(partsCompatibility).where(eq(partsCompatibility.catalogId, input.id));
    const stocks = await db.select().from(partsStock).where(eq(partsStock.catalogId, input.id));
    const totalQte = stocks.reduce((s, st) => s + st.quantite, 0);
    const totalReserve = stocks.reduce((s, st) => s + st.quantiteReservee, 0);
    return {
      ...p,
      compatibilites: compat,
      stocks:stocks.map(({quantite,quantiteReservee})=>({quantite,quantiteReservee})),
      stockTotal: totalQte,
      stockReserve: totalReserve,
      stockDisponible: totalQte - totalReserve,
    };
  }),

  addPart: proProcedure
    .input(
      z.object({
        shopId: z.number(),
        nom: z.string().min(2),
        description: z.string().optional(),
        referenceInterne: z.string().min(1),
        referenceOem: z.string().optional(),
        referenceEquipementier: z.string().optional(),
        codeBarre: z.string().optional(),
        categorie: z.string().optional(),
        sousCategorie: z.string().optional(),
        typeVehicule: z.enum(["voiture", "utilitaire", "moto", "agricole", "engin_chantier", "bateau", "electrique"]).default("voiture"),
        marquePiece: z.string().optional(),
        etat: z.string().optional(),
        condition: z.enum(["neuf", "occasion", "reconditionne", "echange_standard"]).default("neuf"),
        fournisseurId: z.number().optional(),
        prixHt: z.number().positive(),
        tvaRate: z.number().default(20),
        poidsKg: z.number().optional(),
        longueurCm: z.number().optional(),
        largeurCm: z.number().optional(),
        hauteurCm: z.number().optional(),
        quantiteInitiale: z.number().min(0).default(0),
        siteId: z.number().optional(),
        entrepot: z.string().optional(),
        rayon: z.string().optional(),
        etagere: z.string().optional(),
        seuilMin: z.number().min(0).default(2),
        compatibilites: z.array(z.object({
          marque: z.string(),
          modele: z.string().optional(),
          moteur: z.string().optional(),
          anneeDebut: z.number().optional(),
          anneeFin: z.number().optional(),
        })).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await assertShopOwner(ctx.user,input.shopId);
      if(input.siteId!==undefined)await assertSiteOfShop(input.siteId,input.shopId);
      const prixTtc = String(Number((input.prixHt * (1 + input.tvaRate / 100)).toFixed(2)));
      const [p] = await db.insert(partsCatalog).values({
        shopId: input.shopId,
        nom: input.nom,
        description: input.description,
        referenceInterne: input.referenceInterne,
        referenceOem: input.referenceOem,
        referenceEquipementier: input.referenceEquipementier,
        codeBarre: input.codeBarre,
        categorie: input.categorie,
        sousCategorie: input.sousCategorie,
        typeVehicule: input.typeVehicule,
        marquePiece: input.marquePiece,
        etat: input.etat,
        condition: input.condition,
        fournisseurId: input.fournisseurId,
        prixHt: String(input.prixHt),
        prixTtc,
        tvaRate: String(input.tvaRate),
        poidsKg: input.poidsKg ? String(input.poidsKg) : undefined,
        longueurCm: input.longueurCm ? String(input.longueurCm) : undefined,
        largeurCm: input.largeurCm ? String(input.largeurCm) : undefined,
        hauteurCm: input.hauteurCm ? String(input.hauteurCm) : undefined,
      }).returning();

      // Initial stock
      await db.insert(partsStock).values({
        catalogId: p.id,
        siteId: input.siteId,
        quantite: input.quantiteInitiale,
        seuilMin: input.seuilMin,
        entrepot: input.entrepot,
        rayon: input.rayon,
        etagere: input.etagere,
      });

      // Compatibilités véhicule
      if (input.compatibilites?.length) {
        for (const c of input.compatibilites) {
          await db.insert(partsCompatibility).values({
            catalogId: p.id,
            marque: c.marque,
            modele: c.modele,
            moteur: c.moteur,
            anneeDebut: c.anneeDebut,
            anneeFin: c.anneeFin,
          });
        }
      }

      // Point 97 — un seul dépôt actualise toute la chaîne commerciale.
      await emitSafe({
        source: "pieces",
        type: "piece.modifiee",
        payload: { source: "parts_catalog", sourceId: p.id, declencheur: "depot" },
      });

      return p;
    }),

  updatePart: proProcedure
    .input(z.object({
      id: z.number(),
      nom: z.string().optional(),
      description: z.string().optional(),
      referenceOem: z.string().optional(),
      referenceEquipementier: z.string().optional(),
      codeBarre: z.string().optional(),
      categorie: z.string().optional(),
      sousCategorie: z.string().optional(),
      typeVehicule: z.enum(["voiture", "utilitaire", "moto", "agricole", "engin_chantier", "bateau", "electrique"]).optional(),
      marquePiece: z.string().optional(),
      etat: z.string().optional(),
      prixHt: z.number().optional(),
      tvaRate: z.number().optional(),
      poidsKg: z.number().optional(),
      longueurCm: z.number().optional(),
      largeurCm: z.number().optional(),
      hauteurCm: z.number().optional(),
      active: z.boolean().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      await assertCatalogOwner(ctx.user,input.id);
      const { id, prixHt, tvaRate, poidsKg, longueurCm, largeurCm, hauteurCm, ...rest } = input;
      const upd: Record<string, unknown> = { ...rest, updatedAt: new Date() };
      if (prixHt !== undefined) upd.prixHt = String(prixHt);
      if (tvaRate !== undefined) upd.tvaRate = String(tvaRate);
      if (prixHt !== undefined || tvaRate !== undefined) {
        const ht = prixHt ?? 0;
        const tva = tvaRate ?? 20;
        upd.prixTtc = String(Number((ht * (1 + tva / 100)).toFixed(2)));
      }
      if (poidsKg !== undefined) upd.poidsKg = String(poidsKg);
      if (longueurCm !== undefined) upd.longueurCm = String(longueurCm);
      if (largeurCm !== undefined) upd.largeurCm = String(largeurCm);
      if (hauteurCm !== undefined) upd.hauteurCm = String(hauteurCm);
      const [p] = await db.update(partsCatalog).set(upd).where(eq(partsCatalog.id, id)).returning();
      // La chaîne se resynchronise : prix, disponibilité et destinations suivent.
      await emitSafe({
        source: "pieces",
        type: "piece.modifiee",
        payload: { source: "parts_catalog", sourceId: id, declencheur: "modification" },
      });
      return p;
    }),

  // ── COMPATIBILITÉ VÉHICULE ──
  addCompatibility: proProcedure
    .input(z.object({
      catalogId: z.number(),
      marque: z.string(),
      modele: z.string().optional(),
      moteur: z.string().optional(),
      anneeDebut: z.number().optional(),
      anneeFin: z.number().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      await assertCatalogOwner(ctx.user,input.catalogId);
      const [c] = await db.insert(partsCompatibility).values(input).returning();
      return c;
    }),

  removeCompatibility: proProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      await assertCompatibilityOwner(ctx.user,input.id);
      await db.delete(partsCompatibility).where(eq(partsCompatibility.id, input.id));
      return { ok: true };
    }),

  compatibilities: publicProcedure
    .input(z.object({ catalogId: z.number() }))
    .query(async ({ input }) => {
      return db.select().from(partsCompatibility).where(eq(partsCompatibility.catalogId, input.catalogId));
    }),

  // ── GESTION DE STOCK ──
  stockByCatalog: proProcedure
    .input(z.object({ catalogId: z.number() }))
    .query(async ({ ctx, input }) => {
      await assertCatalogOwner(ctx.user,input.catalogId);
      const stocks = await db.select().from(partsStock).where(eq(partsStock.catalogId, input.catalogId));
      const totalQte = stocks.reduce((s, st) => s + st.quantite, 0);
      const totalReserve = stocks.reduce((s, st) => s + st.quantiteReservee, 0);
      return { stocks, total: totalQte, reserve: totalReserve, disponible: totalQte - totalReserve };
    }),

  updateStock: proProcedure
    .input(z.object({
      id: z.number(),
      quantite: z.number().min(0).optional(),
      seuilMin: z.number().min(0).optional(),
      entrepot: z.string().optional(),
      rayon: z.string().optional(),
      etagere: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      await assertStockOwner(ctx.user,input.id);
      const { id, ...data } = input;
      const [s] = await db.update(partsStock).set({ ...data, updatedAt: new Date() }).where(eq(partsStock.id, id)).returning();
      return s;
    }),

  stockAlerts: proProcedure
    .input(z.object({ shopId: z.number() }))
    .query(async ({ ctx, input }) => {
      await assertShopOwner(ctx.user,input.shopId);
      const catalogIds = await db.select({ id: partsCatalog.id }).from(partsCatalog).where(eq(partsCatalog.shopId, input.shopId));
      if (catalogIds.length === 0) return { faible: [], rupture: [], surstock: [] };
      const ids = catalogIds.map(c => c.id);
      const allStock = await db.select().from(partsStock).where(inArray(partsStock.catalogId, ids));
      const faible: typeof allStock = [];
      const rupture: typeof allStock = [];
      const surstock: typeof allStock = [];
      for (const s of allStock) {
        const dispo = s.quantite - s.quantiteReservee;
        if (dispo <= 0) rupture.push(s);
        else if (dispo <= s.seuilMin) faible.push(s);
        else if (dispo > s.seuilMin * 10 && s.seuilMin > 0) surstock.push(s);
      }
      return { faible, rupture, surstock };
    }),

  // ── PANIER / COMMANDES ──

  /**
   * Architecture 3 — gestion de rupture de stock / changement de prix
   * pendant le panier : l'écran compare ce que le client a mémorisé à ce
   * qui est réellement en base, jamais l'inverse. Aucune donnée
   * recalculée ici, seulement l'état réel actuel des pièces demandées.
   */
  verifierPanier: publicProcedure
    .input(z.object({ catalogIds: z.array(z.number()).min(1) }))
    .query(async ({ input }) => {
      const items = await db.select().from(partsCatalog).where(inArray(partsCatalog.id, input.catalogIds));
      const stocks = await db.select().from(partsStock).where(inArray(partsStock.catalogId, input.catalogIds));
      const masks=await partPublicSupplierMasks(items);
      return items.map((raw) => {
        const p=publicSourcedPart(raw,masks.get(raw.id));
        const stocksPart = stocks.filter((s) => s.catalogId === p.id);
        const disponible = stocksPart.reduce((s, st) => s + (st.quantite - st.quantiteReservee), 0);
        return { catalogId: p.id, nom: p.nom, prixHt: p.prixHt, currency: p.currency, disponible, active: p.active };
      });
    }),

  createOrder: protectedProcedure
    .input(
      z.object({
        shopId: z.number(),
        items: z.array(z.object({ catalogId: z.number(), quantite: z.number().min(1) })).min(1),
        modeRetrait: z.enum(["retrait", "livraison"]).default("livraison"),
        livraisonType: z.string().optional(),
        livraisonTarif: z.number().optional(),
        devisId: z.number().optional(),
        notes: z.string().optional(),
        /**
         * Idempotence : généré une seule fois côté client par tentative de
         * paiement (persiste tant que la commande n'a pas abouti). Un double
         * clic ou une reprise réseau renvoie la commande déjà créée au lieu
         * d'en fabriquer une seconde et de réserver le stock deux fois.
         */
        idempotencyKey: z.string().min(8).max(64).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if(input.devisId)await devisDuClient(input.devisId,ctx.user.uid);
      if (input.idempotencyKey) {
        const [existante] = await db
          .select()
          .from(partsOrders)
          .where(and(eq(partsOrders.buyerId, ctx.user.uid), eq(partsOrders.idempotencyKey, input.idempotencyKey)))
          .limit(1);
        if (existante) return existante;
      }

      const ref = `MKA-PO-${String(Date.now()).slice(-6)}`;

      const creerCommande = async () => db.transaction(async (tx) => {
        let totalHt = 0;
        let totalTtc = 0;

        // Prix et stock relus ici, dans la transaction, jamais depuis le
        // panier envoyé par le client : c'est le serveur qui fait foi au
        // moment exact de la création de la commande.
        const itemDetails: { catalogId: number; quantite: number; prixHt: number; prixTtc: number }[] = [];
        for (const it of input.items) {
          const [part] = await tx.select().from(partsCatalog).where(eq(partsCatalog.id, it.catalogId)).limit(1);
          if (!part) throw new Error(`Pièce #${it.catalogId} introuvable`);
          if (!part.active) {
            throw new TRPCError({ code: "BAD_REQUEST", message: `« ${part.nom} » n'est plus disponible à la vente.` });
          }

          // FOR UPDATE verrouille les lignes de stock de cette pièce jusqu'à
          // la fin de la transaction : deux commandes concurrentes sur la
          // même pièce ne peuvent plus lire le même stock disponible avant
          // que l'une des deux ne l'ait réservé — sans ce verrou, la
          // vérification et la réservation restaient deux étapes séparées
          // qu'une commande simultanée pouvait intercaler (survente malgré
          // le contrôle de quantité).
          const stocksPart = await tx.select().from(partsStock).where(eq(partsStock.catalogId, it.catalogId)).for("update");
          const disponible = stocksPart.reduce((s, st) => s + (st.quantite - st.quantiteReservee), 0);
          if (disponible < it.quantite) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: `Stock insuffisant pour « ${part.nom} » : ${disponible} disponible(s), ${it.quantite} demandée(s).`,
            });
          }

          const ht = Number(part.prixHt) * it.quantite;
          const ttc = Number(part.prixTtc ?? part.prixHt) * it.quantite;
          totalHt += ht;
          totalTtc += ttc;
          itemDetails.push({ catalogId: it.catalogId, quantite: it.quantite, prixHt: Number(part.prixHt), prixTtc: Number(part.prixTtc ?? part.prixHt) });
        }

        const [nouvelleCommande] = await tx.insert(partsOrders).values({
          reference: ref,
          shopId: input.shopId,
          buyerId: ctx.user.uid,
          status: "panier",
          totalHt: String(totalHt.toFixed(2)),
          totalTtc: String(totalTtc.toFixed(2)),
          modeRetrait: input.modeRetrait,
          livraisonType: input.livraisonType,
          livraisonTarif: input.livraisonTarif ? String(input.livraisonTarif) : undefined,
          // Aucun numéro de transporteur n’est inventé lors de la commande.
          numeroColis: null,
          devisId: input.devisId,
          notes: input.notes,
          idempotencyKey: input.idempotencyKey ?? null,
        }).returning();

        for (const it of itemDetails) {
          await tx.insert(partsOrderItems).values({
            orderId: nouvelleCommande.id,
            catalogId: it.catalogId,
            quantite: it.quantite,
            prixUnitaireHt: String(it.prixHt),
            totalHt: String((it.prixHt * it.quantite).toFixed(2)),
          });

          // Réservation : les lignes de stock sont déjà verrouillées (FOR UPDATE ci-dessus).
          const stocks = await tx.select().from(partsStock).where(eq(partsStock.catalogId, it.catalogId));
          if (stocks.length > 0) {
            await tx.update(partsStock)
              .set({ quantiteReservee: stocks[0].quantiteReservee + it.quantite, updatedAt: new Date() })
              .where(eq(partsStock.id, stocks[0].id));
          }
        }

        await tx.insert(partsOrderTracking).values({
          orderId: nouvelleCommande.id,
          status: "panier",
          label: "Commande créée",
          detail: input.modeRetrait === "retrait" ? "Retrait en magasin sélectionné" : `Livraison par ${input.livraisonType ?? "standard"}`,
        });

        await tx.insert(serviceTracking).values({
          userId: ctx.user.uid,
          serviceType: "commande_pieces",
          serviceId: nouvelleCommande.id,
          reference: ref,
          titre: `Commande pièces ${ref}`,
          status: "panier",
          statusLabel: "Commande en panier",
        });

        return nouvelleCommande;
      });

      let order: Awaited<ReturnType<typeof creerCommande>>;
      try {
        order = await creerCommande();
      } catch (e) {
        // Deux requêtes concurrentes avec la même idempotencyKey (vrai double
        // clic quasi simultané) : la contrainte unique bloque la seconde
        // insertion — on renvoie la commande créée par la première plutôt que
        // de faire échouer la demande.
        const violationUnique = input.idempotencyKey && e instanceof Error && /idempotency_key/.test(e.message);
        if (!violationUnique) throw e;
        const [existanteApresCourse] = await db
          .select()
          .from(partsOrders)
          .where(and(eq(partsOrders.buyerId, ctx.user.uid), eq(partsOrders.idempotencyKey, input.idempotencyKey!)))
          .limit(1);
        if (!existanteApresCourse) throw e;
        return existanteApresCourse;
      }

      // Effets de bord best-effort, après le commit réel : un échec ici ne
      // doit jamais annuler une commande déjà valablement enregistrée, et un
      // retry sur idempotencyKey ne doit jamais les redéclencher (voir le
      // court-circuit en tête de procédure).
      for (const it of input.items) {
        await emitSafe({
          source: "pieces",
          type: "piece.modifiee",
          payload: { source: "parts_catalog", sourceId: it.catalogId, declencheur: "vente" },
        });
      }
      await notifyEvent({
        userId: ctx.user.uid,
        event: "commande_pieces_creee",
        vars: {
          reference: ref,
          detail: `Votre commande de ${input.items.length} pièce(s) a été créée. ${input.modeRetrait === "retrait" ? "Retrait en magasin." : `Livraison par ${input.livraisonType ?? "standard"}.`}`,
        },
        url: `/pieces/commande/${order.id}`,
      });

      return order;
    }),

  confirmOrder: proProcedure
    .input(z.object({ orderId: z.number() }))
    .mutation(async ({ input,ctx }) => {
      await assertSellerOrderOwner(ctx.user,input.orderId);
      const guestOrder=await updateGuestOrderStatus(ctx.user,input.orderId,"confirme");
      if(guestOrder)return guestOrder;
      const [order] = await db.update(partsOrders)
        .set({ status: "confirme", updatedAt: new Date() })
        .where(and(eq(partsOrders.id,input.orderId),eq(partsOrders.status,"panier"))).returning();
      if(!order)throw new TRPCError({code:"CONFLICT",message:"Cette commande n’est plus en attente de confirmation."});

      await db.insert(partsOrderTracking).values({ orderId: input.orderId, status: "confirme", label: "Commande confirmée", detail: "Votre commande a été confirmée par le vendeur." });
      await notifyEvent({ userId: order.buyerId, event: "commande_pieces_confirmee", vars: { reference: order.reference ?? `CMD-${order.id}` }, url: `/pieces/commande/${order.id}?vue=suivi` });
      await db.insert(serviceTracking).values({ userId: order.buyerId, serviceType: "commande_pieces", serviceId: order.id, reference: order.reference, titre: `Commande pièces ${order.reference}`, status: "confirme", statusLabel: "Commande confirmée" });

      return order;
    }),

  updateOrderStatus: proProcedure
    .input(z.object({
      orderId: z.number(),
      status: z.enum(["panier", "confirme", "preparation", "expedie", "livre", "termine", "annule"]),
      numeroColis: z.string().trim().min(2).max(64).regex(/^[A-Za-z0-9][A-Za-z0-9 ._-]+$/).refine(v=>!v.startsWith("MKA-COL-")).optional(),
      trackingUrl: z.string().max(1200).refine(v=>safeCarrierLink(v)!==null).optional(),
      transporteur: z.string().trim().min(1).max(100).optional(),
    }))
    .mutation(async ({ input,ctx }) => {
      await assertSellerOrderOwner(ctx.user,input.orderId);
      const guestOrder=await updateGuestOrderStatus(ctx.user,input.orderId,input.status);
      if(guestOrder)return guestOrder;
      const [current]=await db.select().from(partsOrders).where(eq(partsOrders.id,input.orderId)).limit(1);
      if(!current)throw new TRPCError({code:"NOT_FOUND",message:"Commande introuvable."});
      const transitions:Record<string,string[]>={panier:["confirme","annule"],confirme:["preparation","annule"],preparation:["expedie","annule"],expedie:["livre"],livre:["termine"],termine:[],annule:[]};
      if(input.status===current.status&&!input.numeroColis&&!input.trackingUrl&&!input.transporteur)return current;
      if(input.status!==current.status&&!transitions[current.status]?.includes(input.status))throw new TRPCError({code:"BAD_REQUEST",message:"Étape non autorisée : enregistrez d’abord l’étape précédente."});
      if(input.status==="expedie"&&current.modeRetrait==="livraison"&&(!input.numeroColis&&!publicPartsTracking(current).numeroColis))throw new TRPCError({code:"BAD_REQUEST",message:"Indiquez le numéro de suivi réel avant de confirmer l’expédition."});
      const statusLabels: Record<string, string> = {
        panier: "En panier",
        confirme: "Confirmée",
        preparation: "En préparation",
        expedie: "Expédiée",
        livre: "Livrée",
        termine: "Terminée",
        annule: "Annulée",
      };
      const upd: Record<string, unknown> = { status: input.status, updatedAt: new Date() };
      if (input.numeroColis) upd.numeroColis = input.numeroColis;
      if (input.trackingUrl) upd.trackingUrl = input.trackingUrl;
      if (input.transporteur) upd.transporteur = input.transporteur;
      if (input.status === "livre") upd.deliveredAt = new Date();

      const [order] = await db.update(partsOrders)
        .set(upd)
        .where(and(eq(partsOrders.id, input.orderId),eq(partsOrders.status,current.status))).returning();
      if(!order)throw new TRPCError({code:"CONFLICT",message:"Commande modifiée, actualisez."});

      // Tracking event
      await db.insert(partsOrderTracking).values({
        orderId: input.orderId,
        status: input.status,
        label: statusLabels[input.status] ?? input.status,
        detail: input.status === "expedie" && input.numeroColis
          ? `Colis ${input.numeroColis} expédié. ${input.trackingUrl ? "Suivi : " + input.trackingUrl : ""}`
          : undefined,
      });

      // Notification
      const notifBody = input.status === "expedie"
        ? `Votre colis ${order.numeroColis ?? ""} a été expédié ! ${order.modeRetrait === "retrait" ? "Prêt à retirer." : "En cours de livraison."}`
        : input.status === "livre"
          ? "Votre commande a été livrée. Merci !"
          : input.status === "preparation"
            ? "Votre commande est en cours de préparation."
            : input.status === "annule"
              ? "Votre commande a été annulée."
              : `Statut mis à jour : ${statusLabels[input.status]}`;
      await notifyEvent({ userId: order.buyerId, event: "commande_pieces_statut", vars: { reference: order.reference ?? `CMD-${order.id}`, statut: statusLabels[input.status], detail: notifBody }, url: `/pieces/commande/${order.id}?vue=suivi` });
      await db.insert(serviceTracking).values({ userId: order.buyerId, serviceType: "commande_pieces", serviceId: order.id, reference: order.reference, titre: `Commande pièces ${order.reference}`, status: input.status, statusLabel: statusLabels[input.status] });

      // If cancelled, release reserved stock
      if (input.status === "annule") {
        const items = await db.select().from(partsOrderItems).where(eq(partsOrderItems.orderId, input.orderId));
        for (const it of items) {
          const stocks = await db.select().from(partsStock).where(eq(partsStock.catalogId, it.catalogId));
          if (stocks.length > 0) {
            const newReserve = Math.max(0, stocks[0].quantiteReservee - it.quantite);
            await db.update(partsStock).set({ quantiteReservee: newReserve, updatedAt: new Date() }).where(eq(partsStock.id, stocks[0].id));
          }
        }
      }

      // Point 48 — commande réellement livrée → demande d'avis vérifiée
      if (input.status === "livre" || input.status === "termine") {
        const [shop] = await db
          .select({ nom: sql<string>`case when ${notTechnicalShop(partsShops.id)} then ${partsShops.nom} else 'MKA.P-MS' end`, countryCode: partsShops.countryCode })
          .from(partsShops)
          .where(eq(partsShops.id, order.shopId))
          .limit(1);
        await requestReviewAfterCompletion({
          userId: order.buyerId,
          targetType: "boutique_pieces",
          targetId: order.shopId,
          univers: "pieces",
          transactionType: "commande_pieces",
          transactionId: order.id,
          countryCode: shop?.countryCode ?? null,
          triggerReason: "achat_termine",
          libelle: `Votre commande ${order.reference ?? ""} chez ${shop?.nom ?? "la boutique"} est livrée.`,
        }).catch(() => {});
      }

      // If delivered/terminated, decrement real stock
      if (input.status === "livre" || input.status === "termine") {
        const items = await db.select().from(partsOrderItems).where(eq(partsOrderItems.orderId, input.orderId));
        for (const it of items) {
          const stocks = await db.select().from(partsStock).where(eq(partsStock.catalogId, it.catalogId));
          if (stocks.length > 0) {
            const newQte = Math.max(0, stocks[0].quantite - it.quantite);
            const newReserve = Math.max(0, stocks[0].quantiteReservee - it.quantite);
            await db.update(partsStock).set({ quantite: newQte, quantiteReservee: newReserve, updatedAt: new Date() }).where(eq(partsStock.id, stocks[0].id));
          }
        }
      }

      return order;
    }),

  myOrders: protectedProcedure.query(async ({ ctx }) => {
    const orders = await db.select().from(partsOrders).where(eq(partsOrders.buyerId, ctx.user.uid)).orderBy(desc(partsOrders.createdAt));
    return orders.map(publicPartsTracking);
  }),

  /**
   * Fiche d'une commande de pièces : récapitulatif, lignes, suivi et état réel
   * de l'encaissement. Le paiement n'est jamais déduit du statut de la commande :
   * il est lu dans le journal des paiements.
   */
  order: protectedProcedure
    .input(z.object({ orderId: z.number() }))
    .query(async ({ ctx, input }) => {
      const [order] = await db
        .select()
        .from(partsOrders)
        .where(eq(partsOrders.id, input.orderId))
        .limit(1);
      if (!order || order.buyerId !== ctx.user.uid) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Commande introuvable" });
      }
      const items = await db
        .select({
          id: partsOrderItems.id,
          catalogId: partsOrderItems.catalogId,
          quantite: partsOrderItems.quantite,
          prixUnitaireHt: partsOrderItems.prixUnitaireHt,
          totalHt: partsOrderItems.totalHt,
          nom: partsCatalog.nom,
          sourceShopId:partsCatalog.shopId,
          sourceSupplierId:partsCatalog.fournisseurId,
          currency: partsCatalog.currency,
        })
        .from(partsOrderItems)
        .leftJoin(partsCatalog, eq(partsCatalog.id, partsOrderItems.catalogId))
        .where(eq(partsOrderItems.orderId, order.id));
      const tracking = await db
        .select()
        .from(partsOrderTracking)
        .where(eq(partsOrderTracking.orderId, order.id))
        .orderBy(desc(partsOrderTracking.createdAt));
      const [shop] = await db
        .select({id:partsShops.id,nom:sql<string>`case when ${notTechnicalShop(partsShops.id)} then ${partsShops.nom} else 'MKA.P-MS' end`,countryCode:partsShops.countryCode})
        .from(partsShops)
        .where(eq(partsShops.id, order.shopId))
        .limit(1);
      const masks=await partPublicSupplierMasks(items.flatMap(i=>i.sourceShopId===null?[]:[{id:i.catalogId,shopId:i.sourceShopId,fournisseurId:i.sourceSupplierId}]));
      const financial=await partsPaymentEvidence(order.id,ctx.user.uid,order.totalTtc);
      return {
        order:publicPartsTracking(order),
        financial,
        items:items.map(({sourceShopId,sourceSupplierId,...i})=>({...i,nom:masks.has(i.catalogId)?(masks.get(i.catalogId)!.length?redactSupplierText(i.nom,masks.get(i.catalogId)!):"Pièce automobile"):i.nom})),
        tracking,
        shop: shop ?? null,
        awaitingPayment: order.status === "panier" && !["paid","refunded"].includes(financial.status),
      };
    }),

  orderItems: protectedProcedure
    .input(z.object({ orderId: z.number() }))
    .query(async ({ ctx, input }) => {
      await assertAccesCommandePieces(ctx.user, input.orderId);
      return db.select().from(partsOrderItems).where(eq(partsOrderItems.orderId, input.orderId));
    }),

  remindOrderPayment:proProcedure.input(z.object({orderId:z.number().int().positive()})).mutation(async({ctx,input})=>{await assertSellerOrderOwner(ctx.user,input.orderId);const [o]=await db.select({buyerId:partsOrders.buyerId}).from(partsOrders).where(eq(partsOrders.id,input.orderId));if(!o)throw new TRPCError({code:"NOT_FOUND",message:"Commande introuvable."});const {notifyOrderPaymentPending}=await import("../payment-engine/order-checkout-reminders.js");return {sent:await notifyOrderPaymentPending("pieces_order",input.orderId,o.buyerId,"manual-"+new Date().toISOString().slice(0,10))};}),

  myOrderShops:proProcedure.query(async({ctx})=>db.select({id:partsShops.id,nom:partsShops.nom}).from(partsShops).where(eq(partsShops.ownerId,ctx.user.uid)).orderBy(partsShops.nom)),

  shopOrders: proProcedure
    .input(z.object({ shopId: z.number(), status: z.string().optional() }))
    .query(async ({ ctx, input }) => {
      await assertShopOwner(ctx.user,input.shopId);
      const conds = [eq(partsOrders.shopId, input.shopId)];
      if (input.status) conds.push(eq(partsOrders.status, input.status as "panier"));
      return db.select().from(partsOrders).where(and(...conds)).orderBy(desc(partsOrders.createdAt));
    }),

  // ── LIVRAISON AUTOMATIQUE ──
  estimateLivraison: publicProcedure
    .input(z.object({ catalogIds: z.array(z.number()).min(1), distanceKm: z.number().default(10) }))
    .query(async ({ input }) => {
      let totalPoids = 0;
      let maxDim = 0;
      for (const id of input.catalogIds) {
        const [p] = await db.select().from(partsCatalog).where(eq(partsCatalog.id, id)).limit(1);
        if (p) {
          totalPoids += Number(p.poidsKg ?? 0);
          const dims = [Number(p.longueurCm ?? 0), Number(p.largeurCm ?? 0), Number(p.hauteurCm ?? 0)];
          maxDim = Math.max(maxDim, ...dims);
        }
      }

      // Default pricing tiers with vehicle constraints
      const tiers = [
        { type: "moto", label: "Moto", poidsMax: 5, dimMax: 40, prixBase: 4.99, prixKm: 0.80 },
        { type: "scooter", label: "Scooter", poidsMax: 15, dimMax: 60, prixBase: 6.99, prixKm: 0.70 },
        { type: "utilitaire", label: "Utilitaire", poidsMax: 100, dimMax: 120, prixBase: 12.99, prixKm: 0.60 },
        { type: "fourgon", label: "Fourgon", poidsMax: 500, dimMax: 200, prixBase: 24.99, prixKm: 0.50 },
        { type: "camion", label: "Camion", poidsMax: 10000, dimMax: 500, prixBase: 49.99, prixKm: 0.40 },
      ];

      // Try to load custom pricing from DB
      const customPricing = await db.select().from(deliveryPricing).where(eq(deliveryPricing.active, true));
      const effectiveTiers = customPricing.length > 0
        ? customPricing.map(cp => ({
            type: cp.vehicleType,
            label: cp.label,
            poidsMax: Number(cp.poidsMaxKg),
            dimMax: Number(cp.dimensionMaxCm),
            prixBase: Number(cp.prixBase),
            prixKm: Number(cp.prixParKm),
          }))
        : tiers;

      // Filter eligible vehicles (block too small ones)
      const eligible = effectiveTiers.filter(t => t.poidsMax >= totalPoids && t.dimMax >= maxDim);
      const vehiculePropose = eligible.length > 0 ? eligible[0].type : "camion";

      // Compute prices for all eligible modes
      const options = eligible.map(t => ({
        type: t.type,
        label: t.label,
        prix: Math.round((t.prixBase + t.prixKm * input.distanceKm) * 100) / 100,
        eligible: true,
      }));

      // Add blocked vehicles
      const blocked = effectiveTiers
        .filter(t => t.poidsMax < totalPoids || t.dimMax < maxDim)
        .map(t => ({ type: t.type, label: t.label, prix: 0, eligible: false }));

      return {
        totalPoidsKg: totalPoids,
        maxDimensionCm: maxDim,
        vehiculePropose,
        options: [...options, ...blocked],
        retraitGratuit: true,
      };
    }),

  // ── SUIVI COMMANDE ──
  orderTracking: protectedProcedure
    .input(z.object({ orderId: z.number() }))
    .query(async ({ ctx, input }) => {
      await assertAccesCommandePieces(ctx.user, input.orderId);
      return db.select().from(partsOrderTracking)
        .where(eq(partsOrderTracking.orderId, input.orderId))
        .orderBy(desc(partsOrderTracking.createdAt));
    }),

  // ── SUIVI UNIVERSEL DES SERVICES ──
  myServiceTracking: protectedProcedure
    .input(z.object({ serviceType: z.string().optional(), limit: z.number().default(50) }).default({}))
    .query(async ({ ctx, input }) => {
      const conds = [eq(serviceTracking.userId, ctx.user.uid)];
      if (input.serviceType) conds.push(eq(serviceTracking.serviceType, input.serviceType));
      const events = await db.select().from(serviceTracking)
        .where(and(...conds))
        .orderBy(desc(serviceTracking.createdAt))
        .limit(input.limit);

      // Group by service
      const grouped: Record<string, { serviceType: string; serviceId: number; reference: string | null; titre: string; latestStatus: string; latestLabel: string; events: typeof events }> = {};
      for (const ev of events) {
        const key = `${ev.serviceType}-${ev.serviceId}`;
        if (!grouped[key]) {
          grouped[key] = { serviceType: ev.serviceType, serviceId: ev.serviceId, reference: ev.reference, titre: ev.titre, latestStatus: ev.status, latestLabel: ev.statusLabel, events: [] };
        }
        grouped[key].events.push(ev);
      }
      return Object.values(grouped);
    }),

  // ── FACTURATION ──
  createInvoice: proProcedure
    .input(z.object({
      orderId: z.number().optional(),
      shopId: z.number(),
      buyerId: z.number().optional(),
      type: z.enum(["devis", "bon_commande", "facture", "avoir", "recu"]),
      totalHt: z.number().optional(),
      totalTva: z.number().optional(),
      totalTtc: z.number().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      await assertShopOwner(ctx.user,input.shopId);
      if(input.orderId!==undefined){
        const order=await assertSellerOrderOwner(ctx.user,input.orderId);
        if(order.shopId!==input.shopId || (input.buyerId!==undefined&&input.buyerId!==order.buyerId))throw inaccessible();
      }
      const ref = `MKA-${input.type.toUpperCase().replace("_", "")}-${String(Date.now()).slice(-6)}`;
      const [inv] = await db.insert(partsInvoices).values({
        orderId: input.orderId,
        shopId: input.shopId,
        buyerId: input.buyerId,
        type: input.type,
        reference: ref,
        totalHt: input.totalHt ? String(input.totalHt) : null,
        totalTva: input.totalTva ? String(input.totalTva) : null,
        totalTtc: input.totalTtc ? String(input.totalTtc) : null,
        status: "brouillon",
      }).returning();
      return inv;
    }),

  invoices: proProcedure
    .input(z.object({ shopId: z.number(), type: z.string().optional() }))
    .query(async ({ ctx, input }) => {
      await assertShopOwner(ctx.user,input.shopId);
      const conds = [eq(partsInvoices.shopId, input.shopId)];
      if (input.type) conds.push(eq(partsInvoices.type, input.type as "facture"));
      return db.select().from(partsInvoices).where(and(...conds)).orderBy(desc(partsInvoices.createdAt));
    }),

  updateInvoiceStatus: proProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum(["brouillon", "emis", "paye", "annule"]),
    }))
    .mutation(async ({ ctx, input }) => {
      await assertInvoiceOwner(ctx.user,input.id);
      const [inv] = await db.update(partsInvoices).set({ status: input.status }).where(eq(partsInvoices.id, input.id)).returning();
      return inv;
    }),

  // ── LIAISON DEVIS+ (3 options) ──
  addPartToDevis: proProcedure
    .input(z.object({devisId:z.number().int().positive(),catalogId:z.number().int().positive(),quantite:z.number().min(1).max(10000).default(1),ordre:z.number().int().min(0).max(10000).default(0)}))
    .mutation(({input,ctx})=>ajouterPieceDevis(ctx.user.uid,input)),

  // ── TABLEAU DE BORD BOUTIQUE ──
  dashboard: proProcedure
    .input(z.object({ shopId: z.number() }))
    .query(async ({ ctx, input }) => {
      await assertShopOwner(ctx.user,input.shopId);
      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

      const allOrders = await db.select().from(partsOrders).where(eq(partsOrders.shopId, input.shopId));
      const ventesJour = allOrders.filter(o => o.status !== "panier" && o.status !== "annule" && o.createdAt >= todayStart);
      const ventesMois = allOrders.filter(o => o.status !== "panier" && o.status !== "annule" && o.createdAt >= monthStart);
      const caJour = ventesJour.reduce((s, o) => s + Number(o.totalTtc ?? 0), 0);
      const caMois = ventesMois.reduce((s, o) => s + Number(o.totalTtc ?? 0), 0);
      const commandesEnCours = allOrders.filter(o => o.status === "confirme" || o.status === "preparation" || o.status === "expedie").length;
      const livraisonsEnCours = allOrders.filter(o => o.status === "expedie").length;

      // Stock alerts
      const catalogIds = await db.select({ id: partsCatalog.id }).from(partsCatalog).where(eq(partsCatalog.shopId, input.shopId));
      const ids = catalogIds.map(c => c.id);
      let stockFaible = 0;
      if (ids.length > 0) {
        const allStock = await db.select().from(partsStock).where(inArray(partsStock.catalogId, ids));
        stockFaible = allStock.filter(s => (s.quantite - s.quantiteReservee) <= s.seuilMin && (s.quantite - s.quantiteReservee) > 0).length;
      }

      const totalProduits = catalogIds.length;

      return {
        ventesJour: ventesJour.length,
        caJour,
        ventesMois: ventesMois.length,
        caMois,
        commandesEnCours,
        livraisonsEnCours,
        stockFaible,
        totalProduits,
      };
    }),

  // ── ADMIN: vue globale pièces ──
  adminStats: adminProcedure.query(async () => {
    const [{ shops }] = await db.select({ shops: sql<number>`count(*)::int` }).from(partsShops);
    const [{ products }] = await db.select({ products: sql<number>`count(*)::int` }).from(partsCatalog);
    const [{ orders }] = await db.select({ orders: sql<number>`count(*)::int` }).from(partsOrders);
    return { shops, products, orders };
  }),

  // ── Paiement d'une commande de pièces (checkout prestataire) ──
  // Le client convertit son panier en commande, puis paie. Au succès du
  // webhook, la commande passe de 'panier' à 'confirme' et l'acheteur est
  // notifié. Une commande déjà sortie du panier n'est pas repayée.
  payOrder: protectedProcedure
    .input(z.object({ orderId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const [order] = await db.select().from(partsOrders).where(eq(partsOrders.id, input.orderId)).limit(1);
      if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "Commande introuvable" });
      if (order.buyerId !== ctx.user.uid) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Commande d'un autre client" });
      }
      const financial=await partsPaymentEvidence(order.id,ctx.user.uid,order.totalTtc);
      if (["paid","refunded"].includes(financial.status)) throw new TRPCError({code:"BAD_REQUEST",message:"Paiement déjà confirmé ou remboursé. Consultez le suivi."});
      if (order.status !== "panier") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Cette commande n'est plus en attente de paiement.",
        });
      }
      const montant = Number(order.totalTtc);
      if (!Number.isFinite(montant) || montant <= 0) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Total commande invalide" });
      }
      // Le pays de la boutique détermine le prestataire retenu : aucun repli
      // implicite sur un pays par défaut côté parcours.
      const [shop] = await db
        .select({ countryCode: partsShops.countryCode })
        .from(partsShops)
        .where(eq(partsShops.id, order.shopId))
        .limit(1);
      // La devise est celle du catalogue vendu, pas une devise supposée.
      const [devise] = await db
        .select({ currency: partsCatalog.currency })
        .from(partsOrderItems)
        .leftJoin(partsCatalog, eq(partsCatalog.id, partsOrderItems.catalogId))
        .where(eq(partsOrderItems.orderId, order.id))
        .limit(1);
      const res = await createPaymentCheckout({
        userId: ctx.user.uid,
        kind: "pieces_order",
        amount: montant,
        currency: devise?.currency || "EUR",
        countryCode: shop?.countryCode ?? null,
        label: `Pièces auto — Commande ${order.reference}`,
        metadata: { order_id: order.id, reference: order.reference ?? "", shop_id: order.shopId },
        successPath: `/pieces/commande/${order.id}?paid=1`,
        cancelPath: `/pieces/commande/${order.id}?canceled=1`,
      });
      return res;
    }),
});
