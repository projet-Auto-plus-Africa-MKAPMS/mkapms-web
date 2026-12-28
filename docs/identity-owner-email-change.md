# MAIN — Changement d’adresse e-mail par le titulaire (préparation 0201)

Cette capacité est **désactivée par défaut**. Elle ne modifie aucun compte lors du déploiement et n'associe pas les identités SHOP/MAIN. Les comptes d'administration, Direction, employés, revue et comptes sans mot de passe ou adresse actuelle vérifiée restent sur leurs parcours actuels.

Le titulaire connecté réautorise l’action avec son mot de passe et, si activé, son TOTP ou code de secours. La demande propre au compte est valable 15 minutes et requiert deux codes aléatoires indépendants envoyés séparément à l’ancienne et à la nouvelle adresse. Le transport doit confirmer l’acceptation des deux envois ; ce n’est pas une garantie de réception. Une erreur ou une annulation révoque la demande. Les preuves et adresses en attente sont des HMAC, pas des adresses ou codes en clair. Les échecs de confirmation sont bornés et une nouvelle demande invalide la précédente. Le mot de passe, le MFA, l'adresse canonique et la génération de session sont revérifiés avant consommation atomique.

Le changement conserve l’identifiant, les rôles, le mot de passe, les droits et le lien Google existant. Il met à jour uniquement l’adresse canonique et l'identité associée, invalide toutes les sessions et liens de récupération/vérification antérieurs, et exige une nouvelle connexion. La suppression de compte efface également les preuves temporaires. Aucun rattachement de compte selon l’adresse e-mail n’est effectué.

## Conditions avant activation réelle, non réalisées par cette migration
- Contrôler et corriger toutes les portes d'administration/import qui peuvent encore créer ou changer une adresse sans le verrou normalisé commun ; effectuer un précontrôle agrégé des doublons puis une contrainte unique canonique, sous validation distincte. Le verrou existant sérialise les routes publiques et la confirmation de cette procédure, pas les anciens accès administratifs non coopérants.
- Auditer les anciens dossiers, abonnements, notifications et prestations qui pourraient utiliser l'adresse comme clé d’autorisation plutôt que l'identifiant immuable. Ne jamais transférer d'anciens dossiers par réutilisation d'adresse.
- Vérifier le transport transactionnel réel, puis configurer un secret dédié de 32 octets aléatoires en hexadécimal (distinct du JWT), dans le gestionnaire de secrets uniquement. Ne pas mettre `IDENTITY_EMAIL_CHANGE_ENABLED=true` avant ces validations.
- Valider les tests navigateur de l’interface et la migration/CI complète. Aucune adresse de production, aucun e-mail réel et aucune propagation SHOP ne doivent être testés par cette fixture.

Test isolé (base jetable locale nommée exactement `mka_email_change_fixture`, transport injecté factice) :
`DATABASE_URL=postgresql://…/mka_email_change_fixture npm run db:migrate` puis
`DATABASE_URL=postgresql://…/mka_email_change_fixture node --import tsx server/identity-os/__tests__/owner-email-change.integration.test.ts`.
