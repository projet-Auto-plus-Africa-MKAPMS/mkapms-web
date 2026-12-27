import type {Request,Response,NextFunction} from "express";
import {inspectSession} from "../auth.js";
import {reviewRestAllowed} from "@shared/review-scope.js";
/** Mounted before REST parsers, webhooks and routers; tRPC has its own exact allowlist. */
export async function reviewerRestBoundary(req:Request,res:Response,next:NextFunction){
 if(req.path==="/trpc"||req.path.startsWith("/trpc/"))return next();
 // Match all historical REST credential readers (upload also accepted a raw
 // signed header). Neither a malformed/empty bearer nor a second cookie can
 // hide a reviewer session from this boundary.
 const header=req.headers.authorization;
 const tokens=[...new Set([header?.replace("Bearer ",""),req.cookies?.token].filter((v):v is string=>typeof v==="string"&&!!v))];
 if(!tokens.length)return next();
 try{
  for(const token of tokens){
   const {user:current,reviewBlocked}=await inspectSession(token);
   if(reviewBlocked)return res.status(401).json({error:"Session de démonstration révoquée."});
   if(!reviewRestAllowed(current?.reviewScope??null,req.path,req.method))return res.status(403).json({error:"Accès de démonstration isolé."});
  }
  return next();
 }catch{return res.status(503).json({error:"Vérification de la session indisponible."});}
}
