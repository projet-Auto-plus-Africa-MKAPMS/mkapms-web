import { isDirection } from "@shared/roles.js";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {and,desc,eq} from "drizzle-orm";
import { router, protectedProcedure, directionProcedure } from "../trpc.js";
import { db } from "../db.js";
import {isStoredDocumentReference} from "@shared/document-files.js";
import { generatedDocuments, documentSignatures } from "../schema.js";

// Contrats intelligents (Plan Partie 1 §12) — génération + signature + archivage.
const contractTypes = [
  "vente_vehicule", "reservation", "location", "vtc_taxi", "depannage", "livraison",
  "paiement_fractionne", "import_export", "depot_vente", "partenariat_fournisseur",
] as const;

export const contractsRouter = router({
  mine: protectedProcedure.query(async ({ ctx }) => {
    return db.select().from(generatedDocuments).where(eq(generatedDocuments.userId, ctx.user.uid)).orderBy(desc(generatedDocuments.createdAt));
  }),

  get: protectedProcedure.input(z.object({ id: z.number() })).query(async ({ ctx, input }) => {
    const [d] = await db.select().from(generatedDocuments).where(eq(generatedDocuments.id, input.id)).limit(1);
    if (!d) return null;
    if (d.userId !== ctx.user.uid && !isDirection(ctx.user.role)) throw new TRPCError({ code: "FORBIDDEN", message: "Ce document ne vous appartient pas" });
    const signatures = await db.select().from(documentSignatures).where(eq(documentSignatures.documentId, d.id));
    return { ...d, signatures };
  }),

  generate: protectedProcedure
    .input(
      z.object({
        type: z.enum(contractTypes),
        titre: z.string().optional(),
        refType: z.string().optional(),
        refId: z.number().optional(),
        contenu: z.string().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const [d] = await db.insert(generatedDocuments).values({
        type: input.type,
        titre: input.titre ?? `Contrat ${input.type}`,
        refType: input.refType,
        refId: input.refId,
        contenu: input.contenu,
        userId: ctx.user.uid,
        status: "genere",
      }).returning();
      return d;
    }),

  sign: protectedProcedure
    .input(z.object({ documentId: z.number().int().positive(), signatureData: z.string().optional(), signerName: z.string().optional() }))
    .mutation(async ({ ctx, input }) => db.transaction(async tx=>{
      // Owner, document state and actual content are checked before any write.
      // The row lock serializes concurrent signing and prevents modification of
      // a terminal document. A repeat by the same signer returns the existing
      // record without creating a second signature or changing the date.
      const [d]=await tx.select().from(generatedDocuments).where(and(eq(generatedDocuments.id,input.documentId),eq(generatedDocuments.userId,ctx.user.uid))).for("update");
      if(!d)throw new TRPCError({code:"FORBIDDEN",message:"Ce document ne vous appartient pas ou est indisponible."});
      if(d.status==="signe"){
        const [existing]=await tx.select().from(documentSignatures).where(and(eq(documentSignatures.documentId,d.id),eq(documentSignatures.signerId,ctx.user.uid),eq(documentSignatures.signed,true))).limit(1);
        if(existing)return existing;
        throw new TRPCError({code:"CONFLICT",message:"Ce document est déjà signé."});
      }
      if(d.status!=="genere"&&d.status!=="envoye")throw new TRPCError({code:"BAD_REQUEST",message:"Ce document n'est pas en attente de signature."});
      if(!d.contenu?.trim()&&!isStoredDocumentReference(d.pdfUrl))throw new TRPCError({code:"BAD_REQUEST",message:"Le contenu du document est indisponible. Aucune signature enregistrée."});
      const [signature]=await tx.insert(documentSignatures).values({documentId:d.id,signerId:ctx.user.uid,signerName:input.signerName,signerEmail:ctx.user.email,signatureData:input.signatureData,signed:true,signedAt:new Date()}).returning();
      await tx.update(generatedDocuments).set({status:"signe",updatedAt:new Date()}).where(eq(generatedDocuments.id,d.id));
      return signature;
    })),

  all: directionProcedure.query(async () => {
    return db.select().from(generatedDocuments).orderBy(desc(generatedDocuments.createdAt)).limit(200);
  }),
});
