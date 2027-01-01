-- Transporteur déclaré par le vendeur pour le suivi de la commande, jamais inventé.
ALTER TABLE parts_orders ADD COLUMN IF NOT EXISTS transporteur varchar(100);
--> statement-breakpoint
-- Durable deduplication for authenticated order payment notices (new checkout attempts only).
CREATE TABLE IF NOT EXISTS order_checkout_reminders (
  buyer_id integer NOT NULL,
  payment_kind varchar(48) NOT NULL,
  target_id integer NOT NULL,
  stage varchar(32) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(buyer_id,payment_kind,target_id,stage)
);
