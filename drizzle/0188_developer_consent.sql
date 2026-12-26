CREATE TABLE IF NOT EXISTS "developer_consent_attempts" (
 "owner_id" integer PRIMARY KEY NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
 "state_hash" varchar(64) NOT NULL UNIQUE,
 "session_hash" varchar(64) NOT NULL,
 "browser_hash" varchar(64) NOT NULL,
 "verifier" jsonb NOT NULL,
 "code" jsonb,
 "claimed" boolean DEFAULT false NOT NULL,
 "expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "developer_github_connections" (
 "owner_id" integer PRIMARY KEY NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
 "grant_id" varchar(64) NOT NULL,
 "github_id" text NOT NULL,
 "github_login" varchar(100) NOT NULL,
 "token" jsonb NOT NULL,
 "expires_at" timestamp with time zone NOT NULL,
 "selected_repository" text
);
