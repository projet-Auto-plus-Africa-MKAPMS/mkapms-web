import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { HELP_ARTICLES, HELP_TOPICS, HELP_REQUEST_KINDS, HELP_KIND_LABEL } from "@shared/help-center.js";
import { WORLD_COUNTRIES, countryName } from "@shared/countries.js";
import { desc, eq } from "drizzle-orm";
import { router, publicProcedure, protectedProcedure, adminProcedure } from "../trpc.js";
import { db } from "../db.js";
import { notifyEvent } from "../notification-os/triggers.js";
import { persistRequestWithReceipt } from "../notification-os/request-receipts.js";
import { supportTickets } from "../schema.js";
import {appendTicketEvent,ticketDetail} from "../support-dossiers.js";
import { logAction, clientMeta } from "../audit.js";

// Centre d'aide / contact + messagerie support (§11.4)
export const supportRouter = router({
  submit: publicProcedure
    .input(
      z.object({
        contactNom: z.string().trim().min(1).max(128),
        contactEmail: z.string().trim().email().max(255),
        sujet: z.string().trim().min(1).max(255),
        message: z.string().trim().min(1).max(6000),
        contexte: z.object({
          topic: z.string().refine(v => HELP_TOPICS.some(t => t.id === v)),
          kind: z.enum(HELP_REQUEST_KINDS),
          country: z.string().refine(v => v === "" || WORLD_COUNTRIES.some(c => c.code === v)),
          reference: z.string().trim().max(120).optional(),
        }).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const details = input.contexte;
      const topic = details && HELP_TOPICS.find(t => t.id === details.topic);
      const sujet = details && topic ? `[${HELP_KIND_LABEL[details.kind]} · ${topic.title}] ${input.sujet}`.slice(0,255) : input.sujet;
      const message = details ? [
        `Motif : ${HELP_KIND_LABEL[details.kind]}`,
        `Service : ${topic?.title}`,
        `Pays concerné : ${countryName(details.country) || "Non précisé"}`,
        details.reference ? `Référence : ${details.reference}` : "",
        "", input.message,
      ].filter((line, i) => line || i === 4).join("\n") : input.message;
      const contactEmail=ctx.user?.email ?? input.contactEmail;
      const {row:t}=await persistRequestWithReceipt({kind:"support",userId:ctx.user?.uid??null,guestEmail:contactEmail,language:ctx.req.cookies?.mkapms_lang,ip:ctx.req.ip,fingerprint:{...input,contactEmail}},async tx=>{
      const [t] = await tx
        .insert(supportTickets)
        .values({
          userId: ctx.user?.uid ?? null,
          contactNom: input.contactNom,
          contactEmail,
          sujet,
          message,
          priority: details?.kind === "securite" ? "elevee" : "normale",
          status: "ouvert",
        })
        .returning();
      return t;
      },async(tx,id)=>(await tx.select().from(supportTickets).where(eq(supportTickets.id,id)).limit(1))[0],row=>({reference:`SUP-${row.id}`}));
      return { id: t.id };
    }),

  // Historique des messages de l'utilisateur connecté (messagerie support).
  myTickets: protectedProcedure.input(z.object({sessionUserId:z.number().int().positive()}).optional()).query(async ({ ctx, input }) => {
    // Optional cache identity for the installed contact panel; old callers remain unchanged.
    if(input?.sessionUserId!==undefined&&input.sessionUserId!==ctx.user.uid)throw new TRPCError({code:"FORBIDDEN",message:"La session ne correspond pas au compte connecté."});
    return db
      .select()
      .from(supportTickets)
      .where(eq(supportTickets.userId, ctx.user.uid))
      .orderBy(desc(supportTickets.createdAt));
  }),

  // Dossier privé exact, pas d'accès par référence seule ou par email invité.
  myDetail: protectedProcedure.input(z.object({id:z.number().int().positive()})).query(({ctx,input})=>ticketDetail(input.id,ctx.user.uid,false)),
  adminDetail: adminProcedure.input(z.object({id:z.number().int().positive()})).query(({ctx,input})=>ticketDetail(input.id,ctx.user.uid,true)),

  // Réponse enregistrée avec historique transactionnel. Ancien contrat conservé,
  // la nouvelle fiche choisit explicitement une notification in-app uniquement.
  respond: adminProcedure.input(z.object({id:z.number().int().positive(),response:z.string().trim().min(1).max(12000),status:z.enum(["ouvert","en_cours","resolu","ferme"]).default("resolu"),inAppOnly:z.boolean().default(false)})).mutation(async({ctx,input})=>{
    const {ticket:t}=await appendTicketEvent({id:input.id,actorId:ctx.user.uid,admin:true,kind:"response",body:input.response,status:input.status});
    if(t.userId)await notifyEvent({userId:t.userId,event:"support_reponse",vars:{sujet:t.sujet,extrait:input.response.slice(0,80)},url:`/aide/dossier/${t.id}`,...(input.inAppOnly?{channels:["inapp"]}:{} )});
    await logAction(ctx.user.uid,"support.respond","support_ticket",input.id,{status:input.status},clientMeta(ctx.req));return {ok:true};
  }),
  setStatus: adminProcedure.input(z.object({id:z.number().int().positive(),status:z.enum(["ouvert","en_cours","resolu","ferme"])})).mutation(async({ctx,input})=>{
    const result=await appendTicketEvent({id:input.id,actorId:ctx.user.uid,admin:true,kind:"status",status:input.status});
    if(result.changed)await logAction(ctx.user.uid,"support.status","support_ticket",input.id,{status:input.status},clientMeta(ctx.req));return {ok:true};
  }),
  addInternalNote: adminProcedure.input(z.object({id:z.number().int().positive(),body:z.string().trim().min(1).max(6000)})).mutation(async({ctx,input})=>{
    await appendTicketEvent({id:input.id,actorId:ctx.user.uid,admin:true,kind:"internal_note",body:input.body});return {ok:true};
  }),
  addMyMessage: protectedProcedure.input(z.object({id:z.number().int().positive(),body:z.string().trim().min(1).max(6000)})).mutation(async({ctx,input})=>{
    await appendTicketEvent({id:input.id,actorId:ctx.user.uid,admin:false,kind:"customer_message",body:input.body});return {ok:true};
  }),

  // Contrat historique conservé pour les clients existants, source unique.
  faq: publicProcedure.query(() => HELP_ARTICLES.map(({ q, a }) => ({ q, a }))),
});
