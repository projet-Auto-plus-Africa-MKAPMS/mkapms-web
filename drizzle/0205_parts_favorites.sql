-- Separate private bookmarks for parts catalog IDs. Vehicle favourites unchanged.
CREATE TABLE IF NOT EXISTS parts_favorites (
  id serial PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  catalog_id integer NOT NULL REFERENCES parts_catalog(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS parts_favorites_user_catalog_uidx
  ON parts_favorites(user_id, catalog_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS parts_favorites_catalog_idx ON parts_favorites(catalog_id);
