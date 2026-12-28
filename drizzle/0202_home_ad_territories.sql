-- Old creatives remain unclassified, never silently worldwide.
ALTER TABLE "banners" ADD COLUMN IF NOT EXISTS "country_targets" jsonb;
--> statement-breakpoint
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='banners_country_targets_array' AND conrelid='banners'::regclass) THEN
   ALTER TABLE "banners" ADD CONSTRAINT "banners_country_targets_array" CHECK ("country_targets" IS NULL OR jsonb_typeof("country_targets") = 'array');
 END IF;
END $$;
