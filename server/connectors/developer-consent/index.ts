import {Router} from "express";
import {and,eq,gt,isNotNull,isNull} from "drizzle-orm";
import {TRPCError} from "@trpc/server";
import {z} from "zod";
import {protectedProcedure,router,type Context} from "../../trpc.js";
import {db} from "../../db.js";
import {subscriptions,users} from "../../schema.js";
import {accesDeveloppeur} from "../../intelligences/acces-developpeur.js";
import {IA_PRODUCT_CATALOG} from "../../ia-commerce/catalog.js";
import {chiffrer,dechiffrer,cleMaitre} from "../../intelligences/coffre.js";
import {logAction} from "../../audit.js";
import {developerConsentAttempts as attempts,developerGithubConnections as connections} from "./schema.js";
import {githubConfig,authorizationUrl,randomState,sha256,exchangeGithub,githubIdentity,repositories,workflowRuns,repositorySnapshot,revokeGithub,validRepository,guardedProviderFetch,verifyAppRegistration} from "./github.js";

const COOKIE="__Host-mkapms-gh-link";
const cookieOptions={httpOnly:true,secure:true,sameSite:"lax" as const,path:"/"};
const notReady=()=>new TRPCError({code:"PRECONDITION_FAILED",message:"Connecteur GitHub App non configuré ou coffre indisponible."});
const generic=()=>new TRPCError({code:"BAD_REQUEST",message:"Autorisation ou lecture GitHub non vérifiable. Aucun accès supplémentaire n’a été ouvert."});
const allowedOrigin=(origin:unknown)=>typeof origin==="string"&&/^https:\/\/(?:www\.)?mkapms\.(?:site|fr|pro)$/.test(origin);
const session=(ctx:Context)=>{
 const bearer=ctx.req.headers.authorization;
 if(!ctx.user||typeof bearer!=="string"||!bearer.startsWith("Bearer ")||bearer.length<=7)throw new TRPCError({code:"UNAUTHORIZED",message:"Session personnelle requise."});
 return {ownerId:ctx.user.uid,sessionHash:sha256(bearer.slice(7)),role:ctx.user.role};
};
const mutationSession=(ctx:Context)=>{
 if(!allowedOrigin(ctx.req.headers.origin))throw new TRPCError({code:"FORBIDDEN",message:"Origine de connexion non autorisée."});
 return session(ctx);
};
type Tier="direction"|"solo"|"pro"|"studio"|null;
export function planTier(codes:readonly string[],role:string):Tier{
 if(role==="super_admin")return "direction";
 const known=new Set(IA_PRODUCT_CATALOG.filter(p=>p.metadata?.audience==="developpeur"&&p.metadata?.kind==="abonnement").map(p=>p.code));
 const active=codes.filter(c=>known.has(c));
 return active.some(c=>c.startsWith("ia_dev_studio_"))?"studio":active.some(c=>c.startsWith("ia_dev_pro_"))?"pro":active.some(c=>c.startsWith("ia_dev_solo_"))?"solo":null;
}
async function entitlement(ownerId:number,_role:string):Promise<Tier>{
 // Session token may predate a role change; verify current identity, not JWT role.
 const [account]=await db.select({role:users.role,status:users.status}).from(users).where(eq(users.id,ownerId)).limit(1);
 if(!account||account.status!=="active")return null;
 const role=account.role;
 if(role==="super_admin")return "direction";
 const rows=await db.select({code:subscriptions.planCode}).from(subscriptions).where(and(eq(subscriptions.userId,ownerId),eq(subscriptions.category,"ia_abonnement"),eq(subscriptions.status,"active"),gt(subscriptions.currentPeriodEnd,new Date())));
 // Do not promote a paid Solo owner because an unrelated unpaid Studio row exists.
 const verified:string[]=[];
 for(const code of new Set(rows.map(r=>r.code))){
  if(planTier([code],role)&&(await accesDeveloppeur(ownerId,code)).disponible)verified.push(code);
 }
 return planTier(verified,role);
}
async function requirePlan(ownerId:number,role:string){
 const tier=await entitlement(ownerId,role);
 if(!tier)throw new TRPCError({code:"FORBIDDEN",message:"Un forfait développeur IA payé, actif et disposant de crédits est requis pour relier ce dépôt."});
 return tier;
}
function configuration(){
 const config=githubConfig(),key=cleMaitre();
 if(!config||!key)throw notReady();
 return {config,key};
}
async function stillPending(who:{ownerId:number;sessionHash:string;role:string},stateHash:string){
 if(!await entitlement(who.ownerId,who.role))return false;
 const [r]=await db.select({owner:attempts.ownerId}).from(attempts).where(and(eq(attempts.ownerId,who.ownerId),eq(attempts.sessionHash,who.sessionHash),eq(attempts.stateHash,stateHash),eq(attempts.claimed,true),gt(attempts.expiresAt,new Date()))).limit(1);
 return !!r;
}
async function stillConnected(who:{ownerId:number;role:string},grantId:string,ci=false,selectedRepository?:string){
 const tier=await entitlement(who.ownerId,who.role);
 if(!tier||(ci&&tier==="solo"))return false;
 const [r]=await db.select({owner:connections.ownerId}).from(connections).where(and(eq(connections.ownerId,who.ownerId),eq(connections.grantId,grantId),gt(connections.expiresAt,new Date()),selectedRepository===undefined?undefined:eq(connections.selectedRepository,selectedRepository))).limit(1);
 return !!r;
}
const providerAudit=(ownerId:number,action:string,extra:Record<string,unknown>={})=>logAction(ownerId,"developer_consent."+action,"developer_connector",null,{provider:"github",...extra});
export const developerConsentRouter=router({
 status:protectedProcedure.query(async ({ctx})=>{
  const who=session(ctx),tier=await entitlement(who.ownerId,who.role);
  const config=githubConfig(),configured=!!config&&!!cleMaitre();
  const [record]=await db.select({githubLogin:connections.githubLogin,expiresAt:connections.expiresAt,selectedRepository:connections.selectedRepository}).from(connections).where(eq(connections.ownerId,who.ownerId)).limit(1);
  const [pending]=await db.select({ready:isNotNull(attempts.code),claimed:attempts.claimed}).from(attempts).where(and(eq(attempts.ownerId,who.ownerId),eq(attempts.sessionHash,who.sessionHash),gt(attempts.expiresAt,new Date()))).limit(1);
  return {tier,configured,portalOrigin:config?new URL(config.callback).origin:null,pending:!!pending,pendingReady:!!pending?.ready&&!pending.claimed,connection:record?{login:record.githubLogin,expiresAt:record.expiresAt,selectedRepository:record.selectedRepository,expired:record.expiresAt<=new Date()}:null};
 }),
 beginGithub:protectedProcedure.mutation(async ({ctx})=>{
  const who=mutationSession(ctx);await requirePlan(who.ownerId,who.role);
  const {config,key}=configuration();
  if(ctx.req.headers.origin!==new URL(config.callback).origin)throw new TRPCError({code:"PRECONDITION_FAILED",message:"Ouvrez le portail officiel indiqué pour poursuivre."});
  const [existing]=await db.select({owner:connections.ownerId}).from(connections).where(eq(connections.ownerId,who.ownerId)).limit(1);
  if(existing)throw new TRPCError({code:"CONFLICT",message:"Déconnectez l’autorisation précédente avant une nouvelle connexion."});
  try{await verifyAppRegistration(config);}catch{throw generic();}
  const state=randomState(),verifier=randomState(),browser=randomState(),expiresAt=new Date(Date.now()+10*60*1000);
  const data={ownerId:who.ownerId,stateHash:sha256(state),sessionHash:who.sessionHash,browserHash:sha256(browser),verifier:chiffrer(key,who.ownerId,verifier),code:null,claimed:false,expiresAt};
  await db.transaction(async tx=>{
   const [owner]=await tx.select({status:users.status}).from(users).where(eq(users.id,who.ownerId)).for("update");
   if(owner?.status!=="active")throw generic();
   const [current]=await tx.select({owner:connections.ownerId}).from(connections).where(eq(connections.ownerId,who.ownerId)).limit(1);
   if(current)throw generic();
   await tx.insert(attempts).values(data).onConflictDoUpdate({target:attempts.ownerId,set:data});
  });
  ctx.res.cookie(COOKIE,browser,{...cookieOptions,maxAge:10*60*1000});
  await providerAudit(who.ownerId,"started");
  return {url:authorizationUrl(config,state,verifier)};
 }),
 finishGithub:protectedProcedure.mutation(async ({ctx})=>{
  const who=mutationSession(ctx);await requirePlan(who.ownerId,who.role);
  const {config,key}=configuration();
  if(ctx.req.headers.origin!==new URL(config.callback).origin)throw generic();
  // One transaction consumes the state atomically; replay cannot exchange twice.
  const [pending]=await db.update(attempts).set({claimed:true}).where(and(eq(attempts.ownerId,who.ownerId),eq(attempts.sessionHash,who.sessionHash),gt(attempts.expiresAt,new Date()),isNotNull(attempts.code),eq(attempts.claimed,false))).returning();
  if(!pending?.code)throw generic();
  let obtained:string|null=null;
  try{
   const allowed=()=>stillPending(who,pending.stateHash);
   await verifyAppRegistration(config,guardedProviderFetch(allowed));
   const r=await exchangeGithub(config,dechiffrer(key,who.ownerId,pending.code),dechiffrer(key,who.ownerId,pending.verifier),guardedProviderFetch(allowed,fetch,false),fetch);
   obtained=r.token;
   const identity=await githubIdentity(config,r.token,guardedProviderFetch(allowed));
   await requirePlan(who.ownerId,who.role);
   await db.transaction(async tx=>{
    const [owner]=await tx.select({status:users.status}).from(users).where(eq(users.id,who.ownerId)).for("update");
    if(owner?.status!=="active")throw generic();
    const [claimed]=await tx.delete(attempts).where(and(eq(attempts.ownerId,who.ownerId),eq(attempts.stateHash,pending.stateHash),eq(attempts.sessionHash,who.sessionHash),eq(attempts.claimed,true),gt(attempts.expiresAt,new Date()))).returning({owner:attempts.ownerId});
    if(!claimed)throw generic();
    const [created]=await tx.insert(connections).values({ownerId:who.ownerId,grantId:randomState(),githubId:identity.id,githubLogin:identity.login,token:chiffrer(key,who.ownerId,r.token),expiresAt:r.expiresAt}).onConflictDoNothing().returning({owner:connections.ownerId});
    if(!created)throw generic();
   });
   obtained=null;
   await providerAudit(who.ownerId,"connected");
   return {connected:true};
  }catch{if(obtained)await revokeGithub(config,obtained);await db.delete(attempts).where(and(eq(attempts.ownerId,who.ownerId),eq(attempts.stateHash,pending.stateHash)));await providerAudit(who.ownerId,"denied");throw generic();}
 }),
 repositories:protectedProcedure.query(async ({ctx})=>{
  const who=session(ctx);await requirePlan(who.ownerId,who.role);
  const {config,key}=configuration();
  const [r]=await db.select().from(connections).where(eq(connections.ownerId,who.ownerId)).limit(1);
  if(!r||r.expiresAt<=new Date())throw generic();
  try{return await repositories(config,dechiffrer(key,who.ownerId,r.token),guardedProviderFetch(()=>stillConnected(who,r.grantId)));}catch{throw generic();}
 }),
 selectRepository:protectedProcedure.input(z.object({repository:z.string().refine(validRepository)})).mutation(async ({ctx,input})=>{
  const who=mutationSession(ctx);await requirePlan(who.ownerId,who.role);
  const {config,key}=configuration();
  const [r]=await db.select().from(connections).where(eq(connections.ownerId,who.ownerId)).limit(1);
  if(!r||r.expiresAt<=new Date())throw generic();
  try{
   if(!(await repositories(config,dechiffrer(key,who.ownerId,r.token),guardedProviderFetch(()=>stillConnected(who,r.grantId)))).includes(input.repository))throw generic();
   // Only one active selected repository in this read-only interface, including Solo.
   const [updated]=await db.update(connections).set({selectedRepository:input.repository}).where(and(eq(connections.ownerId,who.ownerId),eq(connections.grantId,r.grantId),gt(connections.expiresAt,new Date()))).returning({owner:connections.ownerId});
   if(!updated)throw generic();
   await providerAudit(who.ownerId,"repository_selected");
   return {selected:true};
  }catch{throw generic();}
 }),
 workflowRuns:protectedProcedure.query(async ({ctx})=>{
  const who=session(ctx),tier=await requirePlan(who.ownerId,who.role);
  if(tier==="solo")throw new TRPCError({code:"FORBIDDEN",message:"La lecture CI/CD assistée est incluse dans Dev Pro et Studio."});
  const {config,key}=configuration();
  const [r]=await db.select().from(connections).where(eq(connections.ownerId,who.ownerId)).limit(1);
  if(!r||r.expiresAt<=new Date()||!r.selectedRepository)throw generic();
  try{
   const runs=await workflowRuns(config,dechiffrer(key,who.ownerId,r.token),r.selectedRepository,guardedProviderFetch(()=>stillConnected(who,r.grantId,true,r.selectedRepository!)));
   if(!await stillConnected(who,r.grantId,true,r.selectedRepository))throw generic();
   await providerAudit(who.ownerId,"runs_read");
   return {repository:r.selectedRepository,runs};
  }catch{throw generic();}
 }),
 repositorySnapshot:protectedProcedure.input(z.object({repository:z.string().refine(validRepository)})).query(async ({ctx,input})=>{
  const who=session(ctx);await requirePlan(who.ownerId,who.role);
  const {config,key}=configuration();
  const [r]=await db.select().from(connections).where(eq(connections.ownerId,who.ownerId)).limit(1);
  if(!r||r.expiresAt<=new Date()||r.selectedRepository!==input.repository)throw generic();
  try{
   const selected=input.repository;
   const snapshot=await repositorySnapshot(config,dechiffrer(key,who.ownerId,r.token),selected,guardedProviderFetch(()=>stillConnected(who,r.grantId,false,selected)));
   if(!await stillConnected(who,r.grantId,false,selected))throw generic();
   await providerAudit(who.ownerId,"repository_snapshot_read");
   return snapshot;
  }catch{throw generic();}
 }),
 disconnectGithub:protectedProcedure.mutation(async ({ctx})=>{
  const who=mutationSession(ctx);
  // Revocation remains possible if entitlement expired or config was removed.
  const [r]=await db.transaction(async tx=>{
   await tx.delete(attempts).where(eq(attempts.ownerId,who.ownerId));
   return tx.delete(connections).where(eq(connections.ownerId,who.ownerId)).returning();
  });
  const config=githubConfig(),key=cleMaitre();let remoteRevoked=false;
  try{if(r&&config&&key)remoteRevoked=await revokeGithub(config,dechiffrer(key,who.ownerId,r.token));}catch{}
  ctx.res.clearCookie(COOKIE,cookieOptions);
  await providerAudit(who.ownerId,"disconnected",{remoteRevoked});
  return {localDisconnected:true,remoteRevoked};
 }),
});
export const developerConsentCallback=Router();
developerConsentCallback.get("/github/callback",async(req,res)=>{
 res.set({"Cache-Control":"no-store","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex"});
 const config=githubConfig(),key=cleMaitre();
 // No provider exchange and no token in the browser. The callback stores only
 // encrypted short-lived code, then removes all parameters via fixed redirect.
 if(!config||!key)return res.status(503).type("text").send("Connexion indisponible.");
 const state=req.query.state,code=req.query.code,browser=req.cookies?.[COOKIE];
 try{
  if(typeof state!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(state)||typeof browser!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(browser))return res.status(400).type("text").send("Demande de connexion invalide.");
  const match=and(eq(attempts.stateHash,sha256(state)),eq(attempts.browserHash,sha256(browser)),gt(attempts.expiresAt,new Date()),isNull(attempts.code));
  const [row]=await db.select({ownerId:attempts.ownerId}).from(attempts).where(match).limit(1);
  if(!row)return res.status(400).type("text").send("Demande expirée ou déjà utilisée.");
  if(typeof code==="string"&&/^[A-Za-z0-9_-]{1,256}$/.test(code)&&!req.query.error){
   const [captured]=await db.update(attempts).set({code:chiffrer(key,row.ownerId,code)}).where(match).returning({owner:attempts.ownerId});
   if(!captured)return res.status(400).type("text").send("Demande expirée ou déjà utilisée.");
  }else await db.delete(attempts).where(match);
  res.clearCookie(COOKIE,cookieOptions);
  return res.redirect(303,"/intelligence?connecteurs=1");
 }catch{return res.status(400).type("text").send("Autorisation non enregistrée.");}
});
