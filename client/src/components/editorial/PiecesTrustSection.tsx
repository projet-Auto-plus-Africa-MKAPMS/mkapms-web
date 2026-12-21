import { PackageCheck, Recycle, Wrench, RotateCcw, Banknote, Car, Warehouse, BellRing, Truck } from "lucide-react";
import {
  EditorialIntro,
  PedagogicalDocument,
  SpecialtyShowcase,
  TrustProofTimeline,
  EditorialFaq,
  EditorialPageEnd,
  THEME_ENTREPOT,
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
        photo={{ src: "https://images.unsplash.com/photo-1767341372150-b9521fec39a3?w=800&h=600&fit=crop", alt: "Pièces automobiles d'occasion présentées dans un magasin spécialisé" }}
        theme={THEME_ENTREPOT}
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
        theme={THEME_ENTREPOT}
      />

      <SpecialtyShowcase
        title="Un stock réellement suivi, pas une estimation"
        intro="Ce que vous voyez au moment de commander correspond à l'état réel de l'entrepôt, vérifié deux fois avant la confirmation."
        items={[
          {
            photo: { src: "https://images.unsplash.com/photo-1689942007812-60baa6a66cf7?w=900&h=560&fit=crop", alt: "Pneus automobiles stockés sur des rayonnages d'entrepôt" },
            title: "Disponible, réservé, total : trois chiffres distincts",
            description: "Chaque pièce affiche son stock réellement disponible, ce qui est déjà réservé par d'autres commandes en cours, et le total en entrepôt — jamais un simple « en stock » générique qui cache une rupture.",
          },
        ]}
        theme={THEME_ENTREPOT}
      />

      <PedagogicalDocument
        title="Ce qui est vérifié avant que votre commande soit confirmée"
        subtitle="La mécanique réelle du panier, pas une promesse marketing"
        badge="Vérifications réelles"
        lines={[
          { icon: Car, label: "Compatibilité par plaque, VIN ou modèle", detail: "La compatibilité affichée dépend du véhicule exact identifié — jamais d'une catégorie générale de pièce." },
          { icon: Warehouse, label: "Stock revérifié avant paiement", detail: "La disponibilité est contrôlée à l'ajout au panier, puis recontrôlée juste avant la validation finale de la commande." },
          { icon: BellRing, label: "Alerte rupture ou changement de prix", detail: "Si le stock ou le prix change entre ces deux étapes, une alerte s'affiche dans le panier avant le paiement — jamais découverte après coup." },
          { icon: Truck, label: "Livraison adaptée au colis réel", detail: "Le poids et les dimensions de la commande déterminent les modes de livraison proposés (deux-roues, utilitaire, fourgon, camion) — une pièce lourde n'est jamais associée à un mode de transport inadapté." },
        ]}
        theme={THEME_ENTREPOT}
      />

      <TrustProofTimeline
        title="Échange standard : comment la consigne fonctionne"
        intro="Le principe le moins intuitif du catalogue, expliqué en trois temps."
        steps={[
          { icon: Banknote, phase: "À l'achat", title: "Consigne versée", description: "Le prix affiché inclut un dépôt de garantie, distinct du prix de la pièce elle-même." },
          { icon: RotateCcw, phase: "Après montage", title: "Ancienne pièce retournée", description: "La pièce remplacée doit être renvoyée, dans l'état où elle a été déposée, sans dommage supplémentaire ni fuite." },
          { icon: PackageCheck, phase: "Après vérification", title: "Consigne restituée", description: "Une fois la pièce reçue et vérifiée conforme, le dépôt est remboursé." },
        ]}
        theme={THEME_ENTREPOT}
      />

      <EditorialFaq
        title="Questions fréquentes"
        items={[
          { question: "Quelle différence entre une pièce « équipementier » et une pièce constructeur ?", answer: "Une pièce équipementier est fabriquée par le même fournisseur qui équipe le constructeur à l'origine, vendue en dehors de ce contrat — ce n'est pas une pièce de moindre qualité, seulement vendue sous une autre référence commerciale." },
          { question: "Le stock affiché est-il toujours à jour ?", answer: "La disponibilité est vérifiée au moment de l'ajout au panier puis revérifiée avant le paiement final. Une rupture ou un changement de prix détecté entre ces deux étapes est signalé avant la validation de la commande, jamais après." },
          { question: "Comment la livraison est-elle choisie pour une pièce lourde ou volumineuse ?", answer: "Le poids total et la dimension maximale du colis sont calculés à partir des pièces réellement commandées, puis comparés aux véhicules de livraison disponibles — seuls les modes réellement adaptés sont proposés." },
          { question: "Que se passe-t-il si la pièce ne convient pas à mon véhicule ?", answer: "Vérifiez la compatibilité par plaque ou VIN avant de commander : elle évite la majorité des erreurs. En cas d'erreur malgré tout, les conditions de retour (délai, prise en charge du transport) sont précisées avant validation de la commande." },
          { question: "Puis-je perdre ma consigne d'échange standard ?", answer: "Oui, si l'ancienne pièce n'est pas retournée dans le délai indiqué, ou si elle est rendue endommagée au-delà de l'usure normale (boîtier fissuré, carter percé) — la consigne n'est alors pas remboursée." },
          { question: "Une pièce d'occasion est-elle garantie ?", answer: "Les conditions de garantie d'une pièce d'occasion ou reconditionnée sont précisées sur sa fiche avant achat : elles diffèrent d'une pièce neuve et doivent être lues avant de commander." },
        ]}
        theme={THEME_ENTREPOT}
      />
    </EditorialPageEnd>
  );
}
