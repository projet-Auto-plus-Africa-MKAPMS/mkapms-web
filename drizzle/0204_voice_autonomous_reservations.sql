-- Inert server-only voice foundations: no endpoint, provider, pricing or role activation.
-- Only identifiers, bounds and stop evidence. No speech, prompt, transcript or keys.
CREATE TABLE IF NOT EXISTS in_voice_reservations (
  id uuid PRIMARY KEY,
  actor varchar(64) NOT NULL CONSTRAINT in_voice_reservations_actor_check CHECK (actor ~ '^[0-9a-f]{64}$'),
  request_id uuid NOT NULL,
  profile varchar(24) NOT NULL CONSTRAINT in_voice_reservations_profile_check CHECK (profile IN ('customer','professional','developer','automotive','staff','direction')),
  scope varchar(16) NOT NULL CONSTRAINT in_voice_reservations_scope_check CHECK (scope IN ('general','automotive')),
  provider varchar(100) NOT NULL,
  model varchar(100) NOT NULL,
  tariff_version varchar(100) NOT NULL,
  state varchar(16) NOT NULL CONSTRAINT in_voice_reservations_state_check CHECK (state IN ('reserved','opening','active','closing','closed','uncertain')),
  grant_id varchar(100) NOT NULL,
  period_start_at timestamptz NOT NULL,
  reserved_duration_ms integer NOT NULL CONSTRAINT in_voice_reservations_duration_check CHECK (reserved_duration_ms > 0),
  provider_attempted_at timestamptz,
  reserved_micros bigint NOT NULL CONSTRAINT in_voice_reservations_reserved_check CHECK (reserved_micros > 0),
  charged_micros bigint NOT NULL CONSTRAINT in_voice_reservations_charged_check CHECK (charged_micros >= 0),
  provider_ref varchar(160),
  lease uuid,
  deadline_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  stop_reason varchar(24),
  usage_verified boolean NOT NULL DEFAULT false,
  stop_verified boolean NOT NULL DEFAULT false,
  reconciliation_required boolean NOT NULL DEFAULT false,
  next_recovery_at timestamptz,
  CONSTRAINT in_voice_reservations_ref_check CHECK (provider_ref IS NULL OR provider_attempted_at IS NOT NULL),
  CONSTRAINT in_voice_reservations_liability_check CHECK (charged_micros >= reserved_micros OR (state = 'closed' AND usage_verified))
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS in_voice_reservations_day_idx ON in_voice_reservations(created_at);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS in_voice_reservations_actor_idx ON in_voice_reservations(actor,created_at);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS in_voice_reservations_recovery_idx ON in_voice_reservations(deadline_at,next_recovery_at) WHERE state <> 'closed';
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS in_voice_reservations_active_idx ON in_voice_reservations(state,actor) WHERE state <> 'closed';
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS in_voice_reservations_provider_ref_idx ON in_voice_reservations(provider,provider_ref) WHERE provider_ref IS NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS in_voice_reservations_actor_request_idx ON in_voice_reservations(actor,request_id);
