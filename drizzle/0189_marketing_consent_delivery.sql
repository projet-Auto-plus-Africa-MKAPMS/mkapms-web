ALTER TABLE "newsletter_subscribers" ADD COLUMN IF NOT EXISTS "consent_confirmed_at" timestamptz;
--> statement-breakpoint
ALTER TABLE "newsletter_subscribers" ADD COLUMN IF NOT EXISTS "consent_version" varchar(64);
--> statement-breakpoint
ALTER TABLE "newsletter_subscribers" ADD COLUMN IF NOT EXISTS "consent_purpose" varchar(64);
--> statement-breakpoint
ALTER TABLE "newsletter_subscribers" ADD COLUMN IF NOT EXISTS "audience_role" varchar(24);
--> statement-breakpoint
ALTER TABLE "newsletter_subscribers" ADD COLUMN IF NOT EXISTS "suppressed_at" timestamptz;
--> statement-breakpoint
ALTER TABLE "newsletter_subscribers" ADD COLUMN IF NOT EXISTS "confirmation_hash" varchar(64);
--> statement-breakpoint
ALTER TABLE "newsletter_subscribers" ADD COLUMN IF NOT EXISTS "confirmation_expires_at" timestamptz;
--> statement-breakpoint
ALTER TABLE "newsletter_subscribers" ADD COLUMN IF NOT EXISTS "pending_country" varchar(2);
--> statement-breakpoint
ALTER TABLE "newsletter_subscribers" ADD COLUMN IF NOT EXISTS "pending_language" varchar(8);
--> statement-breakpoint
ALTER TABLE "newsletter_subscribers" ADD COLUMN IF NOT EXISTS "pending_role" varchar(24);
--> statement-breakpoint
ALTER TABLE "newsletter_subscribers" ADD COLUMN IF NOT EXISTS "pending_source" varchar(64);
--> statement-breakpoint
-- Ne pas créer de preuve rétroactive pour les anciens abonnés.
ALTER TABLE "email_campaigns" ADD COLUMN IF NOT EXISTS "total_skipped" integer NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE "email_campaigns" ADD COLUMN IF NOT EXISTS "total_uncertain" integer NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE "email_campaigns" ADD COLUMN IF NOT EXISTS "audience_hash" varchar(64);
--> statement-breakpoint
ALTER TABLE "email_campaigns" ADD COLUMN IF NOT EXISTS "audience_role" varchar(24);
--> statement-breakpoint
ALTER TABLE "email_campaigns" ADD COLUMN IF NOT EXISTS "langue" varchar(8);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "email_campaign_recipients" (
 "id" bigserial PRIMARY KEY,
 "campaign_id" integer NOT NULL REFERENCES "email_campaigns"("id") ON DELETE CASCADE,
 "subscriber_id" bigint REFERENCES "newsletter_subscribers"("id") ON DELETE SET NULL,
 "consent_confirmed_at" timestamptz NOT NULL,
 "status" varchar(16) NOT NULL DEFAULT 'pending',
 "claimed_at" timestamptz,
 "finished_at" timestamptz
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "email_campaign_recipient_unique" ON "email_campaign_recipients" ("campaign_id","subscriber_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "email_campaign_pending_idx" ON "email_campaign_recipients" ("campaign_id","status");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "newsletter_rate_limits" (
 "key" varchar(64) PRIMARY KEY,
 "n" integer NOT NULL DEFAULT 1,
 "expires_at" timestamptz NOT NULL
);
