# Lot opérations et comptes internes

Aucun compte, paiement, document, campagne ou écriture de production n'a été créé par cette mise à jour.

## Corrections effectives
- Comptabilité : paiements enregistrés (100 derniers, filtre/recherche et CSV), devise d'origine ; pièces justificatives réelles avec rattachement à l'écriture ; demandes publicitaires distinctes de revenus encaissés ; alertes, TVA et analytique orientées vers les écritures concernées ; rapports via le vrai journal. Pas de déclaration fiscale inventée, ni de facture créée depuis un simple paiement.
- Centre de pilotage : remplace les données de démonstration par indicateurs du registre et liens directs vers les modules opérationnels. Les initiatives futures ne sont pas déclarées réalisées. Statistiques des enchères restaurées à l’ouverture volontaire, par devise et sans assimiler adjudication à encaissement. Simulation TVA manuelle avec taux libre, export CSV des vrais justificatifs, écritures filtrées et rapports enregistrés.
- Administration : files de validation réelles, comptes professionnels filtrés serveur, centre RH relié aux dossiers/plannings et écritures de salaires ; vue financière réservée à la Direction, montant EUR séparé des autres devises, aucune estimation de bénéfice provenant de paiements.
- Abonnements, statistiques globales et portefeuilles : endpoints internes Direction uniquement ; le collaborateur autorisé au back-office opérationnel n'obtient pas les informations de finance globale.
- Portefeuille : montants par devise et par page, identifiants réels de propriétaires, recherche/pagination. Le statut manuel « payé » enregistre une référence externe d'un virement réalisé hors plateforme (pas de virement bancaire émis). Refuse statut terminal répété et références Stripe déclarées par utilisateur, transaction et verrou de ligne. Ajustement manuel validé par Direction, propriétaire réel, motif obligatoire, transaction atomique. Aucune annulation de demande ne rembourse automatiquement un montant : rapprochement distinct nécessaire.
- Atelier : vues historiques chef atelier/statistiques/flotte liées aux onglets réels ; lecture synthèse et stock propre à la session, erreur distincte d'absence.

## Tests
- 84 refus serveur : 7 rôles non-Direction × 12 procédures financières, URL DB de fixture locale inaccessible, aucun appel de mutation réel (PASS).
- Chromium 320 px en navigateur local : paiements EUR and GNF distincts, justificatif exact, demande de publicité et budget, état wallet, référence de virement requise, accès refusé employé/utilisateur/garage, aucune mutation financière (PASS).
- Aucun PostgreSQL jetable disponible localement ; transition de statut et atomicité non testées sur DB réelle. Ne pas traiter les références manuelles comme preuve bancaire indépendante.
- Compilation complète au niveau du lot global requise.

## Écarts non couverts
Le lot n'implémente pas une déclaration fiscale internationale, les écritures réglementaires de paie, l'encaissement effectif d'une campagne publicitaire, ni un connecteur de virements. Les historiques existants ne sont pas corrigés rétroactivement. Le flux de demande de virement client et les annulations/remboursements nécessitent un audit de concurrence et de rapprochement spécifique. D'autres écrans de sous-services (dont plusieurs anciens écrans Garage, sauvegardes, sécurité, conseil/gouvernance) contiennent encore des données de démonstration à auditer et reconnecter ; ne pas présenter ce lot comme une validation de tous les moteurs.
