import {and,asc,eq,ne,or} from "drizzle-orm";
import {boolean,index,integer,pgTable,serial,text,timestamp,varchar} from "drizzle-orm/pg-core";
import {TRPCError} from "@trpc/server";
import {db} from "./db.js";
import {supportTickets} from "./schema.js";
export const supportTicketEvents=pgTable("support_ticket_events",{
 id:serial("id").primaryKey(),ticketId:integer("ticket_id").notNull().references(()=>supportTickets.id,{onDelete:"cascade"}),kind:varchar("kind",{length:24}).notNull(),actorId:integer("actor_id"),body:text("body"),status:varchar("status",{length:32}),createdAt:timestamp("created_at",{withTimezone:true}).notNull().defaultNow(),eventTimeKnown:boolean("event_time_known").notNull().default(true),
},t=>[index("support_ticket_events_ticket_idx").on(t.ticketId,t.id)]);
const absent=()=>new TRPCError({code:"NOT_FOUND",message:"Dossier introuvable."});
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
type Ticket=typeof supportTickets.$inferSelect;
type Status="ouvert"|"en_cours"|"resolu"|"ferme";
type Kind="response"|"status"|"internal_note"|"customer_message"|"priority";
async function preserveLegacy(tx:Tx,t:Ticket){
 if(!t.response)return;
 const [recorded]=await tx.select({id:supportTicketEvents.id}).from(supportTicketEvents).where(and(eq(supportTicketEvents.ticketId,t.id),or(eq(supportTicketEvents.kind,"response"),eq(supportTicketEvents.kind,"legacy_response")))).limit(1);
 if(!recorded)await tx.insert(supportTicketEvents).values({ticketId:t.id,kind:"legacy_response",actorId:null,body:t.response,status:null,createdAt:t.respondedAt??new Date(),eventTimeKnown:!!t.respondedAt}).onConflictDoNothing();
}
export async function ticketDetail(id:number,actorId:number,admin:boolean){
 const [t]=await db.select().from(supportTickets).where(and(eq(supportTickets.id,id),admin?undefined:eq(supportTickets.userId,actorId))).limit(1);if(!t)throw absent();
 const events=await db.select().from(supportTicketEvents).where(and(eq(supportTicketEvents.ticketId,id),admin?undefined:and(ne(supportTicketEvents.kind,"internal_note"),ne(supportTicketEvents.kind,"priority")))).orderBy(asc(supportTicketEvents.createdAt),asc(supportTicketEvents.id));
 const latestLegacy=t.response&&!events.some(e=>e.kind==="response"||e.kind==="legacy_response")?{body:t.response,date:t.respondedAt}:null;
 return {ticket:{id:t.id,sujet:t.sujet,message:t.message,status:t.status,priority:t.priority,createdAt:t.createdAt,updatedAt:t.updatedAt,contactNom:admin?t.contactNom:null,contactEmail:admin?t.contactEmail:null,assignedTo:admin?t.assignedTo:null,accountLinked:t.userId!==null},events:events.map(e=>({id:e.id,kind:e.kind,body:e.body,status:e.status,createdAt:e.createdAt,eventTimeKnown:e.eventTimeKnown,actorId:admin?e.actorId:null})),latestLegacy,admin};
}
/** Ticket lock + append-only events. No state/history changes without an authorized action. */
export async function appendTicketEvent(input:{id:number;actorId:number;admin:boolean;kind:Kind;body?:string;status?:Status;priority?:"critique"|"elevee"|"normale"|"faible"}){
 return db.transaction(async tx=>{
  const [t]=await tx.select().from(supportTickets).where(and(eq(supportTickets.id,input.id),input.admin?undefined:eq(supportTickets.userId,input.actorId))).for("update");if(!t)throw absent();
  if(!input.admin&&input.kind!=="customer_message")throw new TRPCError({code:"FORBIDDEN"});
  if(input.kind==="customer_message"&&t.status==="ferme")throw new TRPCError({code:"PRECONDITION_FAILED",message:"Dossier fermé. Ouvrez une nouvelle demande en indiquant sa référence."});
  if(input.kind==="priority"&&input.priority===t.priority||input.kind==="status"&&input.status===t.status)return {ticket:t,changed:false};
  await preserveLegacy(tx,t);
  const now=new Date();const status=input.kind==="customer_message"?"ouvert":input.kind==="internal_note"?undefined:input.status;
  const updated=input.kind==="internal_note"?t:(await tx.update(supportTickets).set({updatedAt:now,...(status?{status}:{}),...(input.kind==="priority"?{priority:input.priority}:{}),...(input.kind==="response"?{response:input.body,respondedAt:now,assignedTo:input.actorId}:{})}).where(eq(supportTickets.id,t.id)).returning())[0];
  await tx.insert(supportTicketEvents).values({ticketId:t.id,kind:input.kind,actorId:input.actorId,body:input.kind==="priority"?input.priority??null:input.body??null,status:status??null,createdAt:now});
  return {ticket:updated,changed:true};
 });
}
