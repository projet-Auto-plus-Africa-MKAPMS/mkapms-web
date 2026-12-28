// Soumission des documents par profil (parcours d'inscription pro → validation).
// Le client soumet ses pièces ; l'Employé/Direction valide (cf. admin.validateKyc).
//
// Règle : c'est le serveur qui décide si un dossier est recevable. Un dossier
// dont une pièce obligatoire manque est refusé — l'écran ne peut pas passer
// outre en n'envoyant rien (« ça valide et ça part directement »).
import { z } from "zod";
import { desc, eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../trpc.js";
import { db } from "../db.js";
import {dossierEntries,keyForKycPiece,knownProfileType,latestKycRequest,missingKycDocuments,ownerKycRequest} from "../modules/kyc-dossier.js";
import { kycProfiles, kycDocuments, kycDossierEntries, users, auditLogs } from "../schema.js";
import { analyser, type RapportMedia } from "../media-authenticity/service.js";
import { PROFILES, documentsObligatoires, type ProfileType } from "@shared/profiles.js";

const DOC_TYPES = [
  "piece_identite",
  "permis_conduire",
  "justificatif_domicile",
  "kbis",
  "rib",
  "carte_grise",
  "controle_technique",
  "autre",
] as const;

const PROFILE_TYPES = Object.keys(PROFILES) as [ProfileType, ...ProfileType[]];

/**
 * Constat d'un justificatif, tel qu'il est rendu à l'écran et écrit dans le
 * dossier. « verifie » ne veut pas dire « authentique » : la machine constate
 * ce qui est constatable (empreinte, métadonnées, réutilisation du même
 * fichier ailleurs, provenance signée, cohérence technique, lecture par
 * MKA.P-MS AI quand le fournisseur vision est configuré) et
 * n'établit jamais qu'un KBIS ou une pièce d'identité est un vrai document
 * administratif. Cette décision reste humaine.
 */
export interface ControleDocument {
  docType: string;
  libelle: string;
  /** Vrai quand un constat exige un examen humain avant validation. */
  aExaminer: boolean;
  niveau: "faible" | "moyen" | "eleve" | "indetermine" | "illisible";
  motif: string;
  /** Détecteurs qui n'ont pas pu s'exécuter — jamais rassurant. */
  nonVerifie: string[];
}

/**
 * Analyse une pièce par le moteur d'authenticité des médias. Le contexte
 * « kyc_document » relie le constat au justificatif enregistré : la direction
 * retrouve le détail, les preuves et les incidents dans le moteur.
 */
async function controler(
  docType: string,
  fileName: string | undefined,
  fileUrl: string,
  mimeType: string | undefined,
  cible: { documentId: number; userId: number },
): Promise<ControleDocument> {
  const libelle = fileName ?? docType;
  let rapport: RapportMedia;
  try {
    rapport = await analyser({
      contenu: fileUrl,
      contexte: "kyc_document",
      contexteId: cible.documentId,
      ownerId: cible.userId,
      mime: mimeType,
      kind: mimeType && mimeType.startsWith("image/") ? "image" : "document",
    });
  } catch (e) {
    // Une pièce illisible n'est pas une pièce acceptée : elle part en examen.
    return {
      docType,
      libelle,
      aExaminer: true,
      niveau: "illisible",
      motif: `Pièce non analysable (${(e as Error).message}) : elle doit être examinée à la main avant toute validation.`,
      nonVerifie: [],
    };
  }

  const nonVerifie = rapport.detecteursIndisponibles.map(
    (d) => `${d.detecteur} — ${d.dependance}`,
  );
  return {
    docType,
    libelle,
    aExaminer: rapport.niveau === "eleve" || rapport.niveau === "indetermine",
    niveau: rapport.niveau,
    motif: rapport.motif,
    nonVerifie,
  };
}

function resumeControles(controles: ControleDocument[]): string {
  const lignes = controles.map(
    (c) =>
      `• ${c.libelle} — ${c.niveau}${c.aExaminer ? " (à examiner)" : ""} : ${c.motif}${
        c.nonVerifie.length ? ` [non vérifié : ${c.nonVerifie.join(" ; ")}]` : ""
      }`,
  );
  return [
    "Contrôle d'authenticité des pièces (constat automatique, décision humaine) :",
    ...lignes,
  ].join("\n");
}

export const kycRouter = router({
  // Mon dossier de validation + documents soumis.
  myProfile: protectedProcedure.query(async ({ ctx }) => {
    const [profile] = await db
      .select()
      .from(kycProfiles)
      .where(eq(kycProfiles.userId, ctx.user.uid))
      .orderBy(desc(kycProfiles.createdAt))
      .limit(1);
    if (!profile) return { profile: null, documents: [], correctionRequest:null };
    const documents = await db
      .select()
      .from(kycDocuments)
      .where(eq(kycDocuments.profileId, profile.id));
    const {notes:_internal,validatedBy:_reviewer,...ownerProfile}=profile;
    return { profile:ownerProfile, documents, correctionRequest:ownerKycRequest(await dossierEntries(db,profile.id),documents) };
  }),

  // Soumet (ou met à jour) les documents puis passe le dossier en validation.
  submitDocuments: protectedProcedure
    .input(
      z.object({
        // Profil visé : détermine les pièces exigées (shared/profiles).
        profileType: z.enum(PROFILE_TYPES).optional(),
        documents: z
          .array(
            z.object({
              docType: z.enum(DOC_TYPES),
              fileUrl: z.string().min(1),
              // Libellé de la pièce demandée : plusieurs pièces partagent le
              // type « autre » (assurance, bail…) et doivent rester distinctes.
              fileName: z.string().max(255).optional(),
              mimeType: z.string().max(64).optional(),
              sizeBytes: z.number().int().min(0).optional(),
            }),
          )
          .min(1),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      // Existing KYC clients use inline data from /api/upload. Historical
      // HTTPS or same-origin references remain accepted for compatibility;
      // never accept executable/opaque schemes.
      if(input.documents.some(d=>!(/^data:[^;,]+;base64,[A-Za-z0-9+/]+=*$/.test(d.fileUrl)||/^https:\/\//i.test(d.fileUrl)||/^\/(?!\/)/.test(d.fileUrl))))throw new TRPCError({code:"BAD_REQUEST",message:"Référence de fichier invalide."});
      if(new Set(input.documents.map(keyForKycPiece)).size!==input.documents.length)throw new TRPCError({code:"BAD_REQUEST",message:"Une pièce ne peut être envoyée plusieurs fois."});
      const staged=await db.transaction(async tx=>{
       await tx.select({id:users.id}).from(users).where(eq(users.id,ctx.user.uid)).for("update");
       let [profile]=await tx.select().from(kycProfiles).where(eq(kycProfiles.userId,ctx.user.uid)).orderBy(desc(kycProfiles.createdAt)).limit(1).for("update");
       const existants=profile?await tx.select().from(kycDocuments).where(eq(kycDocuments.profileId,profile.id)):[];
       const rows=profile?await dossierEntries(tx,profile.id):[];
       const request=latestKycRequest(rows);
       const newKeys=new Set(input.documents.map(keyForKycPiece));
       const providedEarlier=rows.find(e=>e.kind==="submission"&&e.requestId===request?.id)?.metadata?.providedKeys;
       const requestedKeys=Array.isArray(request?.metadata?.requestedKeys)?request.metadata.requestedKeys:[];
       if(request&&requestedKeys.some(key=>!newKeys.has(String(key))&&!(Array.isArray(providedEarlier)&&providedEarlier.includes(key))))throw new TRPCError({code:"BAD_REQUEST",message:"Remplacez les justificatifs signalés dans la demande de compléments."});
       // Check the effective dossier, not just this upload (the owner UI already
       // supports retaining correct registered pieces). Expired pieces never count.
       const effectiveType=input.profileType??knownProfileType(profile?.profileType);
       const merged=[...existants.filter(p=>!newKeys.has(keyForKycPiece(p))),...input.documents];
       const manquantes=missingKycDocuments(effectiveType,merged);
       if(manquantes?.length)throw new TRPCError({code:"BAD_REQUEST",message:"Dossier incomplet — pièces manquantes : "+manquantes.map(d=>d.label).join(", ")});
       if(!profile){[profile]=await tx.insert(kycProfiles).values({userId:ctx.user.uid,status:"en_cours",profileType:effectiveType??null}).returning();}
       else await tx.update(kycProfiles).set({status:"en_cours",profileType:effectiveType??null,updatedAt:new Date()}).where(eq(kycProfiles.id,profile.id));
       const newlyStored=[];
       for(const doc of input.documents){
        for(const old of existants.filter(p=>keyForKycPiece(p)===keyForKycPiece(doc)))await tx.delete(kycDocuments).where(eq(kycDocuments.id,old.id));
        const [saved]=await tx.insert(kycDocuments).values({profileId:profile.id,docType:doc.docType,fileUrl:doc.fileUrl,fileName:doc.fileName??null,mimeType:doc.mimeType??null,sizeBytes:doc.sizeBytes??null}).returning({id:kycDocuments.id});
        newlyStored.push({id:saved.id,doc});
       }
       const [submission]=await tx.insert(kycDossierEntries).values({profileId:profile.id,actorId:ctx.user.uid,kind:"submission",message:"Pièces déposées pour contrôle",requestId:request?.id??null,metadata:{documentIds:newlyStored.map(d=>d.id),providedKeys:[...new Set([...(Array.isArray(providedEarlier)?providedEarlier:[]),...newKeys])],previousControls:profile.notes??null,profileType:effectiveType??null}}).returning({id:kycDossierEntries.id});
       await tx.insert(auditLogs).values({actorId:ctx.user.uid,action:"kyc.submission",entityType:"kyc_profile",entityId:profile.id,metadata:{submissionId:submission.id,pieceCount:newlyStored.length}});
       return {profileId:profile.id,submissionId:submission.id,requestId:request?.id??null,newlyStored};
      });
      // Existing authenticity engine remains the only analysis engine. Do not
      // hold database locks throughout vision/OCR; the dossier is not yet
      // eligible for human approval until this exact submission completes.
      const controles:ControleDocument[]=[];
      for(const {id,doc} of staged.newlyStored)controles.push(await controler(doc.docType,doc.fileName,doc.fileUrl,doc.mimeType,{documentId:id,userId:ctx.user.uid}));
      return db.transaction(async tx=>{
       const [profile]=await tx.select().from(kycProfiles).where(eq(kycProfiles.id,staged.profileId)).for("update");
       const entries=await dossierEntries(tx,staged.profileId);
       if(!profile||profile.userId!==ctx.user.uid||profile.status!=="en_cours"||entries.find(e=>e.kind==="submission")?.id!==staged.submissionId)throw new TRPCError({code:"CONFLICT",message:"Un dépôt plus récent est en cours de traitement."});
       const total=await tx.select({id:kycDocuments.id}).from(kycDocuments).where(eq(kycDocuments.profileId,profile.id));
       if(staged.newlyStored.some(d=>!total.some(p=>p.id===d.id)))throw new TRPCError({code:"CONFLICT",message:"Les pièces ont changé pendant le contrôle."});
       await tx.update(kycProfiles).set({status:"en_validation",submittedAt:new Date(),updatedAt:new Date(),rejectionReason:null,validatedAt:null,validatedBy:null,notes:resumeControles(controles)}).where(eq(kycProfiles.id,profile.id));
       await tx.insert(kycDossierEntries).values({profileId:profile.id,actorId:ctx.user.uid,kind:"completed",message:staged.requestId?"Compléments reçus — examen humain à reprendre":"Dossier transmis pour examen humain",requestId:staged.requestId,metadata:{submissionId:staged.submissionId,controles}});
       return {status:"en_validation" as const,profileId:profile.id,documentsEnregistres:total.length,controles,piecesAExaminer:controles.filter(c=>c.aExaminer).length};
      });
    }),
});
