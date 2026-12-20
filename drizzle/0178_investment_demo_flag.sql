-- Marque un contrat d'investissement comme démonstration (compte de revue
-- Google Play uniquement), jamais un droit économique réel. N'affecte aucune
-- ligne existante (défaut false). Une ligne de démo est toujours créée avec
-- exclusive=false par server/investment/router.ts::attacherProfilDemo, donc
-- ownership.ts (qui ne regarde que exclusive=true) ne peut jamais l'utiliser
-- pour une attribution de revenu réelle ni pour bloquer un vrai contrat.

ALTER TABLE "investments" ADD COLUMN IF NOT EXISTS "is_demo" boolean NOT NULL DEFAULT false;
