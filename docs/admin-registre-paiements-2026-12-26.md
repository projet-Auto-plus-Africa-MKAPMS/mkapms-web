# Gestion des paiements MAIN — registre contrôlé
- Les paiements locaux et transactions du moteur interne sont deux registres distincts. Aucune concordance, date bancaire ni revenu n'est déduit uniquement d'un statut payé.
- Les agrégats sont par devise et statut, sans conversion. Jour et mois correspondent à la création UTC des lignes actuellement payées, pas au crédit effectif en banque.
- Consultation Direction avec statut, devise, recherche, pagination stable ; détail par ID exact, références prestataire enregistrées, rapprochement exact ou état indisponible distinct. Aucune lecture des métadonnées arbitraires du prestataire.
- Les audits différencient code déclaré, observations locales et preuve bancaire non vérifiée. Aucune requête au prestataire dans ces audits. Absence de période future d'abonnement signalée.
- Registre des produits conservé, codes distincts même à prix égaux, périodicité et pays réellement enregistrés. La présence d'un produit n'est pas preuve d'un encaissement disponible.
- Capacités préexistantes alimentation catalogue et notification interne conservées, avec confirmation explicite. Aucun déclenchement dans la QA navigateur.
- PostgreSQL fixture test_admin_payments sur loopback uniquement; jamais de données, fonds, remboursements ni notifications de production.
