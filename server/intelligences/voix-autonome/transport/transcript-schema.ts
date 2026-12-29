import { sql } from "drizzle-orm";
import {check,index,integer,pgTable,text,timestamp,uniqueIndex,uuid,varchar} from "drizzle-orm/pg-core";
import { users } from "../../../schema.js";
import { inSessions } from "../../schema.js";
/** Inactive separate history. Owner or session deletion cascades only these
 * rows, not financial reservation history. No raw audio, secret or PDG data. */
export const inVoiceChatBindings=pgTable("in_voice_chat_bindings",{
 reservationId:uuid("reservation_id").primaryKey(),
 accountId:integer("account_id").notNull().references(()=>users.id,{onDelete:"cascade"}),
 conversationId:integer("conversation_id").notNull().references(()=>inSessions.id,{onDelete:"cascade"}),
 authSessionVersion:integer("auth_session_version").notNull(),
 originLease:uuid("origin_lease").notNull(),
 grantId:varchar("grant_id",{length:100}).notNull(),
 noticeVersion:varchar("notice_version",{length:80}).notNull(),
 surface:varchar("surface",{length:32}).notNull(),
 scope:varchar("scope",{length:16}).notNull(),
 consentAt:timestamp("consent_at",{withTimezone:true}).notNull().default(sql`clock_timestamp()`),
 revokedAt:timestamp("revoked_at",{withTimezone:true}),
 duplexAttachedAt:timestamp("duplex_attached_at",{withTimezone:true}),
 admittedGeneration:integer("admitted_generation").notNull().default(0),
 createdAt:timestamp("created_at",{withTimezone:true}).notNull().default(sql`clock_timestamp()`),
},t=>[
 index("in_voice_chat_bindings_owner_thread_idx").on(t.accountId,t.conversationId),
 index("in_voice_chat_bindings_thread_idx").on(t.conversationId),
 check("in_voice_chat_bindings_auth_session_version_check",sql`${t.authSessionVersion}>=0`),
 check("in_voice_chat_bindings_notice_version_check",sql`${t.noticeVersion} ~ '^[A-Za-z0-9._-]{1,80}$'`),
 check("in_voice_chat_bindings_surface_check",sql`${t.surface}='standalone-personal-chat'`),
 check("in_voice_chat_bindings_scope_check",sql`${t.scope}='general'`),
 check("in_voice_chat_bindings_admitted_generation_check",sql`${t.admittedGeneration} BETWEEN 0 AND 200`),
 check("in_voice_chat_bindings_duplex_attached_generation_check",sql`${t.duplexAttachedAt} IS NOT NULL OR ${t.admittedGeneration}=0`),
 check("in_voice_chat_bindings_revoked_at_check",sql`${t.revokedAt} IS NULL OR ${t.revokedAt} >= ${t.consentAt}`),
]);
export const inVoiceChatTurns=pgTable("in_voice_chat_turns",{
 id:uuid("id").primaryKey(),
 reservationId:uuid("reservation_id").notNull().references(()=>inVoiceChatBindings.reservationId,{onDelete:"cascade"}),
 turnId:uuid("turn_id").notNull(),
 ordinal:integer("ordinal").notNull(),
 generation:integer("generation").notNull(),
 userText:text("user_text").notNull(),
 assistantText:text("assistant_text").notNull(),
 finalProofHash:varchar("final_proof_hash",{length:64}).notNull(),
 createdAt:timestamp("created_at",{withTimezone:true,precision:3}).notNull().default(sql`clock_timestamp()`),
},t=>[
 uniqueIndex("in_voice_chat_turns_reservation_id_turn_id_key").on(t.reservationId,t.turnId),
 uniqueIndex("in_voice_chat_turns_reservation_id_ordinal_key").on(t.reservationId,t.ordinal),
 uniqueIndex("in_voice_chat_turns_reservation_id_generation_key").on(t.reservationId,t.generation),
 uniqueIndex("in_voice_chat_turns_reservation_id_final_proof_hash_key").on(t.reservationId,t.finalProofHash),
 index("in_voice_chat_turns_history_idx").on(t.reservationId,t.createdAt,t.id),
 check("in_voice_chat_turns_ordinal_check",sql`${t.ordinal} BETWEEN 1 AND 200`),
 check("in_voice_chat_turns_generation_check",sql`${t.generation} BETWEEN 1 AND 200`),
 check("in_voice_chat_turns_user_text_check",sql`length(${t.userText}) BETWEEN 1 AND 12000 AND length(btrim(${t.userText}))>0`),
 check("in_voice_chat_turns_assistant_text_check",sql`length(${t.assistantText}) BETWEEN 1 AND 12000 AND length(btrim(${t.assistantText}))>0`),
 check("in_voice_chat_turns_final_proof_hash_check",sql`${t.finalProofHash} ~ '^[0-9a-f]{64}$'`),
]);
