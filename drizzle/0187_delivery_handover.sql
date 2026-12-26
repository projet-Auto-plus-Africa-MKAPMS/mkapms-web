CREATE TABLE IF NOT EXISTS "delivery_handover_assignments" (
  "id" serial PRIMARY KEY,
  "kind" varchar(16) NOT NULL CHECK ("kind" IN ('parcel','vehicle')),
  "subject_id" integer NOT NULL,
  "owner_id" integer NOT NULL,
  "profile_id" integer NOT NULL REFERENCES "delivery_profiles"("id"),
  "actor_id" integer NOT NULL,
  "assigned_by" integer NOT NULL,
  "qualification_attested_at" timestamptz NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  UNIQUE ("kind", "subject_id"),
  CHECK ("owner_id" <> "actor_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "delivery_handover_codes" (
  "id" serial PRIMARY KEY,
  "assignment_id" integer NOT NULL REFERENCES "delivery_handover_assignments"("id"),
  "phase" varchar(16) NOT NULL CHECK ("phase" IN ('pickup','handover')),
  "digest" varchar(64),
  "issued_at" timestamptz NOT NULL DEFAULT now(),
  "expires_at" timestamptz NOT NULL,
  "attempts" integer NOT NULL DEFAULT 0 CHECK ("attempts" BETWEEN 0 AND 5),
  "revoked_at" timestamptz,
  "consumed_at" timestamptz,
  "consumed_by" integer,
  "method" varchar(16),
  CHECK ("consumed_at" IS NULL OR ("consumed_by" IS NOT NULL AND "digest" IS NULL))
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "delivery_handover_live_code" ON "delivery_handover_codes" ("assignment_id", "phase") WHERE "revoked_at" IS NULL AND "consumed_at" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "delivery_handover_single_proof" ON "delivery_handover_codes" ("assignment_id", "phase") WHERE "consumed_at" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "delivery_handover_actor" ON "delivery_handover_assignments" ("actor_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "delivery_handover_owner" ON "delivery_handover_assignments" ("owner_id");
