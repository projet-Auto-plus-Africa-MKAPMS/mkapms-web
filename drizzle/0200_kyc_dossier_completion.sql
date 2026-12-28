ALTER TABLE kyc_profiles ADD COLUMN IF NOT EXISTS profile_type varchar(48);
CREATE TABLE IF NOT EXISTS kyc_dossier_entries (
 id serial PRIMARY KEY,
 profile_id integer NOT NULL REFERENCES kyc_profiles(id) ON DELETE CASCADE,
 actor_id integer,
 kind varchar(24) NOT NULL CHECK(kind IN ('request','submission','completed','decision')),
 message text NOT NULL,
 request_id integer REFERENCES kyc_dossier_entries(id),
 metadata jsonb,
 created_at timestamp NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS kyc_dossier_entries_profile_idx ON kyc_dossier_entries(profile_id,id);
