import {assertDigitalWebPurchase} from "../lib/native-digital-commerce.js";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { and, desc, eq, sql } from "drizzle-orm";
import { router, protectedProcedure, publicProcedure, adminProcedure } from "../trpc.js";
import { WORLD_COUNTRIES, isKnownCountryCode } from "../partner-engine/world-countries.js";
import { isAdmin, isPro } from "@shared/roles.js";
import { cataloguePourPays } from "../modules/cartegrise-catalogue.js";
import { db } from "../db.js";
import { notifyEvent } from "../notification-os/triggers.js";
import { persistRequestWithReceipt } from "../notification-os/request-receipts.js";
import {
  cgDossiers, cgDocuments, cgAgences, cgAgenceMembres, cgAbonnements,
  cgPacks, cgCredits, cgEtapes, cgAuditLog, serviceTracking, comptaEcritures,
} from "../schema.js";
import { createPaymentCheckout } from "../payment-engine/checkout.js";

const STATUS_LABELS: Record<string, string> = {
  brouillon: "Brouillon",
  documents_a_verifier: "Documents à vérifier",
  en_verification: "En vérification",
  documents_valides: "Documents validés",
  document_manquant: "Document manquant",
  document_refuse: "Document refusé",
  renvoye: "Renvoyé",
  envoye_agence: "Envoyé à l'agence",
  en_traitement: "En traitement",
  accepte: "Accepté",
  bloque: "Bloqué",
  termine: "Terminé",
  annule: "Annulé",
  archive: "Archivé",
};

async function logAudit(dossierId: number | null, action: string, detail: string, userId: number, userEmail?: string) {
  await db.insert(cgAuditLog).values({
    dossierId, action: action as any, detail,
    userId, userEmail,
  });
}

let dossierCounter = 0;
function genRef(type: string): string {
  dossierCounter++;
  const prefix = type === "declaration_achat" ? "DA" : type === "declaration_cession" ? "DC" : type === "carte_grise" ? "CG" : type === "changement_titulaire" ? "CT" : type === "vehicule_etranger" ? "VE" : type === "ww_cpi" ? "WW" : type === "w_garage" ? "WG" : "MK";
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${String(dossierCounter).padStart(3, "0")}`;
}

/** Back-office MKA.P-MS ou membre de l'agence à laquelle le dossier est confié. */
async function assertTraiteDossier(user: { uid: number; role: string }, dossierId: number) {
  const [d] = await db.select({ agenceId: cgDossiers.agenceId }).from(cgDossiers).where(eq(cgDossiers.id, dossierId)).limit(1);
  if (!d) throw new TRPCError({ code: "NOT_FOUND", message: "Dossier introuvable" });
  if (isAdmin(user.role) || await estMembreAgence(user.uid, d.agenceId)) return;
  throw new TRPCError({ code: "FORBIDDEN", message: "Ce dossier n'est pas confié à votre agence" });
}

async function estMembreAgence(userId: number, agenceId: number | null): Promise<boolean> {
  if (!agenceId) return false;
  const [m] = await db.select({ id: cgAgenceMembres.id }).from(cgAgenceMembres)
    .where(and(eq(cgAgenceMembres.agenceId, agenceId), eq(cgAgenceMembres.userId, userId))).limit(1);
  return Boolean(m);
}

export const carteGriseRouter = router({
  // ── Catalogue des démarches ouvertes au dépôt ─────────────────────────
  catalogue: publicProcedure.input(z.object({countryCode:z.string().trim().toUpperCase().refine(isKnownCountryCode).optional()}).optional()).query(({input}) => ({
    demarches: cataloguePourPays(input?.countryCode),
    countries:WORLD_COUNTRIES.map(c=>({code:c.code,name:c.nameFr})),
    statuts: STATUS_LABELS,
  })),

  // ── Déposer une démarche du catalogue (dossier + pièces) ──────────────
  deposerDemarche: protectedProcedure
    .input(z.object({
      code: z.string().min(1),
      countryCode: z.string().trim().toUpperCase().refine(isKnownCountryCode).optional(),
      originCountryCode: z.string().trim().toUpperCase().refine(isKnownCountryCode).optional(),
      immatriculation: z.string().trim().max(32).optional(),
      vin: z.string().trim().max(32).optional(),
      marque: z.string().trim().max(64).optional(),
      modele: z.string().trim().max(128).optional(),
      annee: z.number().int().min(1900).max(2100).optional(),
      vendeurNom: z.string().trim().max(128).optional(),
      acheteurNom: z.string().trim().max(128).optional(),
      option: z.string().trim().max(64).optional(),
      notes: z.string().trim().max(2000).optional(),
      pieces: z.array(z.object({
        code: z.string().min(1),
        nom: z.string().min(1),
        url: z.string().min(1),
        mimeType: z.string().optional(),
        taille: z.number().int().optional(),
      })).max(30),
    }))
    .mutation(async ({ ctx, input }) => {
      const demarche = cataloguePourPays(input.countryCode).find(d=>d.code===input.code);
      const international = !!input.countryCode && input.countryCode !== "FR";
      if (!demarche) throw new TRPCError({ code: "NOT_FOUND", message: "Démarche inconnue du moteur" });
      if (demarche.proUniquement && !isPro(ctx.user.role) && !isAdmin(ctx.user.role)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Démarche réservée aux professionnels habilités" });
      }
      if (demarche.options && (!input.option || !demarche.options.valeurs.includes(input.option))) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `${demarche.options.libelle} : choix requis` });
      }
      if(input.countryCode && input.code==="importation-vehicule" && (!input.originCountryCode || input.originCountryCode===input.countryCode)) throw new TRPCError({code:"BAD_REQUEST",message:"Choisissez un pays de provenance distinct du pays de destination."});
      if(international && (input.notes?.trim().length??0)<10) throw new TRPCError({code:"BAD_REQUEST",message:"Décrivez votre situation (au moins 10 caractères) pour une orientation locale."});
      if(international && input.pieces.length) throw new TRPCError({code:"BAD_REQUEST",message:"Aucun justificatif personnel n’est demandé avant l’orientation locale."});
      if(input.countryCode && input.code!=="ww-garage" && !input.immatriculation && !input.vin && !input.marque) throw new TRPCError({code:"BAD_REQUEST",message:"Indiquez au moins la plaque, le VIN ou la marque du véhicule."});
      if(input.countryCode && !international && input.code==="changement-adresse" && !input.notes?.trim()) throw new TRPCError({code:"BAD_REQUEST",message:"Indiquez la nouvelle adresse."});
      if(input.countryCode && input.pieces.some(p=>!demarche.pieces.some(d=>d.code===p.code)||!/^data:(image\/(jpeg|png)|application\/(pdf|msword|vnd\.openxmlformats-officedocument\.wordprocessingml\.document));base64,[A-Za-z0-9+/=]+$/i.test(p.url))) throw new TRPCError({code:"BAD_REQUEST",message:"Justificatif non reconnu. Utilisez le téléversement du formulaire (PDF, image ou document autorisé)."});
      const fournies = new Set(input.pieces.map((p) => p.code));
      if(input.countryCode==="FR" && input.code==="duplicata-demarche" && input.option==="Vol" && !fournies.has("declaration_perte_vol")) throw new TRPCError({code:"BAD_REQUEST",message:"Déclaration de vol requise."});
      const manquantes = demarche.pieces.filter((p) => p.obligatoire && !fournies.has(p.code));
      if (manquantes.length > 0) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Pièces manquantes : ${manquantes.map((p) => p.libelle).join(", ")}`,
        });
      }
      const notes = [
        demarche.titre,
        international ? "Demande d’orientation internationale — aucune transmission administrative ni paiement." : null,
        demarche.options && input.option ? `${demarche.options.libelle} : ${input.option}` : null,
        input.notes || null,
      ].filter(Boolean).join("\n");

      const ref = genRef(demarche.type);
      const {row:d,created:createdNew}=await persistRequestWithReceipt({kind:"administrative",userId:ctx.user.uid,language:ctx.req.cookies?.mkapms_lang,fingerprint:input},async tx=>{
      const [d] = await tx.insert(cgDossiers).values({
        reference: ref,
        type: demarche.type,
        status: international ? "en_verification" : "documents_a_verifier",
        countryCode:input.countryCode, originCountryCode:input.originCountryCode, demarcheCode:input.code,
        clientId: ctx.user.uid,
        immatriculation: input.immatriculation,
        vin: input.vin,
        marque: input.marque,
        modele: input.modele,
        annee: input.annee,
        vendeurNom: international?undefined:input.vendeurNom,
        acheteurNom: international?undefined:input.acheteurNom,
        notes,
        createdBy: ctx.user.uid,
      }).returning();
      await tx.insert(cgEtapes).values({
        dossierId: d.id, status: international ? "en_verification" : "documents_a_verifier",
        statusLabel: international ? "Demande d’orientation reçue — examen local à effectuer" : "Dossier déposé — Documents à vérifier",
        createdBy: ctx.user.uid,
      });
      if (input.pieces.length > 0) {
        await tx.insert(cgDocuments).values(input.pieces.map((p) => ({
          dossierId: d.id, type: p.code, nom: p.nom, url: p.url,
          mimeType: p.mimeType, taille: p.taille, status: "recu" as const, uploadedBy: ctx.user.uid,
        })));
      }
      await tx.insert(serviceTracking).values({
        userId: ctx.user.uid, serviceType: "carte_grise", serviceId: d.id,
        reference: ref, titre: `${demarche.titre} — ${ref}`,
        status: international ? "en_verification" : "documents_a_verifier", statusLabel: international ? "Demande d’orientation reçue" : "Documents à vérifier",
      });
      await tx.insert(cgAuditLog).values({dossierId:d.id,action:"creation_dossier",detail:`Dossier ${ref} déposé (${demarche.code}, ${input.pieces.length} pièce(s))`,userId:ctx.user.uid,userEmail:ctx.user.email??undefined});
      return d;
      },async(tx,id)=>(await tx.select().from(cgDossiers).where(and(eq(cgDossiers.id,id),eq(cgDossiers.clientId,ctx.user.uid))).limit(1))[0],row=>({reference:row.reference}));
      if(createdNew)await notifyEvent({
        userId: ctx.user.uid,
        event: "carte_grise_statut",
        channels:["inapp"],
        vars: { reference: ref, statut: "Dossier déposé", detail: international ? "Votre demande d’orientation a été enregistrée ; les formalités locales restent à vérifier." : `${demarche.titre} : vos ${input.pieces.length} pièce(s) sont en cours de vérification.` },
      }).catch(()=>undefined);
      return { id: d.id, reference: d.reference };
    }),

  // ── Créer un dossier ──────────────────────────────────────────────────
  createDossier: protectedProcedure
    .input(z.object({
      type: z.enum(["declaration_achat", "declaration_cession", "changement_titulaire", "carte_grise", "vehicule_etranger", "ww_cpi", "w_garage", "duplicata", "correction", "autre"]),
      immatriculation: z.string().optional(),
      vin: z.string().optional(),
      marque: z.string().optional(),
      modele: z.string().optional(),
      annee: z.number().optional(),
      voVehiculeId: z.number().optional(),
      annonceId: z.number().optional(),
      vendeurNom: z.string().optional(),
      acheteurNom: z.string().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const ref = genRef(input.type);
      const {row:d}=await persistRequestWithReceipt({kind:"administrative",userId:ctx.user.uid,language:ctx.req.cookies?.mkapms_lang,fingerprint:input},async tx=>{
      const [d] = await tx.insert(cgDossiers).values({
        reference: ref,
        type: input.type,
        status: "documents_a_verifier",
        clientId: ctx.user.uid,
        immatriculation: input.immatriculation,
        vin: input.vin,
        marque: input.marque,
        modele: input.modele,
        annee: input.annee,
        voVehiculeId: input.voVehiculeId,
        annonceId: input.annonceId,
        vendeurNom: input.vendeurNom,
        acheteurNom: input.acheteurNom,
        notes: input.notes,
        createdBy: ctx.user.uid,
      }).returning();
      await tx.insert(cgEtapes).values({
        dossierId: d.id, status: "documents_a_verifier",
        statusLabel: "Dossier créé — Documents à fournir",
        createdBy: ctx.user.uid,
      });
      await tx.insert(serviceTracking).values({
        userId: ctx.user.uid, serviceType: "carte_grise", serviceId: d.id,
        reference: ref, titre: `Carte Grise — ${ref}`,
        status: "documents_a_verifier", statusLabel: "Documents à fournir",
      });
      await tx.insert(cgAuditLog).values({dossierId:d.id,action:"creation_dossier",detail:`Dossier ${ref} créé (${input.type})`,userId:ctx.user.uid,userEmail:ctx.user.email??undefined});
      return d;
      },async(tx,id)=>(await tx.select().from(cgDossiers).where(and(eq(cgDossiers.id,id),eq(cgDossiers.clientId,ctx.user.uid))).limit(1))[0],row=>({reference:row.reference}));
      return d;
    }),

  // ── Lister les dossiers (client ou agence) ────────────────────────────
  mesDossiers: protectedProcedure.query(async ({ ctx }) => {
    return db.select().from(cgDossiers)
      .where(eq(cgDossiers.clientId, ctx.user.uid))
      .orderBy(desc(cgDossiers.dateCreation));
  }),

  dossiersPourAgence: protectedProcedure
    .input(z.object({ agenceId: z.number() }))
    .query(async ({ ctx, input }) => {
      if (!isAdmin(ctx.user.role) && !(await estMembreAgence(ctx.user.uid, input.agenceId))) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Vous n'êtes pas membre de cette agence" });
      }
      return db.select().from(cgDossiers)
        .where(eq(cgDossiers.agenceId, input.agenceId))
        .orderBy(desc(cgDossiers.dateCreation));
    }),

  allDossiers: adminProcedure
    .input(z.object({
      status: z.string().optional(),
      type: z.string().optional(),
      limit: z.number().min(1).max(500).default(100),
    }).default({}))
    .query(async ({ input }) => {
      const conds = [];
      if (input.status) conds.push(eq(cgDossiers.status, input.status as any));
      if (input.type) conds.push(eq(cgDossiers.type, input.type as any));
      return db.select().from(cgDossiers)
        .where(conds.length ? and(...conds) : undefined)
        .orderBy(desc(cgDossiers.dateCreation))
        .limit(input.limit);
    }),

  // ── Détail dossier ────────────────────────────────────────────────────
  detail: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => {
      const [d] = await db.select().from(cgDossiers).where(eq(cgDossiers.id, input.id)).limit(1);
      if (!d) throw new TRPCError({ code: "NOT_FOUND", message: "Dossier introuvable" });
      const autorise = d.clientId === ctx.user.uid || isAdmin(ctx.user.role) || await estMembreAgence(ctx.user.uid, d.agenceId);
      if (!autorise) throw new TRPCError({ code: "FORBIDDEN", message: "Ce dossier ne vous appartient pas" });
      const docs = await db.select().from(cgDocuments).where(eq(cgDocuments.dossierId, input.id)).orderBy(desc(cgDocuments.createdAt));
      const etapes = await db.select().from(cgEtapes).where(eq(cgEtapes.dossierId, input.id)).orderBy(cgEtapes.createdAt);
      const audit = await db.select().from(cgAuditLog).where(eq(cgAuditLog.dossierId, input.id)).orderBy(desc(cgAuditLog.createdAt));
      return { dossier: d, documents: docs, etapes, audit };
    }),

  // ── Ajouter un document ────────────────────────────────────────────────
  addDocument: protectedProcedure
    .input(z.object({
      dossierId: z.number(),
      type: z.string().min(1),
      nom: z.string().min(1),
      url: z.string().min(1),
      mimeType: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const [doc] = await db.insert(cgDocuments).values({
        ...input, status: "recu", uploadedBy: ctx.user.uid,
      }).returning();
      await logAudit(input.dossierId, "ajout_document", `Document ajouté : ${input.type} (${input.nom})`, ctx.user.uid, ctx.user.email ?? undefined);
      return doc;
    }),

  // ── Valider / Refuser un document ──────────────────────────────────────
  verifyDocument: protectedProcedure
    .input(z.object({
      documentId: z.number(),
      dossierId: z.number(),
      action: z.enum(["valide", "refuse"]),
      motifRefus: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      await assertTraiteDossier(ctx.user, input.dossierId);
      const [doc] = await db.select({ dossierId: cgDocuments.dossierId }).from(cgDocuments).where(eq(cgDocuments.id, input.documentId)).limit(1);
      if (!doc || doc.dossierId !== input.dossierId) throw new TRPCError({ code: "NOT_FOUND", message: "Document introuvable dans ce dossier" });
      await db.update(cgDocuments).set({
        status: input.action,
        motifRefus: input.action === "refuse" ? input.motifRefus : null,
        verifieePar: ctx.user.uid,
        dateVerification: new Date(),
      }).where(eq(cgDocuments.id, input.documentId));
      const actionLabel = input.action === "valide" ? "validation_document" : "refus_document";
      const detail = input.action === "valide" ? "Document validé" : `Document refusé : ${input.motifRefus ?? ""}`;
      await logAudit(input.dossierId, actionLabel, detail, ctx.user.uid, ctx.user.email ?? undefined);
      // Notify client
      const [dossier] = await db.select().from(cgDossiers).where(eq(cgDossiers.id, input.dossierId)).limit(1);
      if (dossier?.clientId) {
        await notifyEvent({
          userId: dossier.clientId,
          event: "carte_grise_document",
          vars: {
            reference: dossier.reference,
            decision: input.action === "valide" ? "Document validé" : "Document refusé",
            detail,
          },
          url: "/carte-grise",
        });
      }
      // Update dossier status if document refused
      if (input.action === "refuse") {
        await db.update(cgDossiers).set({ status: "document_refuse", updatedAt: new Date() }).where(eq(cgDossiers.id, input.dossierId));
      }
      return { ok: true };
    }),

  // ── Changer le statut d'un dossier ─────────────────────────────────────
  updateStatus: protectedProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum([
        "brouillon", "documents_a_verifier", "en_verification", "documents_valides",
        "document_manquant", "document_refuse", "renvoye", "envoye_agence",
        "en_traitement", "accepte", "bloque", "termine", "annule", "archive",
      ]),
      commentaire: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      await assertTraiteDossier(ctx.user, input.id);
      const [dossier] = await db.select().from(cgDossiers).where(eq(cgDossiers.id, input.id)).limit(1);
      if (!dossier) throw new Error("Dossier introuvable");
      if(dossier.countryCode && dossier.countryCode!=="FR" && !["en_verification","en_traitement","bloque","termine","annule","archive"].includes(input.status)) throw new TRPCError({code:"BAD_REQUEST",message:"Statut administratif officiel indisponible pour cette demande d’orientation."});
      const updates: Record<string, unknown> = { status: input.status, updatedAt: new Date() };
      if (input.status === "termine") updates.dateCloture = new Date();
      await db.update(cgDossiers).set(updates).where(eq(cgDossiers.id, input.id));
      await db.insert(cgEtapes).values({
        dossierId: input.id, status: input.status,
        statusLabel: STATUS_LABELS[input.status] ?? input.status,
        commentaire: input.commentaire,
        createdBy: ctx.user.uid,
      });
      await db.insert(serviceTracking).values({
        userId: dossier.clientId ?? ctx.user.uid,
        serviceType: "carte_grise", serviceId: dossier.id,
        reference: dossier.reference, titre: `Carte Grise — ${dossier.reference}`,
        status: input.status, statusLabel: STATUS_LABELS[input.status] ?? input.status,
        detail: input.commentaire,
      });
      await logAudit(input.id, "changement_statut", `Statut → ${STATUS_LABELS[input.status]} ${input.commentaire ? `(${input.commentaire})` : ""}`, ctx.user.uid, ctx.user.email ?? undefined);
      // Notify
      if (dossier.clientId) {
        await notifyEvent({
          userId: dossier.clientId,
          event: "carte_grise_statut",
          vars: {
            reference: dossier.reference,
            statut: STATUS_LABELS[input.status],
            detail: input.commentaire ?? `Votre dossier est maintenant : ${STATUS_LABELS[input.status]}`,
          },
          url: "/carte-grise",
        });
      }
      return { ok: true };
    }),

  // ── Affecter à une agence ──────────────────────────────────────────────
  affecterAgence: adminProcedure
    .input(z.object({ dossierId: z.number(), agenceId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const [dossier]=await db.select({countryCode:cgDossiers.countryCode}).from(cgDossiers).where(eq(cgDossiers.id,input.dossierId));
      if(!dossier || (dossier.countryCode && dossier.countryCode!=="FR")) throw new TRPCError({code:"PRECONDITION_FAILED",message:"Aucune agence locale vérifiée ne peut être attribuée automatiquement à ce dossier."});
      await db.update(cgDossiers).set({ agenceId: input.agenceId, status: "envoye_agence", updatedAt: new Date() }).where(eq(cgDossiers.id, input.dossierId));
      await logAudit(input.dossierId, "affectation_agence", `Dossier affecté à l'agence #${input.agenceId}`, ctx.user.uid, ctx.user.email ?? undefined);
      return { ok: true };
    }),

  // ── AGENCES ────────────────────────────────────────────────────────────
  createAgence: protectedProcedure
    .input(z.object({
      nom: z.string().min(1),
      siret: z.string().optional(),
      adresse: z.string().optional(),
      codePostal: z.string().optional(),
      ville: z.string().optional(),
      telephone: z.string().optional(),
      email: z.string().optional(),
      siteWeb: z.string().optional(),
      kbisUrl: z.string().optional(),
      identiteDirigeantUrl: z.string().optional(),
      justificatifDomicileUrl: z.string().optional(),
      assuranceProUrl: z.string().optional(),
      habilitationSivUrl: z.string().optional(),
      agrementUrl: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const status = input.kbisUrl && input.identiteDirigeantUrl ? "documents_soumis" : "en_attente";
      const [a] = await db.insert(cgAgences).values({
        ...input, responsableId: ctx.user.uid, status: status as any,
      }).returning();
      await db.insert(cgAgenceMembres).values({
        agenceId: a.id, userId: ctx.user.uid, role: "responsable",
      });
      return a;
    }),

  agences: protectedProcedure.query(async () => {
    return db.select().from(cgAgences).orderBy(desc(cgAgences.createdAt));
  }),

  monAgence: protectedProcedure.query(async ({ ctx }) => {
    const membre = await db.select().from(cgAgenceMembres).where(eq(cgAgenceMembres.userId, ctx.user.uid)).limit(1);
    if (!membre.length) return null;
    const [a] = await db.select().from(cgAgences).where(eq(cgAgences.id, membre[0].agenceId)).limit(1);
    return a ?? null;
  }),

  validerAgence: adminProcedure
    .input(z.object({ agenceId: z.number(), action: z.enum(["validee", "refusee"]) }))
    .mutation(async ({ ctx, input }) => {
      await db.update(cgAgences).set({
        status: input.action as any,
        validePar: ctx.user.uid,
        dateValidation: new Date(),
        updatedAt: new Date(),
      }).where(eq(cgAgences.id, input.agenceId));
      return { ok: true };
    }),

  // ── ABONNEMENTS & PACKS ────────────────────────────────────────────────
  abonnements: protectedProcedure.query(async () => {
    return db.select().from(cgAbonnements).where(eq(cgAbonnements.actif, true)).orderBy(cgAbonnements.prixHT);
  }),

  packs: protectedProcedure.query(async () => {
    return db.select().from(cgPacks).where(eq(cgPacks.actif, true)).orderBy(cgPacks.nbDossiers);
  }),

  /**
   * Souscription à un abonnement Carte Grise (agence / centre auto / autoécole).
   * Crée un Stripe Checkout via le Payment Engine unifié — refuse tout encaissement lorsque la confirmation sécurisée est indisponible.
   */
  souscrireAbonnement: protectedProcedure
    .input(z.object({
      abonnementId: z.number().int().positive(),
    }))
    .mutation(async ({ ctx, input }) => {
      assertDigitalWebPurchase(ctx.req?.headers?.["user-agent"]);
      const [abo] = await db
        .select()
        .from(cgAbonnements)
        .where(and(eq(cgAbonnements.id, input.abonnementId), eq(cgAbonnements.actif, true)))
        .limit(1);
      if (!abo) throw new Error("Abonnement introuvable ou inactif");
      const total = parseFloat(abo.prixTTC);

      const { url } = await createPaymentCheckout({
        userId: ctx.user.uid,
        kind: "carte_grise_service",
        amount: total,
        currency: "EUR",
        label: `Abonnement Carte Grise — ${abo.nom}`,
        metadata: { abonnementId: input.abonnementId, type: "cg_abonnement" },
        successPath: `/carte-grise/agence?subscribed=${input.abonnementId}`,
        cancelPath: `/carte-grise/agence?canceled=1`,
      });
      return { url };
    }),

  /**
   * Achat d'un pack de dossiers Carte Grise (crédits prépayés — ex : 10 dossiers
   * à tarif dégressif). Même mécanique que l'abonnement, kind identique côté
   * webhook — les métadonnées distinguent les deux flux.
   */
  acheterPack: protectedProcedure
    .input(z.object({
      packId: z.number().int().positive(),
    }))
    .mutation(async ({ ctx, input }) => {
      assertDigitalWebPurchase(ctx.req?.headers?.["user-agent"]);
      const [pack] = await db
        .select()
        .from(cgPacks)
        .where(and(eq(cgPacks.id, input.packId), eq(cgPacks.actif, true)))
        .limit(1);
      if (!pack) throw new Error("Pack introuvable ou inactif");
      const total = parseFloat(pack.prixTTC);

      const { url } = await createPaymentCheckout({
        userId: ctx.user.uid,
        kind: "carte_grise_service",
        amount: total,
        currency: "EUR",
        label: `Pack Carte Grise — ${pack.nom} (${pack.nbDossiers} dossiers)`,
        metadata: { packId: input.packId, type: "cg_pack", nbDossiers: pack.nbDossiers },
        successPath: `/carte-grise/agence?pack=${input.packId}`,
        cancelPath: `/carte-grise/agence?canceled=1`,
      });
      return { url };
    }),

  /**
   * Paiement des frais d'un dossier (taxe + prestation) — jamais un montant
   * calculé côté client : montantTaxe/montantPrestation sont fixés sur le
   * dossier une fois le chiffrage réel connu (traitement agence). Tant
   * qu'ils ne sont pas renseignés, aucun paiement n'est proposé plutôt que
   * d'inventer un tarif.
   */
  payerDossier: protectedProcedure
    .input(z.object({ dossierId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const [d] = await db.select().from(cgDossiers).where(eq(cgDossiers.id, input.dossierId)).limit(1);
      if (!d) throw new Error("Dossier introuvable");
      if (d.clientId !== ctx.user.uid) throw new Error("Ce dossier ne vous appartient pas.");
      if(d.countryCode && d.countryCode!=="FR") throw new TRPCError({code:"PRECONDITION_FAILED",message:"Aucun paiement en ligne pour une demande d’orientation internationale."});
      const taxe = d.montantTaxe ? parseFloat(d.montantTaxe) : 0;
      const prestation = d.montantPrestation ? parseFloat(d.montantPrestation) : 0;
      const total = taxe + prestation;
      if (total <= 0) throw new Error("Le montant de ce dossier n'a pas encore été chiffré par l'agence.");
      const { url } = await createPaymentCheckout({
        userId: ctx.user.uid,
        kind: "carte_grise_service",
        amount: total,
        currency: "EUR",
        label: `Frais dossier ${d.reference}`,
        metadata: { dossierId: d.id, type: "cg_dossier_frais" },
        successPath: `/demarches/paiement-demarches/${d.id}?paid=1`,
        cancelPath: `/demarches/paiement-demarches/${d.id}?canceled=1`,
      });
      return { url };
    }),

  // ── STATS ──────────────────────────────────────────────────────────────
  stats: adminProcedure.query(async () => {
    const all = await db.select().from(cgDossiers);
    const total = all.length;
    const enCours = all.filter((d) => !["termine", "annule", "archive"].includes(d.status)).length;
    const termines = all.filter((d) => d.status === "termine").length;
    const bloques = all.filter((d) => d.status === "bloque").length;
    const docsManquants = all.filter((d) => d.status === "document_manquant").length;
    return { total, enCours, termines, bloques, docsManquants };
  }),

  // ── AUDIT LOG ──────────────────────────────────────────────────────────
  auditLog: adminProcedure
    .input(z.object({ dossierId: z.number().optional(), limit: z.number().default(100) }).default({}))
    .query(async ({ input }) => {
      const conds = [];
      if (input.dossierId) conds.push(eq(cgAuditLog.dossierId, input.dossierId));
      return db.select().from(cgAuditLog)
        .where(conds.length ? and(...conds) : undefined)
        .orderBy(desc(cgAuditLog.createdAt))
        .limit(input.limit);
    }),
});
