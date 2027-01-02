import {partPublicSupplierMasks,publicSourcedPart,vehiclePublicSupplierMasks,neutralSourcedMedia} from "../modules/supplier-public-boundary.js";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { and, desc, eq, sql } from "drizzle-orm";
import { router, protectedProcedure } from "../trpc.js";
import { db } from "../db.js";
import { favoris, annonces, annoncePhotos, partsFavorites, partsCatalog, partsShops, users } from "../schema.js";
import { projectFavoriteAnnonce } from "./favoris-projection.js";
import { pourLePublic } from "../modules/annonce-publique.js";

/** Les deux commandes utilisent la même transaction ; set est rejouable. */
async function modifierFavori(userId: number, annonceId: number, desired?: boolean) {
  return db.transaction(async tx => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`favoris:${userId}:${annonceId}`}, 0))`);
    const existing = await tx.select({ id: favoris.id }).from(favoris).where(and(eq(favoris.userId, userId), eq(favoris.annonceId, annonceId)));
    const favori = desired ?? existing.length === 0;
    if (favori && !existing.length) {
      const [annonce] = await tx.select({ id: annonces.id }).from(annonces).where(and(eq(annonces.id, annonceId), eq(annonces.status, "publiee"))).limit(1);
      if (!annonce) throw new TRPCError({ code: "NOT_FOUND", message: "Cette annonce n'est plus disponible." });
      await tx.insert(favoris).values({ userId, annonceId });
    } else if (!favori && existing.length) {
      await tx.delete(favoris).where(and(eq(favoris.userId, userId), eq(favoris.annonceId, annonceId)));
    }
    return { favori };
  });
}

/** Same engine, distinct identifier domain and table. The owner row lock
 * serializes with account deletion; unique key + explicit desired state make
 * retry safe. A stale public page cannot add an inactive product or seller. */
async function modifierFavoriPiece(userId: number, catalogId: number, favori: boolean) {
  return db.transaction(async tx => {
    const [owner] = await tx.select({ id: users.id }).from(users)
      .where(and(eq(users.id, userId), eq(users.status, "active"))).for("update");
    if (!owner) throw new TRPCError({ code: "UNAUTHORIZED", message: "Connexion requise." });
    if (favori) {
      const [piece] = await tx.select({ id: partsCatalog.id }).from(partsCatalog)
        .innerJoin(partsShops, eq(partsCatalog.shopId, partsShops.id))
        .where(and(eq(partsCatalog.id, catalogId), eq(partsCatalog.active,true), eq(partsShops.active,true)))
        .for("share");
      if (!piece) throw new TRPCError({ code: "NOT_FOUND", message: "Cette pièce n'est plus disponible." });
      await tx.insert(partsFavorites).values({ userId, catalogId }).onConflictDoNothing({
        target: [partsFavorites.userId, partsFavorites.catalogId],
      });
    } else {
      await tx.delete(partsFavorites).where(and(eq(partsFavorites.userId,userId),eq(partsFavorites.catalogId,catalogId)));
    }
    return { favori };
  });
}

export const favorisRouter = router({
  setPiece: protectedProcedure
    .input(z.object({ catalogId: z.number().int().positive(), favori: z.boolean() }))
    .mutation(({ctx,input}) => modifierFavoriPiece(ctx.user.uid,input.catalogId,input.favori)),

  pieceStatus: protectedProcedure
    .input(z.object({ catalogId: z.number().int().positive() }))
    .query(async ({ctx,input}) => {
      const [row] = await db.select({ id: partsFavorites.id }).from(partsFavorites)
        .where(and(eq(partsFavorites.userId,ctx.user.uid),eq(partsFavorites.catalogId,input.catalogId))).limit(1);
      return { favori: !!row };
    }),

  minePieces: protectedProcedure.query(async ({ctx}) => {
    const rows = await db.select({
      catalogId: partsFavorites.catalogId,
      active: partsCatalog.active,
      shopActive: partsShops.active,
      shopId:partsCatalog.shopId,
      fournisseurId:partsCatalog.fournisseurId,
      nom: partsCatalog.nom,
      reference: partsCatalog.referenceInterne,
      photoUrl: partsCatalog.photoUrl,
    }).from(partsFavorites)
      .innerJoin(partsCatalog, eq(partsFavorites.catalogId,partsCatalog.id))
      .leftJoin(partsShops, eq(partsCatalog.shopId,partsShops.id))
      .where(eq(partsFavorites.userId,ctx.user.uid))
      .orderBy(desc(partsFavorites.createdAt),desc(partsFavorites.id));
    // Keep unavailable references removable, but never project private/deactivated
    // names, images or seller details. An account bookmark grants no extra access.
    const masks=await partPublicSupplierMasks(rows.map(r=>({...r,id:r.catalogId})));
    return rows.map(({catalogId,active,shopActive,nom,reference,photoUrl,fournisseurId}) => {
      const p=publicSourcedPart({id:catalogId,nom,referenceInterne:reference,photoUrl,fournisseurId},masks.get(catalogId));
      return active && shopActive ? {catalogId,available:true as const,nom:p.nom,reference:p.referenceInterne,photoUrl:p.photoUrl} : {catalogId,available:false as const};
    });
  }),
  toggle: protectedProcedure
    .input(z.object({ annonceId: z.number() }))
    .mutation(({ ctx, input }) => modifierFavori(ctx.user.uid, input.annonceId)),

  set: protectedProcedure
    .input(z.object({ annonceId: z.number().int().positive(), favori: z.boolean() }))
    .mutation(({ ctx, input }) => modifierFavori(ctx.user.uid, input.annonceId, input.favori)),

  mine: protectedProcedure.query(async ({ ctx }) => {
    const rows = await db
      .select({ annonce: annonces })
      .from(favoris)
      .innerJoin(annonces, eq(favoris.annonceId, annonces.id))
      .where(eq(favoris.userId, ctx.user.uid))
      .orderBy(desc(favoris.createdAt));
    // photo principale par annonce (même logique que annonces.list)
    const ids = rows.filter(r => r.annonce.status === "publiee").map(r => r.annonce.id);
    const photos = ids.length
      ? await db
          .select()
          .from(annoncePhotos)
          .where(sql`${annoncePhotos.annonceId} in (${sql.join(ids, sql`, `)})`)
          .orderBy(annoncePhotos.ordre)
      : [];
    const photoMap = new Map<number, string>();
    for (const p of photos) {
      if (p.annonceId != null && !photoMap.has(p.annonceId)) photoMap.set(p.annonceId, p.url);
    }
    const masks=await vehiclePublicSupplierMasks(rows.filter(r=>r.annonce.ownership==="partenaire").map(r=>r.annonce.id));
    return rows.map((r) => ({
      annonce: projectFavoriteAnnonce(r.annonce, a => ({ ...pourLePublic(a,masks.get(a.id)), photoPrincipale:a.ownership==="partenaire"?neutralSourcedMedia(photoMap.get(a.id),masks.get(a.id)??[]):photoMap.get(a.id)??null })),
    }));
  }),
});
