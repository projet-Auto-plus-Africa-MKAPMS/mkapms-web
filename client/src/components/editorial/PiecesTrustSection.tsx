import { PackageCheck, Recycle, Wrench, RotateCcw, Banknote } from "lucide-react";
import {
  EditorialIntro,
  PedagogicalDocument,
  TrustProofTimeline,
  EditorialFaq,
  EditorialPageEnd,
} from "./blocks";

/** Partagé par le catalogue de pièces et la fiche produit individuelle. */
export default function PiecesTrustSection() {
  return (
    <EditorialPageEnd>
      <EditorialIntro
        eyebrow="Pièces détachées"
        title="Une pièce, ce n'est jamais qu'une référence : c'est aussi son état"
        paragraphs={[
          "Neuf, occasion, reconditionné, échange standard : ces quatre états ne se valent pas et n'engagent pas les mêmes garanties. Les connaître avant de commander évite les mauvaises surprises au montage.",
          "La compatibilité réelle dépend de la plaque, du VIN ou du modèle exact du véhicule — jamais d'une simple catégorie générale. C'est pour cela que la vérification par plaque ou VIN est proposée avant la commande, pas après.",
        ]}
        photo={{ src: "/images/services/garage.jpg", alt: "Pièces détachées automobiles en atelier" }}
      />

      <PedagogicalDocument
        title="Ce que signifie chaque état de pièce"
        badge="Repère général"
        lines={[
          { icon: PackageCheck, label: "Neuf", detail: "Jamais montée, conforme aux spécifications d'origine ou équivalentes." },
          { icon: Wrench, label: "Occasion", detail: "Pièce déjà montée, retirée d'un véhicule : l'usure réelle dépend de son historique propre." },
          { icon: Recycle, label: "Reconditionné", detail: "Pièce remise en état et recontrôlée pour fonctionner de nouveau — pas neuve, mais testée." },
          { icon: Banknote, label: "Échange standard", detail: "Achetée avec une consigne : l'ancienne pièce est à retourner dans le délai indiqué pour récupérer ce dépôt." },
        ]}
      />

      <TrustProofTimeline
        title="Échange standard : comment la consigne fonctionne"
        intro="Le principe le moins intuitif du catalogue, expliqué en trois temps."
        steps={[
          { icon: Banknote, phase: "À l'achat", title: "Consigne versée", description: "Le prix affiché inclut un dépôt de garantie, distinct du prix de la pièce elle-même." },
          { icon: RotateCcw, phase: "Après montage", title: "Ancienne pièce retournée", description: "La pièce remplacée doit être renvoyée, dans l'état où elle a été déposée, sans dommage supplémentaire ni fuite." },
          { icon: PackageCheck, phase: "Après vérification", title: "Consigne restituée", description: "Une fois la pièce reçue et vérifiée conforme, le dépôt est remboursé." },
        ]}
      />

      <EditorialFaq
        title="Questions fréquentes"
        items={[
          { question: "Quelle différence entre une pièce « équipementier » et une pièce constructeur ?", answer: "Une pièce équipementier est fabriquée par le même fournisseur qui équipe le constructeur à l'origine, vendue en dehors de ce contrat — ce n'est pas une pièce de moindre qualité, seulement vendue sous une autre référence commerciale." },
          { question: "Que se passe-t-il si la pièce ne convient pas à mon véhicule ?", answer: "Vérifiez la compatibilité par plaque ou VIN avant de commander : elle évite la majorité des erreurs. En cas d'erreur malgré tout, les conditions de retour (délai, prise en charge du transport) sont précisées avant validation de la commande." },
          { question: "Puis-je perdre ma consigne d'échange standard ?", answer: "Oui, si l'ancienne pièce n'est pas retournée dans le délai indiqué, ou si elle est rendue endommagée au-delà de l'usure normale (boîtier fissuré, carter percé) — la consigne n'est alors pas remboursée." },
          { question: "Une pièce d'occasion est-elle garantie ?", answer: "Les conditions de garantie d'une pièce d'occasion ou reconditionnée sont précisées sur sa fiche avant achat : elles diffèrent d'une pièce neuve et doivent être lues avant de commander." },
        ]}
      />
    </EditorialPageEnd>
  );
}
