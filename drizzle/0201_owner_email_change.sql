CREATE TABLE IF NOT EXISTS "identity_email_changes" (
  "id" varchar(48) PRIMARY KEY NOT NULL,
  "legacy_user_id" integer NOT NULL,
  "old_email_mac" varchar(64) NOT NULL,
  "new_email_mac" varchar(64) NOT NULL,
  "password_mac" varchar(64) NOT NULL,
  "old_code_mac" varchar(64) NOT NULL,
  "new_code_mac" varchar(64) NOT NULL,
  "auth_session_version" integer NOT NULL,
  "attempts" integer DEFAULT 0 NOT NULL,
  "delivered_at" timestamptz,
  "expires_at" timestamptz NOT NULL,
  "used_at" timestamptz,
  "revoked_at" timestamptz,
  "created_at" timestamptz DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "identity_email_changes_owner_created_idx" ON "identity_email_changes" ("legacy_user_id", "created_at");
