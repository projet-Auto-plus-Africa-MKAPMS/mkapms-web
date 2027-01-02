-- Provenance immuable du traitement futur ; aucun historique inventé.
ALTER TABLE logistics_webhook_log ADD COLUMN IF NOT EXISTS carrier_connection_id integer;
--> statement-breakpoint
ALTER TABLE logistics_webhook_log ADD COLUMN IF NOT EXISTS connection_environment varchar(16);
--> statement-breakpoint
ALTER TABLE logistics_webhook_log ADD COLUMN IF NOT EXISTS tracking_event_id bigint;
--> statement-breakpoint
ALTER TABLE logistics_webhook_log ADD COLUMN IF NOT EXISTS leg_connection_bound boolean;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS logistics_webhook_tracking_event_unique ON logistics_webhook_log (tracking_event_id) WHERE tracking_event_id IS NOT NULL;
