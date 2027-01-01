# Devis à domicile · contenu après le formulaire

Base : #858, 490513a2bf562a30b27dbf42ce3caf8562a74473. Aucun changement de version, de paiement, de création de devis, de donnée tarifaire ou de footer global.

## Références fonctionnelles étudiées
- [idGarages, prestations](https://www.idgarages.com/fr-fr/prestations) : classification des interventions, éléments à clarifier et entrée vers le devis véhicule.
- [idGarages, entretien et révision](https://www.idgarages.com/fr-fr/prestations/categorie-entretien-et-revision) : cartes de prestations avec contenu du devis et action explicite.
- [Vroomly, prestations](https://www.vroomly.com/prestations/) : catalogue organisé en familles de travaux.
- [Vroomly, révision](https://www.vroomly.com/intervention/revision/) : explication des éléments qui font varier un prix selon le véhicule.

Aucune valeur tarifaire, garantie, offre commerciale, image ou identité concurrente n'est reprise. Les références sont internes à l'audit, non des liens publics dans l'interface.

## Ce qui existe et ce qui n'est pas prouvé
Le registre garage_service_tariffs contient un identifiant de garage, une clé de prestation, un mode forfait/horaire, un montant HT, des minutes et une devise ; sourceNote et scopeNote sont libres. Il ne dispose pas d'un champ structuré pour le lieu d'exécution ou l'applicabilité d'un tarif à domicile. Un garage qui déclare intervenir à domicile ne prouve pas qu'un tarif d'atelier s'applique à ce déplacement. Le moteur estimate-gateway/garage.repair refuse de prédire une réparation sans devis chiffré. Le pays et la ville doivent toujours être ceux explicitement choisis ; rien n'autorise une estimation France ou une conversion internationale de prix tiers.

En conséquence : les six cartes montrent « Sur devis ». Aucun montant, aucun repère local prétendument live, aucune requête tarifaire ni endpoint spéculatif. Un lien ouvre le parcours existant de consultation de devis chiffrés. Les pièces, le déplacement, la fiscalité et les prestations effectivement incluses restent à préciser.

## Contenu et parcours
- Section spécifique située après le formulaire de détails domicile et avant le footer général intact.
- Six prestations courantes existantes avec éléments à vérifier, pas d'inclusion contractuelle improvisée.
- Toutes les 38 entrées réelles de prestation du catalogue, hors entrée domicile (qui est déjà le parcours courant), classées par familles ; les futures entrées restent accessibles par le groupe complémentaire.
- Étapes, modalités du devis, postes de prix, sécurité, garanties et FAQ. Présentation app et site adaptée séparément.
- Les cartes et lignes ajoutent uniquement des clés exactes du catalogue au formulaire existant ou ouvrent la famille/description manuelle. Sélection idempotente et limite de 30, aucune perte des saisies véhicule, pays, ville, description. Aucun paiement, réservation ni envoi de demande au clic.
- Les textes de sécurité sont généraux : une intervention complexe peut nécessiter un atelier ; aucune disponibilité d'un prestataire n'est présumée.

## Vérification
Tests unitaires de couverture du catalogue et validité des six clés, fixture navigateur existante enrichie avec le parcours réel synthétique sur 320/390/768/1440, prix absent sans preuve, état conservé après double sélection, aucune mutation avant envoi explicitement demandé. Les inventaires du dépôt sont à régénérer lors de l'intégration globale.
