-- Nouvelle lignée, sans copie ni modification des logs historiques.
CREATE TABLE IF NOT EXISTS "smart_search_metrics" (
  "id" bigserial PRIMARY KEY,
  "origin" varchar(24) NOT NULL CHECK ("origin" IN ('annonces_list', 'client_declared')),
  "query" varchar(64),
  "categories" varchar(64)[] NOT NULL,
  "intent" varchar(12) CHECK ("intent" IN ('vente', 'location')),
  "seller_type" varchar(24) CHECK ("seller_type" IN ('officielle', 'professionnelle', 'particulier')),
  "family" varchar(12) CHECK ("family" IN ('auto', 'moto', 'engin')),
  "free_text" boolean NOT NULL,
  "additional_criteria" boolean NOT NULL,
  "pays" varchar(2) CHECK ("pays" ~ '^[A-Z]{2}$'),
  "result_count" integer NOT NULL CHECK ("result_count" >= 0),
  "has_results" boolean NOT NULL CHECK ("has_results" = ("result_count" > 0)),
  "created_at" timestamp NOT NULL DEFAULT now(),
  CHECK ("query" IS NULL OR (cardinality("categories") = 1 AND "query" = ANY("categories") AND NOT "free_text" AND NOT "additional_criteria"))
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "smart_search_metrics_origin_date" ON "smart_search_metrics" ("origin", "created_at");
