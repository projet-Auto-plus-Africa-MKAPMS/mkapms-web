import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure, pdgProcedure } from "../trpc.js";
import { REVIEW_SCOPES, type ReviewScope } from "@shared/review-scope.js";
import { EXAMPLES, provisionReviewer, listReviewers, revokeReviewer, rotateReviewer, previewReviewer } from "./review-sandbox.js";
const scopeInput=z.enum(REVIEW_SCOPES);
function assertScope(user:{uid:number;reviewScope?:unknown},input:{scope:ReviewScope;sessionUserId:number}){if(user.uid!==input.sessionUserId||user.reviewScope!==input.scope)throw new TRPCError({code:"FORBIDDEN",message:"Compte ou application de démonstration différente."});}
const scoped=z.object({scope:scopeInput,sessionUserId:z.number().int().positive()}).strict();
export const reviewRouter=router({
 overview:protectedProcedure.input(scoped).query(({ctx,input})=>{assertScope(ctx.user,input);return {scope:input.scope,synthetic:true as const,sections:EXAMPLES[input.scope].map(({result,...section})=>section)};}),
 preview:protectedProcedure.input(scoped.extend({action:z.string().min(1).max(32)}).strict()).mutation(({ctx,input})=>{assertScope(ctx.user,input);return previewReviewer(input.scope,input.action);}),
 provision:pdgProcedure.input(z.object({scope:scopeInput,label:z.string().trim().min(2).max(120)}).strict()).mutation(({ctx,input})=>provisionReviewer(ctx.user.uid,input.scope,input.label)),
 list:pdgProcedure.query(()=>listReviewers()),
 revoke:pdgProcedure.input(z.object({id:z.number().int().positive()}).strict()).mutation(({ctx,input})=>revokeReviewer(ctx.user.uid,input.id)),
 rotate:pdgProcedure.input(z.object({id:z.number().int().positive()}).strict()).mutation(({ctx,input})=>rotateReviewer(ctx.user.uid,input.id)),
});
