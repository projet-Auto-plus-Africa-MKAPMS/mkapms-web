import { Calculator, FileCheck2, Handshake, CarFront } from "lucide-react";
import {
  TrustProofTimeline,
  EditorialFaq,
  EditorialPageEnd,
  THEME_SHOWROOM,
  type EditorialTheme,
} from "./blocks";

export default function EstimationRepriseTrustSection({ theme = THEME_SHOWROOM }: { theme?: EditorialTheme } = {}) {
  return (
    <EditorialPageEnd>
      <TrustProofTimeline
        title="Estimation, offre, vente : trois étapes bien distinctes"
        intro="Une fourchette de marché n'est pas une offre ferme, et une offre ferme n'est pas encore une vente conclue."
        steps={[
          {
            icon: Calculator,
            phase: "Étape 1 — Estimation",
            title: "Une fourchette de marché, pas un prix fixé",
            description: "Calculée à partir d'annonces comparables ou d'un barème de décote, avec un niveau de confiance affiché. Elle n'engage à rien, ni l'acheteur potentiel ni MKA.P-MS.",
          },
          {
            icon: FileCheck2,
            phase: "Étape 2 — Offre de reprise",
            title: "Proposée après étude humaine du dossier",
            description: "Une offre chiffrée n'est transmise qu'après examen réel de la demande — jamais générée automatiquement à la place de l'estimation initiale.",
          },
          {
            icon: Handshake,
            phase: "Étape 3 — Accord et contrôle",
            title: "La vente se conclut après contrôle réel du véhicule",
            description: "Accepter une offre vaut accord de principe pour poursuivre selon les conditions proposées — les modalités précises (lieu, date, documents) et un contrôle réel du véhicule restent nécessaires avant la cession définitive.",
          },
        ]}
        theme={theme}
      />

      <EditorialFaq
        title="Questions fréquentes"
        items={[
          {
            question: "L'estimation affichée est-elle le prix que je recevrai ?",
            answer: "Non. C'est une fourchette de marché indicative. Le prix réellement proposé pour une reprise dépend d'un examen du dossier, puis d'un contrôle du véhicule.",
          },
          {
            question: "Si j'accepte une offre de reprise, suis-je définitivement engagé ?",
            answer: "Accepter vaut accord de principe pour poursuivre la vente aux conditions proposées. Les modalités de finalisation (contrôle du véhicule, documents, date) restent à organiser avant que la cession soit définitive.",
          },
          {
            question: "Puis-je négocier une offre qui ne me convient pas ?",
            answer: "Oui, une contre-proposition peut être envoyée directement depuis le suivi de la demande — elle est ensuite traitée par l'équipe en charge du dossier.",
          },
          {
            question: "Pourquoi le prix final peut-il différer de l'estimation ?",
            answer: "L'estimation ne voit pas l'état réel du véhicule. Un contrôle physique (carrosserie, mécanique, historique) peut faire varier le prix proposé à la hausse comme à la baisse par rapport à la fourchette initiale.",
          },
        ]}
        theme={theme}
      />
    </EditorialPageEnd>
  );
}
