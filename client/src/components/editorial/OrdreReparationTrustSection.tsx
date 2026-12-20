import { Wrench, Clock, Hash, Euro, ShieldCheck, FileText } from "lucide-react";
import {
  EditorialIntro,
  PedagogicalDocument,
  TrustProofTimeline,
  EditorialFaq,
  EditorialPageEnd,
} from "./blocks";

export default function OrdreReparationTrustSection() {
  return (
    <EditorialPageEnd>
      <EditorialIntro
        eyebrow="Ordre de réparation"
        title="Chaque intervention, détaillée et traçable"
        paragraphs={[
          "Un ordre de réparation n'est pas une simple ligne sur une facture : c'est le détail de ce qui est fait sur votre véhicule, par qui, avec quelle pièce, et pour quel prix.",
          "Chaque travail listé peut être déplié pour voir le mécanicien en charge, le poste de travail, la durée et la référence exacte de la pièce utilisée — de quoi comparer et vérifier avant de régler.",
        ]}
        photo={{ src: "/images/services/garage.jpg", alt: "Atelier de réparation automobile" }}
      />

      <PedagogicalDocument
        title="Ce que détaille un ordre de réparation"
        subtitle="Structure type, à titre d'exemple"
        badge="Exemple pédagogique"
        lines={[
          { icon: Wrench, label: "Intervention", detail: "Le travail réalisé (ex. plaquettes et disques, réparation de direction, remplacement d'un pneu)." },
          { icon: Hash, label: "Référence pièce", detail: "La référence exacte de la pièce montée, pour vérifier son origine et sa compatibilité." },
          { icon: Clock, label: "Durée", detail: "Le temps d'immobilisation estimé pour cette intervention précise." },
          { icon: Euro, label: "Prix", detail: "Le coût de cette ligne, pièce et main-d'œuvre comprises." },
        ]}
      />

      <TrustProofTimeline
        title="Du devis validé à la facture"
        steps={[
          { icon: FileText, phase: "Avant", title: "Devis validé", description: "Les travaux listés correspondent à ce qui a été accepté avant le début de l'intervention." },
          { icon: Clock, phase: "Pendant", title: "Suivi par intervention", description: "Chaque ligne évolue indépendamment : « à faire », « en cours », « terminé »." },
          { icon: ShieldCheck, phase: "Après", title: "Détail conservé", description: "Le détail de l'ordre de réparation reste consultable, pièce par pièce, pour tout besoin ultérieur (garantie, revente, litige)." },
        ]}
      />

      <EditorialFaq
        title="Questions fréquentes"
        items={[
          { question: "Un travail supplémentaire peut-il être ajouté en cours d'intervention ?", answer: "Seulement avec votre accord explicite : un garage sérieux vous recontacte avant d'ajouter une ligne non prévue au devis initial." },
          { question: "Les pièces sont-elles garanties ?", answer: "La garantie dépend du garage et du type de pièce (neuve, d'origine, adaptable) : elle doit être précisée avant la validation du devis, pas découverte après coup." },
          { question: "Que faire si une ligne me semble injustifiée ?", answer: "Demandez le détail directement au garage avant de régler : la référence de pièce et la durée indiquées permettent une vérification concrète." },
          { question: "Le total peut-il changer après la validation du devis ?", answer: "Non, sauf imprévu détecté pendant l'intervention et validé séparément avec vous — jamais ajouté silencieusement à la facture finale." },
        ]}
      />
    </EditorialPageEnd>
  );
}
