/**
 * Points 104-107 — Event Bus central : catalogue des événements et des
 * abonnements.
 *
 * Un moteur ne lit ni n'écrit jamais dans les tables d'un autre : il publie un
 * événement, et le bus le remet aux moteurs abonnés. Ce fichier est le contrat :
 * ce qui peut être publié, et qui l'écoute. Un événement publié sans abonné
 * n'est pas une erreur silencieuse — il est affiché comme « orphelin ».
 */

/** Domaines d'événements — sert au regroupement à l'écran. */
export const DOMAINES = [
  "annonce",
  "produit",
  "paiement",
  "moteur",
  "utilisateur",
  "contenu",
  "code",
  "pays",
  "service",
  "vehicule",
  "logistique",
  "document",
  "commande",
] as const;

export type Domaine = (typeof DOMAINES)[number];

export interface EventTypeSpec {
  /** Clé stable. Ex : "annonce.publiee". */
  code: string;
  domaine: Domaine;
  label: string;
  /** Ce que l'événement signifie réellement, pas ce qu'on aimerait qu'il fasse. */
  description: string;
  /** Champs attendus dans la charge utile. Un champ manquant fait échouer la remise. */
  champs: string[];
  /** Moteurs qui publient légitimement cet événement. */
  emetteurs: string[];
}

export const EVENT_TYPES: EventTypeSpec[] = [
  {
    code: "bus.diagnostic.manuel", domaine: "moteur", label: "Diagnostic technique du bus (audit uniquement)",
    description: "Test de remise sans donnée, sans effet métier ni assertion de santé. Remis uniquement au journal d'audit, jamais aux moteurs métier ou à la mémoire de l'assistant.",
    champs: [], emetteurs: ["pdg", "continuous_test"],
  },
  {
    code: "outreach.contact_created", domaine: "service", label: "Contact prospect enregistré",
    description: "Le moteur de prospection a enregistré un contact ; seule sa référence interne circule.",
    champs: ["outreachContactId"], emetteurs: ["partner_outreach_engine"],
  },
  {
    code: "outreach.status_changed", domaine: "service", label: "Statut de prospection modifié",
    description: "Transition enregistrée par une personne autorisée, identifiants internes et statuts uniquement.",
    champs: ["outreachContactId", "actorId", "from", "to"], emetteurs: ["partner_outreach_engine"],
  },
  {
    code: "outreach.response_recorded", domaine: "service", label: "Réponse prospect enregistrée",
    description: "Une réponse a été enregistrée dans le dossier ; aucun contenu ni moyen de contact n'est diffusé.",
    champs: ["outreachContactId"], emetteurs: ["partner_outreach_engine"],
  },
  {
    code: "annonce.publiee",
    domaine: "annonce",
    label: "Annonce publiée",
    description:
      "Une annonce véhicule vient d'être publiée ou remise en ligne. Déclenche la mise sous surveillance d'indexation et la soumission active.",
    champs: ["annonceId"],
    emetteurs: ["annonces"],
  },
  {
    code: "annonce.modifiee",
    domaine: "annonce",
    label: "Annonce modifiée",
    description:
      "Le contenu public d'une annonce a changé : la page doit être resoumise, sans quoi les moteurs gardent l'ancienne version.",
    champs: ["annonceId"],
    emetteurs: ["annonces"],
  },
  {
    code: "piece.modifiee",
    domaine: "produit",
    label: "Pièce déposée, modifiée ou vendue",
    description:
      "Le catalogue produit a bougé : la fiche Google, le flux et le stock doivent suivre. Ne concerne jamais les véhicules.",
    champs: ["source", "sourceId", "declencheur"],
    emetteurs: ["pieces", "product_engine"],
  },
  {
    code: "paiement.reussi",
    domaine: "paiement",
    label: "Paiement encaissé",
    description:
      "Le prestataire a confirmé l'encaissement. Seule cette confirmation fait foi — un retour de navigateur n'en est pas une.",
    champs: ["reference"],
    emetteurs: ["payment"],
  },
  {
    code: "paiement.echoue",
    domaine: "paiement",
    label: "Paiement refusé",
    description:
      "Un encaissement a échoué. Un échec répété est un signal de panne, pas une fatalité client.",
    champs: ["reference", "motif"],
    emetteurs: ["payment"],
  },
  {
    code: "moteur.degrade",
    domaine: "moteur",
    label: "Moteur dégradé ou hors service",
    description:
      "Une sonde a relevé un moteur hors de son état normal. Le Système Intelligent ouvre une alerte au lieu d'attendre qu'un client la découvre.",
    champs: ["moteur", "etat"],
    emetteurs: ["engine_registry", "monitoring"],
  },
  {
    code: "moteur.migration_echouee",
    domaine: "moteur",
    label: "Migrations de schéma échouées au démarrage",
    description:
      "Le Core n'a pas pu appliquer les migrations : les tables attendues par les moteurs peuvent manquer. Le Système Intelligent ouvre une alerte critique, MKA.P-MS AI retient la cause exacte.",
    champs: ["moteur", "etat", "detail"],
    emetteurs: ["core"],
  },
  {
    code: "moteur.retabli",
    domaine: "moteur",
    label: "Moteur rétabli",
    description: "Un moteur précédemment dégradé est revenu à un état normal.",
    champs: ["moteur"],
    emetteurs: ["engine_registry", "monitoring"],
  },
  {
    code: "intelligences.echange",
    domaine: "contenu",
    label: "Échange MKA.P-MS AI",
    description:
      "Une question a été posée à MKA.P-MS AI (côté direction ou côté public) et une réponse a été tentée. L'événement porte le résultat réel et, en cas d'échec, une cause diagnostique bornée facultative (les anciens événements restent valides).",
    champs: ["sessionId", "cote", "ok"],
    emetteurs: ["intelligences"],
  },
  // Point 138 — les événements de la liste qui n'existaient pas encore. Un
  // événement déclaré mais jamais émis reste visible comme « jamais publié » à
  // l'observabilité : c'est un manque nommé, pas une case cochée.
  {
    code: "compte.cree",
    domaine: "utilisateur",
    label: "Compte créé",
    description:
      "Un compte vient d'être créé. Sert au parcours d'activation, au routage vers le bon univers et à la détection d'inscriptions automatisées.",
    champs: ["userId", "role"],
    emetteurs: ["auth", "account_routing"],
  },
  {
    code: "avis.cree",
    domaine: "contenu",
    label: "Avis déposé",
    description:
      "Un avis vient d'être déposé : la réputation du professionnel concerné et les données structurées de sa page doivent suivre.",
    champs: ["avisId", "cible"],
    emetteurs: ["reputation_engine"],
  },
  {
    code: "bouton.casse",
    domaine: "code",
    label: "Bouton ou destination cassée",
    description:
      "Un contrôle a relevé un bouton sans destination réelle ou une route inconnue. Un client qui clique dans le vide abandonne : c'est une panne, pas un détail d'affichage.",
    champs: ["ecran", "element"],
    emetteurs: ["continuous_test", "redirection"],
  },
  {
    code: "code.deploye",
    domaine: "code",
    label: "Code déployé",
    description:
      "Une mise en production a eu lieu. Déclenche la comparaison avant/après et remet le relevé de code à jour.",
    champs: ["version"],
    emetteurs: ["command_center", "resilience"],
  },
  {
    code: "seo.erreur",
    domaine: "contenu",
    label: "Erreur de visibilité",
    description:
      "Une page publique est refusée, non indexable ou en erreur côté moteur de recherche. Sans signal, la perte de visibilité ne se voit qu'au chiffre d'affaires.",
    champs: ["url", "motif"],
    emetteurs: ["seo", "indexation"],
  },
  {
    code: "service.cree",
    domaine: "service",
    label: "Service ou univers ouvert",
    description:
      "Un service, un univers ou une mini-plateforme vient d'être ouvert. Le registre, les permissions et la visibilité doivent en tenir compte.",
    champs: ["service"],
    emetteurs: ["engine_registry", "pro_portal"],
  },
  {
    code: "pays.active",
    domaine: "pays",
    label: "Pays activé",
    description:
      "Un pays vient d'être activé : ses règles, sa devise, sa langue et ses restrictions s'appliquent à partir de cet instant.",
    champs: ["countryCode"],
    emetteurs: ["country_policy", "country_os"],
  },
  {
    code: "vehicule.risque_import",
    domaine: "annonce",
    label: "Risque d'importation bloquant",
    description:
      "Un acheteur consulte un véhicule qu'il ne pourra pas immatriculer chez lui. Publié uniquement quand le risque est bloquant : c'est une vente perdue et un litige évité.",
    champs: ["annonceId", "paysDestination"],
    emetteurs: ["import_risk"],
  },
  {
    code: "livraison_vehicule.acceptee",
    domaine: "service",
    label: "Acheminement de véhicule accepté",
    description:
      "Un client a accepté un devis d'acheminement : l'expédition existe et engage un prix. Publié pour que la comptabilité et la direction voient l'engagement au moment où il est pris.",
    champs: ["expeditionId", "reference", "total", "qualitePrix"],
    emetteurs: ["livraison_vehicule"],
  },
  {
    code: "livraison_vehicule.etape_bloquee",
    domaine: "service",
    label: "Étape d'acheminement bloquée",
    description:
      "Une étape (douane, enlèvement, transport) est bloquée. Un véhicule immobilisé sans que personne ne le sache est un litige qui grossit chaque jour.",
    champs: ["expeditionId", "etape", "note"],
    emetteurs: ["livraison_vehicule"],
  },
  {
    code: "livraison_vehicule.prix_indisponible",
    domaine: "service",
    label: "Prix d'acheminement non chiffrable",
    description:
      "Un devis a été demandé sans barème applicable : le client repart sans prix. C'est une vente perdue mesurable, pas un incident technique.",
    champs: ["mode", "categorie", "paysDepart", "paysArrivee", "manques"],
    emetteurs: ["livraison_vehicule"],
  },
  {
    code: "livraison_vehicule.validation_requise",
    domaine: "service",
    label: "Acheminement transfrontalier à valider",
    description:
      "Le Country Policy Engine a rendu un verdict « validation requise » pour l'importation dans le pays d'arrivée : l'expédition est créée mais ne peut pas être planifiée tant qu'un humain de la direction ne l'a pas autorisée.",
    champs: ["expeditionId", "reference", "paysArrivee", "motif"],
    emetteurs: ["livraison_vehicule"],
  },
  {
    code: "livraison_vehicule.baremes_initialises",
    domaine: "service",
    label: "Barème interne d'acheminement posé",
    description:
      "Le moteur a posé son barème interne de départ sur un registre vide (non vérifié, mondial). La direction doit vérifier ou remplacer chaque ligne : tant qu'elle ne l'a pas fait, les devis restent « confirmation requise ».",
    champs: ["baremes", "verifies", "source"],
    emetteurs: ["livraison_vehicule"],
  },
  {
    code: "estimation.incomplete",
    domaine: "service",
    label: "Coût total d'acquisition non chiffrable",
    description:
      "Un acheteur a demandé le coût complet d'un véhicule (valeur, acheminement, importation, pièces) et au moins un volet obligatoire n'a pas de source. Publié pour que la direction sache quelles sources achètent réellement une vente.",
    champs: ["annonceId", "paysDepart", "paysArrivee", "manques"],
    emetteurs: ["estimation"],
  },
  {
    code: "bouton.sans_action",
    domaine: "service",
    label: "Bouton sans action réelle",
    description:
      "Un utilisateur a cliqué sur un bouton dont l'action n'existe pas encore, ou dont la destination est introuvable. Publié pour que l'écran cassé remonte au clic réel, sans attendre qu'un agent le retrouve à la main.",
    champs: [
      "code",
      "ecran",
      "manque",
      "moteur",
      "composant",
      "typeErreur",
      "contexte",
      "route",
      "permission",
      "evenement",
      "dependance",
      "elementsTechniques",
      "gravite",
      "actionPossible",
    ],
    emetteurs: ["boutons"],
  },
  {
    code: "cliquables.audit_termine",
    domaine: "code",
    label: "Auto-branchement — passe terminée",
    description:
      "Le module d'auto-branchement vient de relire tous les éléments cliquables des écrans : combien sont pilotés par le Moteur de boutons, combien ne déclenchent rien, combien de destinations n'existent pas. État de fait daté, pas une impression d'écran.",
    champs: ["total", "ecrans", "couvertureMoteur", "sansAction", "destinationsMortes"],
    emetteurs: ["auto_branchement"],
  },
  {
    code: "cliquable.destination_morte",
    domaine: "code",
    label: "Destination citée mais inexistante",
    description:
      "Plusieurs écrans envoient vers une page qui n'existe pas et qu'aucune règle du Moteur de Redirection ne rattrape. Publié avant qu'un client tombe dessus, avec le nombre d'endroits concernés.",
    champs: ["destination", "occurrences", "ecrans"],
    emetteurs: ["auto_branchement"],
  },
  {
    code: "ecrans.vides_recenses",
    domaine: "code",
    label: "Écrans annoncés mais vides",
    description:
      "Des écrans sont atteignables et listés au sommaire de leur section, mais n'affichent qu'un gabarit sans contenu. Publié pour que la direction sache ce qui est annoncé au visiteur sans être livré.",
    champs: ["vides", "total", "sections", "principales"],
    emetteurs: ["auto_branchement"],
  },
  {
    code: "atelier.validation_enregistree",
    domaine: "service",
    label: "Validation d'atelier enregistrée",
    description:
      "Une validation interne ou un contrôle qualité vient d'être écrit côté serveur : le « validé » de l'écran est désormais opposable, avec son auteur et ses points contrôlés.",
    champs: ["validationId", "dossier", "type", "conforme"],
    emetteurs: ["atelier"],
  },
  {
    code: "atelier.controle_non_conforme",
    domaine: "service",
    label: "Contrôle d'atelier non conforme",
    description:
      "Un dossier a été contrôlé et n'est pas conforme. Un véhicule rendu dans cet état revient toujours : le Système Intelligent ouvre l'alerte au lieu d'attendre la réclamation du client.",
    champs: ["dossier", "type", "points"],
    emetteurs: ["atelier"],
  },
  {
    code: "atelier.stock_bas",
    domaine: "service",
    label: "Stock de pièces au niveau d'alerte",
    description:
      "Une référence du stock garage est tombée sous son seuil réel. Le Moteur d'Atelier ouvre lui-même la proposition de réapprovisionnement (atelier.reappro_proposee) ; la commande reste une décision humaine.",
    champs: ["garageId", "reference", "quantite", "seuil"],
    emetteurs: ["atelier"],
  },
  {
    code: "atelier.reappro_reglages_modifies",
    domaine: "service",
    label: "Réglages de réapprovisionnement modifiés",
    description:
      "Un garage a fixé son plafond d'engagement mensuel, son fournisseur habituel ou l'ouverture automatique des propositions. Sans plafond, aucune commande ne peut partir.",
    champs: ["garageId", "plafondMensuelCents", "propositionAuto", "fournisseur"],
    emetteurs: ["atelier"],
  },
  {
    code: "atelier.reappro_proposee",
    domaine: "service",
    label: "Proposition de réapprovisionnement ouverte",
    description:
      "Une ligne de stock sous seuil a une proposition persistante, en attente d'une décision humaine de l'atelier. Une proposition qui reste sans décision est une rupture qui dure.",
    champs: ["propositionId", "garageId", "reference", "quantiteProposee", "origine", "prixConnu"],
    emetteurs: ["atelier"],
  },
  {
    code: "atelier.reappro_decidee",
    domaine: "service",
    label: "Proposition de réapprovisionnement décidée",
    description:
      "Un humain de l'atelier a validé (quantité et prix fixés) ou refusé (motif exigé) une proposition. La décision est opposable : qui, quand, pourquoi.",
    champs: ["propositionId", "garageId", "reference", "decision", "quantite", "motif"],
    emetteurs: ["atelier"],
  },
  {
    code: "atelier.commande_fournisseur_passee",
    domaine: "service",
    label: "Commande fournisseur passée",
    description:
      "Engagement financier réel de l'atelier, sous son plafond mensuel, sur des propositions validées. Le statut dit si le bon est réellement parti par email ou reste à transmettre.",
    champs: ["commandeId", "numero", "garageId", "fournisseur", "totalCents", "lignes", "statut", "engageApresCents", "plafondCents"],
    emetteurs: ["atelier"],
  },
  {
    code: "atelier.commande_fournisseur_receptionnee",
    domaine: "service",
    label: "Commande fournisseur réceptionnée",
    description:
      "Les pièces sont entrées en stock, un mouvement par ligne au nom de la commande. La rupture est réellement close, pas déclarée close.",
    champs: ["commandeId", "numero", "garageId", "piecesEntrees", "lignes"],
    emetteurs: ["atelier"],
  },
  {
    code: "atelier.commande_fournisseur_annulee",
    domaine: "service",
    label: "Commande fournisseur annulée",
    description:
      "Une commande non réceptionnée a été annulée avec motif ; ses propositions redeviennent validées car la rupture n'a pas disparu.",
    champs: ["commandeId", "numero", "garageId", "motif", "totalCents"],
    emetteurs: ["atelier"],
  },
  {
    code: "atelier.reappro_plafond_depasse",
    domaine: "service",
    label: "Commande refusée : plafond mensuel dépassé",
    description:
      "Une commande a été refusée par le moteur parce qu'elle dépassait le plafond d'engagement du garage. Soit le plafond est trop bas, soit l'atelier sur-commande : la direction doit trancher.",
    champs: ["garageId", "plafondCents", "engageCents", "demandeCents"],
    emetteurs: ["atelier"],
  },
  {
    code: "atelier.reappro_plafond_proche",
    domaine: "service",
    label: "Plafond mensuel de réapprovisionnement presque atteint",
    description:
      "L'engagement du mois dépasse 90 % du plafond du garage : les prochaines ruptures ne pourront plus être commandées sans décision.",
    champs: ["garageId", "plafondCents", "engageCents"],
    emetteurs: ["atelier"],
  },
  {
    code: "atelier.rdv_reporte",
    domaine: "service",
    label: "Rendez-vous atelier reporté",
    description:
      "Un rendez-vous a changé de date avec son motif. Un report non tracé est un client qui se présente pour rien.",
    champs: ["rdvId", "nouvelleDate", "motif"],
    emetteurs: ["atelier"],
  },
  {
    code: "intelligences.domaine",
    domaine: "moteur",
    label: "Domaine d'Intelligence ouvert ou fermé",
    description:
      "Le PDG a ouvert ou fermé un domaine de l'assistant. Un domaine fermé sans trace est une réponse refusée sans que personne sache pourquoi.",
    champs: ["code", "actif"],
    emetteurs: ["intelligences"],
  },
  {
    code: "media.analyse",
    domaine: "contenu",
    label: "Média analysé",
    description:
      "Un média (photo, pièce justificative) a reçu son niveau d'authenticité et son score. Un média douteux non signalé finit publié.",
    champs: ["mediaId", "niveau", "score"],
    emetteurs: ["media_authenticity"],
  },
  {
    code: "media.decision",
    domaine: "contenu",
    label: "Décision humaine sur un média",
    description:
      "Un incident média a été tranché par un humain (accepté, rejeté). Sans cette trace, la décision n'est ni auditable ni apprise.",
    champs: ["mediaId", "decision"],
    emetteurs: ["media_authenticity"],
  },
  // LOT 2 du Plan Maître Fournisseurs — Vehicle Engine (véhicules
  // uniquement). Sans abonné pour l'instant : un événement publié ici revient
  // honnêtement « orphelin » à l'observabilité plutôt que de disparaître.
  {
    code: "vehicule.importe",
    domaine: "vehicule",
    label: "Véhicule fournisseur ingéré",
    description: "Un fournisseur actif du Supplier Engine vient de fournir un véhicule brut, avant tout mapping.",
    champs: ["vehicleItemId", "supplierProfileId"],
    emetteurs: ["vehicle_engine"],
  },
  {
    code: "vehicule.mappe",
    domaine: "vehicule",
    label: "Véhicule mappé et normalisé",
    description: "Le mapping actif du fournisseur (Universal Mapping Engine) a été appliqué : la donnée canonique existe.",
    champs: ["vehicleItemId", "mappingVersion"],
    emetteurs: ["vehicle_engine"],
  },
  {
    code: "vehicule.doublon_detecte",
    domaine: "vehicule",
    label: "Doublon véhicule potentiel détecté",
    description: "Une correspondance (VIN, identifiant fournisseur, plaque) a été trouvée. Reste une décision humaine : jamais fusionné automatiquement.",
    champs: ["vehicleItemId", "matchedVehicleItemId", "matchType", "confidencePct"],
    emetteurs: ["vehicle_engine"],
  },
  {
    code: "vehicule.controle_qualite",
    domaine: "vehicule",
    label: "Contrôle qualité véhicule effectué",
    description: "Le Vehicle Data Quality Engine a statué (ok/warning/error) sur un véhicule fournisseur.",
    champs: ["vehicleItemId", "resultat"],
    emetteurs: ["vehicle_engine"],
  },
  {
    code: "vehicule.prix_calcule",
    domaine: "vehicule",
    label: "Prix public véhicule calculé",
    description: "Le Vehicle Pricing Engine a converti le prix fournisseur en prix public, commission comprise.",
    champs: ["vehicleItemId", "publicPrice", "publicCurrency"],
    emetteurs: ["vehicle_engine"],
  },
  {
    code: "vehicule.territoires_definis",
    domaine: "vehicule",
    label: "Territoires véhicule définis",
    description: "Le Vehicle Territory Engine a posé les pays de vente et l'éligibilité export d'un véhicule — l'export reste refusé sans règle pays confirmée.",
    champs: ["vehicleItemId"],
    emetteurs: ["vehicle_engine"],
  },
  {
    code: "vehicule.pret_a_publier",
    domaine: "vehicule",
    label: "Véhicule prêt à publier",
    description: "Toutes les conditions préalables (qualité, territoires, prix, disponibilité, doublons tranchés) sont réunies.",
    champs: ["vehicleItemId"],
    emetteurs: ["vehicle_engine"],
  },
  {
    code: "vehicule.publie",
    domaine: "vehicule",
    label: "Véhicule publié",
    description: "Une décision humaine (Direction) a publié le véhicule fournisseur comme annonce réelle sur la marketplace.",
    champs: ["vehicleItemId", "annonceId"],
    emetteurs: ["vehicle_engine"],
  },
  {
    code: "vehicule.reserve",
    domaine: "vehicule",
    label: "Véhicule fournisseur réservé",
    description: "Un véhicule publié vient d'être réservé — sa disponibilité change avant toute vente confirmée.",
    champs: ["vehicleItemId"],
    emetteurs: ["vehicle_engine"],
  },
  {
    code: "vehicule.vendu",
    domaine: "vehicule",
    label: "Véhicule fournisseur vendu",
    description: "Le véhicule est vendu : l'annonce liée passe vendue et la disponibilité se ferme.",
    champs: ["vehicleItemId"],
    emetteurs: ["vehicle_engine"],
  },
  {
    code: "vehicule.indisponible",
    domaine: "vehicule",
    label: "Véhicule fournisseur devenu indisponible",
    description: "Le fournisseur a signalé (connecteur ou synchronisation) que le véhicule n'est plus disponible chez lui.",
    champs: ["vehicleItemId", "reason"],
    emetteurs: ["vehicle_engine"],
  },
  {
    code: "vehicule.retire",
    domaine: "vehicule",
    label: "Véhicule fournisseur retiré",
    description: "Le véhicule est retiré de la marketplace, manuellement ou automatiquement (vente ailleurs, erreur définitive).",
    champs: ["vehicleItemId", "reason"],
    emetteurs: ["vehicle_engine"],
  },
  {
    code: "vehicule.erreur_sync",
    domaine: "vehicule",
    label: "Erreur de synchronisation véhicule",
    description: "Une resynchronisation avec le fournisseur a échoué — signal côté fournisseur/connecteur, pas une panne MKA.P-MS.",
    champs: ["vehicleItemId", "reason"],
    emetteurs: ["vehicle_engine"],
  },
  // LOT 3 du Plan Maître Fournisseurs — Parts Engine (pièces automobiles
  // uniquement). Domaine "produit" déjà utilisé par `piece.modifiee` : cohérent
  // avec le catalogue existant plutôt qu'un nouveau domaine.
  {
    code: "part.imported",
    domaine: "produit",
    label: "Pièce fournisseur ingérée",
    description: "Un fournisseur actif du Supplier Engine vient de fournir une pièce brute, avant tout mapping.",
    champs: ["supplierItemId", "supplierProfileId"],
    emetteurs: ["parts_engine"],
  },
  {
    code: "part.normalized",
    domaine: "produit",
    label: "Pièce mappée et normalisée",
    description: "Le mapping actif du fournisseur (Universal Mapping Engine) a été appliqué à une pièce.",
    champs: ["supplierItemId", "mappingVersion"],
    emetteurs: ["parts_engine"],
  },
  {
    code: "part.mapping.completed",
    domaine: "produit",
    label: "Mapping pièce terminé",
    description: "Le Universal Mapping Engine a produit une correspondance complète pour cette pièce fournisseur.",
    champs: ["supplierItemId", "mappingVersion"],
    emetteurs: ["parts_engine"],
  },
  {
    code: "part.updated",
    domaine: "produit",
    label: "Pièce fournisseur resynchronisée",
    description: "Une mise à jour fournisseur a été reçue pour une pièce déjà ingérée.",
    champs: ["supplierItemId"],
    emetteurs: ["parts_engine"],
  },
  {
    code: "part.compatibility.checked",
    domaine: "produit",
    label: "Compatibilité pièce évaluée",
    description: "Le Parts Compatibility Engine a statué sur la compatibilité déclarée d'une pièce — jamais \"compatible\" par simple ressemblance de mots.",
    champs: ["supplierItemId", "matchLevel"],
    emetteurs: ["parts_engine"],
  },
  {
    code: "part.validation.required",
    domaine: "produit",
    label: "Pièce en attente de validation",
    description: "La préparation à la publication a trouvé au moins un manque (qualité, prix, stock, territoires ou correspondance canonique).",
    champs: ["supplierItemId", "manques"],
    emetteurs: ["parts_engine"],
  },
  {
    code: "part.ready",
    domaine: "produit",
    label: "Pièce prête à publier",
    description: "Toutes les conditions préalables sont réunies : qualité, prix, stock, territoires, correspondance canonique tranchée.",
    champs: ["supplierItemId"],
    emetteurs: ["parts_engine"],
  },
  {
    code: "part.published",
    domaine: "produit",
    label: "Pièce publiée",
    description: "Une décision humaine (Direction) a publié la pièce fournisseur comme offre réelle sur la marketplace pièces.",
    champs: ["supplierItemId", "catalogId"],
    emetteurs: ["parts_engine"],
  },
  {
    code: "part.price.changed",
    domaine: "produit",
    label: "Prix public pièce changé",
    description: "Le Parts Pricing Engine a recalculé le prix public (conversion, commission, TVA) d'une pièce.",
    champs: ["supplierItemId", "retailPriceTtc", "retailCurrency"],
    emetteurs: ["parts_engine"],
  },
  {
    code: "part.stock.changed",
    domaine: "produit",
    label: "Stock pièce changé",
    description: "Le Parts Stock Engine a recalculé le statut de stock d'une pièce (quantité physique ou réservée modifiée).",
    champs: ["supplierItemId", "stockStatus"],
    emetteurs: ["parts_engine"],
  },
  {
    code: "part.low_stock",
    domaine: "produit",
    label: "Pièce en stock bas",
    description: "La quantité disponible d'une pièce publiée est tombée sous son seuil d'alerte.",
    champs: ["supplierItemId"],
    emetteurs: ["parts_engine"],
  },
  {
    code: "part.out_of_stock",
    domaine: "produit",
    label: "Pièce en rupture de stock",
    description: "Une pièce publiée n'a plus de quantité disponible à la vente.",
    champs: ["supplierItemId"],
    emetteurs: ["parts_engine"],
  },
  {
    code: "part.removed",
    domaine: "produit",
    label: "Pièce fournisseur retirée",
    description: "La pièce est retirée de la marketplace, manuellement ou automatiquement.",
    champs: ["supplierItemId", "reason"],
    emetteurs: ["parts_engine"],
  },
  {
    code: "part.sync.failed",
    domaine: "produit",
    label: "Erreur de synchronisation pièce",
    description: "Une resynchronisation avec le fournisseur a échoué — signal côté fournisseur/connecteur, pas une panne MKA.P-MS.",
    champs: ["supplierItemId", "reason"],
    emetteurs: ["parts_engine"],
  },
  // LOT 4 du Plan Maître Fournisseurs — Logistics Engine (transport/
  // livraison, tous transporteurs/catégories confondus). Domaine dédié
  // "logistique" : ces événements ne concernent ni une seule annonce ni un
  // seul produit, mais une expédition multi-legs. Sans abonné pour
  // l'instant : un événement publié ici revient honnêtement « orphelin ».
  {
    code: "delivery.quote.created",
    domaine: "logistique",
    label: "Devis logistique généré",
    description: "Le Delivery Quote Engine a produit un devis (véhicules : Vehicle Delivery Engine réel ; colis/fret : transporteurs non connectés, honnêtement déclarés indisponibles).",
    champs: ["quoteId"],
    emetteurs: ["logistics_engine"],
  },
  {
    code: "delivery.booked",
    domaine: "logistique",
    label: "Expédition réservée",
    description: "Le premier leg d'une expédition multi-legs vient d'être réservé auprès d'un transporteur.",
    champs: ["shipmentId", "legId", "carrierCode"],
    emetteurs: ["logistics_engine"],
  },
  {
    code: "pickup.scheduled",
    domaine: "logistique",
    label: "Enlèvement planifié",
    description: "Le transporteur a confirmé une date d'enlèvement pour ce leg.",
    champs: ["shipmentId", "legId"],
    emetteurs: ["logistics_engine"],
  },
  {
    code: "pickup.completed",
    domaine: "logistique",
    label: "Enlèvement réalisé",
    description: "La marchandise a été réellement prise en charge par le transporteur de ce leg.",
    champs: ["shipmentId", "legId"],
    emetteurs: ["logistics_engine"],
  },
  {
    code: "shipment.in_transit",
    domaine: "logistique",
    label: "Expédition en transit",
    description: "Le leg est en cours d'acheminement.",
    champs: ["shipmentId", "legId"],
    emetteurs: ["logistics_engine"],
  },
  {
    code: "shipment.handover.completed",
    domaine: "logistique",
    label: "Remise inter-transporteur effectuée",
    description: "La marchandise change de transporteur/leg : la responsabilité juridique bascule, jamais fusionnée entre legs.",
    champs: ["shipmentId", "legId"],
    emetteurs: ["logistics_engine"],
  },
  {
    code: "shipment.at_port",
    domaine: "logistique",
    label: "Expédition au port",
    description: "Le leg maritime/aérien est arrivé à son point de transit (port/hub).",
    champs: ["shipmentId", "legId"],
    emetteurs: ["logistics_engine"],
  },
  {
    code: "shipment.customs.started",
    domaine: "logistique",
    label: "Dédouanement démarré",
    description: "Le leg entre en formalité douanière (export ou import selon le sens).",
    champs: ["shipmentId", "legId"],
    emetteurs: ["logistics_engine"],
  },
  {
    code: "shipment.customs.completed",
    domaine: "logistique",
    label: "Dédouanement terminé",
    description: "La formalité douanière du leg est achevée.",
    champs: ["shipmentId", "legId"],
    emetteurs: ["logistics_engine"],
  },
  {
    code: "shipment.on_vessel",
    domaine: "logistique",
    label: "Expédition chargée à bord",
    description: "Le leg maritime est chargé sur le navire.",
    champs: ["shipmentId", "legId"],
    emetteurs: ["logistics_engine"],
  },
  {
    code: "shipment.arrived",
    domaine: "logistique",
    label: "Expédition arrivée",
    description: "Le leg est arrivé à destination finale de son propre trajet.",
    champs: ["shipmentId", "legId"],
    emetteurs: ["logistics_engine"],
  },
  {
    code: "delivery.out_for_delivery",
    domaine: "logistique",
    label: "En cours de livraison finale",
    description: "Le dernier kilomètre est engagé pour ce leg.",
    champs: ["shipmentId", "legId"],
    emetteurs: ["logistics_engine"],
  },
  {
    code: "delivery.completed",
    domaine: "logistique",
    label: "Livraison terminée",
    description: "Le leg est livré — l'expédition globale ne passe DELIVERED que quand tous ses legs le sont.",
    champs: ["shipmentId", "legId"],
    emetteurs: ["logistics_engine"],
  },
  {
    code: "delivery.failed",
    domaine: "logistique",
    label: "Échec de livraison",
    description: "Un leg est en échec — remonté immédiatement au niveau de l'expédition globale, jamais masqué par les autres legs.",
    champs: ["shipmentId", "legId", "reason"],
    emetteurs: ["logistics_engine"],
  },
  {
    code: "delivery.disputed",
    domaine: "logistique",
    label: "Litige logistique",
    description: "Un leg est en litige (marchandise endommagée, non conforme, contestée).",
    champs: ["shipmentId", "legId", "reason"],
    emetteurs: ["logistics_engine"],
  },
  // LOT 5 du Plan Maître Fournisseurs — Payout Engine et compléments Payment
  // Engine (§45 du plan cite exactement ces codes). Coexistent volontairement
  // avec `paiement.reussi`/`paiement.echoue` (domaine identique, convention
  // historique conservée) : aucune capacité existante n'est renommée, seules
  // les capacités manquantes sont ajoutées.
  {
    code: "payout.eligible",
    domaine: "paiement",
    label: "Versement partenaire éligible",
    description: "Une étape d'un versement (fournisseur ou transporteur) vient d'atteindre son déclencheur métier. En attente de validation humaine si la politique l'exige.",
    champs: ["scheduleId", "targetType", "trigger", "amount", "currency"],
    emetteurs: ["payout_engine"],
  },
  {
    code: "payout.released",
    domaine: "paiement",
    label: "Versement partenaire libéré",
    description: "Le montant d'une étape est passé du solde bloqué au solde disponible du fournisseur/transporteur — il devient réellement retirable.",
    champs: ["scheduleId", "targetType", "trigger", "amount", "currency"],
    emetteurs: ["payout_engine"],
  },
  {
    code: "dispute.opened",
    domaine: "paiement",
    label: "Litige de paiement ouvert",
    description: "Stripe (ou un autre prestataire) a signalé une contestation (chargeback) sur un encaissement.",
    champs: ["reference"],
    emetteurs: ["payment"],
  },
  {
    code: "dispute.closed",
    domaine: "paiement",
    label: "Litige de paiement clos",
    description: "Le litige est tranché (gagné ou perdu par la plateforme).",
    champs: ["reference", "outcome"],
    emetteurs: ["payment"],
  },
  {
    code: "refund.completed",
    domaine: "paiement",
    label: "Remboursement effectué",
    description: "Un remboursement a été confirmé par le prestataire de paiement.",
    champs: ["reference"],
    emetteurs: ["payment"],
  },
  // LOT 6 du Plan Maître Fournisseurs — Document Engine (Supplier Document
  // Engine §33, Vehicle Document Engine §34, Document Custody Engine §35).
  // Nouveau domaine "document" : aucun des moteurs existants (Document OS
  // inclus) ne publiait déjà ce type d'événement.
  {
    code: "document.supplier.registered",
    domaine: "document",
    label: "Document fournisseur enregistré",
    description: "Un document contractuel fournisseur (convention, annexe, RGPD…) vient d'être enregistré dans le Document OS.",
    champs: ["supplierProfileId", "docType"],
    emetteurs: ["document_engine"],
  },
  {
    code: "document.vehicle.registered",
    domaine: "document",
    label: "Document véhicule enregistré",
    description: "Un document véhicule (contrôle technique, COC, garantie…) vient d'être enregistré dans le Document OS.",
    champs: ["vehicleItemId", "docType"],
    emetteurs: ["document_engine"],
  },
  {
    code: "document.custody.received",
    domaine: "document",
    label: "Document reçu en possession",
    description: "Un document (original ou copie) est réellement entré en possession d'un détenteur déclaré.",
    champs: ["entityType", "entityId", "docType"],
    emetteurs: ["document_engine"],
  },
  {
    code: "document.custody.handed_over",
    domaine: "document",
    label: "Document remis",
    description: "Un document a été remis à un destinataire, avec preuve — jamais une remise silencieuse.",
    champs: ["entityType", "entityId", "docType", "recipient"],
    emetteurs: ["document_engine"],
  },
  {
    code: "document.requirement.blocked",
    domaine: "document",
    label: "Étape bloquée par un document manquant",
    description: "Une étape déclarée comme exigeant un document ne peut pas avancer : au moins un document obligatoire n'est pas en possession.",
    champs: ["entityType", "entityId", "step", "missing"],
    emetteurs: ["document_engine"],
  },
  // Order Engine (Plan Maître Fournisseurs §36-37) — portail « Véhicule sur
  // commande » (demande PDG). Nouveau domaine "commande" : relais du Vehicle
  // Engine une fois un véhicule publié, jusqu'à la décision finale.
  {
    code: "commande.annonce_liee",
    domaine: "commande",
    label: "Annonce liée à un fournisseur (véhicule sur commande)",
    description: "Une annonce vient d'être publiée comme « véhicule sur commande » (mode assisté par IA ou bouton « Manuel », jamais l'inverse) et liée à son fournisseur.",
    champs: ["annonceId", "supplierProfileId", "vehicleItemId", "creationMode", "employeeId"],
    emetteurs: ["order_engine"],
  },
  {
    code: "commande.creee",
    domaine: "commande",
    label: "Commande créée",
    description: "Un client vient d'engager une commande sur un véhicule publié « disponible sur commande ». Démarre le suivi interne en 10 étapes. `vehicleItemId` peut être absent (annonce déposée via le bouton « Manuel »).",
    champs: ["orderItemId", "vehicleItemId", "customerId"],
    emetteurs: ["order_engine"],
  },
  {
    code: "commande.employe_attribue",
    domaine: "commande",
    label: "Employé attribué à la commande",
    description: "Un employé vient d'être désigné responsable de cette commande : il la voit désormais dans son portail dédié.",
    champs: ["orderItemId", "employeeId", "actorId"],
    emetteurs: ["order_engine"],
  },
  {
    code: "commande.statut_change",
    domaine: "commande",
    label: "Statut interne de la commande changé",
    description: "La commande vient d'avancer d'une étape à l'autre du suivi interne (§36-37). Ne concerne jamais directement le statut affiché au client, qui est dérivé.",
    champs: ["orderItemId", "from", "to"],
    emetteurs: ["order_engine"],
  },
  {
    code: "commande.acompte_recu",
    domaine: "commande",
    label: "Acompte reçu",
    description: "Le paiement de l'acompte client vient d'être confirmé pour cette commande.",
    champs: ["orderItemId", "amount", "currency"],
    emetteurs: ["order_engine"],
  },
  {
    code: "commande.solde_recu",
    domaine: "commande",
    label: "Solde reçu",
    description: "Le paiement du solde client vient d'être confirmé pour cette commande, après inspection ou livraison.",
    champs: ["orderItemId", "amount", "currency"],
    emetteurs: ["order_engine"],
  },
  {
    code: "commande.decision_prise",
    domaine: "commande",
    label: "Décision finale posée",
    description: "Un employé vient de trancher après visite/inspection : client accepté, retour du véhicule, ou véhicule gardé en stock (section 10).",
    champs: ["orderItemId", "decision", "actorId"],
    emetteurs: ["order_engine"],
  },
  {
    code: "commande.document_genere",
    domaine: "commande",
    label: "Document de commande généré",
    description: "Un document lié à la commande (devis, contrat, facture, PV…) vient d'être généré et rattaché dans le Document OS (section 11).",
    champs: ["orderItemId", "documentType", "docDocumentId"],
    emetteurs: ["order_engine"],
  },
  {
    code: "commande.annulee",
    domaine: "commande",
    label: "Commande annulée",
    description: "La commande vient d'être annulée avant la décision finale — jamais une annulation silencieuse.",
    champs: ["orderItemId", "reason"],
    emetteurs: ["order_engine"],
  },
  {
    code: "commande.litige_ouvert",
    domaine: "commande",
    label: "Litige ouvert sur la commande",
    description: "Un désaccord ou blocage vient d'être déclaré sur cette commande (ex : fournisseur, transport, inspection).",
    champs: ["orderItemId", "reason"],
    emetteurs: ["order_engine"],
  },
  {
    code: "commande.remboursee",
    domaine: "commande",
    label: "Commande remboursée",
    description: "Un remboursement (acompte ou solde) vient d'être effectué pour cette commande.",
    champs: ["orderItemId", "amount", "currency"],
    emetteurs: ["order_engine"],
  },
];

export interface SubscriptionSpec {
  /** Moteur abonné. */
  engine: string;
  /** Type d'événement écouté. */
  eventType: string;
  /** Traitement réellement exécuté à la remise (voir handlers.ts). */
  handler: string;
  /** Ce que l'abonné fait de l'événement. */
  effet: string;
}

export const SUBSCRIPTIONS: SubscriptionSpec[] = [
  {
    engine: "seo",
    eventType: "annonce.publiee",
    handler: "seo_annonce",
    effet:
      "Met la page sous surveillance d'indexation et soumet l'URL. La soumission n'est jamais comptée comme une indexation.",
  },
  {
    engine: "seo",
    eventType: "annonce.modifiee",
    handler: "seo_annonce",
    effet: "Resoumet la page modifiée et met à jour sa surveillance.",
  },
  {
    engine: "product_engine",
    eventType: "piece.modifiee",
    handler: "produit_sync",
    effet: "Recalcule l'éligibilité de la fiche, le flux produit et l'état des destinations.",
  },
  {
    engine: "smart",
    eventType: "moteur.degrade",
    handler: "smart_alerte",
    effet: "Ouvre une alerte de niveau élevé, dédupliquée par moteur.",
  },
  {
    engine: "smart",
    eventType: "moteur.migration_echouee",
    handler: "smart_alerte",
    effet: "Ouvre une alerte critique portant la cause exacte de l'échec des migrations.",
  },
  {
    engine: "smart",
    eventType: "paiement.echoue",
    handler: "smart_alerte_paiement",
    effet: "Ouvre une alerte critique : un encaissement refusé est une perte directe.",
  },
  {
    engine: "smart",
    eventType: "moteur.retabli",
    handler: "smart_retabli",
    effet:
      "Referme l'alerte ouverte pour ce moteur : une alerte qui reste ouverte après rétablissement fait perdre confiance à toutes les autres.",
  },
  {
    engine: "smart",
    eventType: "intelligences.echange",
    handler: "smart_intelligences",
    effet:
      "Ne fait rien tant que les appels aboutissent ; ouvre une alerte quand le fournisseur de modèle refuse les appels, car l'assistant public et la génération de code deviennent alors muets.",
  },
  // Point 138 — MKA.P-MS AI entend le bus. Elle n'agit pas : elle
  // mémorise l'événement et, pour un signal d'échec, en fait une expérience
  // réutilisable (point 139). L'exécution reste gouvernée par le curseur
  // d'autonomie.
  {
    engine: "intelligences",
    eventType: "*",
    handler: "intelligences_memoire",
    effet:
      "Écrit l'événement dans la mémoire technique et, pour un échec (paiement refusé, moteur dégradé, bouton cassé, erreur de visibilité), enregistre une expérience consultée par les missions suivantes.",
  },
  {
    engine: "smart",
    eventType: "vehicule.risque_import",
    handler: "smart_risque_import",
    effet:
      "Ouvre une alerte de direction dédupliquée par annonce et pays : un stock invendable dans un pays doit remonter, pas rester dans la page du client.",
  },
  {
    engine: "smart",
    eventType: "livraison_vehicule.etape_bloquee",
    handler: "smart_livraison_vehicule_bloquee",
    effet:
      "Ouvre une alerte de direction par expédition et étape : un véhicule immobilisé en douane doit remonter le jour même.",
  },
  {
    engine: "smart",
    eventType: "livraison_vehicule.validation_requise",
    handler: "smart_livraison_vehicule_validation",
    effet:
      "Ouvre une alerte de direction par expédition : une importation soumise à validation ne doit pas partir sans décision humaine tracée.",
  },
  {
    engine: "smart",
    eventType: "livraison_vehicule.prix_indisponible",
    handler: "smart_livraison_vehicule_sans_prix",
    effet:
      "Compte les corridors sans barème et ouvre une alerte : c'est la liste exacte des grilles tarifaires à obtenir.",
  },
  {
    engine: "smart",
    eventType: "estimation.incomplete",
    handler: "smart_estimation_incomplete",
    effet:
      "Ouvre une alerte par corridor d'estimation incomplète : c'est la liste des sources manquantes classée par demande réelle des acheteurs.",
  },
  {
    engine: "smart",
    eventType: "bouton.sans_action",
    handler: "smart_bouton_sans_action",
    effet:
      "Ouvre une alerte dédupliquée par code de bouton et demande à MKA.P-MS AI la correction à apporter : c'est la liste des écrans qui déçoivent réellement un utilisateur, classée par clics.",
  },
  {
    engine: "smart",
    eventType: "cliquables.audit_termine",
    handler: "smart_cliquables_audit",
    effet:
      "Écrit l'état des cliquables au Système Intelligent et ouvre une alerte de direction tant qu'il reste des boutons sans action ou des destinations inexistantes.",
  },
  {
    engine: "smart",
    eventType: "cliquable.destination_morte",
    handler: "smart_cliquable_destination_morte",
    effet:
      "Ouvre une alerte dédupliquée par destination et demande à MKA.P-MS AI si la page doit être créée ou la destination redirigée.",
  },
  {
    engine: "smart",
    eventType: "ecrans.vides_recenses",
    handler: "smart_ecrans_vides",
    effet:
      "Écrit en mémoire technique combien d'écrans sont annoncés sans contenu et ouvre une alerte de direction tant qu'il en reste, avec les sections les plus concernées.",
  },
  {
    engine: "smart",
    eventType: "atelier.controle_non_conforme",
    handler: "smart_atelier_non_conforme",
    effet:
      "Ouvre une alerte dédupliquée par dossier : un contrôle non conforme doit être traité avant la restitution du véhicule, pas après.",
  },
  {
    engine: "smart",
    eventType: "atelier.stock_bas",
    handler: "smart_atelier_stock_bas",
    effet:
      "Ouvre une alerte dédupliquée par référence de pièce : la rupture est annoncée avant l'immobilisation d'un véhicule.",
  },
  {
    engine: "smart",
    eventType: "atelier.reappro_proposee",
    handler: "smart_atelier_reappro_proposee",
    effet:
      "Écrit la proposition en mémoire technique et ouvre une alerte si le prix d'achat est inconnu : sans prix, la commande sera refusée et la rupture durera.",
  },
  {
    engine: "smart",
    eventType: "atelier.reappro_decidee",
    handler: "smart_atelier_reappro_decidee",
    effet:
      "Ferme l'alerte de rupture ouverte sur la référence quand la proposition est validée ; mémorise le motif d'un refus pour que la même rupture ne soit pas reproposée sans contexte.",
  },
  {
    engine: "smart",
    eventType: "atelier.commande_fournisseur_passee",
    handler: "smart_atelier_commande_passee",
    effet:
      "Mémorise l'engagement financier et ouvre une alerte quand le bon n'a pas pu partir par email (SMTP absent ou fournisseur sans adresse) : une commande « à transmettre » qu'on oublie est une rupture qui dure.",
  },
  {
    engine: "smart",
    eventType: "atelier.commande_fournisseur_receptionnee",
    handler: "smart_atelier_commande_receptionnee",
    effet:
      "Ferme les alertes de rupture et de transmission de la commande : la boucle seuil → réception est bouclée sur preuve de stock.",
  },
  {
    engine: "smart",
    eventType: "atelier.reappro_plafond_depasse",
    handler: "smart_atelier_plafond",
    effet:
      "Ouvre une alerte importante dédupliquée par garage : commande refusée faute de plafond, la direction ou l'atelier doit trancher.",
  },
  {
    engine: "smart",
    eventType: "atelier.reappro_plafond_proche",
    handler: "smart_atelier_plafond",
    effet:
      "Ouvre une alerte d'avertissement dédupliquée par garage : 90 % du plafond mensuel engagé.",
  },
  {
    engine: "audit_os",
    eventType: "*",
    handler: "audit_trace",
    effet:
      "Trace chaque événement remis, quel que soit son type : sans journal, aucune remise n'est vérifiable.",
  },
  {
    engine: "payout_engine",
    eventType: "vehicule.vendu",
    handler: "payout_vehicule_vendu",
    effet:
      "Ouvre le versement dû au fournisseur du véhicule vendu (Ledger : montant net bloqué, commission créditée à la plateforme).",
  },
  {
    engine: "payout_engine",
    eventType: "pickup.completed",
    handler: "payout_logistics_leg_stage",
    effet: "Déclenche l'étape « enlèvement » du versement transporteur du leg concerné (aucun effet sur un leg interne).",
  },
  {
    engine: "payout_engine",
    eventType: "delivery.completed",
    handler: "payout_logistics_leg_stage",
    effet: "Déclenche l'étape « livraison » du versement transporteur du leg concerné (aucun effet sur un leg interne).",
  },
  {
    engine: "payout_engine",
    eventType: "document.custody.received",
    handler: "payout_document_trigger",
    effet:
      "LOT 6 : relie enfin le déclencheur « documents » du Payout Engine (jusqu'ici purement déclaratif) à une réception réelle — ne déclenche l'étape que si toutes les pièces exigées pour ce versement sont désormais en possession.",
  },
  {
    engine: "smart",
    eventType: "document.requirement.blocked",
    handler: "smart_document_requirement_blocked",
    effet: "Ouvre une alerte de direction dédupliquée par entité/étape : un flux bloqué faute de document ne doit pas rester silencieux.",
  },
];

export const EVENT_TYPE_CODES = EVENT_TYPES.map((e) => e.code);
