import { sql, type SQLWrapper } from "drizzle-orm";

/** Expression commune du moteur de proximité. Les coordonnées de référence
 * sont toujours paramétrées. Le clamp protège l'acos des arrondis flottants. */
export function distanceKmSql(latitude:SQLWrapper, longitude:SQLWrapper, position:{latitude:number;longitude:number}) {
  return sql`(6371 * acos(least(1::float8, greatest(-1::float8,
    cos(radians(${position.latitude}::float8)) * cos(radians(${latitude}::float8))
    * cos(radians(${longitude}::float8)-radians(${position.longitude}::float8))
    + sin(radians(${position.latitude}::float8)) * sin(radians(${latitude}::float8))
  ))))`;
}
