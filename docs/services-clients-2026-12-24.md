# Dépannage, contrôle technique, historique — comparatif avant livraison

**Périmètre** : les trois pages client montrées le 24 décembre (routes
`/depannage`, `/garage/controle-technique`, `/historique`) et leurs parcours
existants. Conserver les moteurs, données, validations, navigation et autres services.
Les blocs éditoriaux existants sont réutilisés/enrichis et les photos du dépôt sont des illustrations.

| Service | Références consultées avant développement | Décision MKA.P-MS |
|---|---|---|
| Dépannage | [ADAC Pannenhilfe Online](https://www.adac.de/services/pannenhilfe/was-ist-pannenhilfe-online/), [RAC guide](https://www.rac.co.uk/breakdown-cover/breakdown-cover-guide) | Signalements utiles et localisation précise, catégories véhicule, statuts réels, distinction devis/préférence de paiement, démarches d'urgence. Aucun délai ou réseau inventé. |
| Contrôle technique | [DEKRA international](https://www.dekra.com/en/about-vehicle-inspection-b2c/), [DEKRA inspections](https://www.dekra.com/en/vehicle-inspections/) | Distinction contrôle officiel/contre-visite/pré-contrôle atelier, familles de vérifications, préparation, demande spécialisée enregistrée dans le moteur devis. Ne pas présenter un garage validé comme centre habilité. |
| Historique | [carVertical rubriques](https://www.carvertical.com/en/help/about-the-service/what-information-may-appear-in-the-carvertical-report), [autoDNA VIN](https://www.autodna.com/vin-check) | Identification séparée du rapport, dimensions de lecture et données manquantes, provenance/pays d'immatriculation réellement enregistrés, aucun vol/gage ou rapport automatique affirmé. |

Références réglementaires françaises consultées et liens visibles sur les pages :
[autoroute](https://www.service-public.gouv.fr/particuliers/vosdroits/F11056),
[contrôle voiture](https://www.service-public.gouv.fr/particuliers/vosdroits/F2878),
[HistoVec](https://histovec.interieur.gouv.fr/histovec/). Cas français clairement
identifiés ; aucune règle (prix, périodicité, agrément) appliquée à tous les pays.

**Limites opérationnelles** : demande dépannage ≠ affectation confirmée ; les
photos du formulaire principal sont signalées, pas téléversées. Demande CT ≠
créneau confirmé ; les centres officiellement habilités ne sont pas inventés.
Historique : moteur de dossier réel mais pas de connecteur de rapport exhaustif
ni de formulaire admin de traitement constaté ; aucune promesse de résultat
automatique. Migration additive des deux métadonnées déclarées, anciennes lignes
conservées sans présumer leur pays. Ne pas tester en production par soumission de
vrais dossiers ou paiement.
