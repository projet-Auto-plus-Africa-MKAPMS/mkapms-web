import { z } from "zod";
import { WORLD_COUNTRIES } from "../../shared/countries.js";

const isoCountries = new Set(WORLD_COUNTRIES.map(c => c.code));
export const countryCode = z.string().trim().toUpperCase().refine(c => isoCountries.has(c), "Pays ISO non reconnu.");
export const isCurrencyCode = (value:string):boolean => /^[A-Z]{3}$/.test(value) && Intl.supportedValuesOf("currency").includes(value);
export const money = z.number().finite().positive().max(999999999999.99).refine(n=>/^\d+(?:\.\d{1,2})?$/.test(n.toString()),"Deux décimales au maximum.");
const quantity = z.number().finite().positive().max(10000);
const service = z.string().trim().min(2).max(190);
const conditions = z.string().trim().max(4000).optional();
const dateTime = z.string().datetime({offset:true});
const slot = z.object({start:dateTime,end:dateTime});
export const pricingInput = z.discriminatedUnion("mode", [
  z.object({mode:z.literal("renfort"),unit:z.enum(["hour","day"]),quantity,services:z.array(service).min(1).max(80),conditions}).strict(),
  z.object({mode:z.literal("lot"),items:z.array(z.object({service,quantity:quantity.int(),unitPrice:money.optional()}).strict()).min(1).max(80),conditions}).strict(),
  z.object({mode:z.literal("devis"),detail:z.string().trim().min(10).max(12000),vehicle:z.object({marque:service.optional(),modele:service.optional(),motorisation:service.optional(),year:z.number().int().min(1886).max(2100).optional(),informations:z.string().trim().max(4000).optional()}).strict().optional(),conditions}).strict(),
]);
export const missionInput = z.object({
  sectorCode:z.string().min(2).max(64),professionCodes:z.array(z.string().min(2).max(64)).min(1).max(30),
  missionType:z.enum(["mission","emploi"]).default("mission"),
  title:z.string().trim().min(4).max(190),description:z.string().trim().min(20).max(12000),
  countryCode,currency:z.string().trim().toUpperCase().refine(isCurrencyCode,"Devise ISO non reconnue.").optional(),city:z.string().trim().min(2).max(120),remoteAllowed:z.boolean().default(false),
  startDate:dateTime.optional(),endDate:dateTime.optional(),slots:z.array(slot).max(100).default([]),
  headcount:z.number().int().min(1).max(500).default(1),experienceMinYears:z.number().int().min(0).max(70).default(0),
  requiredSkills:z.array(z.string().trim().min(1).max(100)).max(80).default([]),
  rateMin:money.optional(),rateMax:money.optional(),rateUnit:z.enum(["hour","day","week","month","fixed"]).default("day"),
  visibility:z.enum(["public","private"]).default("public"),pricing:pricingInput.optional(),
}).superRefine((m, ctx) => {
  const fail=(message:string,path:string[])=>ctx.addIssue({code:"custom",message,path});
  if(m.rateMin!==undefined && m.rateMax!==undefined && m.rateMin>m.rateMax) fail("Fourchette tarifaire incohérente.",["rateMax"]);
  if(m.startDate && m.endDate && Date.parse(m.startDate)>=Date.parse(m.endDate)) fail("La fin doit suivre le début.",["endDate"]);
  if(m.slots.some(s=>Date.parse(s.start)>=Date.parse(s.end)|| (m.startDate && Date.parse(s.start)<Date.parse(m.startDate)) || (m.endDate && Date.parse(s.end)>Date.parse(m.endDate)))) fail("Créneaux incohérents avec le calendrier.",["slots"]);
  if(m.pricing && m.missionType==="emploi") fail("Les trois modes sont réservés aux prestations.",["pricing"]);
  if(m.pricing?.mode==="renfort" && m.rateUnit!==m.pricing.unit) fail("Le tarif et la quantité doivent utiliser la même unité.",["rateUnit"]);
  if(m.pricing && m.pricing.mode!=="renfort" && m.rateUnit!=="fixed") fail("Lot et devis expriment une enveloppe par prestation, pas un tarif journalier.",["rateUnit"]);
  if(m.pricing?.mode==="lot" && m.pricing.items.some(i=>i.unitPrice!==undefined && i.quantity*i.unitPrice>999999999999.99)) fail("Montant du lot trop élevé.",["pricing"]);
});

type MatchMission = {companyUserId:number;status:string;visibility:string;countryCode:string;remoteAllowed:boolean;professionCodes:string[];experienceMinYears:number;requiredSkills:string[]};
type MatchProfile = {userId:number;status:string;countryCode:string;professionCode:string;yearsExperience:number;skills:string[]};
export function eligibleMission(m:MatchMission,p:MatchProfile):boolean {
  return p.status==="approved" && m.status==="published" && m.visibility==="public" && m.companyUserId!==p.userId &&
    (m.countryCode===p.countryCode||m.remoteAllowed) &&
    (!m.professionCodes.length||m.professionCodes.includes(p.professionCode)) &&
    m.experienceMinYears<=p.yearsExperience &&
    m.requiredSkills.every(s=>p.skills.some(v=>v.toLowerCase()===s.toLowerCase()));
}
export function canShareProfile(p:{status:string;reviewedAt:Date|null;updatedAt:Date}, sharedAt:Date|null):boolean {
  return p.status==="approved" && !!p.reviewedAt && !!sharedAt && p.reviewedAt<=sharedAt && p.updatedAt<=sharedAt;
}
export function hasValidSchedule(m:{slots:Record<string,unknown>[];startDate:Date|null;endDate:Date|null}): boolean {
  return m.slots.length>0 && m.slots.every(raw=>{
    const s=slot.safeParse(raw);
    if(!s.success)return false;
    const start=Date.parse(s.data.start),end=Date.parse(s.data.end);
    return start<end && (!m.startDate||start>=m.startDate.getTime()) && (!m.endDate||end<=m.endDate.getTime());
  });
}
