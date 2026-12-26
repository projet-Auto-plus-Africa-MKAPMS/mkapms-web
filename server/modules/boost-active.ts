import { sql } from "drizzle-orm";
import { annonces } from "../schema.js";
/** Same strict rule as shared/isBoostActive, evaluated in the DB before filtering/pagination. */
export const boostActiveSql = sql<boolean>`(coalesce(${annonces.boosted}, false) AND coalesce(${annonces.boostedUntil} > now(), false))`;
