# Préparation du périmètre 3D MKA.P-MS — décision et architecture du pilote

**État vérifié le 26/12/2026, plateforme principale uniquement.** Ce document complète l'audit `docs/visualisation-vehicules-360-2026-12-26.md`. Il ne crée ni moteur fictif, ni modèle de véhicule, ni visualiseur en production, ni service de fabrication. Les photos et vidéos 360° existantes restent un parcours complet.

## 1. Deux usages distincts à ne pas confondre

| Usage | Ce que le dépôt prouve | Ce qui manque |
|---|---|---|
| Présentation commerciale d'un véhicule | `Vendre.tsx` sépare les vidéos ordinaires et 360° ; `annonces.get` restitue les médias des annonces ; `vehicleMedia.ts` les projette et `VehicleVideoGallery.tsx` lit les vidéos réellement déposées. Les fiches de vente et location conservent leurs photos. | Un modèle géométrique autorisé, un stockage de fichier 3D, un contrôleur de validation et un visualiseur réel. Aucune conversion automatique vidéo→3D n'est démontrée. |
| Connaissance industrielle / conception | `server/knowledge-engine/schema.ts` possède des sources et provenances (`ake_sources`, `ake_provenance`) ; `server/parts-engine/schema.ts` distingue références canoniques, données fournisseur, enrichissements et validations humaines ; `document-os` gère les dossiers et preuves de documents. | Un dossier de conception géométrique versionné et des données de source autorisées, une méthode de contrôle, des droits distincts de fabrication, un outil CAO qualifié. Aucun parcours de fabrication 3D/métal ou interface machine ne ressort de l'audit. |

Le plan visuel historique prévoit notamment photos, vidéo et visite 360°. Le plan industriel prévoit provenance, géométries disponibles, mesures et validation humaine. Aucun format GLB/glTF/OBJ/STL, dépendance de rendu 3D, modèle publié, moteur CAO ou fournisseur 3D adapté n'est spécifié ni raccordé dans la version examinée. Les notes historiques relatives au Centre Cyber-Électrique ne constituent pas une implémentation ou une autorisation d'agir sur un véhicule ou une machine.

### Points d'entrée existants

- Dépôt `/vendre`, gestion vendeur `/vente/photos/:id` (protégée) : les médias dépendent d'une annonce et de son propriétaire.
- Fiches `/acheter/mkapms-officiel/vehicule/:id`, `/acheter/professionnel/vehicule/:id`, `/acheter/particulier/vehicule/:id`, `/louer/particulier/vehicule/:id` : photos et vidéos de l'annonce, pas de vue 3D. Ne pas altérer les galeries, prix, contacts, droits ou parcours existants.
- `/admin/connaissance` et rubrique « Mémoire automobile » de `/admin` : gestion de connaissances et de provenances. Pas de CAO.
- `/catalogue-technique` (accès protégé) : documents et données techniques, pas de géométrie mesurée.
- `/labs/reseau-usines` : écran de module statique, pas une usine connectée ni un logiciel de fabrication.
- `mediaAuthenticity` : routeur de provenance/empreinte/étiquetage avec décision de direction. Les types déclarés actuels sont image, vidéo, audio, document et inconnu. Ne pas transformer une validation de fichier en garantie d'identité du bien représenté.

## 2. Décision proposée : pilote commercial GLB autonome, seulement si le propriétaire confirme ce périmètre

Le GLB est un conteneur binaire normalisé de glTF. Il convient à une visualisation web sans service de génération payant, si le modèle est effectivement fourni et autorisé. Il n'est pas un format CAO de fabrication. La décision sur un futur visualiseur reste conditionnée au périmètre confirmé et à un premier modèle réel autorisé.

**Contrat d'actif à créer dans le moteur média existant (proposition, non présent en base) :**

- identifiant d'actif interne, référence d'annonce et propriétaire autorisé ; pas de correspondance automatique sur la marque/modèle seuls ;
- classe déclarée : capture du véhicule effectivement annoncé, ou modèle de référence constructeur sous licence. Affichage différent et explicite : « modèle de référence, non représentation de l'état réel du véhicule » si nécessaire ;
- source et autorisation d'usage, version, date, restriction de publication/territoire, empreinte SHA-256, type MIME `model/gltf-binary`, taille et profil glTF retenu ;
- résultat de contrôle structurel, compte de triangles/meshes/textures, dimensions utiles au rendu uniquement, motif d'échec et état de disponibilité ; un contrôle technique de fichier ne prouve ni état, ni accident, ni kilométrage ;
- état distinct du statut de l'annonce : brouillon → quarantaine → contrôlé techniquement → droits confirmés/revue humaine → publié ; retrait/révocation immédiats possibles. Pas de publication ni de génération automatique.

**Stockage et sécurité :**

1. Ne pas détourner `/api/upload` ni les colonnes photo/vidéo. Aujourd'hui cet endpoint utilise un stockage multipart mémoire, jusqu'à 50 Mio par fichier et un retour en base64, avec allowlist image/vidéo/document ; il ne valide pas la structure GLB. Les fichiers GLB demandent un flux dédié limité, authentifié et autorisé sur l'annonce **avant** réception de grosses données. Ne pas élargir le passage de MIME génériques.
2. Prévoir un stockage d'objets privé, quarantaine, clé d'objet non devinable, transfert borné et empreinte calculée sur les octets reçus ; base = métadonnées et référence, pas un GLB en JSON/base64. URL publique délivrée seulement si annonce et média sont publiés et autorisés ; lien court signé ou autre mécanisme d'accès réel, pas une URL arbitraire du vendeur. Pas d'envoi à un fournisseur externe ni à un autre compte.
3. Premier profil strict : GLB v2, JSON + BIN embarqué, pas de dépendance URI externe, URI data, archives, extensions/décodeurs non approuvés, code ou shaders arbitraires. Valider en worker isolé avec limites d'octets, mémoire, temps, dimensions d'image et complexité ; utiliser le validateur officiel Khronos et compléter ses contrôles par la politique de sécurité du projet. Les métadonnées publiques ne transmettent pas les documents de droits ni les chemins privés. Ne pas considérer l'extension ou MIME comme preuve.
4. Limites initiales proposées à **mesurer et ajuster** sur mobile : 10 Mio de fichier, 512 Kio de JSON, 100 000 triangles, textures ≤ 2 048 px côté, un seul modèle chargé à la demande. Mesurer aussi mémoire GPU, décompression, nombre de matériaux et temps réel de rendu. Limites non activées actuellement et non garanties sans essais.
5. Intégrer au moteur média/authenticité pour empreinte et provenance, au moteur annonces pour relation et autorisations, et au registre moteur pour la santé. Ajouter uniquement les capacités réellement vérifiées ; une table ou un bouton ne prouve pas l'activation d'un fournisseur. Prévoir conservation/suppression de compte, retrait du média et audit de publication dès la conception.

**Interface proposée :** une action « Voir en 3D » uniquement si un vrai modèle autorisé est publié. Pas de badge 3D sur une vidéo 360° ni modèle générique de substitution. Chargement du moteur de rendu au clic ; rotation/zoom contrôlés au clavier, souris et tactile, réinitialisation accessible, sans mouvement imposé, sans AR/caméra. En cas d'absence, de navigateur sans WebGL, de réseau lent, de perte de contexte graphique ou d'échec, la galerie photo/vidéo reste disponible. On peut comparer des bibliothèques Web de rendu glTF telles que <model-viewer> ou une intégration contrôlée de WebGL ; aucune dépendance n'a été ajoutée au dépôt, aucune version ni fournisseur retenu à ce stade.

## 3. Piste industrielle, séparée et sans fabrication automatique

Réutiliser le catalogue pièces et le moteur de connaissance : référence OEM/canonique et version, document de source, droit d'utilisation explicite, unités, méthode de mesure, date, responsable, tolérances, incertitude et incompatibilités. Les droits d'afficher et les droits de reproduire une géométrie sont distincts. Un modèle commercial ne devient pas un dossier de fabrication, même si sa géométrie est parseable. Ne pas dériver de mesure précise d'une vidéo, d'une photo ou d'un mesh de présentation. Aucun contrôle machine, firmware, commande d'impression, modification de calculateur, ni mise en production ne fait partie de ce pilote.

Progression future gouvernée : source reçue → source et droits vérifiés → dossier technique → étude de faisabilité → prototype civil autorisé → essais et revue d'ingénierie → validation explicite. Le dossier contient les éléments réels fournis, signale les données absentes et conserve les versions. Les futurs outils CAO/ingénierie, stockage confidentiel et dispositifs de production restent des décisions séparées, pas des boutons de démonstration. La mémoire automobile ne doit recevoir que les connaissances autorisées, sourcées et validées pour cet usage.

## 4. Preuve locale réalisée : validité d'une géométrie synthétique, pas d'un véhicule

Un triangle original de test (trois sommets, aucune texture, caméra, animation ni véhicule) a été encapsulé en GLB 2.0 de 424 octets. Le validateur officiel Khronos `gltf-validator@2.0.0-dev.3.10` installé **uniquement dans un répertoire temporaire d'essai** a renvoyé 0 erreur et 0 avertissement, avec 0 appel de ressource externe. Une porte d'exemple a rejeté six cas : mauvaise signature, fichier tronqué, version incompatible, URI distante, URI data et extension requise non approuvée. Empreinte de la fixture : `99dfdad83b8240acdb74c916cff14d3b8ef586a5d1fb604ceac437454e1fc480`.

Cette preuve établit seulement qu'un format de pilote peut être contrôlé hors ligne. Elle ne constitue ni un validateur de production complet, ni un rendu interactif, ni une validation d'un vrai bien ou d'une pièce industrielle. Aucun modèle réel n'a été importé, aucune dépendance du dépôt changée, aucune capacité 3D activée.

## 5. Conditions pour un premier résultat visible

Le premier lot de code doit attendre deux faits : **le type de 3D choisi** (présentation commerciale ou dossier de conception) et **un vrai actif fourni ou autorisé**. Pour le pilote commercial : fournir un GLB de référence ou une capture licenciée, préciser l'annonce ou la référence, les droits (affichage, pays, durée) et contacter uniquement les titulaires de droits par canal autorisé. Pour le pilote industriel : fournir le document/géométrie original, sa source et les droits de l'étudier ; choisir un cas civil non critique à valider avec un professionnel. Les clés des éventuels stockages/fournisseurs doivent être configurées via portail sécurisé, jamais communiquées par message ou inscrites dans le code. Aucun achat ni abonnement nécessaire pour la preuve locale.

**Critères de réception du pilote commercial futur :** refus des fichiers malformés et ressources externes ; contrôle de droits, refus inter-compte ; publication seulement approuvée ; véritable rotation/zoom du modèle autorisé ; fermeture et reprise sans fuite ; photos et 360 inchangées ; affichage mobile 320/390/768/1440, WebKit/Chromium, appareil Android/iOS/iPad réel avant déclaration de support natif ; réseau lent/hors-ligne, taille et mémoire mesurées ; compte supprimé ou publication retirée inaccessible ; audit sans secrets. Tests unitaires, fixtures locales uniquement, inventaires moteur/sections, typecheck, build et CI complets avant toute fusion.

Références techniques primaires : [Spécification glTF 2.0 (Khronos)](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html), [validateur officiel Khronos](https://github.com/KhronosGroup/glTF-Validator), [documentation du candidat model-viewer](https://modelviewer.dev/docs/). Les recommandations de seuils et d'architecture ci-dessus sont des choix de pilote proposés, pas des garanties des standards.
