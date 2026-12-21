import type { ElementType } from "react";
import { Calendar, FileWarning, ShieldAlert, Scale, Clock, FileText } from "lucide-react";
import {
  EditorialIntro,
  PedagogicalDocument,
  EditorialFaq,
  EditorialPageEnd,
  THEME_ADMINISTRATIF,
  PHOTO_DEMARCHE_CESSION as PHOTO_CESSION,
  PHOTO_DEMARCHE_DOSSIER as PHOTO_DOSSIER,
  PHOTO_DEMARCHE_PLAQUE as PHOTO_PLAQUE,
  PHOTO_DEMARCHE_IMPORT as PHOTO_IMPORT,
  type DocumentLine,
  type FaqItem,
  type EditorialPhoto,
} from "./blocks";

export type DemarcheType =
  | "changement-titulaire"
  | "declaration-cession"
  | "duplicata-demarche"
  | "immatriculation-provisoire"
  | "importation-vehicule"
  | "changement-adresse"
  | "plaques-immatriculation"
  | "succession-vehicule";

interface DemarcheContent {
  title: string;
  intro: string[];
  photo: EditorialPhoto;
  lines: DocumentLine[];
  faq: FaqItem[];
}

/**
 * Repères réglementaires français, sourcés service-public.gouv.fr / ANTS —
 * jamais un délai ou une pièce calculée pour un dossier précis : seulement
 * la règle générale, rappelée avant le formulaire réel (DemarcheFormulaire,
 * qui lui dépose le vrai dossier via le moteur carteGrise).
 */
const CONTENU: Record<DemarcheType, DemarcheContent> = {
  "changement-titulaire": {
    title: "Un délai d'un mois, qui concerne l'acheteur",
    photo: PHOTO_CESSION,
    intro: [
      "Après l'achat d'un véhicule, la carte grise doit être remise au nom du nouveau titulaire dans le délai légal d'un mois.",
      "Cette démarche est distincte de la déclaration de cession que le vendeur doit, de son côté, effectuer dans les 15 jours : faire l'une ne dispense pas l'autre partie de faire la sienne.",
    ],
    lines: [
      { icon: Calendar, label: "Délai légal", detail: "Un mois à compter de la date d'achat pour immatriculer le véhicule au nom du nouveau titulaire." },
      { icon: FileText, label: "Ancienne carte grise barrée", detail: "Document du vendeur, barré et signé, mentionnant la date et l'heure de la cession." },
      { icon: Scale, label: "Déclaration de cession du vendeur", detail: "Le code de cession transmis par le vendeur est nécessaire pour finaliser la démarche." },
    ],
    faq: [
      { question: "Que se passe-t-il si je dépasse le délai d'un mois ?", answer: "Rouler avec une carte grise non mise à jour au-delà de ce délai expose à une sanction — la démarche doit être engagée sans attendre après l'achat." },
      { question: "Le vendeur doit-il faire quelque chose de son côté ?", answer: "Oui : la déclaration de cession reste à sa charge, dans un délai distinct de 15 jours, indépendamment de cette démarche." },
    ],
  },
  "declaration-cession": {
    title: "15 jours, une obligation qui protège le vendeur",
    photo: PHOTO_CESSION,
    intro: [
      "Après la vente d'un véhicule, le vendeur dispose de 15 jours pour déclarer la cession. Ce n'est pas une simple formalité administrative : tant qu'elle n'est pas faite, le vendeur reste exposé en cas d'infraction commise par le nouvel acquéreur avec le véhicule.",
      "Cette déclaration ne remplace pas la nouvelle carte grise que l'acheteur doit demander de son côté.",
    ],
    lines: [
      { icon: Calendar, label: "Délai légal", detail: "15 jours à compter de la date de la vente pour déclarer la cession." },
      { icon: FileWarning, label: "Pourquoi ce délai compte", detail: "Sans déclaration, le vendeur peut rester tenu responsable d'infractions commises avec le véhicule après la vente." },
      { icon: FileText, label: "Certificat de situation administrative", detail: "Document de moins de 15 jours à fournir, attestant qu'aucun gage ni opposition ne bloque la vente." },
    ],
    faq: [
      { question: "Cette déclaration suffit-elle pour l'acheteur ?", answer: "Non : l'acheteur doit séparément demander la nouvelle carte grise à son nom, dans son propre délai d'un mois." },
      { question: "Que risque un vendeur qui ne déclare pas la cession ?", answer: "Il reste exposé aux conséquences d'infractions commises par le nouvel acquéreur tant que le véhicule figure encore à son nom dans le fichier des immatriculations." },
    ],
  },
  "duplicata-demarche": {
    title: "La pièce justificative dépend de la raison",
    photo: PHOTO_DOSSIER,
    intro: [
      "Une carte grise perdue, volée ou devenue illisible n'exige pas la même pièce justificative selon la cause : un vol nécessite un dépôt de plainte, une perte une déclaration sur l'honneur, une détérioration simplement l'original abîmé.",
      "Une fois le duplicata délivré, c'est lui qui fait foi : un original retrouvé par la suite n'a plus de valeur.",
    ],
    lines: [
      { icon: ShieldAlert, label: "En cas de vol", detail: "Un dépôt de plainte (police ou gendarmerie) est nécessaire avant la demande de duplicata." },
      { icon: FileText, label: "En cas de perte", detail: "Une déclaration de perte doit être complétée, sans dépôt de plainte." },
      { icon: FileWarning, label: "En cas de détérioration", detail: "L'original endommagé ou illisible doit être restitué, sans déclaration préalable." },
    ],
    faq: [
      { question: "Puis-je rouler en attendant le duplicata ?", answer: "Circuler sans certificat valide expose à une sanction : la démarche doit être engagée dès la perte, le vol ou la détérioration constatés." },
      { question: "Que faire si je retrouve l'original après avoir obtenu un duplicata ?", answer: "L'original retrouvé n'a plus de valeur légale une fois le duplicata délivré : seul le duplicata fait foi." },
    ],
  },
  "immatriculation-provisoire": {
    title: "Une immatriculation provisoire, jamais définitive",
    photo: PHOTO_PLAQUE,
    intro: [
      "L'immatriculation provisoire (plaques dites « WW » ou « W garage ») permet de faire circuler un véhicule le temps d'obtenir sa carte grise définitive — pour une exportation, un transfert avant démarches, ou un passage chez un professionnel.",
      "Sa durée de validité est strictement limitée et non renouvelable : le véhicule doit avoir sa plaque définitive avant l'échéance, sous peine de ne plus pouvoir circuler légalement.",
    ],
    lines: [
      { icon: Clock, label: "Durée de validité", detail: "Fixée par la réglementation en vigueur au moment de la délivrance — non renouvelable, à vérifier précisément sur le certificat délivré." },
      { icon: ShieldAlert, label: "Jamais un remplacement définitif", detail: "Ce certificat ne dispense pas d'obtenir l'immatriculation définitive avant l'échéance indiquée." },
      { icon: FileText, label: "Plaque distincte", detail: "Les plaques provisoires sont visuellement différentes des plaques définitives et mentionnent la date limite de validité." },
    ],
    faq: [
      { question: "Puis-je prolonger une immatriculation provisoire ?", answer: "Non, elle n'est pas renouvelable : il faut engager la démarche d'immatriculation définitive avant l'échéance affichée sur le certificat." },
      { question: "Que se passe-t-il si l'échéance est dépassée ?", answer: "Le véhicule ne peut plus circuler légalement tant que l'immatriculation définitive n'a pas été obtenue." },
    ],
  },
  "importation-vehicule": {
    title: "Un passage fiscal avant la carte grise",
    photo: PHOTO_IMPORT,
    intro: [
      "Importer un véhicule, qu'il vienne d'un pays de l'Union européenne ou d'ailleurs, exige une étape fiscale avant toute demande de carte grise française — sa nature dépend de l'origine du véhicule et du statut de l'acheteur.",
      "Si le véhicule a déjà été importé puis revendu par un professionnel installé en France, l'acheteur final n'a généralement pas à refaire cette étape fiscale lui-même.",
    ],
    lines: [
      { icon: Scale, label: "Quitus fiscal (UE)", detail: "Document attestant que la TVA a été régularisée, nécessaire pour un véhicule acheté directement à l'étranger par un particulier." },
      { icon: FileText, label: "Certificat de dédouanement (hors UE)", detail: "Document douanier équivalent pour un véhicule importé depuis un pays hors Union européenne." },
      { icon: ShieldAlert, label: "Conformité du véhicule", detail: "Un certificat de conformité ou une attestation d'identification peut être exigé selon l'origine et l'ancienneté du véhicule." },
    ],
    faq: [
      { question: "Dois-je toujours demander un quitus fiscal moi-même ?", answer: "Non : seul l'acheteur qui importe directement le véhicule depuis l'étranger doit l'obtenir. Si un professionnel installé en France l'a déjà importé et revendu, cette étape a normalement déjà été faite." },
      { question: "Un véhicule hors Union européenne suit-il la même procédure ?", answer: "Non : il relève d'un document douanier différent (certificat de dédouanement), pas du quitus fiscal applicable aux imports intra-UE." },
    ],
  },
  "changement-adresse": {
    title: "Un mois pour mettre à jour l'adresse",
    photo: PHOTO_DOSSIER,
    intro: [
      "Un déménagement doit être signalé sur la carte grise dans le délai légal d'un mois — cette démarche se fait uniquement en ligne, les guichets de préfecture ne la traitent plus depuis plusieurs années.",
    ],
    lines: [
      { icon: Calendar, label: "Délai légal", detail: "Un mois à compter du changement d'adresse." },
      { icon: FileText, label: "Justificatif de domicile récent", detail: "Document de moins de 6 mois à fournir, au nom du titulaire de la carte grise." },
    ],
    faq: [
      { question: "Puis-je faire cette démarche au guichet de préfecture ?", answer: "Non, cette démarche est exclusivement en ligne depuis plusieurs années : les guichets physiques ne la traitent plus." },
      { question: "Que risque-t-on en cas de retard ?", answer: "Une adresse non mise à jour expose à une sanction en cas de contrôle : la démarche doit être engagée dès que possible après le déménagement." },
    ],
  },
  "plaques-immatriculation": {
    title: "Une fabrication, pas une démarche d'immatriculation",
    photo: PHOTO_PLAQUE,
    intro: [
      "Commander des plaques physiques est une étape distincte de l'immatriculation elle-même : elle vient après l'obtention du numéro définitif inscrit sur la carte grise, auprès d'un professionnel habilité à produire des plaques homologuées SIV.",
    ],
    lines: [
      { icon: FileText, label: "Numéro exact de la carte grise", detail: "Les plaques doivent reproduire fidèlement le numéro d'immatriculation attribué — jamais une approximation." },
      { icon: ShieldAlert, label: "Plaques homologuées", detail: "Seul un professionnel habilité peut produire des plaques conformes au format SIV en vigueur." },
    ],
    faq: [
      { question: "Puis-je rouler sans plaques homologuées en attendant ?", answer: "Circuler sans plaque conforme expose à une sanction : la commande doit être anticipée dès que le numéro définitif est connu." },
      { question: "Cette démarche remplace-t-elle l'immatriculation ?", answer: "Non, elle intervient après : le numéro doit déjà avoir été attribué par la carte grise avant de commander les plaques physiques." },
    ],
  },
  "succession-vehicule": {
    title: "Trois mois pour re-immatriculer un véhicule hérité",
    photo: PHOTO_DOSSIER,
    intro: [
      "Si les héritiers conservent un véhicule faisant partie d'une succession, sa carte grise doit être mise à jour au nom de l'héritier dans un délai de trois mois après le décès.",
      "Si le véhicule n'a pas circulé depuis le décès, il peut être vendu ou cédé sans passer d'abord par cette ré-immatriculation, à condition de joindre une attestation sur l'honneur de non-circulation.",
    ],
    lines: [
      { icon: Calendar, label: "Délai légal", detail: "Trois mois à compter du décès pour re-immatriculer le véhicule au nom de l'héritier qui le conserve." },
      { icon: Scale, label: "Attestation notariale ou certificat d'hérédité", detail: "Un acte notarié désignant le ou les héritiers est généralement demandé ; un certificat d'hérédité délivré en mairie peut suffire dans les successions simples." },
      { icon: FileText, label: "Ancienne carte grise barrée", detail: "Le document du défunt, barré avec la mention du décès." },
    ],
    faq: [
      { question: "Faut-il re-immatriculer le véhicule avant de le vendre ?", answer: "Pas nécessairement : s'il n'a pas circulé depuis le décès, il peut être cédé directement avec une attestation sur l'honneur de non-circulation." },
      { question: "Un certificat d'hérédité de mairie suffit-il toujours ?", answer: "Seulement pour les successions simples (un seul héritier ou conjoint, succession sous le seuil légal) — au-delà, un acte notarié est nécessaire." },
    ],
  },
};

export default function DemarcheTrustSection({ type }: { type: DemarcheType }) {
  const c = CONTENU[type];
  return (
    <EditorialPageEnd>
      <EditorialIntro
        eyebrow="Démarches administratives"
        title={c.title}
        paragraphs={c.intro}
        photo={c.photo}
        theme={THEME_ADMINISTRATIF}
      />
      <PedagogicalDocument
        title="Ce que dit la règle en vigueur"
        subtitle="Repère réglementaire général, pas un calcul pour votre dossier"
        badge="Repère réglementaire"
        lines={c.lines}
        theme={THEME_ADMINISTRATIF}
      />
      <EditorialFaq title="Questions fréquentes" items={c.faq} theme={THEME_ADMINISTRATIF} />
    </EditorialPageEnd>
  );
}
