ALTER TABLE "controle_technique_centers" ADD COLUMN IF NOT EXISTS "verification_reference" varchar(240);--> statement-breakpoint
ALTER TABLE "controle_technique_centers" ADD COLUMN IF NOT EXISTS "verified_at" timestamp;--> statement-breakpoint
ALTER TABLE "controle_technique_centers" ADD COLUMN IF NOT EXISTS "verified_by" integer;
