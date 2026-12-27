CREATE TABLE IF NOT EXISTS "parts_guest_orders" (
 "order_id" integer PRIMARY KEY REFERENCES "parts_orders"("id"),
 "technical_buyer_id" integer NOT NULL REFERENCES "users"("id"),
 "payment_id" bigint NOT NULL REFERENCES "payments"("id"),
 "attempt_hash" varchar(64) NOT NULL UNIQUE,
 "request_hash" varchar(64) NOT NULL,
 "contact_email" varchar(254),
 "allocations" jsonb NOT NULL,
 "state" varchar(24) NOT NULL DEFAULT 'pending' CHECK ("state" IN ('pending','paid','expired','claimed')),
 "expires_at" timestamptz NOT NULL,
 "claim_hash" varchar(64),
 "claim_expires_at" timestamptz,
 "claimed_user_id" integer,
 "email_state" varchar(16) NOT NULL DEFAULT 'not_sent',
 "created_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "parts_guest_payment_unique" ON "parts_guest_orders" ("payment_id");
