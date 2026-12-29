-- Inactive standalone voice history. New tables ONLY; no alteration, trigger
-- or write to existing in_sessions/in_messages, PDG, provider, or pricing.
-- Reservation identifiers have deliberately no FK to accounting retention:
-- verified history survives accounting archival; owner/session deletion cascades.
CREATE TABLE IF NOT EXISTS in_voice_chat_bindings (
  reservation_id uuid PRIMARY KEY,
  account_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  conversation_id integer NOT NULL REFERENCES in_sessions(id) ON DELETE CASCADE,
  auth_session_version integer NOT NULL CHECK (auth_session_version >= 0),
  origin_lease uuid NOT NULL,
  grant_id varchar(100) NOT NULL,
  notice_version varchar(80) NOT NULL CHECK (notice_version ~ '^[A-Za-z0-9._-]{1,80}$'),
  surface varchar(32) NOT NULL CHECK (surface = 'standalone-personal-chat'),
  scope varchar(16) NOT NULL CHECK (scope = 'general'),
  consent_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  revoked_at timestamptz,
  duplex_attached_at timestamptz,
  admitted_generation integer NOT NULL DEFAULT 0 CHECK (admitted_generation BETWEEN 0 AND 200),
  CONSTRAINT in_voice_chat_bindings_duplex_attached_generation_check CHECK (duplex_attached_at IS NOT NULL OR admitted_generation = 0),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK (revoked_at IS NULL OR revoked_at >= consent_at)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS in_voice_chat_bindings_owner_thread_idx ON in_voice_chat_bindings(account_id,conversation_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS in_voice_chat_bindings_thread_idx ON in_voice_chat_bindings(conversation_id);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS in_voice_chat_turns (
  id uuid PRIMARY KEY,
  reservation_id uuid NOT NULL REFERENCES in_voice_chat_bindings(reservation_id) ON DELETE CASCADE,
  turn_id uuid NOT NULL,
  ordinal integer NOT NULL CHECK (ordinal BETWEEN 1 AND 200),
  generation integer NOT NULL CHECK (generation BETWEEN 1 AND 200),
  user_text text NOT NULL CHECK (length(user_text) BETWEEN 1 AND 12000 AND length(btrim(user_text)) > 0),
  assistant_text text NOT NULL CHECK (length(assistant_text) BETWEEN 1 AND 12000 AND length(btrim(assistant_text)) > 0),
  final_proof_hash varchar(64) NOT NULL CHECK (final_proof_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz(3) NOT NULL DEFAULT clock_timestamp(),
  UNIQUE(reservation_id,turn_id),
  UNIQUE(reservation_id,ordinal),
  UNIQUE(reservation_id,generation),
  UNIQUE(reservation_id,final_proof_hash)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS in_voice_chat_turns_history_idx ON in_voice_chat_turns(reservation_id,created_at,id);
