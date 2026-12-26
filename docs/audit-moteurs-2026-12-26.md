# MKA.P-MS — Contrôle des moteurs (26 décembre 2026)

Périmètre : plateforme principale, état de référence `48e5a84` (version publiée 792), avant corrections de ce lot. La boutique est auditée séparément. Ne pas confondre un inventaire de code, un test avec données de démonstration et la preuve d'une capacité opérationnelle en production.

## Inventaire de référence

- 99 moteurs : 69 sondes, 23 ponts OS, 3 battements code, 4 contrats.
- 729 routes littérales, 48 motifs et 2 jokers ; aucune route, aucun routeur et aucun fichier serveur sans moteur déclaré.
- 283 règles de redirection par défaut et 17 alias, plus 8 clés observées. Les 300 cibles déclarées ont été confrontées aux routes, sans doublon ni destination littérale inconnue.
- L'inventaire de référence signale 505 écarts heuristiques (308 écrans sans contenu détectable par le parseur, 103 dépendances non déclarées, 53 dépendances sans preuve, 9 sans logique serveur, 8 sans écran, etc.). Ce ne sont pas 505 incidents constatés. Un écran dynamique, un état désactivé volontairement ou une permission ne doit pas être « réparé » par suppression d'un contrôle.

## Défauts corrigés dans le lot

- Redirection : validation centrale des cibles internes/externe HTTPS ; conservation des règles volontairement désactivées lors des réparations ; modification explicite de la destination par la Direction autorisée.
- Développements : sélectionner des entrées exactes pour la surveillance groupée, sans modifier leurs permissions ni les décisions antérieures. L'action individuelle reste accessible.
- Les médias 360° et vidéos réelles de véhicules ne sont pas un modèle 3D. Ne jamais fabriquer une animation qui prétend représenter un véhicule particulier sans média ou modèle fourni.

## Garde-fous et suites

Aucune validation générale de droits, paiement, source de données, publication, état de service ou configuration externe ne peut provenir d'un inventaire seul. Les moteurs doivent rapporter ce qui est détecté, ce qui a été testé, ce qui fonctionne grâce à une configuration réelle, ce qui est en attente et pourquoi. Les secrets ne figurent jamais dans l'interface d'audit. Conserver les états et les données historiques.

Le dépôt ne comporte pas de moteur nommé « semi-marque automobile » identifié dans cet audit ; la création d'une marque enregistrée ne peut être présumée à partir d'une discussion de projet. Le moteur de vraie 3D exige des modèles/référentiels et un parcours prévu à part, les médias 360° existants restant accessibles.

Les tests de régression et les inventaires sont régénérés par les scripts du dépôt. Les résultats d'un environnement d'essai ne sont pas une preuve d'activation en production.

Deux usages nouveaux sont signalés par le générateur du lot : la lecture prestataire dans l'administration (Core → Paiement) et la projection optionnelle du dossier de livraison dans le suivi d'un paiement (Paiement → Livraison). Ils sont réels et restent visibles dans les écarts : ils ne constituent pas une dépendance obligatoire pour démarrer la plateforme ni un motif d'activation automatique. Aucun statut ni ordre de démarrage moteur n'a été reconfiguré pour les masquer.
