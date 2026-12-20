-- Marque un compte comme compte de démonstration pour une revue Google Play
-- Console (application COMMAND), jamais un droit d'accès supplémentaire :
-- ce compte reste role="user" (aucun module back-office réel, voir
-- shared/permissions.ts). Le client (client/src/pages/CommandAdminOuDemo.tsx)
-- affiche à la place du vrai back-office un écran statique, sans aucune
-- requête admin.* réelle. N'affecte aucun compte existant (défaut false).

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "is_review_demo_account" boolean NOT NULL DEFAULT false;
