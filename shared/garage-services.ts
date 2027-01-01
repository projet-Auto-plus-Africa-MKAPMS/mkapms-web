/** Catalogue repris de Devis, sans tarif ou durée implicite. */
export const ESTIMATION_SERVICE_CATALOG = [
  { id: "mecanicien-domicile", label: "Mécanicien à domicile", description: "Intervention mécanique sur place, selon le véhicule et la zone", repairId: "autre", segment: "mecanique", manual: true },
  { id: "nouveau", label: "Nouveau", description: "Une prestation récente ou non listée", repairId: "autre", segment: "mecanique", manual: true },
  { id: "revision", label: "Révisions et vidange", description: "Entretien périodique, vidange et filtres", repairId: "revision", segment: "mecanique" },
  { id: "freinage", label: "Freinage", description: "Plaquettes, disques et liquide de frein", repairId: "freinage", segment: "mecanique" },
  { id: "distribution", label: "Distribution", description: "Courroie, chaîne et pompe à eau", repairId: "moteur", segment: "mecanique" },
  { id: "pieces-moteur", label: "Pièces moteur", description: "Moteur, turbo, EGR et pièces associées", repairId: "moteur", segment: "mecanique" },
  { id: "embrayage", label: "Embrayage", description: "Embrayage et transmission de puissance", repairId: "autre", segment: "mecanique" },
  { id: "suspension", label: "Suspension", description: "Amortisseurs, ressorts et liaisons au sol", repairId: "autre", segment: "mecanique" },
  { id: "geometrie", label: "Géométrie", description: "Parallélisme et réglage des trains roulants", repairId: "pneus", segment: "mecanique" },
  { id: "demarrage-charge", label: "Démarrage et charge", description: "Batterie, alternateur et démarreur", repairId: "electricite", segment: "mecanique" },
  { id: "echappement-fap", label: "Échappement et FAP", description: "Échappement, filtre à particules et antipollution", repairId: "autre", segment: "mecanique" },
  { id: "climatisation", label: "Climatisation", description: "Recharge, entretien et diagnostic", repairId: "climatisation", segment: "mecanique" },
  { id: "pneumatiques", label: "Pneumatiques (hors achat)", description: "Montage, équilibrage et crevaison", repairId: "pneus", segment: "mecanique" },
  { id: "direction", label: "Direction", description: "Direction, crémaillère et assistance", repairId: "autre", segment: "mecanique" },
  { id: "transmission", label: "Transmission", description: "Boîte, cardans et transmission", repairId: "autre", segment: "mecanique" },
  { id: "carrosserie-esthetique", label: "Carrosserie et esthétique", description: "Tôlerie, peinture et remise en état", repairId: "autre", segment: "carrosserie" },
  { id: "vision-parebrise", label: "Vision et pare-brise", description: "Pare-brise, vitrages et visibilité", repairId: "autre", segment: "carrosserie" },
  { id: "pare-brise", label: "Remplacement pare-brise", description: "Pare-brise avant, capteurs et recalibrage", repairId: "autre", segment: "carrosserie" },
  { id: "vitres-laterales", label: "Vitres latérales", description: "Vitres de portes et mécanismes de lève-vitre", repairId: "autre", segment: "carrosserie" },
  { id: "lunette-arriere", label: "Lunette arrière", description: "Remplacement et dégivrage de lunette arrière", repairId: "autre", segment: "carrosserie" },
  { id: "pare-chocs", label: "Pare-chocs", description: "Réparation, remplacement et peinture des pare-chocs", repairId: "autre", segment: "carrosserie" },
  { id: "ailes", label: "Ailes et passages de roue", description: "Réparation ou remplacement des ailes", repairId: "autre", segment: "carrosserie" },
  { id: "portes", label: "Portières et serrures", description: "Portière, serrure, charnière et lève-vitre", repairId: "autre", segment: "carrosserie" },
  { id: "capot-coffre", label: "Capot et coffre", description: "Réglage, remplacement et réparation", repairId: "autre", segment: "carrosserie" },
  { id: "peinture", label: "Peinture carrosserie", description: "Peinture complète, élément ou retouche", repairId: "autre", segment: "carrosserie" },
  { id: "debosselage", label: "Débosselage sans peinture", description: "Petits impacts, grêle et bosses", repairId: "autre", segment: "carrosserie" },
  { id: "tolerie", label: "Tôlerie et redressage", description: "Redressage, soudure et remise en ligne", repairId: "autre", segment: "carrosserie" },
  { id: "retroviseurs", label: "Rétroviseurs", description: "Coque, miroir, clignotant et réglage", repairId: "autre", segment: "carrosserie" },
  { id: "phares-feux", label: "Phares et feux", description: "Optiques, feux arrière et éclairage extérieur", repairId: "autre", segment: "carrosserie" },
  { id: "jantes-esthetique", label: "Jantes et esthétique", description: "Jantes, plastiques et finitions extérieures", repairId: "autre", segment: "carrosserie" },
  { id: "diagnostics", label: "Contrôles et diagnostics", description: "Contrôle électronique et diagnostic", repairId: "diagnostic", segment: "mecanique" },
  { id: "diagnostic-electronique", label: "Diagnostic électronique", description: "Lecture des codes défauts, calculateurs, voyants et systèmes électroniques", repairId: "diagnostic", segment: "mecanique" },
  { id: "pre-controle-technique", label: "Pré-contrôle technique", description: "Vérification des points contrôlés avant le contrôle technique", repairId: "diagnostic", segment: "mecanique" },
  { id: "controle-ampoules", label: "Contrôle ampoules et éclairage", description: "Ampoules, feux, phares, clignotants et éclairage extérieur", repairId: "diagnostic", segment: "mecanique" },
  { id: "controle-etat-complet", label: "Contrôle état complet du véhicule", description: "Contrôle visuel, niveaux, sécurité, usure et éléments essentiels", repairId: "diagnostic", segment: "mecanique" },
  { id: "controle-plaquettes", label: "Contrôle plaquettes et freinage", description: "Plaquettes, disques, liquide et état général du freinage", repairId: "diagnostic", segment: "mecanique" },
  { id: "controle-pneus", label: "Contrôle pneus et sécurité", description: "Pression, usure, témoins et état des pneumatiques", repairId: "diagnostic", segment: "mecanique" },
  { id: "recherche-pannes", label: "Recherche de pannes", description: "Identifier l'origine d'un problème", repairId: "diagnostic", segment: "mecanique" },
  { id: "rdv-autre", label: "Prise de RDV (autre problème)", description: "Décrire une demande qui n'est pas listée", repairId: "autre", segment: "mecanique", manual: true },
] as const;
/** Exact diagnostic operations for the installed customer portal. Existing
 * tariff keys remain valid; new entries are precise requests, never prices. */
export const DIAGNOSTIC_QUOTE_GROUPS = [
 {id:"electronique",title:"Diagnostic électronique et recherche de panne",detail:"Codes défauts, calculateurs et symptômes",options:[
  {key:"diagnostic-electronique::Diagnostic électronique complet",label:"Diagnostic électronique complet"},
  {key:"diagnostic-electronique::Lecture des codes défauts",label:"Lecture des codes défauts"},
  {key:"recherche-pannes::Diagnostic moteur",label:"Recherche de panne moteur"},
  {key:"recherche-pannes::Diagnostic boîte de vitesse",label:"Recherche de panne boîte de vitesse"},
 ]},
 {id:"prevention",title:"Contrôles préventifs",detail:"État général du véhicule et préparation au contrôle",options:[
  {key:"pre-controle-technique::Pré-contrôle technique",label:"Pré-contrôle technique"},
  {key:"controle-etat-complet::Contrôle état complet du véhicule",label:"État complet du véhicule"},
  {key:"diagnostics::Contrôle pré-achat",label:"Contrôle avant achat"},
 ]},
 {id:"securite",title:"Éclairage, freinage et pneumatiques",detail:"Contrôles des éléments essentiels à la sécurité",options:[
  {key:"controle-ampoules::Contrôle ampoules et éclairage",label:"Ampoules et éclairage"},
  {key:"controle-plaquettes::Contrôle plaquettes et freinage",label:"Freinage et plaquettes"},
  {key:"controle-pneus::Contrôle pneus et sécurité",label:"Pneus et sécurité routière"},
 ]},
] as const;
export const DIAGNOSTIC_QUOTE_OPTIONS=DIAGNOSTIC_QUOTE_GROUPS.flatMap(g=>g.options.map(x=>({key:x.key,label:x.label})));

/** Installed simulator presents the precise work under its own heading.
 * Old tariff keys remain readable for existing quotes; new keys carry no invented price. */
export const INSTALLED_PRICE_SUBTYPES: Readonly<Record<string, readonly string[]>> = {
  revision:["Révision complète","Vidange + filtre à huile","Entretien constructeur","Révision intermédiaire"],
  freinage:["Plaquettes avant","Plaquettes arrière","Disques + plaquettes avant","Disques + plaquettes arrière","Liquide de frein","Freinage complet (avant + arrière)"],
  distribution:["Kit courroie de distribution","Courroie d'accessoires","Chaîne de distribution","Pompe à eau"],
  "pieces-moteur":["Joint de culasse","Pompe à eau","Thermostat","Turbo (échange standard)","Vanne EGR","Remplacement moteur"],
  embrayage:["Embrayage complet","Volant moteur","Commande d’embrayage"],
  suspension:["Suspension (amortisseurs)","Ressorts de suspension","Coupelles et silentblocs"],
  geometrie:["Géométrie + parallélisme","Contrôle de géométrie"],
  "demarrage-charge":["Remplacement batterie","Remplacement alternateur","Remplacement démarreur","Contrôle circuit de charge"],
  "echappement-fap":["Pot d'échappement","Diagnostic FAP","Remplacement filtre à particules"],
  climatisation:["Recharge de climatisation","Diagnostic clim complet","Remplacement compresseur","Remplacement condenseur","Nettoyage circuit"],
  pneumatiques:["Montage 4 pneus + équilibrage","Montage 2 pneus + équilibrage","Réparation crevaison","Équilibrage pneus","Contrôle pression et usure"],
  direction:["Contrôle de la direction","Remplacement crémaillère","Rotules de direction","Assistance de direction"],
  transmission:["Vidange boîte de vitesses","Cardan","Arbre de transmission","Diagnostic transmission"],
  "carrosserie-esthetique":["Réparation élément carrosserie","Rénovation esthétique","Retouche peinture"],
  "vision-parebrise":["Réparation impact pare-brise","Contrôle visibilité","Remplacement pare-brise"],
  "pare-brise":["Remplacement pare-brise","Réparation impact pare-brise","Recalibrage caméra après remplacement"],
  "vitres-laterales":["Remplacement vitre latérale","Réparation lève-vitre"],
  "lunette-arriere":["Remplacement lunette arrière","Contrôle dégivrage arrière"],
  "pare-chocs":["Réparation pare-chocs","Remplacement pare-chocs","Peinture pare-chocs"],
  ailes:["Réparation aile","Remplacement aile","Peinture aile"],
  portes:["Réparation portière","Remplacement portière","Réparation serrure ou charnière"],
  "capot-coffre":["Réparation capot","Réparation coffre","Remplacement capot ou hayon"],
  peinture:["Peinture complète","Peinture d’un élément","Retouche peinture"],
  debosselage:["Débosselage sans peinture","Réparation impacts de grêle"],
  tolerie:["Redressage tôlerie","Réparation tôle","Contrôle structure"],
  retroviseurs:["Remplacement rétroviseur","Remplacement miroir","Réparation clignotant rétroviseur"],
  "phares-feux":["Remplacement optique avant","Remplacement feu arrière","Rénovation phares"],
  "jantes-esthetique":["Rénovation jante","Rénovation plastiques extérieurs","Rénovation finitions extérieures"],
  diagnostics:["Diagnostic électronique complet","Contrôle pré-achat","Diagnostic moteur"],
  "diagnostic-electronique":["Diagnostic électronique complet","Lecture des codes défauts"],
  "pre-controle-technique":["Pré-contrôle technique"],
  "controle-ampoules":["Contrôle ampoules et éclairage"],
  "controle-etat-complet":["Contrôle état complet du véhicule"],
  "controle-plaquettes":["Contrôle plaquettes et freinage"],
  "controle-pneus":["Contrôle pneus et sécurité"],
  "recherche-pannes":["Diagnostic moteur","Diagnostic boîte de vitesse","Recherche de panne électrique"],
  "lavage-interieur":["Aspiration complète","Nettoyage sièges et tissus","Nettoyage plastiques et vitres","Nettoyage intérieur complet"],
  "lavage-exterieur":["Lavage extérieur","Nettoyage jantes","Lavage intérieur et extérieur"],
  "detailing":["Polissage","Lustrage","Rénovation phares","Traitement céramique","Entretien cuir"],
};
export const INSTALLED_WASH_SERVICES=[
 {id:"lavage-interieur",label:"Lavage intérieur",description:"Habitacle, sièges, vitres et plastiques",repairId:"autre",segment:"carrosserie"},
 {id:"lavage-exterieur",label:"Lavage extérieur",description:"Carrosserie, jantes et finitions",repairId:"autre",segment:"carrosserie"},
 {id:"detailing",label:"Esthétique et protection",description:"Polissage, lustrage et protection",repairId:"autre",segment:"carrosserie"},
] as const;
export const INSTALLED_PRICE_SERVICES=[...ESTIMATION_SERVICE_CATALOG,...INSTALLED_WASH_SERVICES];
const preciseTariffOptions=INSTALLED_PRICE_SERVICES.flatMap(service=>(INSTALLED_PRICE_SUBTYPES[service.id]??[]).map(label=>({key:`${service.id}::${label}`,label:`${service.label} — ${label}`})));

const LEGACY_GARAGE_SERVICE_OPTIONS = [
  {
    "key": "revision::Révision complète",
    "label": "Révisions et vidange — Révision complète"
  },
  {
    "key": "revision::Vidange + filtre à huile",
    "label": "Révisions et vidange — Vidange + filtre à huile"
  },
  {
    "key": "revision::Entretien constructeur",
    "label": "Révisions et vidange — Entretien constructeur"
  },
  {
    "key": "revision::Révision intermédiaire",
    "label": "Révisions et vidange — Révision intermédiaire"
  },
  {
    "key": "freinage::Plaquettes avant",
    "label": "Freinage — Plaquettes avant"
  },
  {
    "key": "freinage::Plaquettes arrière",
    "label": "Freinage — Plaquettes arrière"
  },
  {
    "key": "freinage::Disques + plaquettes avant",
    "label": "Freinage — Disques + plaquettes avant"
  },
  {
    "key": "freinage::Disques + plaquettes arrière",
    "label": "Freinage — Disques + plaquettes arrière"
  },
  {
    "key": "freinage::Liquide de frein",
    "label": "Freinage — Liquide de frein"
  },
  {
    "key": "freinage::Freinage complet (avant + arrière)",
    "label": "Freinage — Freinage complet (avant + arrière)"
  },
  {
    "key": "distribution::Kit courroie de distribution",
    "label": "Distribution — Kit courroie de distribution"
  },
  {
    "key": "distribution::Courroie d'accessoires",
    "label": "Distribution — Courroie d'accessoires"
  },
  {
    "key": "distribution::Joint de culasse",
    "label": "Distribution — Joint de culasse"
  },
  {
    "key": "distribution::Pompe à eau",
    "label": "Distribution — Pompe à eau"
  },
  {
    "key": "distribution::Thermostat",
    "label": "Distribution — Thermostat"
  },
  {
    "key": "distribution::Turbo (échange standard)",
    "label": "Distribution — Turbo (échange standard)"
  },
  {
    "key": "distribution::Vanne EGR",
    "label": "Distribution — Vanne EGR"
  },
  {
    "key": "pieces-moteur::Kit courroie de distribution",
    "label": "Pièces moteur — Kit courroie de distribution"
  },
  {
    "key": "pieces-moteur::Courroie d'accessoires",
    "label": "Pièces moteur — Courroie d'accessoires"
  },
  {
    "key": "pieces-moteur::Joint de culasse",
    "label": "Pièces moteur — Joint de culasse"
  },
  {
    "key": "pieces-moteur::Pompe à eau",
    "label": "Pièces moteur — Pompe à eau"
  },
  {
    "key": "pieces-moteur::Thermostat",
    "label": "Pièces moteur — Thermostat"
  },
  {
    "key": "pieces-moteur::Turbo (échange standard)",
    "label": "Pièces moteur — Turbo (échange standard)"
  },
  {
    "key": "pieces-moteur::Vanne EGR",
    "label": "Pièces moteur — Vanne EGR"
  },
  {
    "key": "embrayage::Remplacement pare-brise",
    "label": "Embrayage — Remplacement pare-brise"
  },
  {
    "key": "embrayage::Pot d'échappement",
    "label": "Embrayage — Pot d'échappement"
  },
  {
    "key": "embrayage::Embrayage complet",
    "label": "Embrayage — Embrayage complet"
  },
  {
    "key": "embrayage::Suspension (amortisseurs)",
    "label": "Embrayage — Suspension (amortisseurs)"
  },
  {
    "key": "embrayage::Géométrie + parallélisme",
    "label": "Embrayage — Géométrie + parallélisme"
  },
  {
    "key": "embrayage::Autre (décrire ci-dessous)",
    "label": "Embrayage — Autre (décrire ci-dessous)"
  },
  {
    "key": "suspension::Remplacement pare-brise",
    "label": "Suspension — Remplacement pare-brise"
  },
  {
    "key": "suspension::Pot d'échappement",
    "label": "Suspension — Pot d'échappement"
  },
  {
    "key": "suspension::Embrayage complet",
    "label": "Suspension — Embrayage complet"
  },
  {
    "key": "suspension::Suspension (amortisseurs)",
    "label": "Suspension — Suspension (amortisseurs)"
  },
  {
    "key": "suspension::Géométrie + parallélisme",
    "label": "Suspension — Géométrie + parallélisme"
  },
  {
    "key": "suspension::Autre (décrire ci-dessous)",
    "label": "Suspension — Autre (décrire ci-dessous)"
  },
  {
    "key": "geometrie::Montage 4 pneus + équilibrage",
    "label": "Géométrie — Montage 4 pneus + équilibrage"
  },
  {
    "key": "geometrie::Montage 2 pneus + équilibrage",
    "label": "Géométrie — Montage 2 pneus + équilibrage"
  },
  {
    "key": "geometrie::Permutation des pneus",
    "label": "Géométrie — Permutation des pneus"
  },
  {
    "key": "geometrie::Géométrie (parallélisme)",
    "label": "Géométrie — Géométrie (parallélisme)"
  },
  {
    "key": "geometrie::Réparation crevaison",
    "label": "Géométrie — Réparation crevaison"
  },
  {
    "key": "demarrage-charge::Remplacement batterie",
    "label": "Démarrage et charge — Remplacement batterie"
  },
  {
    "key": "demarrage-charge::Remplacement alternateur",
    "label": "Démarrage et charge — Remplacement alternateur"
  },
  {
    "key": "demarrage-charge::Remplacement démarreur",
    "label": "Démarrage et charge — Remplacement démarreur"
  },
  {
    "key": "demarrage-charge::Diagnostic électrique",
    "label": "Démarrage et charge — Diagnostic électrique"
  },
  {
    "key": "demarrage-charge::Remplacement ampoules/feux",
    "label": "Démarrage et charge — Remplacement ampoules/feux"
  },
  {
    "key": "echappement-fap::Remplacement pare-brise",
    "label": "Échappement et FAP — Remplacement pare-brise"
  },
  {
    "key": "echappement-fap::Pot d'échappement",
    "label": "Échappement et FAP — Pot d'échappement"
  },
  {
    "key": "echappement-fap::Embrayage complet",
    "label": "Échappement et FAP — Embrayage complet"
  },
  {
    "key": "echappement-fap::Suspension (amortisseurs)",
    "label": "Échappement et FAP — Suspension (amortisseurs)"
  },
  {
    "key": "echappement-fap::Géométrie + parallélisme",
    "label": "Échappement et FAP — Géométrie + parallélisme"
  },
  {
    "key": "echappement-fap::Autre (décrire ci-dessous)",
    "label": "Échappement et FAP — Autre (décrire ci-dessous)"
  },
  {
    "key": "climatisation::Recharge de climatisation",
    "label": "Climatisation — Recharge de climatisation"
  },
  {
    "key": "climatisation::Diagnostic clim complet",
    "label": "Climatisation — Diagnostic clim complet"
  },
  {
    "key": "climatisation::Remplacement compresseur",
    "label": "Climatisation — Remplacement compresseur"
  },
  {
    "key": "climatisation::Remplacement condenseur",
    "label": "Climatisation — Remplacement condenseur"
  },
  {
    "key": "climatisation::Nettoyage circuit",
    "label": "Climatisation — Nettoyage circuit"
  },
  {
    "key": "pneumatiques::Montage 4 pneus + équilibrage",
    "label": "Pneumatiques (hors achat) — Montage 4 pneus + équilibrage"
  },
  {
    "key": "pneumatiques::Montage 2 pneus + équilibrage",
    "label": "Pneumatiques (hors achat) — Montage 2 pneus + équilibrage"
  },
  {
    "key": "pneumatiques::Permutation des pneus",
    "label": "Pneumatiques (hors achat) — Permutation des pneus"
  },
  {
    "key": "pneumatiques::Géométrie (parallélisme)",
    "label": "Pneumatiques (hors achat) — Géométrie (parallélisme)"
  },
  {
    "key": "pneumatiques::Réparation crevaison",
    "label": "Pneumatiques (hors achat) — Réparation crevaison"
  },
  {
    "key": "direction::Remplacement pare-brise",
    "label": "Direction — Remplacement pare-brise"
  },
  {
    "key": "direction::Pot d'échappement",
    "label": "Direction — Pot d'échappement"
  },
  {
    "key": "direction::Embrayage complet",
    "label": "Direction — Embrayage complet"
  },
  {
    "key": "direction::Suspension (amortisseurs)",
    "label": "Direction — Suspension (amortisseurs)"
  },
  {
    "key": "direction::Géométrie + parallélisme",
    "label": "Direction — Géométrie + parallélisme"
  },
  {
    "key": "direction::Autre (décrire ci-dessous)",
    "label": "Direction — Autre (décrire ci-dessous)"
  },
  {
    "key": "transmission::Remplacement pare-brise",
    "label": "Transmission — Remplacement pare-brise"
  },
  {
    "key": "transmission::Pot d'échappement",
    "label": "Transmission — Pot d'échappement"
  },
  {
    "key": "transmission::Embrayage complet",
    "label": "Transmission — Embrayage complet"
  },
  {
    "key": "transmission::Suspension (amortisseurs)",
    "label": "Transmission — Suspension (amortisseurs)"
  },
  {
    "key": "transmission::Géométrie + parallélisme",
    "label": "Transmission — Géométrie + parallélisme"
  },
  {
    "key": "transmission::Autre (décrire ci-dessous)",
    "label": "Transmission — Autre (décrire ci-dessous)"
  },
  {
    "key": "carrosserie-esthetique::Remplacement pare-brise",
    "label": "Carrosserie et esthétique — Remplacement pare-brise"
  },
  {
    "key": "carrosserie-esthetique::Pot d'échappement",
    "label": "Carrosserie et esthétique — Pot d'échappement"
  },
  {
    "key": "carrosserie-esthetique::Embrayage complet",
    "label": "Carrosserie et esthétique — Embrayage complet"
  },
  {
    "key": "carrosserie-esthetique::Suspension (amortisseurs)",
    "label": "Carrosserie et esthétique — Suspension (amortisseurs)"
  },
  {
    "key": "carrosserie-esthetique::Géométrie + parallélisme",
    "label": "Carrosserie et esthétique — Géométrie + parallélisme"
  },
  {
    "key": "carrosserie-esthetique::Autre (décrire ci-dessous)",
    "label": "Carrosserie et esthétique — Autre (décrire ci-dessous)"
  },
  {
    "key": "vision-parebrise::Remplacement pare-brise",
    "label": "Vision et pare-brise — Remplacement pare-brise"
  },
  {
    "key": "vision-parebrise::Pot d'échappement",
    "label": "Vision et pare-brise — Pot d'échappement"
  },
  {
    "key": "vision-parebrise::Embrayage complet",
    "label": "Vision et pare-brise — Embrayage complet"
  },
  {
    "key": "vision-parebrise::Suspension (amortisseurs)",
    "label": "Vision et pare-brise — Suspension (amortisseurs)"
  },
  {
    "key": "vision-parebrise::Géométrie + parallélisme",
    "label": "Vision et pare-brise — Géométrie + parallélisme"
  },
  {
    "key": "vision-parebrise::Autre (décrire ci-dessous)",
    "label": "Vision et pare-brise — Autre (décrire ci-dessous)"
  },
  {
    "key": "pare-brise::Remplacement pare-brise",
    "label": "Remplacement pare-brise — Remplacement pare-brise"
  },
  {
    "key": "pare-brise::Pot d'échappement",
    "label": "Remplacement pare-brise — Pot d'échappement"
  },
  {
    "key": "pare-brise::Embrayage complet",
    "label": "Remplacement pare-brise — Embrayage complet"
  },
  {
    "key": "pare-brise::Suspension (amortisseurs)",
    "label": "Remplacement pare-brise — Suspension (amortisseurs)"
  },
  {
    "key": "pare-brise::Géométrie + parallélisme",
    "label": "Remplacement pare-brise — Géométrie + parallélisme"
  },
  {
    "key": "pare-brise::Autre (décrire ci-dessous)",
    "label": "Remplacement pare-brise — Autre (décrire ci-dessous)"
  },
  {
    "key": "vitres-laterales::Remplacement pare-brise",
    "label": "Vitres latérales — Remplacement pare-brise"
  },
  {
    "key": "vitres-laterales::Pot d'échappement",
    "label": "Vitres latérales — Pot d'échappement"
  },
  {
    "key": "vitres-laterales::Embrayage complet",
    "label": "Vitres latérales — Embrayage complet"
  },
  {
    "key": "vitres-laterales::Suspension (amortisseurs)",
    "label": "Vitres latérales — Suspension (amortisseurs)"
  },
  {
    "key": "vitres-laterales::Géométrie + parallélisme",
    "label": "Vitres latérales — Géométrie + parallélisme"
  },
  {
    "key": "vitres-laterales::Autre (décrire ci-dessous)",
    "label": "Vitres latérales — Autre (décrire ci-dessous)"
  },
  {
    "key": "lunette-arriere::Remplacement pare-brise",
    "label": "Lunette arrière — Remplacement pare-brise"
  },
  {
    "key": "lunette-arriere::Pot d'échappement",
    "label": "Lunette arrière — Pot d'échappement"
  },
  {
    "key": "lunette-arriere::Embrayage complet",
    "label": "Lunette arrière — Embrayage complet"
  },
  {
    "key": "lunette-arriere::Suspension (amortisseurs)",
    "label": "Lunette arrière — Suspension (amortisseurs)"
  },
  {
    "key": "lunette-arriere::Géométrie + parallélisme",
    "label": "Lunette arrière — Géométrie + parallélisme"
  },
  {
    "key": "lunette-arriere::Autre (décrire ci-dessous)",
    "label": "Lunette arrière — Autre (décrire ci-dessous)"
  },
  {
    "key": "pare-chocs::Remplacement pare-brise",
    "label": "Pare-chocs — Remplacement pare-brise"
  },
  {
    "key": "pare-chocs::Pot d'échappement",
    "label": "Pare-chocs — Pot d'échappement"
  },
  {
    "key": "pare-chocs::Embrayage complet",
    "label": "Pare-chocs — Embrayage complet"
  },
  {
    "key": "pare-chocs::Suspension (amortisseurs)",
    "label": "Pare-chocs — Suspension (amortisseurs)"
  },
  {
    "key": "pare-chocs::Géométrie + parallélisme",
    "label": "Pare-chocs — Géométrie + parallélisme"
  },
  {
    "key": "pare-chocs::Autre (décrire ci-dessous)",
    "label": "Pare-chocs — Autre (décrire ci-dessous)"
  },
  {
    "key": "ailes::Remplacement pare-brise",
    "label": "Ailes et passages de roue — Remplacement pare-brise"
  },
  {
    "key": "ailes::Pot d'échappement",
    "label": "Ailes et passages de roue — Pot d'échappement"
  },
  {
    "key": "ailes::Embrayage complet",
    "label": "Ailes et passages de roue — Embrayage complet"
  },
  {
    "key": "ailes::Suspension (amortisseurs)",
    "label": "Ailes et passages de roue — Suspension (amortisseurs)"
  },
  {
    "key": "ailes::Géométrie + parallélisme",
    "label": "Ailes et passages de roue — Géométrie + parallélisme"
  },
  {
    "key": "ailes::Autre (décrire ci-dessous)",
    "label": "Ailes et passages de roue — Autre (décrire ci-dessous)"
  },
  {
    "key": "portes::Remplacement pare-brise",
    "label": "Portières et serrures — Remplacement pare-brise"
  },
  {
    "key": "portes::Pot d'échappement",
    "label": "Portières et serrures — Pot d'échappement"
  },
  {
    "key": "portes::Embrayage complet",
    "label": "Portières et serrures — Embrayage complet"
  },
  {
    "key": "portes::Suspension (amortisseurs)",
    "label": "Portières et serrures — Suspension (amortisseurs)"
  },
  {
    "key": "portes::Géométrie + parallélisme",
    "label": "Portières et serrures — Géométrie + parallélisme"
  },
  {
    "key": "portes::Autre (décrire ci-dessous)",
    "label": "Portières et serrures — Autre (décrire ci-dessous)"
  },
  {
    "key": "capot-coffre::Remplacement pare-brise",
    "label": "Capot et coffre — Remplacement pare-brise"
  },
  {
    "key": "capot-coffre::Pot d'échappement",
    "label": "Capot et coffre — Pot d'échappement"
  },
  {
    "key": "capot-coffre::Embrayage complet",
    "label": "Capot et coffre — Embrayage complet"
  },
  {
    "key": "capot-coffre::Suspension (amortisseurs)",
    "label": "Capot et coffre — Suspension (amortisseurs)"
  },
  {
    "key": "capot-coffre::Géométrie + parallélisme",
    "label": "Capot et coffre — Géométrie + parallélisme"
  },
  {
    "key": "capot-coffre::Autre (décrire ci-dessous)",
    "label": "Capot et coffre — Autre (décrire ci-dessous)"
  },
  {
    "key": "peinture::Remplacement pare-brise",
    "label": "Peinture carrosserie — Remplacement pare-brise"
  },
  {
    "key": "peinture::Pot d'échappement",
    "label": "Peinture carrosserie — Pot d'échappement"
  },
  {
    "key": "peinture::Embrayage complet",
    "label": "Peinture carrosserie — Embrayage complet"
  },
  {
    "key": "peinture::Suspension (amortisseurs)",
    "label": "Peinture carrosserie — Suspension (amortisseurs)"
  },
  {
    "key": "peinture::Géométrie + parallélisme",
    "label": "Peinture carrosserie — Géométrie + parallélisme"
  },
  {
    "key": "peinture::Autre (décrire ci-dessous)",
    "label": "Peinture carrosserie — Autre (décrire ci-dessous)"
  },
  {
    "key": "debosselage::Remplacement pare-brise",
    "label": "Débosselage sans peinture — Remplacement pare-brise"
  },
  {
    "key": "debosselage::Pot d'échappement",
    "label": "Débosselage sans peinture — Pot d'échappement"
  },
  {
    "key": "debosselage::Embrayage complet",
    "label": "Débosselage sans peinture — Embrayage complet"
  },
  {
    "key": "debosselage::Suspension (amortisseurs)",
    "label": "Débosselage sans peinture — Suspension (amortisseurs)"
  },
  {
    "key": "debosselage::Géométrie + parallélisme",
    "label": "Débosselage sans peinture — Géométrie + parallélisme"
  },
  {
    "key": "debosselage::Autre (décrire ci-dessous)",
    "label": "Débosselage sans peinture — Autre (décrire ci-dessous)"
  },
  {
    "key": "tolerie::Remplacement pare-brise",
    "label": "Tôlerie et redressage — Remplacement pare-brise"
  },
  {
    "key": "tolerie::Pot d'échappement",
    "label": "Tôlerie et redressage — Pot d'échappement"
  },
  {
    "key": "tolerie::Embrayage complet",
    "label": "Tôlerie et redressage — Embrayage complet"
  },
  {
    "key": "tolerie::Suspension (amortisseurs)",
    "label": "Tôlerie et redressage — Suspension (amortisseurs)"
  },
  {
    "key": "tolerie::Géométrie + parallélisme",
    "label": "Tôlerie et redressage — Géométrie + parallélisme"
  },
  {
    "key": "tolerie::Autre (décrire ci-dessous)",
    "label": "Tôlerie et redressage — Autre (décrire ci-dessous)"
  },
  {
    "key": "retroviseurs::Remplacement pare-brise",
    "label": "Rétroviseurs — Remplacement pare-brise"
  },
  {
    "key": "retroviseurs::Pot d'échappement",
    "label": "Rétroviseurs — Pot d'échappement"
  },
  {
    "key": "retroviseurs::Embrayage complet",
    "label": "Rétroviseurs — Embrayage complet"
  },
  {
    "key": "retroviseurs::Suspension (amortisseurs)",
    "label": "Rétroviseurs — Suspension (amortisseurs)"
  },
  {
    "key": "retroviseurs::Géométrie + parallélisme",
    "label": "Rétroviseurs — Géométrie + parallélisme"
  },
  {
    "key": "retroviseurs::Autre (décrire ci-dessous)",
    "label": "Rétroviseurs — Autre (décrire ci-dessous)"
  },
  {
    "key": "phares-feux::Remplacement pare-brise",
    "label": "Phares et feux — Remplacement pare-brise"
  },
  {
    "key": "phares-feux::Pot d'échappement",
    "label": "Phares et feux — Pot d'échappement"
  },
  {
    "key": "phares-feux::Embrayage complet",
    "label": "Phares et feux — Embrayage complet"
  },
  {
    "key": "phares-feux::Suspension (amortisseurs)",
    "label": "Phares et feux — Suspension (amortisseurs)"
  },
  {
    "key": "phares-feux::Géométrie + parallélisme",
    "label": "Phares et feux — Géométrie + parallélisme"
  },
  {
    "key": "phares-feux::Autre (décrire ci-dessous)",
    "label": "Phares et feux — Autre (décrire ci-dessous)"
  },
  {
    "key": "jantes-esthetique::Remplacement pare-brise",
    "label": "Jantes et esthétique — Remplacement pare-brise"
  },
  {
    "key": "jantes-esthetique::Pot d'échappement",
    "label": "Jantes et esthétique — Pot d'échappement"
  },
  {
    "key": "jantes-esthetique::Embrayage complet",
    "label": "Jantes et esthétique — Embrayage complet"
  },
  {
    "key": "jantes-esthetique::Suspension (amortisseurs)",
    "label": "Jantes et esthétique — Suspension (amortisseurs)"
  },
  {
    "key": "jantes-esthetique::Géométrie + parallélisme",
    "label": "Jantes et esthétique — Géométrie + parallélisme"
  },
  {
    "key": "jantes-esthetique::Autre (décrire ci-dessous)",
    "label": "Jantes et esthétique — Autre (décrire ci-dessous)"
  },
  {
    "key": "diagnostics::Diagnostic électronique complet",
    "label": "Contrôles et diagnostics — Diagnostic électronique complet"
  },
  {
    "key": "diagnostics::Lecture des codes défauts",
    "label": "Contrôles et diagnostics — Lecture des codes défauts"
  },
  {
    "key": "diagnostics::Diagnostic moteur",
    "label": "Contrôles et diagnostics — Diagnostic moteur"
  },
  {
    "key": "diagnostics::Diagnostic boîte de vitesse",
    "label": "Contrôles et diagnostics — Diagnostic boîte de vitesse"
  },
  {
    "key": "diagnostics::Contrôle pré-achat",
    "label": "Contrôles et diagnostics — Contrôle pré-achat"
  },
  {
    "key": "diagnostic-electronique::Diagnostic électronique complet",
    "label": "Diagnostic électronique — Diagnostic électronique complet"
  },
  {
    "key": "diagnostic-electronique::Lecture des codes défauts",
    "label": "Diagnostic électronique — Lecture des codes défauts"
  },
  {
    "key": "diagnostic-electronique::Diagnostic moteur",
    "label": "Diagnostic électronique — Diagnostic moteur"
  },
  {
    "key": "diagnostic-electronique::Diagnostic boîte de vitesse",
    "label": "Diagnostic électronique — Diagnostic boîte de vitesse"
  },
  {
    "key": "diagnostic-electronique::Contrôle pré-achat",
    "label": "Diagnostic électronique — Contrôle pré-achat"
  },
  {
    "key": "pre-controle-technique::Diagnostic électronique complet",
    "label": "Pré-contrôle technique — Diagnostic électronique complet"
  },
  {
    "key": "pre-controle-technique::Lecture des codes défauts",
    "label": "Pré-contrôle technique — Lecture des codes défauts"
  },
  {
    "key": "pre-controle-technique::Diagnostic moteur",
    "label": "Pré-contrôle technique — Diagnostic moteur"
  },
  {
    "key": "pre-controle-technique::Diagnostic boîte de vitesse",
    "label": "Pré-contrôle technique — Diagnostic boîte de vitesse"
  },
  {
    "key": "pre-controle-technique::Contrôle pré-achat",
    "label": "Pré-contrôle technique — Contrôle pré-achat"
  },
  {
    "key": "controle-ampoules::Diagnostic électronique complet",
    "label": "Contrôle ampoules et éclairage — Diagnostic électronique complet"
  },
  {
    "key": "controle-ampoules::Lecture des codes défauts",
    "label": "Contrôle ampoules et éclairage — Lecture des codes défauts"
  },
  {
    "key": "controle-ampoules::Diagnostic moteur",
    "label": "Contrôle ampoules et éclairage — Diagnostic moteur"
  },
  {
    "key": "controle-ampoules::Diagnostic boîte de vitesse",
    "label": "Contrôle ampoules et éclairage — Diagnostic boîte de vitesse"
  },
  {
    "key": "controle-ampoules::Contrôle pré-achat",
    "label": "Contrôle ampoules et éclairage — Contrôle pré-achat"
  },
  {
    "key": "controle-etat-complet::Diagnostic électronique complet",
    "label": "Contrôle état complet du véhicule — Diagnostic électronique complet"
  },
  {
    "key": "controle-etat-complet::Lecture des codes défauts",
    "label": "Contrôle état complet du véhicule — Lecture des codes défauts"
  },
  {
    "key": "controle-etat-complet::Diagnostic moteur",
    "label": "Contrôle état complet du véhicule — Diagnostic moteur"
  },
  {
    "key": "controle-etat-complet::Diagnostic boîte de vitesse",
    "label": "Contrôle état complet du véhicule — Diagnostic boîte de vitesse"
  },
  {
    "key": "controle-etat-complet::Contrôle pré-achat",
    "label": "Contrôle état complet du véhicule — Contrôle pré-achat"
  },
  {
    "key": "controle-plaquettes::Diagnostic électronique complet",
    "label": "Contrôle plaquettes et freinage — Diagnostic électronique complet"
  },
  {
    "key": "controle-plaquettes::Lecture des codes défauts",
    "label": "Contrôle plaquettes et freinage — Lecture des codes défauts"
  },
  {
    "key": "controle-plaquettes::Diagnostic moteur",
    "label": "Contrôle plaquettes et freinage — Diagnostic moteur"
  },
  {
    "key": "controle-plaquettes::Diagnostic boîte de vitesse",
    "label": "Contrôle plaquettes et freinage — Diagnostic boîte de vitesse"
  },
  {
    "key": "controle-plaquettes::Contrôle pré-achat",
    "label": "Contrôle plaquettes et freinage — Contrôle pré-achat"
  },
  {
    "key": "controle-pneus::Diagnostic électronique complet",
    "label": "Contrôle pneus et sécurité — Diagnostic électronique complet"
  },
  {
    "key": "controle-pneus::Lecture des codes défauts",
    "label": "Contrôle pneus et sécurité — Lecture des codes défauts"
  },
  {
    "key": "controle-pneus::Diagnostic moteur",
    "label": "Contrôle pneus et sécurité — Diagnostic moteur"
  },
  {
    "key": "controle-pneus::Diagnostic boîte de vitesse",
    "label": "Contrôle pneus et sécurité — Diagnostic boîte de vitesse"
  },
  {
    "key": "controle-pneus::Contrôle pré-achat",
    "label": "Contrôle pneus et sécurité — Contrôle pré-achat"
  },
  {
    "key": "recherche-pannes::Diagnostic électronique complet",
    "label": "Recherche de pannes — Diagnostic électronique complet"
  },
  {
    "key": "recherche-pannes::Lecture des codes défauts",
    "label": "Recherche de pannes — Lecture des codes défauts"
  },
  {
    "key": "recherche-pannes::Diagnostic moteur",
    "label": "Recherche de pannes — Diagnostic moteur"
  },
  {
    "key": "recherche-pannes::Diagnostic boîte de vitesse",
    "label": "Recherche de pannes — Diagnostic boîte de vitesse"
  },
  {
    "key": "recherche-pannes::Contrôle pré-achat",
    "label": "Recherche de pannes — Contrôle pré-achat"
  },
  {key:"pre-controle-technique::Pré-contrôle technique",label:"Pré-contrôle technique"},
  {key:"controle-etat-complet::Contrôle état complet du véhicule",label:"Contrôle état complet du véhicule"},
  {key:"controle-ampoules::Contrôle ampoules et éclairage",label:"Contrôle ampoules et éclairage"},
  {key:"controle-plaquettes::Contrôle plaquettes et freinage",label:"Contrôle plaquettes et freinage"},
  {key:"controle-pneus::Contrôle pneus et sécurité",label:"Contrôle pneus et sécurité"}
] as const;
export const GARAGE_SERVICE_OPTIONS=[...LEGACY_GARAGE_SERVICE_OPTIONS,...preciseTariffOptions.filter(o=>!LEGACY_GARAGE_SERVICE_OPTIONS.some(old=>old.key===o.key))];
export const garageServiceLabel=(key:string):string|null=>GARAGE_SERVICE_OPTIONS.find(s=>s.key===key)?.label??null;

/** A provider must declare this exact capability, not merely offer general repairs. */
export const HOME_MECHANIC_SERVICE = "Mécanicien à domicile";
export const HOME_MECHANIC_PATH = "/mecanicien-domicile";
export const HOME_MECHANIC_QUOTE_PATH = "/devis?estimation=1&service=mecanicien-domicile";
export const hasHomeMechanicService = (services: string | null | undefined) =>
  (services ?? "").split(/[,;]/).some(s => ["mécanicien à domicile", "mecanicien-domicile"].includes(s.trim().toLowerCase()));
