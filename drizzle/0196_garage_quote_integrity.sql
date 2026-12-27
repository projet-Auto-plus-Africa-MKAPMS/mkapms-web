-- Additif : aucune réattribution ou validation des devis historiques.
ALTER TABLE devis_garage_requests ADD COLUMN IF NOT EXISTS garage_id integer;
--> statement-breakpoint
ALTER TABLE devis_garage_requests ADD COLUMN IF NOT EXISTS offer_version integer NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE devis_garage_requests ADD COLUMN IF NOT EXISTS offer_snapshot jsonb;
--> statement-breakpoint
ALTER TABLE devis_garage_requests ADD COLUMN IF NOT EXISTS accepted_at timestamptz;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS devis_garage_requests_garage_idx ON devis_garage_requests(garage_id, status);
--> statement-breakpoint
ALTER TABLE devis_garage_requests ADD COLUMN IF NOT EXISTS requested_services jsonb;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS garage_service_tariffs (
 id serial PRIMARY KEY,garage_id integer NOT NULL,service_key varchar(200) NOT NULL,mode varchar(12) NOT NULL CHECK(mode IN ('forfait','horaire')),amount_ht numeric(12,2) NOT NULL CHECK(amount_ht>0),minutes integer CHECK(minutes>0),currency varchar(4) NOT NULL,scope_note text NOT NULL,source_note text NOT NULL,active boolean NOT NULL DEFAULT true,updated_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS garage_service_tariff_key_idx ON garage_service_tariffs(garage_id,service_key);
