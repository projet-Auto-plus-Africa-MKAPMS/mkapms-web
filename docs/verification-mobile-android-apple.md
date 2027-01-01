# Vérification mobile — Android d'abord, Apple ensuite

## Portée réelle du lot natif

Les cinq applications utilisent le même projet Capacitor/Android, pas cinq copies du code. `mobile/variants.json` définit les identifiants, les écrans de départ, la distribution et les autorisations; `android/app/build.gradle` crée les cinq product flavors sans redéfinir la classe d'activité ou le manifeste commun.

| Variante | Identifiant | Localisation Android |
| --- | --- | --- |
| Grand public | `com.mkapms.app` | Approximative, à la demande |
| PRO | `com.mkapms.pro` | Non déclarée |
| COMMAND | `com.mkapms.command` | Non déclarée; distribution interne |
| Intelligence | `com.mkapms.intelligence` | Non déclarée |
| Investisseur | `com.mkapms.investor` | Non déclarée |

Le manifeste commun `android/app/src/main/AndroidManifest.xml` contient `android:windowSoftInputMode="adjustResize"`; les cinq flavors en héritent. L'activité n'est pas verrouillée dans une orientation. `MainActivity.java` installe `PositionApproximativeChromeClient` pour la WebView des cinq flavors. La garde `TrustedLocationOrigin` refuse les origines autres que les hôtes HTTPS MKA.P-MS explicitement autorisés (sans port non standard, chemin, identifiant ou paramètre). Stripe, Google, SHOP et les autres sites n'héritent pas de l'autorisation Android de la plateforme. Ensuite, le client contrôle le manifeste de la variante et l'autorisation système avant d'accorder la localisation approximative: les quatre autres variantes restent sans localisation. Un domaine de préproduction différent doit disposer d'une politique explicite; ne pas désactiver la garde pour un test.

Le script `mobile/build-apps.mjs` exécute `cap sync android` avec la variante, puis Gradle et la vérification des manifestes fusionnés. L'écran embarqué `mobile/www/index.html` est recopié lors de cette synchronisation; sa présentation adaptative concerne donc les cinq futurs paquets.

**Ni version, ni applicationId, ni clé/certificat de signature, ni autorisation déclarée ne changent dans ce lot. Les AAB déjà chargés sur Play Console restent inchangés.** Les correctifs natifs et l'écran embarqué prennent effet seulement dans un futur paquet construit et installé avec ces sources, après validation et autorisation d'une livraison. La plateforme distante peut évoluer indépendamment des paquets; cela ne met pas à jour leur enveloppe native. Ne pas reconstruire, remplacer ou publier les brouillons Play Console pour ce seul audit.

## Contrôles possibles avant une nouvelle livraison Android

Tests de dépôt, sans signature ni publication:

```sh
node scripts/check-android-appids.mjs
node scripts/check-android-permissions.mjs
node scripts/test-mobile-offline-browser.mjs
# Si les deux moteurs de navigateur sont installés:
QA_WEBKIT=1 node scripts/test-mobile-offline-browser.mjs
```

Le test Java JUnit `TrustedLocationOriginTest` couvre les six hôtes autorisés ainsi que les origines tierces et malformées. Sur un environnement de développement muni du JDK, du SDK Android et des dépendances Gradle, il peut être exécuté **en build de test debug, sans AAB signé**. Pour une variante, depuis la racine du dépôt:

```sh
MOBILE_APP_VARIANT=grandpublic npx cap sync android
(cd android && ./gradlew testGrandpublicDebugUnitTest --tests com.mkapms.app.TrustedLocationOriginTest)
```

Pour les autres variantes, utiliser respectivement `MOBILE_APP_VARIANT=pro` / `testProDebugUnitTest`, `command` / `testCommandDebugUnitTest`, `intelligence` / `testIntelligenceDebugUnitTest`, `investor` / `testInvestorDebugUnitTest`. Synchroniser chaque variante dans un checkout de test; ne pas l'exécuter sur un paquet ou un brouillon en cours de publication. Si une future construction a été expressément autorisée, vérifier ses cinq manifestes fusionnés avec `node scripts/check-android-permissions.mjs --fusionnes` et leurs identifiants et certificats avant toute soumission.

**Résultat du lot courant:** compilation/exécution Java pure de la politique d'origine réussie sur 23 cas. Test de présentation Chromium réussi sur 7 tailles (320×568, 390×844, 568×320, 844×390, 768×1024, 1024×768, 1440×900), avec accès clavier au bouton Réessayer, aucun débordement. Contrôles de dépôt sur les 5 applicationId et les autorisations réussis. Aucun SDK/emulateur Android utilisable sur l'environnement d'audit; pas de test Gradle Android instrumenté, pas de test sur téléphone/tablette physique, pas de WebKit installé pour ce test local.

## Vérification physique encore nécessaire

Sur Android 7+ et notamment Android récents (navigation par gestes, Android 15/16 avec edge-to-edge), puis tablette portrait/paysage: ouverture/retour, clavier formulaire et saisie longue, rotation et changement de taille, barre d'état et encoche, zone de navigation bas, App Links et retour connexion Google, refus/accord GPS et recherche manuelle, écran hors connexion et reprise. Le MAIN est seul déclaré pour les App Links publics `.fr`; les quatre applications spécialisées ne revendiquent pas ces mêmes liens. Les hôtes de navigation WebView ne valent pas une déclaration App Links.

`adjustResize` est la demande explicite au système de redimensionner la fenêtre pour le clavier; cela ne prouve pas l'absence de chevauchement sur Android 15/16. La zone sûre native, l'IME et les changements d'orientation demeurent à observer sur matériel. Le site dispose déjà de `viewport-fit=cover` et d'insets CSS; le décalage haut PWA iOS historique de 28px doit être confronté aux écrans à encoche et à l'orientation paysage avant une modification transversale.

Aucune des cinq variantes Android ne déclare `RECORD_AUDIO`: ne pas présenter le microphone natif comme opérationnel. La dictée d'un navigateur et le microphone dans la WebView native sont deux capacités distinctes. Avant une éventuelle activation native, vérifier le moteur, le consentement, les déclarations de collecte et la permission requise; préserver le fonctionnement au clavier sans microphone.

## Apple après la publication Android

Le dépôt audité contient `@capacitor/android` et le projet `android/`, **mais ni projet `ios/` ni dépendance `@capacitor/ios`**. Une page ouverte dans Safari, une PWA ou un test WebKit simulé ne constitue pas une application iOS native, ni une validation sur iPhone/iPad.

Après la publication Android et une décision explicite de lancer Apple, préparer une enveloppe iOS avec une version de Capacitor compatible, macOS/Xcode, l'équipe et la signature Apple, les identifiants d'application et la distribution appropriée. Les accès COMMAND et Investisseur doivent conserver leurs restrictions. Vérifier les liens universels/retours de connexion, le clavier et les zones sûres en portrait/paysage sur iPhone/iPad, les autorisations minimales (micro et localisation uniquement si fonctionnalité réelle et validée) et les déclarations de confidentialité avant TestFlight et App Store. Ne pas créer de projet, demander de certificat ni annoncer une publication Apple avant cette étape.

## Lot de reprise et App Links — préparation Android suivante

La configuration Capacitor génère désormais le modèle hors connexion dans `mobile/.offline/<variante>` (ignoré par Git). L'adresse de reprise est exactement la même que `server.url`, dérivée de `mobile/variants.json` et de la base HTTPS de production ou de préproduction choisie. `cap copy/sync android` reste le point d'entrée ; le modèle et l'icône d'origine sont conservés. Une première ouverture sans historique reprend donc l'accueil de **son application**, tandis que la reprise avec historique conserve le retour existant. Le clic et le retour réseau utilisent la même destination.

Les liens HTTPS publics du MAIN (.fr et www.mkapms.fr) reçus par l'activité Android sont filtrés à froid comme à chaud par `TrustedPublicAppLink`. Seuls les chemins publics répertoriés et des identifiants de fiches limités sont admis, et seuls quelques paramètres/ancrages publics documentés sont reconstruits. Les tickets, actions privées, identifiants de comptes et URL externes ne sont jamais repris. Les applications spécialisées et la préproduction ne basculent pas en MAIN production. Le schéma natif de retour OAuth n'est pas réinterprété par cette politique ; l'autorisation des données reste au serveur.

Tests de dépôt et navigateur, sans publication :

```sh
node scripts/test-mobile-resume.mjs
node scripts/test-mobile-resume-browser.mjs
node scripts/test-android-public-links.mjs  # compilateur Java 17+, pas de SDK requis
```

Dans un checkout de test, `MOBILE_APP_VARIANT=<variante> npx cap copy android` permet aussi de vérifier la concordance entre `android/app/src/main/assets/capacitor.config.json` et le HTML embarqué, sans générer d'AAB. L'exécution sur véritable WebView Android reste impérative : App Links vérifiés (certificat Play), démarrage à froid/à chaud, OAuth natif et perte/retour réseau. Aucun changement de version, signature, permission, ID ni publication dans ce lot.

## Icône d'installation MAIN (PWA) — vitrine approuvée

Les fichiers `icon-grandpublic-vitrine-v2-{180,192,512}.png` et `icon-grandpublic-vitrine-v2-maskable-512.png` sont générés uniquement depuis `mobile/artwork/grandpublic-launcher.png` par `node scripts/build-main-pwa-icons.mjs`. Le manifeste MAIN conserve son identité et son adresse de lancement `/`. Le lien Apple 180px est présent dès le HTML initial ; la session garde son favicon ouvert ou fermé indépendant et la zone IA garde son propre manifeste et son icône. L’icône v2 approuvée le 31/12/2026 ne contient aucun texte : voiture, M doré et finition vernie. Les anciennes images de marque et l'interface ne changent pas. La source grand public Android est préparée pour le prochain paquet uniquement ; le paquet 10713 en examen n'est ni remplacé ni resoumis.

Après publication de cette mise à jour web, sur iPhone/iPad : ouvrir `https://www.mkapms.fr/` dans Safari, Partager → Sur l'écran d'accueil → Ajouter (ouvrir comme app web si cette option est proposée). L'icône d'une installation déjà présente peut rester en cache : pour obtenir le nouveau visuel, supprimer uniquement l'ancien raccourci de l'écran d'accueil si nécessaire puis refaire l'ajout. Sur ordinateur ou autre appareil compatible, utiliser l'option d'installation du navigateur. Cela installe la PWA, pas une application native App Store : le dépôt ne contient toujours pas de projet iOS signé.

Les cinq icônes Android MAIN, PRO, IA, Investisseur et COMMAND sont désormais préparées avec cinq visuels vernis distincts et sans nom intégré (MAIN noir/bleu, PRO vert émeraude, IA huppe et Terre, Investisseur immeubles et or, COMMAND plaque noire brossée et M doré). Le générateur conserve les ressources de démarrage et monochromes. COMMAND reste une application interne, sans changement de droits, de distribution ni de l’interface PDG. Le manifeste IA conserve son identité, sa portée et son adresse de lancement `/intelligence`, avec ses quatre PNG d’installation `icon-intelligence-vitrine-v2-*`. Les fichiers d’icônes Play 512 × 512 sont générables séparément ; aucune version signée ni soumission Play n’est déclenchée par ce changement.

### Livraison privée installable 1.7.14 (10714)

Le déclenchement manuel `Android — App Bundles` accepte désormais un certificat X.509 **public** encodé en base64, `private_recipient_b64`. Ce mode contrôle les signatures, l’identifiant et la version de chaque APK, conserve les AAB signés et produit uniquement un artefact CMS chiffré AES-256-GCM. La clé privée du destinataire ne doit jamais être envoyée à GitHub. Les APK/AAB déchiffrés sont remis au propriétaire par un canal privé, sans soumettre de version Play. Un APK signé avec la clé d’upload peut être incompatible avec une application installée depuis Google Play (clé Play App Signing distincte) : ne pas demander de désinstaller une application existante ou de contourner Android.

### Installation iPhone/iPad de l’IA autonome

Ouvrir directement `https://www.mkapms.fr/intelligence` dans Safari puis Partager → Sur l’écran d’accueil (ouvrir comme app web si proposé). Le serveur fournit dès la réponse HTML initiale le manifeste, le titre et l’icône IA ; son manifeste conserve `id` et `start_url` distincts `/intelligence`. Une ancienne installation qui a mémorisé `/` doit être supprimée seule de l’écran d’accueil puis ajoutée de nouveau. MAIN, assistant intégré `/intelligences`, Direction et Android restent inchangés. La recette `node --import tsx scripts/test-ia-pwa-install-browser.mjs` utilise le middleware de production, le build compilé et les navigateurs Chromium/WebKit ; elle ne remplace pas l’essai sur iPhone/iPad physique. Pas de publication App Store.
