-- Inactive research ledger. Nothing grants access automatically; no credentials or content.
CREATE TABLE IF NOT EXISTS in_web_research_control (
 scope varchar(16) PRIMARY KEY CHECK(scope='standalone'),
 enabled boolean NOT NULL DEFAULT false,
 tariff_version varchar(100), model varchar(100), tariff_until timestamptz,
 input_rate bigint CHECK(input_rate>0), output_rate bigint CHECK(output_rate>0), search_rate bigint CHECK(search_rate>0), extra_rate bigint CHECK(extra_rate>=0),
 input_limit integer CHECK(input_limit>0), output_limit integer CHECK(output_limit BETWEEN 16 AND 1200),
 account_day_count integer CHECK(account_day_count>0), global_day_count integer CHECK(global_day_count>0), concurrent_limit integer CHECK(concurrent_limit>0),
 account_day_micros bigint CHECK(account_day_micros>0), global_day_micros bigint CHECK(global_day_micros>0),
 circuit_reason varchar(32),
 CHECK(NOT enabled OR (tariff_version IS NOT NULL AND model IS NOT NULL AND tariff_until IS NOT NULL AND input_rate IS NOT NULL AND output_rate IS NOT NULL AND search_rate IS NOT NULL AND extra_rate IS NOT NULL AND input_limit IS NOT NULL AND output_limit IS NOT NULL AND account_day_count IS NOT NULL AND global_day_count IS NOT NULL AND concurrent_limit IS NOT NULL AND account_day_micros IS NOT NULL AND global_day_micros IS NOT NULL AND circuit_reason IS NULL))
);
--> statement-breakpoint
INSERT INTO in_web_research_control(scope,enabled) VALUES('standalone',false) ON CONFLICT(scope) DO NOTHING;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS in_web_research_grants (
 grant_id varchar(100) PRIMARY KEY, account_id bigint NOT NULL CHECK(account_id>0), scope varchar(16) NOT NULL CHECK(scope='standalone'),
 profile varchar(24) NOT NULL CHECK(profile IN ('particulier','professionnel','developpeur','marchand','equipe','specialise')),
 period_start timestamptz NOT NULL, period_end timestamptz NOT NULL CHECK(period_end>period_start), enabled boolean NOT NULL DEFAULT false,
 paid_proof_hash varchar(64) NOT NULL CHECK(paid_proof_hash ~ '^[0-9a-f]{64}$'),
 day_count integer NOT NULL CHECK(day_count>0), period_count integer NOT NULL CHECK(period_count>0), day_micros bigint NOT NULL CHECK(day_micros>0), period_micros bigint NOT NULL CHECK(period_micros>0)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS in_web_research_reservations (
 id uuid PRIMARY KEY, account_id bigint NOT NULL CHECK(account_id>0), scope varchar(16) NOT NULL CHECK(scope='standalone'),
 request_id varchar(100) NOT NULL, grant_id varchar(100) NOT NULL REFERENCES in_web_research_grants(grant_id),
 period_start timestamptz NOT NULL, period_end timestamptz NOT NULL, model varchar(100) NOT NULL, tariff_version varchar(100) NOT NULL,
 max_input integer NOT NULL CHECK(max_input>0), max_output integer NOT NULL CHECK(max_output BETWEEN 16 AND 1200),
 input_rate bigint NOT NULL CHECK(input_rate>0), output_rate bigint NOT NULL CHECK(output_rate>0), search_rate bigint NOT NULL CHECK(search_rate>0), extra_rate bigint NOT NULL CHECK(extra_rate>=0),
 reserved_micros bigint NOT NULL CHECK(reserved_micros>0), liability_micros bigint NOT NULL CHECK(liability_micros>=0),
 state varchar(20) NOT NULL CHECK(state IN ('reserved','attempted','awaiting_billing','uncertain','closed')),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(), deadline_at timestamptz NOT NULL, attempted_at timestamptz, recorded_at timestamptz,
 provider_ref varchar(160) CHECK(provider_ref IS NULL OR provider_ref ~ '^resp_[A-Za-z0-9_-]{1,140}$'),
 observed_input integer CHECK(observed_input>=0), observed_output integer CHECK(observed_output>=0), observed_calls integer CHECK(observed_calls>=0),
 observed_micros bigint CHECK(observed_micros>=0), outcome varchar(32),
 billing_proof_hash varchar(64) CHECK(billing_proof_hash IS NULL OR billing_proof_hash ~ '^[0-9a-f]{64}$'),
 final_input integer CHECK(final_input>=0), final_output integer CHECK(final_output>=0), final_calls integer CHECK(final_calls>=0),
 UNIQUE(account_id,scope,request_id), UNIQUE(provider_ref), UNIQUE(billing_proof_hash),
 CHECK(state='reserved' OR state='closed' OR attempted_at IS NOT NULL),
 CHECK(state<>'reserved' OR attempted_at IS NULL),
 CHECK(state='closed' OR liability_micros>=reserved_micros),
 CHECK(state<>'closed' OR (attempted_at IS NULL AND liability_micros=0) OR (billing_proof_hash IS NOT NULL AND provider_ref IS NOT NULL AND final_input IS NOT NULL AND final_output IS NOT NULL AND final_calls IS NOT NULL)),
 CHECK(state<>'awaiting_billing' OR (provider_ref IS NOT NULL AND observed_input IS NOT NULL AND observed_output IS NOT NULL AND observed_calls IS NOT NULL AND observed_micros IS NOT NULL))
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS in_web_research_day ON in_web_research_reservations(scope,created_at);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS in_web_research_account_period ON in_web_research_reservations(account_id,scope,created_at);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS in_web_research_pending ON in_web_research_reservations(state,deadline_at) WHERE state<>'closed';
