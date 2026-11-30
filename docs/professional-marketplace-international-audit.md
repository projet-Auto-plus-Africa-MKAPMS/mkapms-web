# MKA.P-MS — Audit d’intégration du pôle professionnel international

Date : 30 novembre 2026  
Dépôt : `projet-Auto-plus-Africa-MKAPMS/mkapms-web`

## Règles d’intégration

- Le pôle est intégré à la plateforme principale MKA.P-MS.
- SHOP reste séparé et n’est pas modifié.
- Les moteurs existants sont réutilisés ; aucun second registre métier n’est créé.
- Les candidatures passent par une revue MKA.P-MS avant partage à l’entreprise.
- Les justificatifs privés ne doivent pas être exposés publiquement.
- Les règles métier doivent rester extensibles par secteur et par pays.

## Audit de l’existant

| Besoin | État observé | Réutilisation |
| --- | --- | --- |
| Comptes et authentification | Présent | Authentification et procédures protégées existantes |
| Compte professionnel / validation | Présent | `pro-account` et `professional-marketplace` |
| Profil professionnel | Présent | `professional_market_profiles` |
| Secteurs et pays | Partiel mais extensible | Country OS + codes de secteur |
| CV, lettre, diplômes et certifications | Présent sous forme de références de documents | Document OS / moteur documents à renforcer pour le dépôt sécurisé |
| Vérification MKA.P-MS | Présent | Statuts draft, submitted, needs_info, approved, rejected, suspended |
| Missions publiques / privées | Présent au niveau du schéma et du routeur | `professional_missions` |
| Candidature contrôlée | Présent | Statut initial `mka_review` |
| Partage à l’entreprise | Présent | `adminShareApplication` puis décision entreprise |
| Recrutement durable | Présent comme type `emploi` | Même dossier mission, sans créer un moteur séparé |
| Matching compétences / pays / expérience | Présent | `missionsAvailable` |
| Créneaux et disponibilités | Partiel | Les missions portent des créneaux ; disponibilité profil à compléter |
| Bon de mission | Présent | `professional_work_orders` |
| Devis, factures et paiements | Moteurs centraux présents, liaison spécifique à finaliser | Devis, paiement, comptabilité et contrats existants |
| IA estimation / devis / comptes rendus | Moteurs IA existants, branchement métier à finaliser | Estimation Hub, AI Fabric, intelligences |
| Notifications et messagerie | Présent | Notification OS, Messaging OS et messages |
| Scierie / maintenance industrielle | Nouveau profil métier ajouté dans le portail | Secteur et métier extensibles |
| Interface responsive | Renforcée dans cette PR | Portail public mobile, tablette et desktop |

## Parcours cible

1. Un professionnel choisit son secteur et son métier.
2. Il transmet son CV, sa lettre, ses qualifications et ses justificatifs.
3. MKA.P-MS contrôle le dossier et peut demander des compléments.
4. Le professionnel non validé ne voit pas les détails réservés et ne peut pas candidater.
5. Le profil validé reçoit les missions compatibles.
6. La candidature est d’abord créée en revue MKA.P-MS.
7. MKA.P-MS décide si le dossier peut être partagé.
8. L’entreprise consulte le dossier autorisé et accepte ou refuse.
9. L’acceptation produit un bon de mission.
10. Les moteurs de planning, comptes rendus, documents, facturation et paiement poursuivent le cycle.

## Périmètre de cette PR

Cette PR renforce le portail public professionnel et le parcours de dossier, sans toucher à SHOP ni remplacer les moteurs existants. Elle ajoute notamment le métier de mécanicien de scierie et une présentation complète du parcours international.

Les branchements suivants doivent rester suivis dans les prochaines étapes contrôlées : dépôt de fichiers sécurisé de bout en bout, disponibilité avancée, estimation IA sectorielle directement dans le formulaire, devis/facturation liés au bon de mission et tests juridictionnels par pays. Ils ne sont pas simulés par l’interface.
