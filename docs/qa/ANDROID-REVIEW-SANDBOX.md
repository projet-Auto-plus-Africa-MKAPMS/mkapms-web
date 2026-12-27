# Android : démonstration isolée pour la revue Google Play

Le périmètre couvre PRO, AL-HUDHUD·M, Investisseur et COMMAND, avec les identifiants Android actuels inchangés. COMMAND reste **interne**. Aucune soumission, création de compte en production ni circulation d'identifiants n'est déclenchée par le déploiement.

## Mise en place après validation technique

Le PDG, depuis son espace Direction > comptes de revue, sélectionne l'application, confirme la création d'une identité fictive et copie le mot de passe affiché une seule fois. L'identité est dédiée à une seule application, sans droits Direction, sans coffre, sans profil commercial, sans dossier réel et sans MFA à désactiver : elle n'est pas le compte opérationnel d'une personne. Le nom est fictif et l'adresse `.local` générée ne permet aucun envoi de mail. Les identifiants ne sont ni stockés en clair ni rejoués dans la liste. Une rotation invalide immédiatement les anciens jetons; une révocation est définitive. Une nouvelle revue nécessitera une nouvelle identité.

Ne jamais utiliser les identifiants du PDG ou d'un client. Dans Play Console, fournir uniquement les identifiants dédiés, une fois la procédure de transmission approuvée. Pour chaque application, ouvrir la connexion, saisir les identifiants dédiés et consulter les onglets de démonstration clairement indiqués. COMMAND ne doit pas être publié en accès public.

## Limites honnêtes

Les exemples sont **synthétiques** et les réponses prédéfinies. Ils illustrent les parcours et ne donnent aucun accès au véritable service payant, aux dossiers, aux paiements, aux documents, aux données financières, aux outils IA ou à la gestion de production. Il n'y a pas de garantie que ces illustrations suffisent à la revue des fonctionnalités Google Play. Si Google exige une utilisation réelle de chaque fonctionnalité restreinte, il faut un environnement de recette isolé avec les intégrations de test et sans aucune donnée de production. Aucun contournement de ce contrôle n'est prévu. Voir [consignes officielles Google Play](https://support.google.com/googleplay/android-developer/answer/15748846).

## Isolation

Marqueur `users.review_scope` immuable à la création; les anciens comptes COMMAND marqués `is_review_demo_account` sont reconnus sans rétro-écriture de la migration. Les comptes historiquement révoqués (drapeau effacé avant 0194) au format réservé exact `revue-command-[8 hex]@mkapms.local` restent bloqués, y compris si précédemment réactivés. Toute session active est relue depuis la base. Les rôles et le coffre sont ramenés à `user`/false; la base empêche le changement de périmètre et la réactivation après révocation. Les jetons de revue expirés, révoqués ou remplacés sont interdits, même sur les procédures publiques, au lieu de retomber en visiteur anonyme. tRPC autorise seulement `auth.me`, `auth.logout`, `review.overview`, `review.preview` avec contrôle de périmètre et d'identité; l'entrée REST refuse les appels hors métadonnées publiques avant les parseurs, téléversements et callbacks. Les parcours alternatifs de connexion/recouvrement ne requalifient pas un compte de revue en compte réel. Une personne peut toujours consulter anonymement les pages effectivement publiques, comme tout visiteur; aucun droit réel ne provient de la démonstration.

## Vérification

Le test PostgreSQL 16 emploie une base locale jetable, les comptes fictifs, des appels tRPC directs et un serveur HTTP de test. Il couvre le refus d'accès aux données, écritures et appels fournisseurs, les comptes et rôles existants, les transitions/révocations et le maintien des anciens comptes COMMAND. Le test Chromium/WebKit emploie les UA Android des quatre applications, des réponses instrumentées, aucune requête de production et vérifie l'entrée, les contrôles de revue, le refus inter-applications et la sortie. Les captures navigateur de recette ne sont pas des captures Android physiques ni des captures déjà acceptées par Google.

La migration 0194 est additive après 0193; elle n'affecte aucune ligne historique. Pour retour arrière du code, conserver la colonne et les marqueurs plutôt que rendre un compte de revue normal. Ne jamais retirer les contrôles tant qu'une identité de revue existe ou qu'un ancien jeton signé peut être utilisé. En cas d'incident, révoquer les comptes de revue via la procédure PDG, ne pas désactiver la sécurité.
