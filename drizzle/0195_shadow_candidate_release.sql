-- Additive: old runs and settings remain available for history, but an
-- unversioned record cannot be reused as evidence for a new candidate.
ALTER TABLE "in_shadow" ADD COLUMN IF NOT EXISTS "candidate_version" varchar(64);
--> statement-breakpoint
ALTER TABLE "in_shadow" ADD COLUMN IF NOT EXISTS "candidate_epoch" varchar(36);
--> statement-breakpoint
ALTER TABLE "in_shadow_runs" ADD COLUMN IF NOT EXISTS "candidate_version" varchar(64);
--> statement-breakpoint
ALTER TABLE "in_shadow_runs" ADD COLUMN IF NOT EXISTS "candidate_epoch" varchar(36);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "in_shadow_runs_release_idx" ON "in_shadow_runs" ("capacite","candidat","candidate_version","candidate_epoch","created_at");
