import { createHash } from "node:crypto";
import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { db } from "../db.js";
import { buildQuote } from "./service.js";
import { proServiceProposals as proposals } from "./schema.js";

export const proposalInput = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(10).max(2000),
  professionCode: z.string().min(1).max(48),
  countryCode: z.string().regex(/^[A-Za-z]{2}$/).transform(s=>s.toUpperCase()),
  moduleCodes: z.array(z.string().min(1).max(48)).max(50).default([]),
}).strict();

export function proposalFingerprint(input: z.infer<typeof proposalInput>) {
  const title = input.title.normalize("NFKC").trim().replace(/\s+/g," ").toLocaleLowerCase("fr");
  return createHash("sha256").update(JSON.stringify([input.professionCode,input.countryCode,title])).digest("hex");
}

export async function createServiceProposal(ownerId:number, input:z.infer<typeof proposalInput>){
  // Selection and price are resolved using the Pro Portal; the proposal grants no rights.
  const quote = await buildQuote(input);
  const fingerprint = proposalFingerprint(input);
  const [created] = await db.insert(proposals).values({
    ownerId,fingerprint,title:input.title,description:input.description,
    professionCode:input.professionCode,countryCode:input.countryCode,
    moduleCodes:input.moduleCodes,quote:quote as unknown as Record<string,unknown>,
  }).onConflictDoNothing({target:[proposals.ownerId,proposals.fingerprint]}).returning({id:proposals.id,status:proposals.status});
  if (created) return {...created,duplicate:false};
  const [existing]=await db.select({id:proposals.id,status:proposals.status}).from(proposals).where(and(eq(proposals.ownerId,ownerId),eq(proposals.fingerprint,fingerprint)));
  if (!existing) throw new TRPCError({code:"CONFLICT",message:"Proposition modifiée. Réessayez."});
  return {...existing,duplicate:true};
}
export function myServiceProposals(ownerId:number){
  return db.select({id:proposals.id,title:proposals.title,description:proposals.description,status:proposals.status,reviewNote:proposals.reviewNote,countryCode:proposals.countryCode,moduleCodes:proposals.moduleCodes,createdAt:proposals.createdAt}).from(proposals).where(eq(proposals.ownerId,ownerId)).orderBy(desc(proposals.createdAt)).limit(100);
}
export function pendingServiceProposals(){
  return db.select({id:proposals.id,title:proposals.title,description:proposals.description,professionCode:proposals.professionCode,countryCode:proposals.countryCode,moduleCodes:proposals.moduleCodes,createdAt:proposals.createdAt}).from(proposals).where(eq(proposals.status,"pending")).orderBy(desc(proposals.createdAt)).limit(100);
}
export async function reviewServiceProposal(reviewerId:number,input:{id:number; decision:"accepted"|"rejected"; note:string}){
  const [row]=await db.update(proposals).set({status:input.decision,reviewNote:input.note,reviewedBy:reviewerId,reviewedAt:new Date()}).where(and(eq(proposals.id,input.id),eq(proposals.status,"pending"))).returning({id:proposals.id,status:proposals.status});
  if(!row) throw new TRPCError({code:"CONFLICT",message:"Proposition déjà examinée ou introuvable."});
  return row;
}
