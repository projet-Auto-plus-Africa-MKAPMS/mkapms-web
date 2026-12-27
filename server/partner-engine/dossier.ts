import {and,eq,ne,desc} from "drizzle-orm";
import {TRPCError} from "@trpc/server";
import {z} from "zod";
import {db} from "../db.js";
import {notifications} from "../schema.js";
import {requireOpenCountry} from "../country-os/index.js";
import {partnerApplications,partnerApplicationEntries} from "./schema.js";
import {partnerJourney} from "../../shared/partner-journeys.js";
import {partnerCorrectionFields,partnerDetailUrl,partnerOwnerUrl} from "../../shared/partner-application-fields.js";
import {findPartnerService} from "./services.js";
import {notifyDirection} from "../notification-os/triggers.js";
type Application=typeof partnerApplications.$inferSelect;
type Entry=typeof partnerApplicationEntries.$inferSelect;
const fail=(code:"NOT_FOUND"|"BAD_REQUEST"|"CONFLICT",message:string)=>new TRPCError({code,message});
const terminal=(a:Application)=>a.status==="acceptee"||a.status==="refusee";
const missing=()=>fail("NOT_FOUND","Candidature introuvable.");
export const dossierReference=z.string().regex(/^PART-[A-Z0-9]+-[A-Z0-9]{1,5}$/).max(24);
export const dossierBody=z.string().trim().min(1).max(4000);
export const correctionValues=z.record(z.string().max(80),z.union([z.string().max(2000),z.number().int(),z.array(z.string().max(120)).max(20),z.null()]));
export const operationalSchema=z.object({team:z.string().trim().max(120),city:z.string().trim().max(120),radiusKm:z.number().int().min(1).max(500).nullable(),services:z.array(z.string().trim().min(1).max(48)).max(20)}).strict();
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
function snapshot(a:Application){return {companyName:a.companyName,countryCode:a.countryCode,city:a.city,zoneRadiusKm:a.zoneRadiusKm,services:a.services,contactName:a.contactName,contactEmail:a.contactEmail,contactPhone:a.contactPhone,message:a.message,details:a.details};}
async function entries(tx:Tx,id:number){return tx.select().from(partnerApplicationEntries).where(eq(partnerApplicationEntries.applicationId,id)).orderBy(desc(partnerApplicationEntries.id));}
export function openCorrection(rows:Entry[]){const request=rows.find(x=>x.kind==="request");return request&&!rows.some(x=>x.kind==="correction"&&x.requestId===request.id)?request:null;}
export async function assertNoOpenCorrection(tx:Tx,id:number){if(openCorrection(await entries(tx,id)))throw fail("CONFLICT","Une demande de correction est encore ouverte. Attendez la réponse avant d’accepter le dossier.");}
function publicEntry(e:Entry){return {id:e.id,kind:e.kind,body:e.body,fields:e.fields,requestId:e.requestId,createdAt:e.createdAt};}
function view(a:Application,rows:Entry[],owner:boolean){
 const journey=partnerJourney(a.profession),request=openCorrection(rows);
 return {application:owner?{reference:a.reference,profession:a.profession,status:a.status,createdAt:a.createdAt,reviewedAt:a.reviewedAt,...snapshot(a)}:a,
  // Le dépôt initial ne collecte aucun fichier. Les exigences ne sont pas un justificatif reçu.
  documents:{received:[] as string[],expected:journey?.documents??[],notice:"Aucun fichier n’est déposé par ce formulaire. Les justificatifs restent à transmettre par un canal sécurisé convenu avec l’équipe."},
  request:request?publicEntry(request):null,entries:owner?rows.filter(e=>!["internal_note","operational"].includes(e.kind)).map(publicEntry):rows,
  correctionFields:partnerCorrectionFields(a.profession),canCorrect:!terminal(a)&&!!request,
  operational:owner?null:rows.find(e=>e.kind==="operational")?.after??null,
 };
}
export async function readDossier(ref:string,viewer:{userId:number;direction?:boolean;admin?:boolean}){
 return db.transaction(async tx=>{
 const [a]=await tx.select().from(partnerApplications).where(and(eq(partnerApplications.reference,ref),viewer.admin?(viewer.direction?undefined:ne(partnerApplications.profession,"investisseur")):and(eq(partnerApplications.userId,viewer.userId),ne(partnerApplications.profession,"investisseur")))).limit(1);
 if(!a)throw missing();
 return view(a,await entries(tx,a.id),!viewer.admin);
 });
}
async function locked(tx:Tx,ref:string,owner?:number){
 const [a]=await tx.select().from(partnerApplications).where(and(eq(partnerApplications.reference,ref),owner===undefined?undefined:and(eq(partnerApplications.userId,owner),ne(partnerApplications.profession,"investisseur")))).limit(1).for("update");
 if(!a)throw missing();return a;
}
async function notifyOwner(tx:Tx,a:Application,title:string){
 if(!a.userId)throw fail("CONFLICT","Ce dossier n’est lié à aucun compte candidat. Utilisez l’assistance pour vérifier son identité avant tout échange dans un compte.");
 // Transactional durable in-app notice with no external email, PII or sensitive text in notification.
 await tx.insert(notifications).values({userId:a.userId,type:"systeme",title,body:"Ouvrez votre dossier partenaire pour consulter le message.",url:partnerOwnerUrl(a.reference)});
}
export async function directionEntry(input:{ref:string;actorId:number;kind:"internal_note"|"response"|"request"|"operational";body:string;fields?:string[];operational?:z.infer<typeof operationalSchema>}){
 return db.transaction(async tx=>{
 const a=await locked(tx,input.ref);const rows=await entries(tx,a.id);let after:Record<string,unknown>|null=null,before:Record<string,unknown>|null=null;
 // Investor dossiers remain in their separate contractual workflow. Internal note and review read are allowed, but not applicant exchanges via partner owner route.
 if(a.profession==="investisseur"&&["response","request"].includes(input.kind))throw fail("CONFLICT","Utilisez le suivi investisseur pour contacter ce dossier.");
 let fields:string[]=[];
 if(input.kind==="request"){
  if(terminal(a)||openCorrection(rows))throw fail("CONFLICT","Une demande de correction ne peut être ouverte pour ce dossier.");
  fields=[...new Set(input.fields??[])];const allowed=new Set(partnerCorrectionFields(a.profession).map(([k])=>k));
  if(!fields.length||fields.some(k=>!allowed.has(k as never)))throw fail("BAD_REQUEST","Choisissez les champs à corriger.");
  await tx.update(partnerApplications).set({status:"en_examen",updatedAt:new Date()}).where(eq(partnerApplications.id,a.id));
  await notifyOwner(tx,a,"Compléments demandés — candidature partenaire");
 }else if(input.kind==="response"){await notifyOwner(tx,a,"Réponse à votre candidature partenaire");}
 else if(input.kind==="operational"){
  if(!input.operational)throw fail("BAD_REQUEST","Données de traitement requises.");
  if(input.operational.services.some(s=>!findPartnerService(s)?.professions.includes(a.profession)))throw fail("BAD_REQUEST","Service incompatible avec ce métier.");
  before=rows.find(e=>e.kind==="operational")?.after??null;after={...input.operational};
 }
 const [entry]=await tx.insert(partnerApplicationEntries).values({applicationId:a.id,actorId:input.actorId,kind:input.kind,body:input.body,fields,before,after}).returning({id:partnerApplicationEntries.id});
 return {ok:true,id:entry.id};
 });
}
const requiredText=(value:unknown,max:number,min=0)=>{const r=z.string().trim().min(min).max(max).safeParse(value);if(!r.success)throw fail("BAD_REQUEST","Valeur de correction invalide.");return r.data;};
function validatedServices(a:Application,value:unknown){const r=z.array(z.string().max(48)).max(20).safeParse(value);if(!r.success||r.data.some(s=>!findPartnerService(s)?.professions.includes(a.profession)))throw fail("BAD_REQUEST","Services incompatibles avec votre métier.");return [...new Set(r.data)];}
export async function ownerCorrection(input:{ref:string;actorId:number;requestId:number;values:z.infer<typeof correctionValues>;body:string}){
 const result=await db.transaction(async tx=>{
 const a=await locked(tx,input.ref,input.actorId),request=openCorrection(await entries(tx,a.id));
 if(terminal(a)||!request||request.id!==input.requestId)throw fail("CONFLICT","Cette demande de correction n’est plus ouverte.");
 const keys=Object.keys(input.values);if(keys.length!==request.fields.length||keys.some(k=>!request.fields.includes(k)))throw fail("BAD_REQUEST","Renseignez uniquement tous les champs demandés.");
 const patch:Partial<Application>={};const detail={...(a.details??{})},journey=partnerJourney(a.profession);
 for(const key of request.fields){
  const value=input.values[key];
  switch(key){
   case "companyName":patch.companyName=requiredText(value,180,2);break;
   case "countryCode":{const country=requiredText(value,4,2).toUpperCase();await requireOpenCountry(country);patch.countryCode=country;break;}
   case "city":patch.city=requiredText(value,120,journey?.local?2:0)||null;break;
   case "zoneRadiusKm":{const r=z.number().int().min(1).max(500).safeParse(value);if(!r.success)throw fail("BAD_REQUEST","Rayon invalide.");patch.zoneRadiusKm=r.data;break;}
   case "services":patch.services=validatedServices(a,value);break;
   case "contactName":patch.contactName=requiredText(value,160)||null;break;
   case "contactEmail":{const mail=requiredText(value,255);if(mail&&!z.string().email().safeParse(mail).success)throw fail("BAD_REQUEST","Adresse e-mail invalide.");patch.contactEmail=mail||null;break;}
   case "contactPhone":patch.contactPhone=requiredText(value,32)||null;break;
   case "message":patch.message=requiredText(value,2000)||null;break;
   case "detail:activitesDeclarees":{const r=z.array(z.string()).min(1).max(20).safeParse(value);if(!r.success||!journey||r.data.some(v=>!journey.activities.includes(v)))throw fail("BAD_REQUEST","Prestations incompatibles.");detail.activitesDeclarees=[...new Set(r.data)];patch.details=detail;break;}
   default:{const k=key.slice(7);if(!key.startsWith("detail:")||!journey?.questions.some(([q])=>q===k))throw fail("BAD_REQUEST","Champ non modifiable.");detail[k]=requiredText(value,500);patch.details=detail;}
  }
 }
 if(("contactEmail" in patch||"contactPhone" in patch)&&!("contactEmail" in patch?patch.contactEmail:a.contactEmail)&&!("contactPhone" in patch?patch.contactPhone:a.contactPhone))throw fail("BAD_REQUEST","Un moyen de contact doit rester renseigné.");
 await tx.update(partnerApplications).set({...patch,updatedAt:new Date(),status:"en_examen"}).where(eq(partnerApplications.id,a.id));
 await tx.insert(partnerApplicationEntries).values({applicationId:a.id,actorId:input.actorId,kind:"correction",body:input.body,fields:request.fields,requestId:request.id,before:snapshot(a),after:snapshot({...a,...patch})});
 return {ref:a.reference};
 });
 await notifyDirection("Compléments candidature partenaire reçus",{reference:result.ref},partnerDetailUrl(result.ref)).catch(()=>{});
 return {ok:true};
}
export async function ownerMessage(input:{ref:string;actorId:number;body:string}){
 await db.transaction(async tx=>{const a=await locked(tx,input.ref,input.actorId);await tx.insert(partnerApplicationEntries).values({applicationId:a.id,actorId:input.actorId,kind:"candidate_message",body:input.body});});
 await notifyDirection("Message candidature partenaire",{reference:input.ref},partnerDetailUrl(input.ref)).catch(()=>{});
 return {ok:true};
}
