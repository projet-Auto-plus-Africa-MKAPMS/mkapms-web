-- Enrichissement additif de l’annuaire externe. Aucune inscription publiée automatiquement.
ALTER TABLE accountant_profiles ADD COLUMN IF NOT EXISTS services jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE accountant_profiles ADD COLUMN IF NOT EXISTS professional_registration varchar(240);
ALTER TABLE accountant_profiles ADD COLUMN IF NOT EXISTS review_requested boolean NOT NULL DEFAULT false;
ALTER TABLE accountant_profiles ADD COLUMN IF NOT EXISTS profile_kind varchar(16);
