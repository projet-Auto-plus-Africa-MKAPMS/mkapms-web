# Captures Android authentiques — MKA.P-MS 1.7.9 (10709)

## Objet et limites

Cette recette produit uniquement des captures **réelles d'un système Android émulé**, depuis les cinq applications natives installées. Ce n'est pas une maquette, une capture Chromium redimensionnée, un cadre de téléphone ou une preuve de test sur un appareil physique. Aucun compte réel, identifiant, achat, message IA, soumission de formulaire ou accès aux données internes n'est utilisé. Aucun déploiement ni publication sur Google Play.

Les écrans WebView chargent le service public réellement déployé à l'instant de la capture. Le contenu natif est celui des AAB source exacts 10709 ; la partie web en ligne peut être à une version ultérieure. Les captures doivent rester cohérentes avec ce qui est réellement accessible aux utilisateurs de l'application.

## Exécution CI

Déclencher manuellement le workflow **Captures Android authentiques (recette Google Play)**. Il utilise l'artefact GitHub 17907308547 du run 51935917733 (ZIP SHA-256 `ee63ec8003a43054ef76245a769252b4e22678d665f0e27dfbcf7604695fff3c`), tant qu'il est disponible. Les 5 hashes AAB sont vérifiés individuellement. Aucun changement de version n'est nécessaire pour cette recette.

Bundletool officiel 1.18.3 dérive des APK universels de test signés avec une clé fictive jetable. Le code et les ressources viennent des vrais AAB vérifiés ; la signature de recette n'est **pas** la signature Play App Signing. Les APK et la clé ne sont jamais livrés, ni déposés comme artefacts ou distribués aux utilisateurs. Le workflow n'accède à aucun secret de signature.

Trois profils AVD réels sont configurés avant démarrage Android 15/API 35,
en format **9:16 natif**, conformément au contrôle observé dans Play Console :
- Phone : 1080 × 1920, 420 dpi, diagonale virtuelle ≈ 5,25 pouces.
- Tablette 7 pouces : 1080 × 1920, 315 dpi, ≈ 6,99 pouces.
- Tablette 10 pouces : 1440 × 2560, 294 dpi, ≈ 9,99 pouces.

Les originaux du run 52066672861 restent inchangés. Ils apportent la preuve de
captures Android réelles, mais leurs proportions non-9:16 peuvent être refusées
par le formulaire. Ce nouveau run recapture les cinq applications aux dimensions
natives choisies, jamais par recadrage des anciennes images.

Le script confirme le matériel virtuel, le paquet actif, la version, les dimensions
natives et le texte du véritable écran accessible avant toute candidature à la
fiche Play. Les liens Android publics MAIN explicitement autorisés (achat,
location, pièces, devis, accueil) facilitent la recette lorsque la vidéo empêche
la hiérarchie native de se stabiliser. PRO revient à sa propre entrée avant une
nouvelle navigation : aucun lien MAIN ne redirige une variante dédiée. Le bandeau
de mesure d'audience peut seulement être refusé sur l'émulateur jetable.

En cas d'indisponibilité de la hiérarchie native, une capture ADB réelle du paquet
toujours au premier plan peut être enregistrée **uniquement comme preuve QA à
examiner visuellement** : elle n'est jamais marquée candidate. Une erreur de
chargement connue, un écran vide, une capture hors dimensions/format,
transparente ou identique à une autre sont refusés. Seule la conversion sans
redimensionnement vers PNG 24-bit RGB est autorisée.

## Exécution locale avec les APK officiels déjà vérifiés

Si un émulateur SDK Android est réellement disponible, installer **uniquement** les APK standard signés téléchargés de Play Console et vérifiés cryptographiquement. Les nommer dans un dossier de recette `com.mkapms.app.apk`, `com.mkapms.pro.apk`, `com.mkapms.command.apk`, `com.mkapms.intelligence.apk`, `com.mkapms.investor.apk`. Les fichiers originaux ne sont pas modifiés. Le script compare leurs SHA-256 aux cinq APK exacts.

Sur un AVD configuré aux dimensions ci-dessus, fraîchement démarré, sans compte utilisateur :
```sh
python3 scripts/capture-android-store-screens.py --serial emulator-5554 \
  --device phone --apks /chemin/recette/apks \
  --aapt2 /chemin/sdk/build-tools/36.0.0/aapt2 \
  --out /chemin/recette/captures --source official-10709-play-signed
```
Utiliser `tablet7` et `tablet10` pour les autres AVD. Pillow est nécessaire. Le script refuse tout numéro de série physique. Ne jamais utiliser un téléphone contenant un compte client ni effacer ses données.

## Livrables et contrôle humain

Chaque artefact CI `android-native-screens-10709-9x16-<profil>` contient uniquement les PNG réels et des JSON `capture.json` / `summary-<profil>.json` : paquet, version, modèle virtuel, taille, hash, écran attendu, état, échecs et distinction candidat fiche / preuve QA. Aucun écran n'est inventé lorsqu'une route ne peut pas être ouverte. Un échec de navigation, une indisponibilité réseau ou un minimum de deux écrans non atteint est signalé, pas caché. Le champ listing_status distingue explicitement le résultat de la recette du nombre minimal de candidats vérifiés. Le résultat ne signifie pas automatiquement que Google Play accepte la fiche.

Les parcours accessibles sans connexion sont capturables (achat/location, garage/pièces, assistant IA public sans envoyer de message, présentation investisseur). Les écrans privés PRO/IA/Investisseur et surtout COMMAND ne sont pas accessibles sans compte autorisé. Les captures d'accès réservé/connexion sont identifiées comme **preuves QA uniquement**. Ne pas les présenter comme un tableau de bord authentifié. Pour compléter la fiche COMMAND avec des écrans significatifs, une session de revue expressément autorisée, sans données réelles et clairement signalée, doit être organisée séparément ; aucun accès privé n'est contourné.

Passer en revue chaque PNG réel avant de sélectionner les deux à huit captures pertinentes par type d'appareil. Quatre captures significatives sont recommandées lorsque le parcours le permet. Ne jamais substituer une vue navigateur desktop à un Chromebook ou une tablette. Aucun Chromebook, téléviseur, montre ou appareil physique n'a été testé par ce workflow.

Exigences Play officielles : https://support.google.com/googleplay/android-developer/answer/9866151 (JPEG ou PNG 24-bit sans alpha, dimensions 320–3840, ratio max 2,3 pour phone/tablette ; expérience réelle). Référence Android AVD : https://developer.android.com/studio/run/managing-avds.
