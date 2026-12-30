# Protocole de recette Android — signalement AL-HUDHUD·M

Ce document décrit une procédure de recette, pas une certification Google Play ni un test effectué sur un téléphone. Le test automatisé navigateur et la base PostgreSQL jetable ne remplacent pas une installation réelle.

## Conditions préalables
- Déployer la version candidate sur un environnement de recette isolé, jamais sur les données de production. Vérifier l'identifiant de commit et la version du serveur utilisés par la WebView. Utiliser uniquement des comptes et conversations synthétiques ; aucune donnée client, aucune clé réelle et aucun fournisseur IA facturé.
- Préparer la réponse IA déterministe de recette via le moteur de test ; elle doit être persistée avec un ID de réponse, comme en situation réelle. Aucune simple maquette de bouton n'est une preuve de fonctionnement.
- Installer les AAB/APK candidats compatibles au moyen d'une piste de recette autorisée ou d'un émulateur configuré : com.mkapms.app, com.mkapms.pro, com.mkapms.intelligence, com.mkapms.investor, com.mkapms.command. Tester uniquement les parcours effectivement accessibles à chaque rôle ; ne pas essayer de contourner un contrôle d'accès.
- Vérifier Android 7 (minSdk 24), un Android moderne et l'Android correspondant au targetSdk, au moins un appareil physique. Inclure petit écran, navigation retour, rotation, clavier, lecteur d'écran TalkBack. Version exacte, appareil et rôle à consigner sans identifiants privés.

## Recette par parcours
1. Ouvrir AL-HUDHUD·M public dans l'application autorisée, sans connexion si possible, puis envoyer une question **fictive** dans le moteur de recette. Après réponse persistée, ouvrir « … » puis « Signaler un contenu » sur la bulle exacte pour l’application IA autonome. Sur les surfaces automobiles existantes, vérifier « Signaler cette réponse ». Absence de faux bouton sur réponse non persistée ou erreur.
2. Ouvrir le formulaire : vérifier motif fermé, explication de la transmission, annuler. Vérifier **zéro** nouveau ticket. Réouvrir, sélectionner le motif, confirmer explicitement. Vérifier numéro de dossier issu du serveur de recette, bouton non bloqué, pas de sortie vers un site/formulaire externe.
3. Répéter avec le compte particulier, le compte PRO et les espaces IA/Direction dont la réponse est réellement persistée. Vérifier historique rechargé, voice mode uniquement s'il est accessible et effectivement enregistré, reprise application arrière-plan et changement de compte. Ne pas prétendre avoir testé le micro si la permission/moteur natif est absent.
4. Simuler perte réseau et reprise puis double clic/répétition : pas de faux succès ; même réponse signalée retourne le même dossier ; limite de cinq nouveaux signalements sur 24h. Vérifier refus propre si réponse supprimée ou référence non accessible.
5. Avec le compte Direction de recette, ouvrir le ticket support correspondant. Le ticket ne contient que motif/référence ; l'extrait (2000 caractères maximum) est ouvert sur action explicite et sa consultation est auditée. Aucune question, autre réponse, contexte ou fichier. Avec un employé non-Direction et un utilisateur ordinaire, vérifier que l'extrait est inaccessible même via URL/API directe.
6. Visiteur anonyme : même session + référence opaque requises ; autre compte/empreinte ou référence invalide refusés. Aucun e-mail fictif n'est envoyé. Contrôler que les réponses et rapports d'un autre compte ne sont pas accessibles après changement de rôle.

## Vérifications techniques
- Exécuter le test navigateur local `node scripts/test-ai-response-report-browser.mjs` sur serveur candidat de recette (QA_BASE_URL localhost, API simulées). Cette vérification couvre guest/auth 320/390/1440 mais pas la WebView réelle. Le scénario `scripts/test-ia-turn-voice-browser.mjs` utilise aussi `/intelligence`, contrôle le menu discret sur une réponse vocale persistée, vérifie annulation puis confirmation et les seuls identifiants/motif envoyés. Cela reste une simulation du pont natif, pas une recette sur appareil.
- Exécuter `AI_REPORT_TEST_DB=postgresql://core_ai_test:disposable_ci_fixture@localhost:5432/core_ai_test node --import tsx --test server/intelligences/__tests__/response-reports.integration.test.ts` sur PostgreSQL jetable ; jamais sur une base partagée ou externe. Le test crée ses tables temporaires puis rollback.
- Contrôler la sécurité aux frontières tRPC (directionProcedure pour l'extrait, session/owner/ref pour le signalement), les journaux sans texte privé, les limites côté serveur et la politique de confidentialité. Ne pas injecter de vrais secrets ni d'images utilisateur.
- La fonctionnalité initiale concerne les réponses conversationnelles persistées. Les images générées/missions qui ne portent pas encore de référence de réponse doivent faire l'objet d'une recette supplémentaire et d'une décision d'intégration avant de déclarer que tous les contenus IA exposés aux utilisateurs sont signalables. Ne pas créer de tickets factices pour masquer cette limite.

## Critères de passage
Pour chaque application : version, rôle, écran, état connecté/visiteur, résultat réel (PASS/FAIL/NON APPLICABLE/NON TESTÉ) et raison si absent. Captures exclusivement de la recette réellement exécutée, pas de maquette. Aucune publication ou campagne déclenchée par ce protocole.

Références : politique Google Play sur le contenu généré par IA https://support.google.com/googleplay/android-developer/answer/13985936 ; sécurité des données https://support.google.com/googleplay/android-developer/answer/10787469.
