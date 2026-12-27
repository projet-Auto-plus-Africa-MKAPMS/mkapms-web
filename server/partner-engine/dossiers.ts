/** Read-only projections for a single partner/opportunity; never publish or open a contract. */
import {and,desc,eq,ne,sql} from "drizzle-orm";
import {TRPCError} from "@trpc/server";
import {db} from "../db.js";
import {partners} from "../schema.js";
import {partnerApplications,partnerCoverage,partnerContracts,partnerLeads,partnerOpportunities} from "./schema.js";
const absent=()=>new TRPCError({code:"NOT_FOUND",message:"Dossier introuvable."});
export async function networkDetail(id:number,direction:boolean){
 const [p]=await db.select().from(partners).where(eq(partners.id,id));if(!p)throw absent();
 const [coverage,contracts,leads,counts,applications]=await Promise.all([
  db.select().from(partnerCoverage).where(eq(partnerCoverage.partnerId,id)).orderBy(desc(partnerCoverage.createdAt)),
  db.select().from(partnerContracts).where(eq(partnerContracts.partnerId,id)).orderBy(desc(partnerContracts.createdAt)),
  db.select({id:partnerLeads.id,service:partnerLeads.service,countryCode:partnerLeads.countryCode,city:partnerLeads.city,source:partnerLeads.source,status:partnerLeads.status,amount:partnerLeads.amount,createdAt:partnerLeads.createdAt,updatedAt:partnerLeads.updatedAt}).from(partnerLeads).where(eq(partnerLeads.partnerId,id)).orderBy(desc(partnerLeads.createdAt)).limit(100),
  db.select({status:partnerLeads.status,total:sql<number>`count(*)::int`}).from(partnerLeads).where(eq(partnerLeads.partnerId,id)).groupBy(partnerLeads.status),
  db.select({reference:partnerApplications.reference,profession:partnerApplications.profession,status:partnerApplications.status,createdAt:partnerApplications.createdAt,reviewedAt:partnerApplications.reviewedAt}).from(partnerApplications).where(and(eq(partnerApplications.partnerId,id),direction?undefined:ne(partnerApplications.profession,"investisseur"))).orderBy(desc(partnerApplications.createdAt)),
 ]);
 return {partner:{id:p.id,name:p.name,type:p.type,country:p.country,active:p.active,createdAt:p.createdAt,updatedAt:p.updatedAt,contactEmail:direction?p.contactEmail:null,contactPhone:direction?p.contactPhone:null,notes:direction?p.notes:null},coverage,contracts:contracts.map(c=>({id:c.id,reference:c.reference,kind:c.kind,status:c.status,currency:c.currency,commissionRate:c.commissionRate,startsAt:c.startsAt,endsAt:c.endsAt,createdAt:c.createdAt,updatedAt:c.updatedAt,signedAt:c.signedAt,terms:direction?c.terms:null})),leads:leads.map(l=>({...l,amount:direction?l.amount:null})),counts,applications,direction};
}
export async function opportunityDetail(id:number,direction:boolean){
 const [opportunity]=await db.select().from(partnerOpportunities).where(eq(partnerOpportunities.id,id));if(!opportunity)throw absent();
 const applications=await db.select({reference:partnerApplications.reference,profession:partnerApplications.profession,status:partnerApplications.status,createdAt:partnerApplications.createdAt,reviewedAt:partnerApplications.reviewedAt}).from(partnerApplications).where(and(eq(partnerApplications.opportunityId,id),direction?undefined:ne(partnerApplications.profession,"investisseur"))).orderBy(desc(partnerApplications.createdAt));
 return {opportunity,applications,direction};
}
