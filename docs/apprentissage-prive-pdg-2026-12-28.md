# Apprentissage privé : fiabilité et consultation, sans modèle externe

## Cause confirmée dans la version MAIN #818
Le tour d'enseignement était inséré avant le calcul des leçons. La réponse
additionnait ensuite 1 à un nombre qui contenait déjà le nouveau tour. Le badge
et la salutation recomptaient les lignes : une réponse « 34 » pouvait coexister
avec 33 leçons réelles. Le rappel pouvait également citer le tour qu'il venait
d'insérer comme leçon antérieure, et toute répétition augmentait les leçons.
Cette explication ne signifie pas qu'une leçon a été supprimée.

## Correctif et limites
- Les deux tours et leur décompte sont transactionnels et le verrou protège les
  répétitions simultanées. Les répétitions de contenu (casse/espaces) restent
  dans la conversation mais ne gonflent pas le nombre de leçons. Les anciennes
  lignes ne sont pas modifiées ni dédoublonnées rétroactivement.
- La consultation paginée et la recherche du texte des leçons, réservées au
  rôle Super Admin, montrent l'identifiant et la date issus de la base réelle.
  Les lectures frontales sensibles sont liées à la session et ne réutilisent
  pas le cache partagé. Les erreurs ne sont plus présentées comme mémoire vide.
- Une règle enregistrée est une source du Fondateur et ne prouve pas une
  implémentation. Ce chemin utilise exclusivement le code déterministe et
  PostgreSQL de MAIN, sans appeler un fournisseur de modèle.
- Les autres espaces déjà séparés restent distincts : `in_memoire_utilisateur`
  (compte individuel, écriture explicite), mémoire d'entreprise et projets
  du Centre AL-HUDHUD, connaissances externes et apprentissage métier.
  `ai-learning-os/index.ts` est une agrégation en lecture seule, sans décision
  métier autonome.
- Les objectifs de l'autonomie réelle sont dans
  `server/intelligences/plan-autonomie.ts` et les preuves dans
  `autonomie-preuves.ts` : succès local attesté, comparaisons shadow,
  distinction du trafic servi et de l'observation. Aucun modèle autonome
  entraîné, correction générale, nouveau fournisseur ni déconnexion ne
  résulte de ce lot. La leçon « architecture cible » citée sur la capture
  reste un objectif; son texte complet ne doit pas être reconstruit à partir
  de la seule capture. Aucun contenu n'est ajouté d'office à la mémoire réelle.

Test d'intégration PostgreSQL local :
`server/smart-engine/__tests__/teaching-private.integration.ts`.
Test UI sur données synthétiques : `scripts/test-private-teaching-browser.mjs`.
Les tests n'utilisent ni compte réel, fournisseur, ni donnée de production.
