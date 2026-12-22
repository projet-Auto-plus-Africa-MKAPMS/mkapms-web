-- La base refusait ce que le code écrit. Uniquement des ajouts : aucune ligne,
-- aucune colonne et aucun statut existants ne sont supprimés ou modifiés.
--
-- 1. Commandes de pièces : le type « parts_order_status » date de la migration
--    0001 et n'a jamais reçu les statuts du code. Une commande payée ne pouvait
--    donc pas quitter le statut « panier » : le client était débité, la commande
--    jamais confirmée.
-- 2. Avis clients : la migration 0107 a créé « reviews_v2 » et « review_requests »
--    sans plusieurs colonnes utilisées par le code. Lire ou déposer un avis
--    échouait (« column reviews_v2.visibility does not exist »).
-- 3. Boutique de pièces : colonnes plus courtes en base que dans le code, un nom
--    de pièce ou de boutique un peu long était refusé.

ALTER TYPE "parts_order_status" ADD VALUE IF NOT EXISTS 'confirme';--> statement-breakpoint
ALTER TYPE "parts_order_status" ADD VALUE IF NOT EXISTS 'preparation';--> statement-breakpoint
ALTER TYPE "parts_order_status" ADD VALUE IF NOT EXISTS 'expedie';--> statement-breakpoint
ALTER TYPE "parts_order_status" ADD VALUE IF NOT EXISTS 'livre';--> statement-breakpoint
ALTER TYPE "parts_order_status" ADD VALUE IF NOT EXISTS 'termine';--> statement-breakpoint
ALTER TYPE "parts_order_status" ADD VALUE IF NOT EXISTS 'annule';--> statement-breakpoint

ALTER TABLE "reviews_v2" ADD COLUMN IF NOT EXISTS "visibility" varchar(12) NOT NULL DEFAULT 'public';--> statement-breakpoint

ALTER TABLE "review_requests" ADD COLUMN IF NOT EXISTS "trigger_reason" varchar(64) NOT NULL DEFAULT 'transaction_terminee';--> statement-breakpoint
ALTER TABLE "review_requests" ADD COLUMN IF NOT EXISTS "reminder_count" integer NOT NULL DEFAULT 0;--> statement-breakpoint
ALTER TABLE "review_requests" ADD COLUMN IF NOT EXISTS "expires_at" timestamp NOT NULL DEFAULT now() + interval '60 days';--> statement-breakpoint
ALTER TABLE "review_requests" ADD COLUMN IF NOT EXISTS "metadata" jsonb DEFAULT '{}';--> statement-breakpoint
ALTER TABLE "review_requests" ALTER COLUMN "status" SET DEFAULT 'pending';--> statement-breakpoint
ALTER TABLE "review_requests" ALTER COLUMN "sent_at" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "review_requests" ALTER COLUMN "sent_at" DROP DEFAULT;--> statement-breakpoint

ALTER TABLE "parts_catalog" ALTER COLUMN "nom" TYPE varchar(255);--> statement-breakpoint
ALTER TABLE "parts_catalog" ALTER COLUMN "categorie" TYPE varchar(128);--> statement-breakpoint
ALTER TABLE "parts_compatibility" ALTER COLUMN "modele" TYPE varchar(128);--> statement-breakpoint
ALTER TABLE "parts_shops" ALTER COLUMN "nom" TYPE varchar(255);--> statement-breakpoint
ALTER TABLE "parts_shops" ALTER COLUMN "ville" TYPE varchar(128);--> statement-breakpoint
ALTER TABLE "parts_shops" ALTER COLUMN "country_code" SET DEFAULT 'FR';--> statement-breakpoint
ALTER TABLE "parts_sites" ALTER COLUMN "type" SET DEFAULT 'entrepot';--> statement-breakpoint

-- Colonne d'origine que le code n'utilise plus : obligatoire et sans valeur par
-- défaut, elle faisait échouer tout nouveau tarif de livraison.
ALTER TABLE "delivery_pricing" ALTER COLUMN "type" DROP NOT NULL;
