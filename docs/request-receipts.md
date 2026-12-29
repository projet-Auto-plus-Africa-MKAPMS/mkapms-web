# MKA.P-MS — accusés de réception transactionnels des démarches

## Parcours réellement raccordés

L'accusé part uniquement **après** enregistrement de la demande réelle et de son reçu dans le journal Notification OS. Aucun envoi de prospection, aucun accès à la boîte Gmail et aucun nouvel abonnement. L'adresse du compte actif prévaut sur une adresse modifiable saisie dans un formulaire connecté ; pour un visiteur, seule l'adresse de contact du dossier enregistré est utilisée. La référence du dossier n'est jamais un jeton d'accès. Les préférences e-mail et catégories mutées du compte sont préservées.

| Entrée métier existante | Référence du reçu | État, ne vaut pas décision |
|---|---|---|
| `support.submit` (centre d'aide, contact, réclamation et widgets qui l'appellent) | SUP-id du ticket | Ouvert |
| `partnerEngine.candidater` (partenaire et investisseur, dont invités) | Référence PART existante | Reçue |
| `proAccount.submit` | PRO-id du dossier | En vérification, pas le brouillon ou dossier incomplet |
| `insuranceEngine.demanderDevis` (dont invités) | ASSU existante | Demande enregistrée, ni assureur réellement sollicité ni couverture promis |
| `marketing.createPubRequest` (dont invités) | PUB-id existant | En attente, publicité non acceptée ni diffusée |
| `devis.create`, `controleTechnique.demander` (consomme `devis.create`) | DEV existant | Nouveau, offre/créneau non confirmé |
| `depannage.createRequest` | DEP-id de la demande | Demande de dépannage, aucune mission garantie |
| `depotVente.create` | DV existant | Demande, pas acceptation du véhicule |
| `carteGrise.deposerDemarche`, `carteGrise.createDossier` | Référence du dossier existante | En vérification / documents à vérifier |
| `historique.requestReport` | HIST-id du rapport | En attente, rapport non fourni |
| `transport.book` | TR existant | Demande, ni course ni prix confirmé |
| `reservations.requestLocation` | LOC existant | Demande, non réservée |
| `reservations.demanderVisite` | VIS-id de la demande | Créneau non confirmé |
| `rentalApplications.submit` | LOC-D-id de candidature | Soumise, jamais en brouillon |
| `installments.request` | PF-id de la demande | Demande, ni crédit ni paiement accordé |

Les emails de connexion, récupération, vérification, suppression de compte, paiements et commandes (acompte, checkout, Stripe/webhooks, souscriptions), publication d'annonces, newsletter, avis, suggestions et signalements techniques suivent leurs propres parcours. Aucun envoi ajouté à ces événements ni aux messages internes ; la file générique existante n'est pas consommée par ce changement. Les formulaires qui ne produisent pas de dossier métier ou d'adresse exploitable ne déclenchent pas de reçu. Le reçu ne constitue jamais une validation administrative, une échéance contractuelle, un contrat, un paiement ou une disponibilité fournisseur.

## Protection et fonctionnement

- Réutilisation du transport transactionnel déjà configuré SMTP ou HTTPS Resend (même identité d'envoi MKA.P-MS et mêmes conditions d'activation). Pas de nouveau fournisseur, de clé ni de frais configurés. Templates fixes dans les neuf langues explicites du sélecteur (fr, en, es, de, it, pt, nl, ar, zh), sinon repli français. Jamais de langue déduite du pays. Liens vers les services réels ; pour un visiteur, lien général vers le centre d'aide et référence, pas de suivi public du dossier. Les parcours privés restent protégés par le compte.
- `notif_dispatch_log` reçoit une clé dédiée et un identifiant par dossier (révision de soumission pour un nouveau passage PRO). Les mots du formulaire, pièces, plaque, téléphone, adresse, contact e-mail ou informations financières ne sont jamais reproduits dans l'e-mail ni dans les métadonnées du reçu. Seule la référence métier et un libellé de service apparaissent dans le modèle. HMAC pour les clés transitoires de répétition/destination/anti-abus ; purgés après 48 h. Journaux existants et politiques de conservation des comptes conservés.
- Une soumission identique par le même compte ou exactement le même formulaire invité dans les 2 minutes réutilise le dossier : c'est une fenêtre de reprise de requête, pas un blocage de nouvelle demande. La publication métier et l'enregistrement du reçu sont atomiques lorsque le journal est disponible ; défaillance de l'infrastructure e-mail ne doit pas annuler le dossier.
- Quota d'envoi : 4 tentatives par adresse et par heure, 30 par IP invitée quand disponible, 120 globalement par heure. Le dossier est enregistré même si son accusé est limité. Envoi à une seule adresse, pas de corps libre ni de pièce jointe, en-têtes `Auto-Submitted: auto-generated` et `X-Auto-Response-Suppress: All`. Aucune boucle de réponse à la boîte de réception.
- Statuts du journal : `queued` = reçu durable en attente de tentative ; `processing` = réservation atomique avant appel au prestataire ; `accepted` = le transport a confirmé la prise en charge (pas la livraison ni la lecture) ; `failed` = aucun acquittement certain, expédition indisponible, destinataire modifié ou état ambigu ; `skipped` = préférence, absence d'adresse ou limite d'envoi. Le worker ne reprendra que les nouvelles lignes jamais tentées, pendant une heure. Pas de relance automatique d'une tentative ayant échoué ou dont la prise en charge est incertaine.

## Vérification

Tests de contenu et transport simulé, intégration PostgreSQL jetable avec migrations réelles : parcours publics et authentifiés ci-dessus, propriété, refus d'accès, absence d'e-mail pour brouillon/demande invalide et préférences, absence de fuite, course de réservation, double soumission, limite, échec prestataire, aucun consommateur de la file historique. Aucun e-mail réel envoyé en test. La CI exige les mêmes contrôles et les tests existants avant publication ; l'acceptation réelle en production reste tributaire du transport transactionnel configuré.
