CREATE TABLE IF NOT EXISTS partner_application_entries (
 id serial PRIMARY KEY,
 application_id integer NOT NULL REFERENCES partner_applications(id) ON DELETE CASCADE,
 actor_id integer, -- détaché lors de la suppression du compte auteur; les événements sont conservés
 kind varchar(24) NOT NULL CHECK (kind IN ('internal_note','operational','response','request','candidate_message','correction')),
 body text NOT NULL,
 fields jsonb NOT NULL DEFAULT '[]'::jsonb,
 request_id integer REFERENCES partner_application_entries(id),
 before_snapshot jsonb,
 after_snapshot jsonb,
 created_at timestamp NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS partner_application_entries_application_idx ON partner_application_entries(application_id,id);
CREATE UNIQUE INDEX IF NOT EXISTS partner_application_entries_one_correction_idx ON partner_application_entries(request_id) WHERE kind='correction';
