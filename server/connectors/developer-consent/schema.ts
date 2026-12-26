import {pgTable,integer,text,varchar,jsonb,timestamp,boolean} from "drizzle-orm/pg-core";
import {users} from "../../schema.js";
import type {ContenuChiffre} from "../../intelligences/coffre.js";
export const developerConsentAttempts=pgTable("developer_consent_attempts",{
 ownerId:integer("owner_id").primaryKey().references(()=>users.id,{onDelete:"cascade"}),
 stateHash:varchar("state_hash",{length:64}).notNull().unique(),
 sessionHash:varchar("session_hash",{length:64}).notNull(),
 browserHash:varchar("browser_hash",{length:64}).notNull(),
 verifier:jsonb("verifier").$type<ContenuChiffre>().notNull(),
 code:jsonb("code").$type<ContenuChiffre>(),
 claimed:boolean("claimed").notNull().default(false),
 expiresAt:timestamp("expires_at",{withTimezone:true}).notNull(),
});
export const developerGithubConnections=pgTable("developer_github_connections",{
 ownerId:integer("owner_id").primaryKey().references(()=>users.id,{onDelete:"cascade"}),
 grantId:varchar("grant_id",{length:64}).notNull(),
 githubId:text("github_id").notNull(),
 githubLogin:varchar("github_login",{length:100}).notNull(),
 token:jsonb("token").$type<ContenuChiffre>().notNull(),
 expiresAt:timestamp("expires_at",{withTimezone:true}).notNull(),
 selectedRepository:text("selected_repository"),
});
