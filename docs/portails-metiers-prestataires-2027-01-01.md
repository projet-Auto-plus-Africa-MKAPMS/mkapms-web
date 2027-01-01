# Candidatures des métiers MKA.P-MS — 1er janvier 2027

Le portail général `/partenaires/inscription-partenaire` conserve tous ses métiers et son sélecteur. Les liens `?profil=…` sont des inscriptions dédiées : profession fixée, prestations/questions/conditions propres au métier, retour explicite au formulaire général. Les 19 parcours historiques sont conservés ; cinq spécialités distinctes sont ajoutées : mécanicien à domicile, pneumatiques, diagnostic automobile, fabricant et comptable indépendant. Le répertoire Pro est alimenté par le catalogue partagé, sans créer de tarification ni activer un module payant.

## Mécanique à domicile

- Portail commun client/pro : `/mecanicien-domicile` ; espace prestataire : `/partenaires/inscription-partenaire?profil=mecanicien-domicile`.
- Candidature indépendante (profession `mecanicien_domicile`, activités, pays, ville, rayon et documents à examiner), avec connexion/inscription professionnelle via la reprise locale autorisée. Les autres applications dédiées conservent leurs propres destinations.
- Un professionnel authentifié peut proposer explicitement sa fiche en même temps que sa candidature. Le serveur lit le compte réel sous verrou, vérifie le pays ouvert, la ville et les activités puis crée une fiche `garages_publics` en attente, propriétaire exact, service `Mécanicien à domicile`. Réemploi de la fiche existante du même professionnel, sans écrasement. Aucun numéro, e-mail ou message privé copié dans les champs publics ; les données opérationnelles restent dans le dossier. Aucune inscription anonyme ne crée de fiche.
- Le dossier conserve la référence de la fiche réelle et permet à la Direction de l'examiner. La décision sur la candidature ne rend pas la fiche publique : validation existante distincte. L'annuaire client `garages.domicile` lit le registre validé, par pays et ville, sans coordonnées directes ni identifiant du propriétaire. Le rayon déclaré est examiné dans le dossier ; aucun calcul de distance fictif.
- Aucun paiement, abonnement, promotion, compte de test réel ni publication automatique. Les autres services, pages d'accueil validées, moteurs et tarifs restent inchangés.

Tests : catalogue et parcours, PostgreSQL isolé (dépôt/propriétaire/refus/confidentialité/réemploi/ville/pays), écrans compilés MAIN/PRO et site, Chromium et WebKit CI.
