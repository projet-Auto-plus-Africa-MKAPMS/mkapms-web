import { sql } from "drizzle-orm";

/**
 * The old seed explicitly created one demo fixture. Never publish that exact
 * unchanged row. Match its full observed identity/provenance and blank
 * business fields, not its city or name alone. No rows are mutated. An actual
 * owner correction changes the fingerprint and restores normal eligibility.
 * Sensitive seed contact values are not copied; only normalized SHA-256
 * fingerprints are used. Static SQL, never interpolate visitor input.
 */
const seedOwnerFingerprint = "cf2eb429960f621d353df7c548b84c2cfa636d9913b8cfc1b1e90b234d596932";
const seedPhoneFingerprint = "d68f5402906b1e95491d2926fc69a325a52b470173a3f69a225890b4290eb794";
export const unchangedSeedGarageWhere = `coalesce((
  garages_publics.slug = 'mkapms-garage-paris'
  and garages_publics.name = 'MKA.P-MS Garage Paris'
  and garages_publics.description = 'Garage certifié MKA.P-MS — entretien, réparation, carrosserie.'
  and garages_publics.city = 'Paris'
  and garages_publics.postal_code = '75001'
  and garages_publics.country = 'FR'
  and garages_publics.featured = true
  and garages_publics.rating = 4.8
  and garages_publics.review_count = 128
  and garages_publics.address_line is null
  and garages_publics.logo_url is null
  and garages_publics.cover_url is null
  and garages_publics.email is null
  and garages_publics.website is null
  and garages_publics.hours is null
  and garages_publics.services is null
  and garages_publics.specialites is null
  and garages_publics.latitude is null
  and garages_publics.longitude is null
  and encode(sha256(convert_to(regexp_replace(garages_publics.phone, '[^0-9+]', '', 'g'), 'UTF8')), 'hex') = '${seedPhoneFingerprint}'
  and exists (select 1 from users seed_owner
    where seed_owner.id = garages_publics.owner_id
      and encode(sha256(convert_to(lower(trim(seed_owner.email)), 'UTF8')), 'hex') = '${seedOwnerFingerprint}')
), false)`;
export const publicGarageVisibleWhere = `(garages_publics.status = 'valide' and not ${unchangedSeedGarageWhere})`;
export const publicGarageVisibleSql = sql.raw(publicGarageVisibleWhere);
