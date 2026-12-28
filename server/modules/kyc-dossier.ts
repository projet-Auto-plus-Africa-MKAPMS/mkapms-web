import {and,eq,desc} from "drizzle-orm";
import {TRPCError} from "@trpc/server";
import {db} from "../db.js";
import {kycProfiles,kycDocuments,kycDossierEntries,notifications,users,auditLogs} from "../schema.js";
import {PROFILES,documentsObligatoires,type ProfileType} from "@shared/profiles.js";
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
type Profile=typeof kycProfiles.$inferSelect;
type Document=typeof kycDocuments.$inferSelect;
type Entry=typeof kycDossierEntries.$inferSelect;
type Piece={docType:string;fileName?:string|null;fileUrl:string;expiresAt?:Date|null};
export const keyForKycPiece=(p:{docType:string;fileName?:string|null})=>p.docType+"|"+(p.fileName??"");
export function knownProfileType(value:unknown):ProfileType|undefined{return typeof value==="string"&&Object.hasOwn(PROFILES,value)?value as ProfileType:undefined;}
export function missingKycDocuments(profileType:unknown,pieces:Piece[],now=new Date()){
 const type=knownProfileType(profileType);if(!type)return null;
 const valid=pieces.filter(p=>p.fileUrl.trim()&&(!p.expiresAt||p.expiresAt>now));
 return documentsObligatoires(PROFILES[type]).filter(d=>!valid.some(p=>keyForKycPiece(p)===d.docType+"|"+d.label||(PROFILES[type].documents.filter(x=>x.docType===d.docType).length===1&&p.docType===d.docType))).map(d=>({docType:d.docType,label:d.label}));
}
const bad=(message:string)=>new TRPCError({code:"BAD_REQUEST",message});
const missing=()=>new TRPCError({code:"NOT_FOUND",message:"Dossier introuvable."});
export async function dossierEntries(tx:Pick<Tx,"select">,profileId:number){return tx.select().from(kycDossierEntries).where(eq(kycDossierEntries.profileId,profileId)).orderBy(desc(kycDossierEntries.id));}
export function latestKycRequest(rows:Entry[]){const request=rows.find(e=>e.kind==="request");return request&&!rows.some(e=>e.kind==="completed"&&e.requestId===request.id)?request:null;}
export function ownerKycRequest(rows:Entry[],pieces:Document[]){
 const request=latestKycRequest(rows);if(!request)return null;
 const ids=Array.isArray(request.metadata?.documentIds)?request.metadata.documentIds:[];
 const requested=Array.isArray(request.metadata?.requested)?request.metadata.requested as {id:number;docType:string;fileName:string|null}[]:pieces.filter(p=>ids.includes(p.id)).map(p=>({id:p.id,docType:p.docType,fileName:p.fileName}));
 return {id:request.id,message:request.message,createdAt:request.createdAt,requested};
}
const INLINE_MIME=new Set(["image/jpeg","image/png","image/webp","image/gif","application/pdf","application/msword","application/vnd.openxmlformats-officedocument.wordprocessingml.document"]);
function inlineDocument(url:string){const m=/^data:([^;,]+);base64,([A-Za-z0-9+/]+={0,2})$/.exec(url);return m&&INLINE_MIME.has(m[1].toLowerCase())&&m[2].length<=70_000_000&&m[2].length%4===0?{mimeType:m[1].toLowerCase(),base64:m[2]}:null;}
export async function kycDossierDetail(profileId:number){
 const [row]=await db.select({profile:kycProfiles,userName:users.name,userEmail:users.email,accountType:users.accountType}).from(kycProfiles).leftJoin(users,eq(users.id,kycProfiles.userId)).where(eq(kycProfiles.id,profileId)).limit(1);
 if(!row)throw missing();
 const pieces=await db.select().from(kycDocuments).where(eq(kycDocuments.profileId,profileId));
 const entries=await dossierEntries(db,profileId);const known=knownProfileType(row.profile.profileType);
 return {...row,documents:pieces.map(({fileUrl,...p})=>({...p,canView:!!inlineDocument(fileUrl),expired:!!p.expiresAt&&p.expiresAt<=new Date()})),required:known?documentsObligatoires(PROFILES[known]).map(d=>({docType:d.docType,label:d.label})):null,missing:missingKycDocuments(known,pieces),entries,request:ownerKycRequest(entries,pieces)};
}
export async function readKycFile(profileId:number,documentId:number,actorId:number){
 const [joined]=await db.select({doc:kycDocuments}).from(kycDocuments).innerJoin(kycProfiles,eq(kycProfiles.id,kycDocuments.profileId)).where(and(eq(kycDocuments.profileId,profileId),eq(kycDocuments.id,documentId))).limit(1);if(!joined)throw missing();const row=joined.doc;
 const inline=inlineDocument(row.fileUrl);if(!inline)throw bad("Cette pièce historique n’est pas consultable dans le visualiseur sécurisé. Demandez un nouveau dépôt.");
 await db.insert(auditLogs).values({actorId,action:"kyc.document.view",entityType:"kyc_document",entityId:documentId,metadata:{profileId}});
 return {...inline,fileName:(row.fileName??"justificatif").replace(/[\\/\u0000-\u001f]/g,"_").slice(0,120)};
}
export async function requestKycCorrection(actorId:number,input:{profileId:number;message:string;documentIds:number[]}){
 return db.transaction(async tx=>{
  const [p]=await tx.select().from(kycProfiles).where(eq(kycProfiles.id,input.profileId)).for("update");if(!p)throw missing();
  const entries=await dossierEntries(tx,p.id);if(p.status!=="en_validation"||latestKycRequest(entries))throw new TRPCError({code:"CONFLICT",message:"Le dossier n’est pas prêt pour une nouvelle demande de compléments."});
  const docs=await tx.select({id:kycDocuments.id,docType:kycDocuments.docType,fileName:kycDocuments.fileName}).from(kycDocuments).where(eq(kycDocuments.profileId,p.id));
  const ids=[...new Set(input.documentIds)];if(ids.some(id=>!docs.some(d=>d.id===id)))throw bad("Une pièce choisie n’appartient pas au dossier.");
  await tx.insert(kycDossierEntries).values({profileId:p.id,actorId,kind:"request",message:input.message,metadata:{documentIds:ids,requested:docs.filter(d=>ids.includes(d.id)),requestedKeys:docs.filter(d=>ids.includes(d.id)).map(keyForKycPiece)}});
  await tx.update(kycProfiles).set({status:"en_cours",updatedAt:new Date()}).where(eq(kycProfiles.id,p.id));
  await tx.insert(notifications).values({userId:p.userId,type:"systeme",title:"Justificatifs à compléter",body:"Des compléments sont demandés dans votre dossier de vérification.",url:"/compte/validation"});
  await tx.insert(auditLogs).values({actorId,action:"kyc.correction.requested",entityType:"kyc_profile",entityId:p.id,metadata:{documentIds:ids}});
  return {ok:true};
 });
}
export async function recordKycDecision(tx:Tx,p:Profile,actorId:number,action:"valide"|"refuse",reason?:string){
 await tx.insert(kycDossierEntries).values({profileId:p.id,actorId,kind:"decision",message:action==="valide"?"Dossier validé":reason??"Dossier refusé"});
 await tx.insert(notifications).values({userId:p.userId,type:"systeme",title:action==="valide"?"Dossier de vérification validé":"Dossier de vérification refusé",body:"Consultez la décision dans votre dossier de vérification.",url:"/compte/validation"});
}
