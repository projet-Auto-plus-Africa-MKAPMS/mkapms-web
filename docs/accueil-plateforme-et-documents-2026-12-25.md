# MKA.P-MS — Accueil principal, documents et application (25 décembre 2026)

Périmètre : dépôt **mkapms-web**, plateforme automobile (mkapms.fr / mkapms.site). Le SHOP possède son dépôt et ses propres écrans, qui ne sont pas modifiés dans cette livraison.

## Accueil web et application MAIN

- Recherche universelle intelligente dans le flux normal au chargement, puis position fixe sous l'en-tête (72 px + décalage PWA mobile ; 117 px sur ordinateur). Le retour en haut rétablit sa position naturelle. Lien vers /recherche-universelle, micro et bouton AL-HUDHUD·M existants et indépendants.
- Recherche véhicule distincte : mêmes champs et dictée, critères transmis à la liste réelle du serveur. /acheter sans critères reste le portail des univers ; les paramètres de recherche ouvrent le moteur Acheter, y compris les résultats boostés et sélectionnés. Les fiches location rejoignent leur route dédiée.
- Les annonces conservent leurs données, catégories, badges et états de démonstration ; cartes sans bordure, image au ratio stable, textes contrastés. Aucun kilométrage de proximité n'est simulé.
- Nos univers, 13 services, 16 métiers partenaires et l'accès administratif défilent horizontalement. Deux vitrines visuelles de découverte, onze destinations vers les univers automobiles existants. Rotation sur une piste visible, sans déplacement vertical ; navigation clavier et préférence de mouvement réduit conservées. Pas d'annonce de remise inexistante dans les nouvelles vitrines.
- Navigation basse : mêmes six destinations, libellés renforcés et état actif, zone de sécurité. En-tête principal, vidéo d'accueil et pied de page conservés.

## Documents professionnels

- Dossier Pro : validation des références de documents et des fichiers originaux transmis par le moteur existant (PDF, photo et formats admis), seuil de 10 Mo par pièce, jusqu'à 40 Mo encodés pour le dossier. Les anciennes pièces enregistrées restent lisibles. Un fichier sélectionné ne devient pas un justificatif enregistré avant le succès de sauvegarde.
- Téléchargement local des octets d'une référence base64 via Blob à la demande ; un lien HTTPS existant s'ouvre explicitement. Les états des cinq sources sont séparés : validation du compte, espace Pro, dossier Pro, coffre-fort et traces d'édition Document OS. Une trace ne garantit pas la disponibilité d'un fichier. Les documents les plus récents par type s'affichent en priorité.
- Les tests de parcours utilisent des documents fictifs et une validation serveur réelle du schéma, jamais un compte client de production.

## Facturation et plans

- Référentiel d'abonnements partagé : 65 codes / 17 catégories ; les getters, prix et liste publique correspondent. La création refuse un invité et un plan inconnu. Aucun paiement Stripe réel engagé pendant les tests.
- Références documentaires techniques attribuées par séquence atomique ; facture FAC et avoir AVO distincts, historiques non réécrits. Ce n'est pas une série fiscale propre à une entité et à un exercice. Elle reste à configurer avec les données juridiques vérifiées de chaque émetteur.
- Les impressions d'écran restent des brouillons ; émission/signature refusées lorsque l'entité légale est absente, incomplète ou inactive, ou qu'il s'agit d'une trace. L'accès aux documents est limité à leurs acteurs autorisés et à la Direction selon la procédure. La vérification publique de référence /verifier-document/:reference n’affiche ni nom, ni montant, ni pièce confidentielle. Historique paiements et registre factures émis sont distincts ; aucun montant, taux de TVA ou document fiscal n'est reconstruit à partir d'une simple transaction.
- Le référentiel privé « Référentiel Documentaire Officiel MKA-P-MS Agents 2026 » (45 pages) et les 15 instructions maîtres ont été retrouvés et comparés. L’annexe modèle VO v7 et les exemples facture/devis imposent le logo et le filigrane exacts, non recréés. Les actifs visuels de marque exacts ont été extraits des maîtres sans autre contenu ni retouche. Le brouillon et les modèles par défaut emploient désormais le même logo compact et filigrane. Mesure d’un PDF imprimé depuis fixture A4 : 72,2 mm pour le logo et 147,9 mm pour le filigrane. Le seed est idempotent et ne supprime pas les historiques ni modèles personnalisés. La conformité intégrale, notamment multipage VO et cycle fiscal, reste distincte ; conserver les originaux privés et valider les fichiers finaux avant certification. La récupération d'un PDF fiscal archivé, les mentions légales par entité et la série fiscale doivent être validées avant de présenter un document comme une facture officielle pleinement disponible.

## Application et validation

L'application hybride MAIN utilise la plateforme web et les mêmes parcours. Les changements web ne constituent pas une nouvelle publication Android / iOS ni la preuve d'un téléchargement Blob sur téléphone natif. Aucun identifiant de paquet, certificat ou version Android n'est modifié ici. La vérification à l'ordinateur et au navigateur mobile est distincte du test sur un vrai appareil : contrôler navigation, défilement, zones sûres, orientation, recherche (avec/sans micro), ouverture et récupération d'une pièce fictive dans l'application installée avant publication.

Les inventaires de routes, boutons, cliquables, sections et moteurs doivent être régénérés à chaque changement ; exécuter `npm run typecheck` et `npm run build` et les tests Document OS et Pro avant fusion. Les captures officielles seront préparées après validation du rendu final.

### Contrôles de navigation reproductibles

Avec Playwright installé dans un environnement de test, lancer une prévisualisation locale du build puis `node scripts/test-accueil-browser.mjs` (par défaut http://127.0.0.1:5180). La fixture intercepte les API et vérifie le collage/décollage de la barre, les cinq rails, les cartes, la conservation de critères et l'accès à la recherche universelle, y compris si le moteur de boutons ne répond pas. Les parcours Pro se rejouent via `node --import tsx scripts/test-documents-pro-browser.mjs` sur des octets fictifs. Ces scripts n'envoient aucune candidature, aucun document réel ni paiement.
