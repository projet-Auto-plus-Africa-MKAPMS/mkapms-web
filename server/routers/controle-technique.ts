import { z } from "zod";
import { and, eq, ilike, isNotNull, isNull, asc, desc } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { router, publicProcedure, protectedProcedure, directionProcedure } from "../trpc.js";
import { db } from "../db.js";
import { controleTechniqueCenters as centers } from "../schema.js";
import { WORLD_COUNTRIES, isKnownCountryCode } from "../partner-engine/world-countries.js";
import { devisRouter } from "./devis.js";

const country = z.string().trim().toUpperCase().refine(isKnownCountryCode, "Pays inconnu");
const id = z.number().int().positive();
const visible = and(eq(centers.active, true), isNotNull(centers.verifiedAt), isNotNull(centers.verificationReference), isNotNull(centers.verifiedBy));
const optional = (max: number) => z.string().trim().max(max).optional();
const publicFields = {
  id: centers.id, nom: centers.nom, countryCode: centers.countryCode, ville: centers.ville,
  adresse: centers.adresse, horaires: centers.horaires, telephone: centers.telephone, verifiedAt: centers.verifiedAt,
};
const identity = z.object({
  nom: z.string().trim().min(2).max(160), countryCode: country,
  ville: z.string().trim().min(2).max(96), adresse: z.string().trim().min(3).max(500),
  horaires: optional(400), telephone: optional(32),
});

export const controleTechniqueRouter = router({
  countries: publicProcedure.query(() => WORLD_COUNTRIES.map(c => ({code:c.code, name:c.nameFr}))),
  directory: publicProcedure.input(z.object({ countryCode: country, ville: optional(96), offset: z.number().int().min(0).max(10000).default(0) }))
    .query(async ({input}) => {
      // Only manually verified AND active records. Country is always required;
      // city matching deliberately does not interpret wildcard search characters.
      const ville = input.ville?.replace(/[\\%_]/g, "\\$&");
      const rows = await db.select(publicFields).from(centers)
        .where(and(visible, eq(centers.countryCode, input.countryCode), ville ? ilike(centers.ville, "%" + ville + "%") : undefined))
        .orderBy(asc(centers.ville), asc(centers.nom), asc(centers.id)).limit(51).offset(input.offset);
      return {centers: rows.slice(0, 50), hasMore: rows.length > 50};
    }),
  center: publicProcedure.input(z.object({id, countryCode: country})).query(async ({input}) => {
    const [center] = await db.select(publicFields).from(centers)
      .where(and(visible, eq(centers.id, input.id), eq(centers.countryCode, input.countryCode))).limit(1);
    return center ?? null;
  }),
  demander: protectedProcedure.input(z.object({
    countryCode: country, centerId: id.optional(), ville: z.string().trim().min(1).max(96),
    kind: z.enum(["Contrôle périodique","Contrôle avant vente","Contre-visite","Pré-contrôle atelier","Autre demande"]),
    vehicleType: z.enum(["Voiture","Utilitaire","Moto / scooter","Camion / poids lourd","Camping-car","Autre"]),
    vehicle: z.string().trim().min(1).max(120), plate: optional(30), details: optional(1000),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
    contactNom: z.string().trim().min(1).max(128), contactEmail: z.string().email().max(255), contactTelephone: optional(32),
  })).mutation(async ({ctx,input}) => {
    const date = new Date(input.date + "T00:00:00Z");
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0,10) !== input.date || input.date < new Date(Date.now()-12*60*60*1000).toISOString().slice(0,10))
      throw new TRPCError({code:"BAD_REQUEST",message:"Veuillez sélectionner une date valide."});
    if (input.kind === "Pré-contrôle atelier" && input.centerId)
      throw new TRPCError({code:"BAD_REQUEST",message:"Le pré-contrôle atelier n’est pas un contrôle officiel."});
    let centreDescription = "Demande à étudier, sans centre ni créneau confirmé.";
    let ville = input.ville;
    if (input.centerId) {
      const [center] = await db.select(publicFields).from(centers).where(and(visible, eq(centers.id,input.centerId),eq(centers.countryCode,input.countryCode))).limit(1);
      if (!center) throw new TRPCError({code:"BAD_REQUEST",message:"Ce centre n’est plus disponible dans cet annuaire. Envoyez une demande générale ou choisissez un autre centre."});
      centreDescription = `Centre souhaité CT-${center.id} : ${center.nom}, ${center.adresse}, ${center.ville} (${center.countryCode}). Préférence à confirmer par le centre, aucune réservation.`;
      ville = center.ville ?? ville;
    }
    const created = await devisRouter.createCaller(ctx).create({
      contactNom:input.contactNom, contactEmail:input.contactEmail, contactTelephone:input.contactTelephone,
      typeIntervention:input.kind === "Pré-contrôle atelier" ? "Pré-contrôle technique" : "Contrôle technique — "+input.kind,
      description:[centreDescription,`Catégorie : ${input.vehicleType}. Véhicule : ${input.vehicle}.`,`Créneau souhaité : ${input.date}${input.time?" à "+input.time:""}.`,input.details].filter(Boolean).join(" "),
      immatriculation:input.plate||undefined, ville, pays:input.countryCode, photos:[], devisType:"main_oeuvre",
    });
    return {id:created.id, reference:`DEV-${created.id}`};
  }),
  adminList: directionProcedure.input(z.object({countryCode:country, offset:z.number().int().min(0).max(10000).default(0)})).query(async ({input}) => {
    const rows = await db.select().from(centers).where(eq(centers.countryCode,input.countryCode)).orderBy(desc(centers.id)).limit(51).offset(input.offset);
    return {centers:rows.slice(0,50),hasMore:rows.length>50};
  }),
  register: directionProcedure.input(identity).mutation(async ({input}) => {
    const [center] = await db.insert(centers).values({...input,active:false}).returning({id:centers.id});
    return center;
  }),
  update: directionProcedure.input(identity.extend({id})).mutation(async ({input}) => {
    // All changes revoke visibility and require a fresh verification.
    const {id: centerId,...changes}=input;
    const [updated]=await db.update(centers).set({...changes,active:false,verifiedAt:null,verifiedBy:null,verificationReference:null}).where(eq(centers.id,centerId)).returning({id:centers.id});
    if (!updated) throw new TRPCError({code:"NOT_FOUND"});
    return updated;
  }),
  verifyAndActivate: directionProcedure.input(z.object({id,verificationReference:z.string().trim().min(8).max(240)})).mutation(async ({ctx,input}) => {
    const [center]=await db.select().from(centers).where(eq(centers.id,input.id)).limit(1);
    if (!center?.countryCode || !isKnownCountryCode(center.countryCode) || !center.ville || !center.adresse) throw new TRPCError({code:"BAD_REQUEST",message:"Complétez le pays et les coordonnées réelles du centre avant de le vérifier."});
    const [updated]=await db.update(centers).set({active:true,verifiedAt:new Date(),verifiedBy:ctx.user.uid,verificationReference:input.verificationReference})
      .where(and(eq(centers.id,input.id),eq(centers.nom,center.nom),eq(centers.countryCode,center.countryCode),eq(centers.ville,center.ville),eq(centers.adresse,center.adresse), center.telephone===null?isNull(centers.telephone):eq(centers.telephone,center.telephone),center.horaires===null?isNull(centers.horaires):eq(centers.horaires,center.horaires))).returning({id:centers.id});
    if (!updated) throw new TRPCError({code:"CONFLICT",message:"Le centre a changé, vérifiez de nouveau ses coordonnées."});
    return updated;
  }),
  deactivate: directionProcedure.input(z.object({id})).mutation(async ({input}) => {
    const [updated]=await db.update(centers).set({active:false}).where(eq(centers.id,input.id)).returning({id:centers.id});
    if (!updated) throw new TRPCError({code:"NOT_FOUND"});
    return updated;
  }),
});
