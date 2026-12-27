-- Additive reviewer scope. Existing rows are not backfilled, and the original
-- COMMAND flag is still recognized by the session boundary.
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "review_scope" varchar(16);
--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "review_scope_least_privilege" CHECK (
  "review_scope" IS NULL OR (
    "review_scope" IN ('pro','intelligence','investor','command') AND
    "role" = 'user' AND "account_type" = 'particulier' AND "coffre_acces" = false AND
    (NOT "is_review_demo_account" OR "review_scope" = 'command')
  )
);
--> statement-breakpoint
CREATE OR REPLACE FUNCTION prevent_review_scope_reassignment() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  -- A reviewer account may not be reassigned to a normal identity or a different app.
  IF OLD.review_scope IS NOT NULL AND NEW.review_scope IS DISTINCT FROM OLD.review_scope THEN
    RAISE EXCEPTION 'Immutable review scope';
  END IF;
  -- Only old dedicated COMMAND accounts can acquire a marker later, at explicit revocation/deletion.
  IF OLD.review_scope IS NULL AND NEW.review_scope IS NOT NULL AND NOT (
    OLD.is_review_demo_account AND NEW.review_scope = 'command' AND NEW.status IN ('suspended','deleted')
  ) THEN RAISE EXCEPTION 'Review scope can only be set at fresh identity creation'; END IF;
  IF OLD.is_review_demo_account AND NOT NEW.is_review_demo_account AND NEW.review_scope IS NULL THEN
    IF NEW.status NOT IN ('suspended','deleted') THEN RAISE EXCEPTION 'Legacy review marker is immutable'; END IF;
    NEW.review_scope := 'command'; NEW.role := 'user'; NEW.account_type := 'particulier'; NEW.coffre_acces := false;
  END IF;
  IF (OLD.review_scope IS NOT NULL OR OLD.is_review_demo_account OR OLD.email ~ '^revue-command-[a-f0-9]{8}@mkapms[.]local$') AND OLD.status <> 'active' AND NEW.status = 'active' THEN
    RAISE EXCEPTION 'Revoked review identity cannot be reactivated';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER "review_scope_immutable" BEFORE UPDATE OF review_scope,status,is_review_demo_account ON "users" FOR EACH ROW EXECUTE FUNCTION prevent_review_scope_reassignment();
