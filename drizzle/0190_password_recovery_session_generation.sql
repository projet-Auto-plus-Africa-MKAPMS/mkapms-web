-- Additif : les JWT historiques restent valides sur les comptes de génération 0.
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "auth_session_version" integer NOT NULL DEFAULT 0;
--> statement-breakpoint
-- Aucun lien ancien ne reçoit une preuve d'adresse ou de génération fabriquée.
ALTER TABLE "identity_password_resets" ADD COLUMN IF NOT EXISTS "legacy_user_id" integer;
--> statement-breakpoint
ALTER TABLE "identity_password_resets" ADD COLUMN IF NOT EXISTS "email_hash" varchar(64);
--> statement-breakpoint
ALTER TABLE "identity_password_resets" ADD COLUMN IF NOT EXISTS "auth_session_version" integer;
--> statement-breakpoint
ALTER TABLE "identity_password_resets" ADD COLUMN IF NOT EXISTS "revoked_at" timestamptz;
--> statement-breakpoint
ALTER TABLE "identity_password_resets" ADD COLUMN IF NOT EXISTS "revoked_reason" varchar(32);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "identity_password_resets_legacy_pending_idx" ON "identity_password_resets" ("legacy_user_id") WHERE "used_at" IS NULL AND "revoked_at" IS NULL;
