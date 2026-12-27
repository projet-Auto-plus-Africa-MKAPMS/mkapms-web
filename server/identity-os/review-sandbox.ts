import { randomBytes } from "node:crypto";
import { and, desc, eq, isNotNull, or, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { db } from "../db.js";
import { users } from "../schema.js";
import { hashPassword } from "../auth.js";
import { logAction } from "../audit.js";
import { reviewMarker, type ReviewScope } from "@shared/review-scope.js";
import { EXAMPLES } from "@shared/review-examples.js";
export { EXAMPLES } from "@shared/review-examples.js";

/** Only create fresh synthetic identities. Never reinterpret an existing customer. */
export async function provisionReviewer(actor:number,scope:ReviewScope,label:string){
 const email=`revue-${scope}-${randomBytes(8).toString("hex")}@mkapms.local`;
 const motDePasse=randomBytes(18).toString("base64url");
 const [u]=await db.insert(users).values({email,name:label,passwordHash:await hashPassword(motDePasse),role:"user",accountType:"particulier",coffreAcces:false,isReviewDemoAccount:scope==="command",reviewScope:scope,emailVerified:true,twoFactorEnabled:false}).returning({id:users.id,email:users.email,createdAt:users.createdAt});
 await logAction(actor,"review_demo.create","user",u.id,{scope});
 return {...u,scope,motDePasse};
}
export async function listReviewers(){
 const rows=await db.select({id:users.id,email:users.email,name:users.name,status:users.status,createdAt:users.createdAt,reviewScope:users.reviewScope,isReviewDemoAccount:users.isReviewDemoAccount}).from(users).where(or(isNotNull(users.reviewScope),eq(users.isReviewDemoAccount,true))).orderBy(desc(users.createdAt));
 return rows.map(({reviewScope,isReviewDemoAccount,...r})=>({...r,scope:reviewMarker({reviewScope,isReviewDemoAccount})}));
}
/** Immutable markers survive revocation. Never suspend or rotate a real account through this path. */
export async function revokeReviewer(actor:number,id:number,commandOnly=false){
 const [row]=await db.select({id:users.id,status:users.status,reviewScope:users.reviewScope,isReviewDemoAccount:users.isReviewDemoAccount}).from(users).where(eq(users.id,id)).limit(1);
 const scope=reviewMarker(row);
 if(!row||!scope||row.status!=="active"||(commandOnly&&scope!=="command"))throw new TRPCError({code:"BAD_REQUEST",message:"Ce compte n'est pas une démonstration active autorisée."});
 const [changed]=await db.update(users).set({status:"suspended",role:"user",accountType:"particulier",coffreAcces:false,authSessionVersion:sql`${users.authSessionVersion}+1`,isReviewDemoAccount:false,reviewScope:row.reviewScope??(scope==="command"?"command":null),updatedAt:new Date()}).where(and(eq(users.id,id),eq(users.status,"active"))).returning({id:users.id});
 if(!changed)throw new TRPCError({code:"CONFLICT",message:"Le compte n'est plus actif."});
 await logAction(actor,"review_demo.revoke","user",id,{scope});return {ok:true as const};
}
export async function rotateReviewer(actor:number,id:number){
 const row=await db.select({id:users.id,email:users.email,status:users.status,reviewScope:users.reviewScope,isReviewDemoAccount:users.isReviewDemoAccount}).from(users).where(eq(users.id,id)).limit(1).then(x=>x[0]);
 const scope=reviewMarker(row);if(!row||row.status!=="active"||!scope||scope==="blocked")throw new TRPCError({code:"BAD_REQUEST",message:"Ce compte n'est pas une démonstration active autorisée."});
 const motDePasse=randomBytes(18).toString("base64url");const passwordHash=await hashPassword(motDePasse);
 const [changed]=await db.update(users).set({passwordHash,authSessionVersion:sql`${users.authSessionVersion}+1`,updatedAt:new Date()}).where(and(eq(users.id,id),eq(users.status,"active"))).returning({id:users.id,email:users.email});
 if(!changed)throw new TRPCError({code:"CONFLICT",message:"Le compte n'est plus actif."});
 await logAction(actor,"review_demo.rotate","user",id,{scope});return {...changed,scope,motDePasse};
}

export function previewReviewer(scope:ReviewScope,action:string){const example=EXAMPLES[scope].find(e=>e.id===action);if(!example)throw new TRPCError({code:"BAD_REQUEST",message:"Cette étape ne fait pas partie de cette démonstration."});return {scope,action,synthetic:true as const,result:example.result};}
