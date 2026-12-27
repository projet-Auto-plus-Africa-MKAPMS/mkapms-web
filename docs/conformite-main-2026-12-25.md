# Conformité et audience — plateforme principale MAIN

Les statistiques d'audience sont facultatives. La préférence locale explicite,
versionnée, est vérifiée à chaque demande sur le client et sur le serveur.
La mesure porte sur des routes publiques autorisées ; les identifiants de
dossiers, comptes, conversations et QR privés ne sont pas collectés. Les
journaux de sécurité et les opérations nécessaires restent distincts.

L'utilisateur peut refuser ou retirer son accord depuis Confidentialité, sans
bloquer navigation ni accès à son compte. Les anciennes statistiques ne sont
pas réécrites. Une préférence distante ne réactive pas automatiquement
l'appareil. Les coordonnées de l'entreprise et de l'hébergeur sont vérifiées
via leurs sources publiques. Le directeur de publication doit être confirmé
par la Direction avant de publier une identité (configuration optionnelle
MKA_PUBLICATION_DIRECTOR). Aucun médiateur, entité vendeuse ou droit fiscal
n'est inventé.

Sources : registre public de l'entreprise MKA.P-MS
https://annuaire-entreprises.data.gouv.fr/entreprise/932217896 ;
coordonnées officielles de l'hébergeur https://railway.com/legal/terms ;
mentions obligatoires https://entreprendre.service-public.gouv.fr/vosdroits/F37351 ;
consentement aux traceurs https://www.cnil.fr/fr/cookies-et-autres-traceurs/que-dit-la-loi .

## Reste à valider avant de présenter un dispositif comme conforme

Contrats : version exacte validée, entité et service, pays/langue et date
d'effet, preuve de l'accord lors de l'action contractuelle. Une politique de
confidentialité informe, elle ne remplace ni CGU/CGV ni consentement aux
traitements facultatifs. Les repères actuels ne constituent pas une CGV
complète ; aucune acceptation fictive n'est imposée. Les obligations
spécifiques de rétractation/resiliation, médiation, transparence du classement
et des annonces sponsorisées, identité des prestataires et données traitées
par l'application native doivent être vérifiées selon activité et pays.

L’assistance, la confidentialité et la page de suppression de compte restent accessibles en mode maintenance, sans contourner les permissions serveur.

Le choix initial est intégré au flux sous l’entête (ne se superpose pas à l’invitation d’installation PWA).

## Mesure de recherche distincte

Le comptage existant des pages/visites v1 demeure inchangé. La mesure des recherches
est facultative et indépendante, refusée par défaut, activée seulement par la
préférence explicite dédiée dans Confidentialité. Le refus et le retrait n'altèrent
pas les résultats, le classement ni l'accès. Les deux routes serveur de recherche
contrôlent le cookie dédié et l'origine/le périmètre public de la page.

Les nouveaux événements de recherche ne contiennent ni texte libre, ni ville,
ni coordonnées, ni budget, ni identifiant de compte/session, ni clic individuel.
Ils retiennent seulement les catégories du catalogue acceptées, le marché choisi
si identifiable par code ISO, les filtres à valeurs contrôlées et le nombre de
résultats. Les recherches libres non catégorisées restent comptées sans leur texte.
La mémoire commune n'apprend que les catégories canoniques, sans attribution.
Les nouveaux événements portent une provenance distincte ; les consommateurs
automatiques ne réinjectent pas les anciennes requêtes libres. Les anciennes
lignes et connaissances ne sont ni modifiées ni effacées par cette évolution.
Le rapport distingue la mesure consentie et le nombre de recherches historiques.

Avant une migration historique, inventorier uniquement sur données synthétiques
les lignées des agrégats, fixer leur durée et leurs droits d'effacement, et faire
valider une stratégie de revue des termes anciens. Les agrégats ne mémorisent
aujourd'hui que le premier contributeur et le total des observations : supprimer
par auteur seul ou anonymiser seulement l'auteur n'efface pas un texte personnel
et peut détruire une connaissance partagée. Aucune migration historique automatique.

La migration additive crée `smart_search_metrics` sans importer les anciens `smart_search_logs` : aucun ancien JSON ne peut prouver une provenance serveur. Les nouvelles lignes sont structurées sans champ libre, ni identifiant personnel. Une catégorie isolée (sans texte ni filtre supplémentaire) peut étayer un échec ; une recherche combinée reste un résultat global, jamais un échec de la catégorie seule. Le référencement et la veille séparent vente/location ; les opportunités comptent chaque recherche de vente/location observée une seule fois même avec plusieurs catégories. Les données historiques restent en place, hors automatisation.

La provenance serveur `annonces_list` distingue les vrais résultats calculés des
déclarations client. Seule la première nourrit les propositions automatisées
de recherche, référencement, veille et opportunités. Le comptage client reste
distinct et n'est jamais présenté comme résultat vérifié. L'observation publique
est limitée à une catégorie canonique avec consentement dédié, sans attributs
arbitraires ni provenance manuelle fournie par le client.

### Recette isolée

Sur une base PostgreSQL **jetable** locale, nommée `mka_search_privacy_fixture`,
appliquer les migrations du dépôt avec `node --import tsx server/migrate.ts`.
Puis exécuter `node --import tsx server/smart-engine/__tests__/search-privacy.integration.test.ts`
avec `DATABASE_URL` locale. Le test exige une base vide sur 127.0.0.1 et n'utilise
que des comptes/recherches synthétiques. Il vérifie la recherche réelle,
le choix distinct, les observations publiques, les quatre consommateurs,
la conservation des lignes anciennes et le fonctionnement des données manuelles.
Le test navigateur existant `scripts/test-consentement-browser.mjs` vérifie
aussi l'indépendance des deux choix sur la page Confidentialité.

Depuis 0193, seule une recherche filtrée sur une page de résultat dédiée est qualifiée : le serveur vérifie la concordance d'un critère réellement exécuté avec l'URL publique, sans conserver celle-ci. Le chargement de la vitrine, les paramètres automatiques, la pagination et un marqueur seulement déclaré ne constituent pas une demande. Le marché n'est attribué que lorsqu'il a été demandé explicitement dans l'URL. Les lignes v3 antérieures restent intactes et sont comptabilisées à part, jamais transformées rétroactivement en observations qualifiées. Ce sont des requêtes filtrées mesurées, pas des personnes uniques ni une preuve de clic humain.
