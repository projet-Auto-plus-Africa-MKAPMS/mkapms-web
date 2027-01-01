# Expérience Investisseur — application de travail et site de présentation

Base technique : main bab84081bea6ff00c3e90b2eb467b6bd51f35ae8. Aucun changement de version, de données, de permissions, de transactions ou de moteur financier.

## Audit et références fonctionnelles
- [IBKR Mobile](https://www.interactivebrokers.com/en/trading/ibkr-mobile.php) : navigation mobile directe vers la gestion de comptes, les outils de recherche et les alertes.
- [Fidelity Investments App](https://www.fidelity.com/mobile/fidelity-investments-app/) : séparation de la découverte, du suivi d’activité et des notifications du compte.
- [Republic — Portfolio Explorer](https://republic.com/note/updates/introducing-the-portfolio-explorer) : exploration par filtre et fiche regroupant les informations et mises à jour.

Ces références servent exclusivement à comprendre la séparation des fonctions et l'accès mobile. Aucun visuel, contenu, cours de bourse, transaction sur titres ou promesse de rendement n'est repris.

## Modifications
- L’accueil natif conserve son titre, sa vidéo et les contenus approuvés ; il devient un espace de travail permettant d’accéder directement aux six fonctions existantes.
- Une synthèse native optionnelle est lue uniquement pour un compte authentifié avec la session courante via le mécanisme de lecture scoped déjà en production. Nombre des candidatures réellement liées au compte (100 dernières au maximum) et nombre de contrats actifs non démo ; l’état indisponible/chargement ne devient pas un zéro.
- Univers natif : liste par familles et filtres existants ; les codes autorisés viennent toujours du serveur. Aucun périmètre ni prix inventé.
- Candidature : navigation par ancres entre les 4 étapes, tous champs préservés, pays vide jusqu’à sélection ou présélection explicite du lien.
- Vision et assistance restent sous la navigation de l’application et ses titres sont centrés.
- Site : six ancres/boutons existants, texte plus concis ; détails du modèle, profils, étapes et guide complet disponibles à l’ouverture. Aucun avertissement juridique supprimé.
- Le modèle n’est pas une offre financière à souscrire ; le dépôt d’une candidature ne déclenche jamais contrat ou versement.

## Contrôles
Régénérer les inventaires du dépôt au moment de l’intégration globale. Les fixtures de tests navigateur existantes vérifient les six raccourcis, le filtrage des 16 codes, les 4 étapes, le pays sans défaut et les données de compte synthétiques sans démonstrations. Les tests navigateur sont à exécuter dans la CI ; ils n'impliquent aucune connexion ni écriture de production.
