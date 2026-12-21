import { Gavel, Lock, ShieldAlert, FileWarning } from "lucide-react";
import {
  EditorialIntro,
  PedagogicalDocument,
  LocalReachNote,
  EditorialFaq,
  EditorialPageEnd,
  THEME_ENCHERES,
  PHOTO_ENCHERES_GAVEL,
} from "./blocks";

export default function EncheresTrustSection() {
  return (
    <EditorialPageEnd>
      <EditorialIntro
        eyebrow="Enchères"
        title="Une offre engage, avant même l'adjudication"
        paragraphs={[
          "Enchérir n'est pas un geste anodin : dès qu'une offre est acceptée par le moteur d'enchères, elle constitue un engagement d'achat, pas un simple test. C'est pour cela que le montant, le prix de départ et le prix de réserve éventuel sont toujours affichés clairement avant de placer une offre.",
          "Un véhicule mis aux enchères est vendu dans l'état décrit par son vendeur — jamais présenté comme neuf ou comme garanti mécaniquement si ce n'est pas le cas.",
        ]}
        photo={PHOTO_ENCHERES_GAVEL}
        theme={THEME_ENCHERES}
      />

      <PedagogicalDocument
        title="Ce qu'il faut vérifier avant d'enchérir"
        badge="Repère général"
        theme={THEME_ENCHERES}
        lines={[
          { icon: Gavel, label: "Une offre est engageante", detail: "Une offre acceptée par le moteur d'enchères vaut engagement d'achat, pas une simple proposition réversible." },
          { icon: Lock, label: "Prix de réserve", detail: "Quand un prix de réserve existe, son montant reste confidentiel — seule son existence est indiquée, jamais la valeur elle-même." },
          { icon: FileWarning, label: "Vendu en l'état", detail: "La description, les photos et les mentions du vendeur sont la seule base de décision : aucune garantie générale n'est ajoutée au-delà de ce qui est écrit dans le dossier." },
          { icon: ShieldAlert, label: "Engagement de paiement", detail: "Remporter une enchère engage à régler le montant selon les conditions affichées dans le dossier de vente." },
        ]}
      />

      <LocalReachNote
        title="Des lots d'origines diverses, jamais uniformisés"
        paragraph="Reprises clients, stock MKA.P-MS, flottes ou lots professionnels : chaque origine a ses propres conditions de vente et de livraison, précisées dans le dossier du lot avant d'enchérir — jamais une règle générale appliquée à l'aveugle à tous les véhicules."
        theme={THEME_ENCHERES}
      />

      <EditorialFaq
        title="Questions fréquentes"
        theme={THEME_ENCHERES}
        items={[
          { question: "Puis-je annuler une offre après l'avoir placée ?", answer: "Une offre acceptée par le moteur d'enchères est engageante : elle ne s'annule pas sur un simple changement d'avis, au même titre qu'un engagement d'achat classique." },
          { question: "Que couvre la description du véhicule ?", answer: "Uniquement ce que le vendeur a renseigné et ce qui est vérifiable (photos, état déclaré, documents). Un doute sur un point non précisé doit être posé avant d'enchérir, pas après l'adjudication." },
          { question: "Pourquoi certains lots n'affichent pas de prix de réserve ?", answer: "Un prix de réserve est optionnel : son absence signifie que le vendeur accepte de vendre au meilleur prix atteint à la clôture de l'enchère." },
          { question: "Comment se passe la livraison après une enchère remportée ?", answer: "Le retrait, le transport ou la livraison sont organisés après paiement confirmé, selon la localisation et l'état du véhicule — jamais engagés avant que le paiement soit effectif." },
        ]}
      />
    </EditorialPageEnd>
  );
}
