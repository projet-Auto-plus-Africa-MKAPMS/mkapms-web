import { sql, type SQLWrapper } from "drizzle-orm";
import { normaliserComparable } from "@shared/comparable-exact.js";

/** PostgreSQL UTF-8 : normalisation NFD native et paramètres, sans extension.
 * Les accents et espaces sont neutralisés, mais les caractères distinctifs
 * (ex. C-HR et CHR, C3 et C3 Aircross) restent distincts. */
export function comparableExactSql(column: SQLWrapper, value: string) {
  return sql`btrim(regexp_replace(regexp_replace(lower(normalize(${column}, NFD)), ${"[\u0300-\u036f]"}, '', 'g'), '[[:space:]]+', ' ', 'g')) = ${normaliserComparable(value)}`;
}
