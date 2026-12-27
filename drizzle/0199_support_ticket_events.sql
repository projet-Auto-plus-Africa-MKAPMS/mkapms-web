-- Additive, no reconstructed history. The current legacy response is preserved lazily before first new event.
CREATE TABLE IF NOT EXISTS support_ticket_events (
 id serial PRIMARY KEY,
 ticket_id integer NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
 kind varchar(24) NOT NULL,
 actor_id integer,
 body text,
 status varchar(32),
 created_at timestamp WITH TIME ZONE DEFAULT NOW() NOT NULL,
 event_time_known boolean NOT NULL DEFAULT true,
 CONSTRAINT support_ticket_events_kind_check CHECK (kind IN ('legacy_response','response','status','internal_note','customer_message','priority'))
);
CREATE INDEX IF NOT EXISTS support_ticket_events_ticket_idx ON support_ticket_events(ticket_id,id);
CREATE UNIQUE INDEX IF NOT EXISTS support_ticket_events_legacy_idx ON support_ticket_events(ticket_id) WHERE kind='legacy_response';
