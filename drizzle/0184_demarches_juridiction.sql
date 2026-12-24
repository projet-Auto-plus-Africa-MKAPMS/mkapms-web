ALTER TABLE "cg_dossiers" ADD COLUMN IF NOT EXISTS "country_code" varchar(2);--> statement-breakpoint
ALTER TABLE "cg_dossiers" ADD COLUMN IF NOT EXISTS "origin_country_code" varchar(2);--> statement-breakpoint
ALTER TABLE "cg_dossiers" ADD COLUMN IF NOT EXISTS "demarche_code" varchar(64);
