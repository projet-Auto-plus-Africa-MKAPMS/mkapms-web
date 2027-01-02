import {partPublicSupplierMasks,publicSourcedPart} from "../modules/supplier-public-boundary.js";
import { publicGarageVisibleSql } from "../public-garage-visibility.js";
import { WORLD_COUNTRIES } from "@shared/countries.js";
import { z } from "zod";
import { and,desc,eq,inArray,sql } from "drizzle-orm";
import { router, publicProcedure, protectedProcedure, proProcedure } from "../trpc.js";
import { db } from "../db.js";
import { devisGarageRequests, devisItems, serviceTracking, garagesPublics, payments, partsCatalog, partsShops, garageServiceTariffs, type GarageQuoteSnapshot } from "../schema.js";
import { notifyEvent } from "../notification-os/triggers.js";
import { persistRequestWithReceipt } from "../notification-os/request-receipts.js";
import { createPaymentCheckout } from "../payment-engine/checkout.js";
import { getCountry, countryCountries } from "../country-os/index.js";
import { garageServiceLabel, HOME_MECHANIC_SERVICE, hasHomeMechanicService } from "@shared/garage-services.js";
import { TRPCError } from "@trpc/server";

// Module Devis Garage (§6) — parcours en 7 étapes côté front, persisté ici.
export const devisRouter = router({
  create: protectedProcedure
    .input(
      z.object({
        contactNom: z.string().min(1),
        contactEmail: z.string().email(),
        contactTelephone: z.string().optional(),
        vehiculeMarque: z.string().optional(),
        vehiculeModele: z.string().optional(),
        vehiculeAnnee: z.number().optional(),
        immatriculation: z.string().optional(),
        typeIntervention: z.string().min(1),
        description: z.string().optional(),
        ville: z.string().optional(),
        codePostal: z.string().optional(),
        pays: z.string().trim().regex(/^[A-Za-z]{2}$/).transform(p=>p.toUpperCase()).optional(),
        garageId: z.number().int().positive().optional(),
        requestedServices:z.array(z.string().max(200)).max(30).optional(),
        photos: z.array(z.string()).default([]),
        devisType: z.enum(["main_oeuvre", "pieces_main_oeuvre", "pieces_seules"]).default("main_oeuvre"),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { photos, garageId, ...rest } = input;
      const garage=garageId?await garageChoisiValide(garageId):null;
      const domicile = rest.typeIntervention === HOME_MECHANIC_SERVICE ||
        rest.requestedServices?.some(key => key.startsWith("mecanicien-domicile::"));
      if (domicile) {
        if (!WORLD_COUNTRIES.some(c=>c.code===rest.pays) || !rest.ville?.trim() || rest.ville.trim().length > 128) throw err("BAD_REQUEST", "Choisissez le pays et la ville de l’intervention à domicile.");
        if (garage && (!hasHomeMechanicService(garage.services) ||
            garage.city?.trim().toLowerCase() !== rest.ville.trim().toLowerCase()))
          throw err("BAD_REQUEST", "Ce prestataire n'est pas référencé pour l’intervention à domicile dans cette ville.");
        rest.typeIntervention = HOME_MECHANIC_SERVICE;
        rest.ville = rest.ville!.trim();
      }
      if(garage&&rest.pays&&garage.country!==rest.pays)throw err("BAD_REQUEST","Le pays du garage ne correspond pas au pays sélectionné.");
      const {row:created,created:createdNew}=await persistRequestWithReceipt({kind:"quote",userId:ctx.user.uid,language:ctx.req.cookies?.mkapms_lang,fingerprint:input},async tx=>{
      const [created] = await tx
        .insert(devisGarageRequests)
        .values({
          userId: ctx.user.uid,
          ...rest,
          garageId:garage?.id??null,
          pays:garage?.country??rest.pays??"FR",
          ...(garage&&!domicile?{ville:garage.city,codePostal:garage.postalCode}:{}),
          photos: photos.length ? photos.join("\n") : null,
          status: "nouveau",
        })
        .returning();
      await tx.insert(serviceTracking).values({
        userId: ctx.user.uid,
        serviceType: "devis",
        serviceId: created.id,
        reference: `DEV-${created.id}`,
        titre: `Devis ${input.typeIntervention}`,
        status: "nouveau",
        statusLabel: "Demande envoyée",
      });
      return created;
      },async(tx,id)=>(await tx.select().from(devisGarageRequests).where(and(eq(devisGarageRequests.id,id),eq(devisGarageRequests.userId,ctx.user.uid))).limit(1))[0],row=>({reference:`DEV-${row.id}`}));
      if(!createdNew)return created;
      await notifyEvent({
        userId: ctx.user.uid,
        event: "devis_demande_envoyee",
        channels:["inapp"],
        vars: { reference: `DEV-${created.id}`, intervention: input.typeIntervention },
        url: "/compte",
      });
      if(garage?.ownerId&&garage.ownerId!==ctx.user.uid)await notifierGarage(created,garage.ownerId,"Demande attribuée","Une nouvelle demande de devis est disponible dans votre atelier.");
      return created;
    }),

  mine: protectedProcedure.query(async ({ ctx }) => {
    return db
      .select()
      .from(devisGarageRequests)
      .where(eq(devisGarageRequests.userId, ctx.user.uid))
      .orderBy(desc(devisGarageRequests.createdAt));
  }),

  /** Registre de prix réels par garage, sans extrapolation de pièce ni temps implicite. */
  tarifsGarage:proProcedure.input(z.object({garageId:z.number().int().positive()})).query(async({ctx,input})=>{
    const [g]=await db.select({id:garagesPublics.id}).from(garagesPublics).where(and(eq(garagesPublics.id,input.garageId),eq(garagesPublics.ownerId,ctx.user.uid))).limit(1);if(!g)throw err("NOT_FOUND","Garage inaccessible.");return db.select().from(garageServiceTariffs).where(eq(garageServiceTariffs.garageId,g.id)).orderBy(garageServiceTariffs.serviceKey);
  }),
  enregistrerTarif:proProcedure.input(z.object({garageId:z.number().int().positive(),serviceKey:z.string().max(200),mode:z.enum(["forfait","horaire"]),amountHt:z.number().positive().max(10000000),minutes:z.number().int().positive().max(10080).optional(),scopeNote:z.string().trim().min(3).max(400),sourceNote:z.string().trim().min(3).max(400),active:z.boolean().default(true)})).mutation(async({ctx,input})=>{
    const [g]=await db.select().from(garagesPublics).where(and(eq(garagesPublics.id,input.garageId),eq(garagesPublics.ownerId,ctx.user.uid),eq(garagesPublics.status,"valide"))).limit(1);if(!g?.country)throw err("NOT_FOUND","Garage non validé ou inaccessible.");
    const country=await getCountry(g.country);if(!country?.active)throw err("PRECONDITION_FAILED","Pays du garage non configuré.");
    if(!garageServiceLabel(input.serviceKey)||input.mode==="horaire"&&!input.minutes)throw err("BAD_REQUEST","Sélectionnez une prestation précise et le temps du barème du garage.");
    const values={garageId:g.id,serviceKey:input.serviceKey,mode:input.mode,amountHt:decimalDeux(input.amountHt),minutes:input.minutes??null,currency:country.defaultCurrency,scopeNote:input.scopeNote,sourceNote:input.sourceNote,active:input.active,updatedAt:new Date()};
    const [t]=await db.insert(garageServiceTariffs).values(values).onConflictDoUpdate({target:[garageServiceTariffs.garageId,garageServiceTariffs.serviceKey],set:values}).returning();return t;
  }),
  estimerTarifs:publicProcedure.input(z.object({garageIds:z.array(z.number().int().positive()).max(20),keys:z.array(z.string().max(200)).max(30),country:z.string().regex(/^[A-Z]{2}$/)})).query(async({input})=>{
    if(!input.garageIds.length||!input.keys.length)return [];
    const country=await getCountry(input.country);if(!country?.active||!Number.isFinite(Number(country.tvaRate))||Number(country.tvaRate)<0||Number(country.tvaRate)>100)return [];
    const garages=await db.select({id:garagesPublics.id}).from(garagesPublics).where(and(inArray(garagesPublics.id,input.garageIds),publicGarageVisibleSql,eq(garagesPublics.country,input.country)));
    if(!garages.length)return [];
    const keys=[...new Set(input.keys)];const rows=await db.select().from(garageServiceTariffs).where(and(inArray(garageServiceTariffs.garageId,garages.map(g=>g.id)),inArray(garageServiceTariffs.serviceKey,keys),eq(garageServiceTariffs.active,true),eq(garageServiceTariffs.currency,country.defaultCurrency)));
    return garages.map(g=>{
      const lines=keys.flatMap(key=>{const t=rows.find(x=>x.garageId===g.id&&x.serviceKey===key);if(!t||!garageServiceLabel(key)||!Number.isFinite(Number(t.amountHt))||Number(t.amountHt)<=0||t.mode==="horaire"&&!t.minutes)return [];const totalHt=arrondir(Number(t.amountHt)*(t.mode==="horaire"?t.minutes!/60:1));return [{id:t.id,key,label:garageServiceLabel(key)!,totalHt,mode:t.mode,minutes:t.minutes,source:t.sourceNote,scope:t.scopeNote,updatedAt:t.updatedAt}];});
      const missing=keys.filter(k=>!lines.some(l=>l.key===k));const totalHt=missing.length?null:arrondir(lines.reduce((sum,l)=>sum+l.totalHt,0));const totalTtc=totalHt===null?null:arrondir(totalHt+totalHt*Number(country.tvaRate)/100);
      return {garageId:g.id,lines,missing,currency:country.defaultCurrency,totalHt,totalTtc};
    });
  }),
  /** Demandes explicitement adressées à un garage du compte, jamais l'annuaire clients. */
  garageDemandes: proProcedure.query(async ({ctx})=>{
    const owned=await db.select({id:garagesPublics.id}).from(garagesPublics).where(eq(garagesPublics.ownerId,ctx.user.uid));
    if(!owned.length)return [];
    return db.select().from(devisGarageRequests).where(inArray(devisGarageRequests.garageId,owned.map(g=>g.id))).orderBy(desc(devisGarageRequests.createdAt)).limit(100);
  }),
  garageDetail: proProcedure.input(z.object({devisId:z.number().int().positive()})).query(({input,ctx})=>db.transaction(async tx=>{
    const devis=await devisGarageAutorise(tx,input.devisId,ctx.user.uid,false);
    const lignes=await tx.select().from(devisItems).where(eq(devisItems.devisId,devis.id)).orderBy(devisItems.id);
    const [country]=await tx.select().from(countryCountries).where(eq(countryCountries.code,devis.pays??""));
    return {devis,lignes:snapshotValide(devis)?devis.offerSnapshot!.lines:lignes,currency:devis.offerSnapshot?.currency??country?.defaultCurrency??null};
  })),
  /** Le professionnel autorisé fixe le prix; jamais un prix imaginé par le modèle. */
  emettreOffre: proProcedure.input(z.object({devisId:z.number().int().positive(),expectedVersion:z.number().int().nonnegative(),validiteJours:z.number().int().min(1).max(90).default(30),lignes:z.array(z.object({designation:z.string().trim().min(1).max(255),quantite:z.number().positive().max(10000),prixUnitaireHt:z.number().nonnegative().max(10000000),type:z.enum(["main_oeuvre","piece","forfait","autre"])})).max(100)})).mutation(async ({input,ctx})=>{
    const result=await db.transaction(async tx=>{
      const devis=await devisGarageAutorise(tx,input.devisId,ctx.user.uid,true);
      if(!["nouveau","recu_par_garages"].includes(devis.status)||devis.offerVersion!==input.expectedVersion||devis.offerSnapshot)throw err("CONFLICT","Ce devis a déjà été émis ou a changé. Actualisez le dossier.");
      const [country]=await tx.select().from(countryCountries).where(eq(countryCountries.code,devis.pays??""));
      if(!country?.active||!country.defaultCurrency||!Number.isFinite(Number(country.tvaRate))||Number(country.tvaRate)<0||Number(country.tvaRate)>100)throw err("PRECONDITION_FAILED","Devise ou fiscalité du garage non configurée.");
      if(input.lignes.length)await tx.insert(devisItems).values(input.lignes.map((l,i)=>({devisId:devis.id,designation:l.designation,quantite:decimalDeux(l.quantite),prixUnitaireHt:decimalDeux(l.prixUnitaireHt),type:l.type,ordre:i})));
      const rows=await tx.select().from(devisItems).where(eq(devisItems.devisId,devis.id)).orderBy(devisItems.id);
      if(rows.length>150||!rows.length)throw err("BAD_REQUEST","Renseignez les lignes réelles de la prestation.");
      const total=calculerLignes(rows,Number(country.tvaRate));
      if(!total.chiffrable)throw err("BAD_REQUEST","Un devis payable nécessite un montant positif et des lignes valides.");
      const now=new Date(), offerVersion=devis.offerVersion+1;
      const offerSnapshot:GarageQuoteSnapshot={version:offerVersion,garageId:devis.garageId!,issuerId:ctx.user.uid,country:country.code,currency:country.defaultCurrency,issuedAt:now.toISOString(),validUntil:new Date(now.getTime()+input.validiteJours*86400000).toISOString(),lines:rows.map(r=>({id:r.id,designation:r.designation,quantite:r.quantite,prixUnitaireHt:r.prixUnitaireHt,type:r.type,catalogId:r.catalogId})),totalHt:total.totalHt,tauxTva:total.tauxTva,totalTva:total.totalTva,totalTtc:total.totalTtc};
      const [updated]=await tx.update(devisGarageRequests).set({offerSnapshot,offerVersion,status:"offres_recues",updatedAt:now}).where(eq(devisGarageRequests.id,devis.id)).returning();
      await tx.insert(serviceTracking).values(trackingDevis(updated,"offres_recues","Offre émise et figée par le garage."));
      return updated;
    });
    await informerDevis(result,"offres_recues","Votre garage a émis un devis à valider.");
    return result;
  }),
  updateStatus: protectedProcedure
    .input(z.object({devisId:z.number().int().positive(),status:z.enum(["nouveau","recu_par_garages","offres_recues","accepte","refuse","annule","termine"]),expectedVersion:z.number().int().nonnegative().optional(),detail:z.string().max(500).optional(),montantHT:z.number().optional(),montantTTC:z.number().optional()}))
    .mutation(async ({input,ctx})=>{
      const resultat=await db.transaction(async tx=>{
        const devis=await devisClientVerrouille(tx,input.devisId,ctx.user.uid);
        if(!["accepte","refuse","annule"].includes(input.status))throw err("FORBIDDEN","Le client peut uniquement accepter, refuser ou annuler une demande.");
        if(devis.status===input.status)return {devis,changed:false};
        if(input.status==="accepte"){
          if(devis.status!=="offres_recues"||!offreVerifiee(devis)||input.expectedVersion!==devis.offerVersion)throw err("PRECONDITION_FAILED","Une offre authentifiée, à jour et chiffrée doit être émise par le garage avant acceptation.");
          const offre=devis.offerSnapshot!;const [garage]=await tx.select().from(garagesPublics).where(and(eq(garagesPublics.id,offre.garageId),eq(garagesPublics.ownerId,offre.issuerId),eq(garagesPublics.status,"valide"))).limit(1);if(!garage||garage.country!==offre.country)throw err("PRECONDITION_FAILED","Garage émetteur indisponible.");
        }else if(input.status==="refuse"){
          if(devis.status!=="offres_recues")throw err("CONFLICT","Aucune offre à refuser pour ce statut.");
          if(devis.offerSnapshot&&input.expectedVersion!==devis.offerVersion)throw err("CONFLICT","L'offre a changé. Actualisez le dossier.");
        }else{
          if(!["nouveau","recu_par_garages","offres_recues","accepte"].includes(devis.status))throw err("CONFLICT","Ce dossier est déjà clôturé.");
          if(await paiementGarageEnCours(tx,devis))throw err("PRECONDITION_FAILED","Un paiement a été ouvert ou encaissé : contactez l'assistance pour l'annulation.");
        }
        const [updated]=await tx.update(devisGarageRequests).set({status:input.status,updatedAt:new Date(),...(input.status==="accepte"?{acceptedAt:new Date()}:{})}).where(eq(devisGarageRequests.id,devis.id)).returning();
        await tx.insert(serviceTracking).values(trackingDevis(updated,input.status,input.detail));
        return {devis:updated,changed:true};
      });
      if(resultat.changed){await informerDevis(resultat.devis,input.status,input.detail);if(resultat.devis.garageId){const [garage]=await db.select({ownerId:garagesPublics.ownerId}).from(garagesPublics).where(eq(garagesPublics.id,resultat.devis.garageId)).limit(1);if(garage?.ownerId&&garage.ownerId!==ctx.user.uid)await notifierGarage(resultat.devis,garage.ownerId,statusLabels[input.status]??input.status,"Le client a mis à jour sa demande de devis.");}}
      return {ok:true};
    }),

  /**
   * Montant réellement dû pour un devis, calculé à partir des lignes saisies
   * par le garage et du taux de TVA du pays (Country OS). L'écran affiche ce
   * montant mais ne le décide pas.
   */
  montantAPayer: protectedProcedure
    .input(z.object({ devisId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const devis = await devisDuClient(input.devisId, ctx.user.uid);
      const montant=await calculerMontantDevis(devis);return montant.offreVerifiee?montant:{...montant,chiffrable:false,manque:"Aucune offre valide et émise par le garage."};
    }),

  /**
   * Devis du client avec les lignes réellement chiffrées par le garage et son
   * total. L'écran de validation affiche ces lignes ; il n'en invente aucune.
   */
  detail: protectedProcedure
    .input(z.object({ devisId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const devis = await devisDuClient(input.devisId, ctx.user.uid);
      const lignes = await db
        .select()
        .from(devisItems)
        .where(eq(devisItems.devisId, devis.id))
        .orderBy(devisItems.id);
      return { devis, lignes: snapshotValide(devis)?devis.offerSnapshot!.lines:lignes, montant: await calculerMontantDevis(devis) };
    }),

  /**
   * Paiement d'un devis accepté — checkout Stripe unifié via le Payment Engine.
   * Le montant est recalculé ici à partir des lignes du devis : il ne vient
   * jamais du navigateur. Sans ligne chiffrée, le paiement est refusé plutôt
   * que d'encaisser un montant inventé.
   */
  payerDevis: protectedProcedure
    .input(z.object({devisId:z.number().int().positive()}))
    .mutation(({ctx,input})=>payerOffreGarage(input.devisId,ctx.user.uid)),
});

type DevisGarage = typeof devisGarageRequests.$inferSelect;

/** Exporté pour l'Estimate Gateway (LOT IA02E) — même lecture, aucune duplication. */
export async function devisDuClient(devisId: number, userId: number): Promise<DevisGarage> {
  const [devis] = await db
    .select()
    .from(devisGarageRequests)
    .where(eq(devisGarageRequests.id, devisId))
    .limit(1);
  if (!devis || devis.userId !== userId) throw err("NOT_FOUND","Devis introuvable.");
  return devis;
}

export interface MontantDevis {
  chiffrable: boolean;
  lignes: number;
  totalHt: number;
  tauxTva: number;
  totalTva: number;
  totalTtc: number;
  devise: string;
  /** Pourquoi le montant n'est pas calculable, quand il ne l'est pas. */
  manque?: string;
  offreVerifiee?:boolean;
}

/**
 * Total d'un devis : somme des lignes du garage, TVA du pays du devis.
 * Aucun montant par défaut — un devis sans ligne n'est pas payable.
 */
export async function calculerMontantDevis(devis: DevisGarage): Promise<MontantDevis> {
  const offre=devis.offerSnapshot;
  if(offre&&snapshotValide(devis))return {chiffrable:true,lignes:offre.lines.length,totalHt:offre.totalHt,tauxTva:offre.tauxTva,totalTva:offre.totalTva,totalTtc:offre.totalTtc,devise:offre.currency,offreVerifiee:offreVerifiee(devis)};
  const lignes = await db.select().from(devisItems).where(eq(devisItems.devisId, devis.id));
  const pays = devis.pays ?? "FR";
  const country = await getCountry(pays);
  const devise = country?.defaultCurrency ?? "EUR";
  const tauxTva = country ? Number(country.tvaRate) : 0;

  if (lignes.length === 0) {
    return {
      chiffrable: false,
      lignes: 0,
      totalHt: 0,
      tauxTva,
      totalTva: 0,
      totalTtc: 0,
      devise,
      manque: "Aucune ligne chiffrée par le garage sur ce devis",
    };
  }

  const totalHt = arrondir(
    lignes.reduce((somme, l) => somme + Number(l.quantite) * Number(l.prixUnitaireHt), 0),
  );
  const totalTva = arrondir((totalHt * tauxTva) / 100);
  return {
    chiffrable: totalHt > 0,
    lignes: lignes.length,
    totalHt,
    tauxTva,
    totalTva,
    totalTtc: arrondir(totalHt + totalTva),
    devise,
    manque: totalHt > 0 ? "Lignes historiques non attestées par une offre émise." : "Les lignes du devis totalisent 0",
    offreVerifiee:false,
  };
}

function arrondir(montant: number): number {
  return Math.round(montant * 100) / 100;
}

const err=(code:"NOT_FOUND"|"FORBIDDEN"|"BAD_REQUEST"|"CONFLICT"|"PRECONDITION_FAILED",message:string)=>new TRPCError({code,message});
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
async function garageChoisiValide(id:number){
  const [g]=await db.select().from(garagesPublics).where(and(eq(garagesPublics.id,id),publicGarageVisibleSql)).limit(1);
  if(!g?.ownerId||!g.country)throw err("NOT_FOUND","Garage indisponible ou non attribué.");return g;
}
async function devisClientVerrouille(tx:Tx,devisId:number,uid:number){
  const [d]=await tx.select().from(devisGarageRequests).where(and(eq(devisGarageRequests.id,devisId),eq(devisGarageRequests.userId,uid))).for("update");
  if(!d)throw err("NOT_FOUND","Devis introuvable.");return d;
}
async function devisGarageAutorise(tx:Tx,devisId:number,uid:number,write:boolean){
  const q=tx.select().from(devisGarageRequests).where(eq(devisGarageRequests.id,devisId));
  const [d]=await (write?q.for("update"):q);
  if(!d?.garageId)throw err("NOT_FOUND","Devis non attribué à votre garage.");
  const [g]=await tx.select().from(garagesPublics).where(and(eq(garagesPublics.id,d.garageId),eq(garagesPublics.ownerId,uid))).limit(1);
  if(!g||(write&&(g.status!=="valide"||g.country!==d.pays)))throw err("NOT_FOUND","Devis non attribué à votre garage actif.");return d;
}
function decimalDeux(v:number){if(!Number.isFinite(v)||Math.abs(v*100-Math.round(v*100))>1e-6)throw err("BAD_REQUEST","Deux décimales au maximum.");return v.toFixed(2);}
function calculerLignes(rows:Pick<typeof devisItems.$inferSelect,"quantite"|"prixUnitaireHt">[],tauxTva:number){
  if(rows.some(r=>!Number.isFinite(Number(r.quantite))||Number(r.quantite)<=0||!Number.isFinite(Number(r.prixUnitaireHt))||Number(r.prixUnitaireHt)<0))throw err("BAD_REQUEST","Ligne de devis invalide.");
  const totalHt=arrondir(rows.reduce((s,r)=>s+Number(r.quantite)*Number(r.prixUnitaireHt),0));const totalTva=arrondir(totalHt*tauxTva/100),totalTtc=arrondir(totalHt+totalTva);
  return {chiffrable:totalHt>0&&totalTtc<=9999999999.99,tauxTva,totalHt,totalTva,totalTtc};
}
function snapshotValide(devis:DevisGarage):boolean{
  const s=devis.offerSnapshot;if(!s||s.version!==devis.offerVersion||s.version<=0||s.garageId!==devis.garageId||s.country!==devis.pays||!s.issuerId||!s.currency||!Array.isArray(s.lines)||!s.lines.length)return false;
  if(!Number.isFinite(s.tauxTva)||s.tauxTva<0||s.tauxTva>100||!Number.isFinite(Date.parse(s.issuedAt))||!Number.isFinite(Date.parse(s.validUntil)))return false;
  try{const t=calculerLignes(s.lines,s.tauxTva);return t.chiffrable&&t.totalHt===s.totalHt&&t.totalTva===s.totalTva&&t.totalTtc===s.totalTtc;}catch{return false;}
}
export function offreVerifiee(devis:DevisGarage):boolean{return ["offres_recues","accepte"].includes(devis.status)&&snapshotValide(devis)&&(devis.status==="accepte"&&!!devis.acceptedAt?devis.acceptedAt.getTime()>=Date.parse(devis.offerSnapshot!.issuedAt)&&devis.acceptedAt.getTime()<=Date.parse(devis.offerSnapshot!.validUntil):Date.parse(devis.offerSnapshot!.validUntil)>Date.now());}
async function paiementGarageEnCours(tx:Tx,d:DevisGarage){
  const [p]=await tx.select({id:payments.id}).from(payments).where(and(eq(payments.userId,d.userId!),inArray(payments.status,["pending","paid"]),sql`(${payments.metadata}->>'devisId')=${String(d.id)}`)).limit(1);return !!p;
}
const statusLabels:Record<string,string>={nouveau:"Demande envoyée",recu_par_garages:"Reçu par le garage",offres_recues:"Offre reçue — à valider",accepte:"Devis accepté",refuse:"Devis refusé",annule:"Annulé",termine:"Intervention terminée"};
function trackingDevis(d:DevisGarage,status:string,detail?:string){if(!d.userId)throw err("PRECONDITION_FAILED","Client introuvable.");return {userId:d.userId,serviceType:"devis",serviceId:d.id,reference:`DEV-${d.id}`,titre:`Devis ${d.typeIntervention}`,status,statusLabel:statusLabels[status]??status,detail};}
async function informerDevis(d:DevisGarage,status:string,detail?:string){if(d.userId)await notifyEvent({userId:d.userId,event:"devis_statut",vars:{reference:`DEV-${d.id}`,statut:statusLabels[status]??status,detail:detail??statusLabels[status]},url:"/compte"}).catch(()=>{});}
/** Ajout catalogue : seule l'identité propriétaire du garage explicitement choisi peut agir, avant émission. */
export async function ajouterPieceDevis(uid:number,input:{devisId:number;catalogId:number;quantite:number;ordre:number}){
  return db.transaction(async tx=>{
    const d=await devisGarageAutorise(tx,input.devisId,uid,true);
    if(!["nouveau","recu_par_garages"].includes(d.status)||d.offerSnapshot)throw err("CONFLICT","Offre figée : aucune ligne ne peut être modifiée.");
    const [country]=await tx.select().from(countryCountries).where(eq(countryCountries.code,d.pays??""));
    const [row]=await tx.select({part:partsCatalog,shop:partsShops}).from(partsCatalog).innerJoin(partsShops,eq(partsCatalog.shopId,partsShops.id)).where(and(eq(partsCatalog.id,input.catalogId),eq(partsCatalog.active,true),eq(partsShops.active,true))).limit(1);
    if(!country?.active||!row||row.shop.countryCode!==d.pays||row.part.currency!==country.defaultCurrency||Number(row.part.prixHt)<=0)throw err("BAD_REQUEST","Pièce catalogue ou tarif non compatible avec le pays/devise du devis.");
    const [item]=await tx.insert(devisItems).values({devisId:d.id,designation:publicSourcedPart(row.part,(await partPublicSupplierMasks([row.part])).get(row.part.id)).nom,quantite:decimalDeux(input.quantite),prixUnitaireHt:row.part.prixHt,ordre:input.ordre,type:"piece",catalogId:row.part.id}).returning();return item;
  });
}
/** Prépare uniquement un paiement d'une offre véritablement émise puis consentie, jamais d'un historique non attesté. */
export async function payerOffreGarage(devisId:number,uid:number,checkout:typeof createPaymentCheckout=createPaymentCheckout){
  return db.transaction(async tx=>{
    const d=await devisClientVerrouille(tx,devisId,uid);
    if(d.status!=="accepte"||!d.acceptedAt||!snapshotValide(d)||d.acceptedAt.getTime()>Date.parse(d.offerSnapshot!.validUntil)||d.acceptedAt.getTime()<Date.parse(d.offerSnapshot!.issuedAt))throw err("PRECONDITION_FAILED","Ce devis n'a pas d'offre émise et acceptée vérifiable. Demandez une nouvelle offre au garage.");
    const s=d.offerSnapshot!;
    const [g]=await tx.select().from(garagesPublics).where(and(eq(garagesPublics.id,s.garageId),eq(garagesPublics.ownerId,s.issuerId),eq(garagesPublics.status,"valide"))).limit(1);
    if(!g||g.country!==s.country)throw err("PRECONDITION_FAILED","Le garage émetteur n'est plus disponible; contactez l'assistance.");
    // Le checkout actuel utilise des centimes; ne jamais convertir implicitement une devise à 0/3 décimales.
    if(new Intl.NumberFormat("fr-FR",{style:"currency",currency:s.currency}).resolvedOptions().maximumFractionDigits!==2)throw err("PRECONDITION_FAILED","Paiement en ligne non disponible pour cette devise.");
    if(await paiementGarageEnCours(tx,d))throw err("CONFLICT","Un paiement est déjà ouvert ou encaissé pour ce devis. Consultez votre suivi.");
    const {url}=await checkout({userId:uid,kind:"garage_prestation",amount:s.totalTtc,currency:s.currency,label:`Devis ${d.typeIntervention}`,metadata:{devisId:d.id,type:"devis_garage",offer_version:s.version},successPath:`/compte?devis=${d.id}&paid=1`,cancelPath:`/compte?devis=${d.id}&canceled=1`,countryCode:s.country});return {url};
  });
}

async function notifierGarage(d:DevisGarage,ownerId:number,statut:string,detail:string){await notifyEvent({userId:ownerId,event:"devis_statut",vars:{reference:`DEV-${d.id}`,statut,detail},url:"/atelier-pro?onglet=devis",channels:["inapp"]}).catch(()=>{});}
