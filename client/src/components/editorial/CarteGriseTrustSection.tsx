/**
 * Fin de page éditoriale — démarches Carte grise / SIV
 * (/demarches/carte-grise-demarche, point d'entrée PUBLIC du catalogue des
 * démarches). Mandat Direction 20/12, famille I du cahier des charges.
 *
 * Le vrai dossier (/carte-grise, CarteGrise.tsx) exige une connexion et
 * reste un écran privé/transactionnel : aucun contenu éditorial long n'y
 * est ajouté ici, conformément à la consigne du cahier des charges
 * ("Accès carte grise observé réservé à la connexion antérieurement ; ne
 * pas contourner" — §4.I). Ce module n'enrichit que le catalogue public
 * des démarches, qui n'exige pas de connexion.
 *
 * Distinction toujours maintenue : MKA.P-MS (ou l'agence habilitée SIV
 * partenaire) facture un frais de prestation pour le traitement du
 * dossier — jamais les taxes officielles elles-mêmes (régionale, CO2,
 * gestion, acheminement), fixées par l'État et versées à l'administration,
 * jamais par MKA.P-MS. Aucun montant inventé : les taxes dépendent de la
 * région, du véhicule et de la situation, jamais d'un chiffre générique.
 */
import {
  FileText, ShieldCheck, Landmark, FileCheck2, Lock, Clock3, Globe2,
} from "lucide-react";
import {
  EditorialIntro, PedagogicalDocument, TrustProofTimeline, LocalReachNote,
  EditorialFaq, EditorialPageEnd, THEME_ADMINISTRATIF,
} from "./blocks";

export default function CarteGriseTrustSection() {
  return (
    <EditorialPageEnd>
      <EditorialIntro
        eyebrow="Pourquoi bien préparer son dossier"
        title="La carte grise engage votre responsabilité, pas seulement votre véhicule"
        paragraphs={[
          "Tant que le certificat d'immatriculation n'est pas à votre nom, vous restez exposé en cas d'infraction, d'amende ou de litige impliquant le véhicule — même si vous n'en êtes plus (ou pas encore) l'utilisateur réel. Un dossier bien préparé évite les refus et les délais supplémentaires.",
          "MKA.P-MS (ou une agence partenaire habilitée SIV) peut vous accompagner pour constituer et transmettre votre dossier, mais ne délivre jamais lui-même le titre : seule l'administration (via le SIV) immatricule officiellement un véhicule.",
        ]}
        photo={{ src: "/hero/car_hero_1.jpg", alt: "Véhicule dont le dossier d'immatriculation est en cours de traitement" }}
        theme={THEME_ADMINISTRATIF}
      />

      <PedagogicalDocument
        title="Frais de prestation vs taxes officielles"
        subtitle="Repère général — les montants réels dépendent de votre région, de votre véhicule et de votre situation"
        badge="Repère général"
        lines={[
          { icon: FileText, label: "Frais de prestation", detail: "Rémunère l'accompagnement du dossier (vérification, transmission, suivi) — c'est la seule part que MKA.P-MS ou l'agence partenaire facture." },
          { icon: Landmark, label: "Taxe régionale", detail: "Fixée par chaque région, calculée selon la puissance fiscale du véhicule — versée à l'État, jamais à MKA.P-MS." },
          { icon: Globe2, label: "Taxe CO2 / malus écologique", detail: "S'applique selon les émissions du véhicule (neuf ou importé) — montant fixé par la réglementation en vigueur." },
          { icon: FileCheck2, label: "Taxe de gestion et d'acheminement", detail: "Frais fixes de traitement administratif du dossier et d'envoi du certificat." },
        ]}
        theme={THEME_ADMINISTRATIF}
      />

      <TrustProofTimeline
        title="Comment se déroule un dossier"
        intro="Le même principe s'applique à chaque type de démarche (achat, cession, changement de titulaire, duplicata…)."
        steps={[
          { icon: ShieldCheck, phase: "Avant", title: "Constituer le dossier", description: "Ancienne carte grise, certificat de cession si achat, pièce d'identité, justificatif de domicile — les pièces exactes dépendent du type de démarche et sont précisées pour chacune." },
          { icon: Clock3, phase: "Pendant", title: "Vérification et transmission", description: "Les documents sont vérifiés avant transmission à l'administration ; un document manquant ou non conforme est signalé avant tout envoi, pour éviter un rejet du dossier." },
          { icon: Lock, phase: "Après", title: "Suivi et confidentialité", description: "Le dossier reste suivable à chaque étape jusqu'à réception du titre. Les documents transmis (identité, domicile, véhicule) restent confidentiels et ne sont utilisés que pour cette démarche." },
        ]}
        theme={THEME_ADMINISTRATIF}
      />

      <LocalReachNote
        title="Des règles qui dépendent de votre pays"
        paragraph="Les démarches d'immatriculation, les documents exigés et les taxes applicables sont propres à chaque pays (et, en France, à chaque région). MKA.P-MS adapte l'accompagnement à votre situation déclarée, mais ne remplace jamais l'administration compétente de votre pays de résidence."
        theme={THEME_ADMINISTRATIF}
      />

      <EditorialFaq
        title="Questions fréquentes"
        items={[
          { question: "Quelle est la différence entre le frais de prestation et les taxes ?", answer: "Le frais de prestation rémunère l'accompagnement du dossier par MKA.P-MS ou l'agence partenaire. Les taxes (régionale, CO2, gestion…) sont fixées par l'État ou la région et lui sont intégralement reversées — MKA.P-MS ne les fixe ni ne les encaisse pour son propre compte." },
          { question: "Combien de temps dure un dossier ?", answer: "Le délai dépend du type de démarche, de la complétude du dossier transmis et des délais propres à l'administration — un dossier incomplet rallonge toujours le traitement, d'où l'intérêt de vérifier ses pièces avant envoi." },
          { question: "Mes documents sont-ils transmis à d'autres fins ?", answer: "Non. Les pièces fournies (identité, domicile, véhicule) ne servent qu'au traitement de la démarche demandée." },
          { question: "Et si je suis à l'étranger ou que mon véhicule vient de l'étranger ?", answer: "Les démarches et documents exigés diffèrent selon le pays d'origine du véhicule ou de résidence du titulaire — la démarche « Véhicule importé » du catalogue détaille les cas particuliers plutôt qu'une règle générale qui ne s'appliquerait pas à votre situation." },
        ]}
        theme={THEME_ADMINISTRATIF}
      />
    </EditorialPageEnd>
  );
}
