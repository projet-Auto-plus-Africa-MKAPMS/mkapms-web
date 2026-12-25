CREATE TABLE IF NOT EXISTS "pro_service_proposals" (
 "id" bigserial PRIMARY KEY,
 "owner_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
 "fingerprint" varchar(64) NOT NULL,
 "profession_code" varchar(48) NOT NULL,
 "country_code" varchar(2) NOT NULL,
 "title" varchar(120) NOT NULL,
 "description" text NOT NULL,
 "module_codes" jsonb NOT NULL DEFAULT '[]'::jsonb,
 "quote" jsonb NOT NULL,
 "status" varchar(16) NOT NULL DEFAULT 'pending',
 "review_note" text,
 "reviewed_by" integer REFERENCES "users"("id") ON DELETE SET NULL,
 "reviewed_at" timestamp,
 "created_at" timestamp NOT NULL DEFAULT now(),
 CONSTRAINT "pro_service_proposals_status_check" CHECK ("status" IN ('pending','accepted','rejected'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "pro_service_proposals_owner_fingerprint" ON "pro_service_proposals" ("owner_id","fingerprint");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "pro_service_proposals_status_idx" ON "pro_service_proposals" ("status","created_at");
