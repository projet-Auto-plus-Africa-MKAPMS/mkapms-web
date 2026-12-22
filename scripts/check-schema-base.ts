/**
 * Vérifie que la base obtenue par les migrations accepte ce que le code écrit.
 *
 *   npm run db:migrate && npm run check:schema-base   # DATABASE_URL = base jetable
 *
 * `check:migrations` contrôle l'ordre des migrations, pas leur contenu : une table
 * recréée avec « IF NOT EXISTS » ou un statut ajouté seulement dans le code passe tous
 * les contrôles et échoue en production. C'est ce qui bloquait les commandes de pièces
 * payées (statut « confirme » refusé) et tous les avis clients (colonne « visibility »
 * absente) avant la migration 0180.
 */
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join } from "node:path";
import { is, SQL } from "drizzle-orm";
import { getTableConfig, PgTable } from "drizzle-orm/pg-core";
import { pool } from "../server/db.js";

const SERVEUR = fileURLToPath(new URL("../server", import.meta.url));

interface ColonneBase {
  cle: string;
  obligatoire: boolean;
  longueur: number | null;
  defaut: string | null;
  valeurs: string[] | null;
}

/** Toutes les tables du code : server/schema.ts n'en réexporte qu'une partie, chaque moteur isolé garde les siennes. */
async function tablesDuCode(): Promise<PgTable[]> {
  const fichiers = readdirSync(SERVEUR, { recursive: true, encoding: "utf8" })
    .filter((f) => f.endsWith(".ts") && !f.includes("__tests__"))
    .map((f) => join(SERVEUR, f))
    .filter((f) => readFileSync(f, "utf8").includes("pgTable("));
  const modules = await Promise.all(fichiers.map((f) => import(pathToFileURL(f).href) as Promise<object>));
  return modules.flatMap((m) => Object.values(m)).filter((v): v is PgTable => is(v, PgTable));
}

/** « 'pending'::character varying » → « pending ». */
function valeurSimple(defaut: string | null): string | null {
  return defaut === null ? null : defaut.replace(/::[\w\s".()]+(\[\])?$/, "").replace(/^'([\s\S]*)'$/, "$1");
}

async function main() {
  const { rows } = await pool.query<ColonneBase>(`
    SELECT c.table_name || '.' || c.column_name AS cle,
           c.is_nullable = 'NO' AS obligatoire,
           c.character_maximum_length AS longueur,
           c.column_default AS defaut,
           (SELECT array_agg(e.enumlabel::text) FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid WHERE t.typname = c.udt_name) AS valeurs
    FROM information_schema.columns c
    WHERE c.table_schema = 'public'`);
  const base = new Map(rows.map((r) => [r.cle, r]));
  const ecarts: string[] = [];
  const tables = new Set<string>();

  for (const table of await tablesDuCode()) {
    const { name, columns, schema: espace } = getTableConfig(table);
    if (tables.has(name) || (espace && espace !== "public")) continue;
    tables.add(name);

    const connues = new Set(columns.map((c) => `${name}.${c.name}`));
    for (const [cle, colonne] of base) {
      if (cle.startsWith(`${name}.`) && !connues.has(cle) && colonne.obligatoire && colonne.defaut === null) {
        ecarts.push(`${cle} : obligatoire en base, inconnue du code. Toute création de ligne échoue.`);
      }
    }

    for (const colonne of columns) {
      const cle = `${name}.${colonne.name}`;
      const b = base.get(cle);
      if (!b) {
        ecarts.push(`${cle} : absente en base.`);
        continue;
      }
      if (b.obligatoire && !colonne.notNull && b.defaut === null) {
        ecarts.push(`${cle} : obligatoire en base, facultative dans le code.`);
      }
      const refusees = b.valeurs ? (colonne.enumValues ?? []).filter((v) => !b.valeurs!.includes(v)) : [];
      if (refusees.length > 0) {
        ecarts.push(`${cle} : valeurs refusées par la base : ${refusees.join(", ")}.`);
      }
      const longueur = Number(colonne.getSQLType().match(/^varchar\((\d+)\)$/)?.[1] ?? 0);
      if (b.longueur !== null && longueur > b.longueur) {
        ecarts.push(`${cle} : ${longueur} caractères dans le code, ${b.longueur} en base.`);
      }
      // Une valeur par défaut fixe du code est appliquée par la base : si elle diffère,
      // la ligne naît dans un état que le code ne cherche pas.
      const attendu = colonne.default;
      if (attendu != null && !(attendu instanceof SQL)) {
        const voulu = typeof attendu === "object" ? JSON.stringify(attendu) : String(attendu);
        const reel = valeurSimple(b.defaut);
        if (reel !== voulu && !(reel !== null && Number(reel) === Number(voulu))) {
          ecarts.push(`${cle} : valeur par défaut « ${voulu} » dans le code, « ${reel ?? "aucune"} » en base.`);
        }
      }
    }
  }
  await pool.end();

  if (ecarts.length > 0) {
    console.error(`[check:schema-base] ${ecarts.length} écart(s) entre le code et la base :`);
    for (const ecart of ecarts) console.error(`  - ${ecart}`);
    process.exit(1);
  }
  console.log(`[check:schema-base] ${tables.size} tables : la base accepte ce que le code écrit.`);
}

main().catch((err) => {
  console.error("[check:schema-base] échec:", err);
  process.exit(1);
});
