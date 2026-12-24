-- Métadonnées déclarées pour les demandes multi-pays. Les anciens dossiers
-- restent inchangés : null signifie que le pays/la catégorie n'ont pas été précisés.
ALTER TABLE "vehicle_reports" ADD COLUMN IF NOT EXISTS "country_code" varchar(2);--> statement-breakpoint
ALTER TABLE "vehicle_reports" ADD COLUMN IF NOT EXISTS "vehicle_type" varchar(20);
