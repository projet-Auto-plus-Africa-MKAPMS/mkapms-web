import { and,desc,eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { VEHICLE_SEARCH_SUBJECT,vehicleSearchMessage,type VehicleOrderSearch } from "../../shared/vehicle-order-search.js";
import { orderPortalCapabilities } from "../../shared/order-portal-access.js";
import { supportTickets,users } from "../schema.js";
import { db } from "../db.js";
import { persistRequestWithReceipt } from "../notification-os/request-receipts.js";

// Same support register, same customer-owned dossier/receipt, same staff queue.
// This does not read or write supplier, inventory, order or payment tables.
export async function submitVehicleSearch(input:VehicleOrderSearch,session:{uid:number;role:string},language?:unknown){
  if(!orderPortalCapabilities(session.role).customer)throw new TRPCError({code:"FORBIDDEN",message:"Cette demande est réservée aux comptes clients."});
  const [owner]=await db.select({name:users.name,email:users.email,status:users.status,isReviewDemoAccount:users.isReviewDemoAccount,reviewScope:users.reviewScope}).from(users).where(eq(users.id,session.uid)).limit(1);
  if(!owner||owner.status!=="active"||owner.isReviewDemoAccount||owner.reviewScope)throw new TRPCError({code:"FORBIDDEN",message:"Compte client actif requis."});
  const {row}=await persistRequestWithReceipt({kind:"support",userId:session.uid,language,fingerprint:{service:"vehicleOrderSearch",...input}},async tx=>{
    const [ticket]=await tx.insert(supportTickets).values({userId:session.uid,contactNom:owner.name.slice(0,128),contactEmail:owner.email,sujet:VEHICLE_SEARCH_SUBJECT,message:vehicleSearchMessage(input),status:"ouvert",priority:"normale"}).returning();
    return ticket;
  },async(tx,id)=>(await tx.select().from(supportTickets).where(and(eq(supportTickets.id,id),eq(supportTickets.userId,session.uid),eq(supportTickets.sujet,VEHICLE_SEARCH_SUBJECT))).limit(1))[0],row=>({reference:`SUP-${row.id}`}));
  return {id:row.id,reference:`SUP-${row.id}`,status:row.status};
}

export async function listVehicleSearches(customerId:number){
  return db.select({id:supportTickets.id,status:supportTickets.status,createdAt:supportTickets.createdAt,updatedAt:supportTickets.updatedAt}).from(supportTickets).where(and(eq(supportTickets.userId,customerId),eq(supportTickets.sujet,VEHICLE_SEARCH_SUBJECT))).orderBy(desc(supportTickets.createdAt));
}
