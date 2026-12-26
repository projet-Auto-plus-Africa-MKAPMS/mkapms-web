# Guide de réparation — périmètre et sources (26 décembre 2026)

Le guide commun est rendu après les formulaires/contenus existants sur `/devis` (accueil, estimation mécanique/vitrage, mode pneus et parcours de demande) et `/garage/carrosserie-garage` (accueil et parcours), sans modification du footer, des vidéos ni des fonctions des formulaires.

## Sources primaires consultées

- [iDGarages, baromètre 2026](https://www.idgarages.com/fr-fr/a-propos/barometre-entretien-auto-2026) : devis du 1er trimestre 2026 en France, moyenne de 372,09 € pour une révision générale. Structure utile : zone, véhicule et opérations.
- [iDGarages, joint de culasse](https://www.idgarages.com/fr-fr/prestations/joint-de-culasse) : 700 € moyenne indicative d'une opération spécifique ; la page explique les fortes variations. Ce prix n'est pas celui d'un moteur complet.
- [iDGarages, rénovation carrosserie](https://www.idgarages.com/fr-fr/prestations/renovation-piece-carrosserie) : page contenant deux moyennes différentes (199 et 215 €), donc seul un ordre de grandeur voisin de 200 € est présenté, et uniquement pour les légères rayures sans déformation.
- [Norauto, montage 17–18 pouces](https://www.norauto.fr/p/montage-pneu-17-et-18-montage-equilibrage-valve-F0426.html) : prix public affiché à partir de 13,95 € par roue, choix du centre requis ; [exemple de pneu](https://www.norauto.fr/p/pneu-goodyear-vector-all-season-4-225-45-r17-94-w-xl-2891205.html) à 99,90 € hors pose. [Euromaster](https://www.euromaster.fr/services/services-atelier-pneus/montage-pneus) explique les différences de contenu de montage.
- [DGCCRF, ordre de réparation](https://www.economie.gouv.fr/dgccrf/les-fiches-pratiques-et-les-faq/vehicule-automobile-lordre-de-reparation-decrit-la-nature) : documentation des travaux demandés, devis et vérification de facture. Applicable au contexte français, non extrapolé aux autres juridictions.

Les quatre exemples de calcul sont originaux, fictifs, chiffrés en centimes et présentés dans un scénario français à 20 % de TVA : révision 360 € TTC, remplacement moteur 7 000 € TTC (cas de figure demandé par le fondateur, non une moyenne marché), peinture 204 € TTC, deux pneus + pose 216 € TTC. Chaque ligne est explicitement une hypothèse ; aucune de ces données n'est importée au moteur de devis, convertie en monnaie locale ou facturée.

## Données réelles disponibles

- `garages.list` retourne uniquement l'annuaire publié ; aucun prix par prestation et disponibilité approuvée ne sont attestés par ce retour.
- `devis.mine` et `devis.detail` sont protégés par session ; `devis.detail` vérifie la propriété du dossier et renvoie les lignes réellement enregistrées + total HT/TVA/TTC/devise calculés côté serveur. Sans ligne chiffrée, aucun prix payable. L'écran existant `/garage/validation-client` les affiche. Le lien du guide réutilise cet écran pour le membre et `/connexion` pour le visiteur. Aucun chargement de données privées ni action de validation n'est déclenché depuis le guide.
- Une grille publique de tarifs par garage serait un nouveau contrat backend : fournisseur autorisé, prestation, véhicule ou dimensions, pays/monnaie/taxes, statut d'approbation et validité, couverture/conditions. Ce registre n'a pas été créé ni activé par ce lot. Les lignes de devis privés ne doivent pas être utilisées pour fabriquer une grille publique.

Aucun paiement, publication, activation, garantie automatique ni commande de prestataire.
