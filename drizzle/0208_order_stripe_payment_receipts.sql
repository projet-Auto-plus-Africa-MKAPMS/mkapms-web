-- Source evidence for future exact signed vehicle-on-order settlements.
-- Historical records are not backfilled and this does not promote engines.
CREATE TABLE IF NOT EXISTS order_stripe_payment_receipts (
  id bigserial PRIMARY KEY,
  kind varchar(48) NOT NULL,
  order_item_id integer NOT NULL,
  payment_id bigint NOT NULL,
  user_id integer NOT NULL,
  stripe_session_id varchar(256) NOT NULL,
  stripe_intent_id varchar(256) NOT NULL,
  stripe_event_id varchar(256) NOT NULL,
  event_created bigint NOT NULL,
  amount_minor bigint NOT NULL,
  currency varchar(3) NOT NULL,
  live_mode boolean NOT NULL,
  is_review_account boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT order_stripe_payment_kind_check CHECK (kind IN ('vehicule_sur_commande_acompte','vehicule_sur_commande_solde')),
  CONSTRAINT order_stripe_payment_positive_check CHECK (order_item_id > 0 AND payment_id > 0 AND user_id > 0 AND event_created > 0 AND amount_minor > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS order_stripe_payment_event_unique ON order_stripe_payment_receipts (stripe_event_id);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS order_stripe_payment_local_unique ON order_stripe_payment_receipts (payment_id);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS order_stripe_payment_session_unique ON order_stripe_payment_receipts (stripe_session_id);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS order_stripe_payment_intent_unique ON order_stripe_payment_receipts (stripe_intent_id);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS order_stripe_payment_order_kind_unique ON order_stripe_payment_receipts (order_item_id,kind);
