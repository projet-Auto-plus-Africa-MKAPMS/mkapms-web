-- Les lignes v3 antérieures restent à leur place, sans qualification rétroactive.
ALTER TABLE "smart_search_metrics" ADD COLUMN IF NOT EXISTS "qualified_search" boolean NOT NULL DEFAULT false;
